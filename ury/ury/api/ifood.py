import json
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from urllib.parse import quote

import frappe
import requests
from frappe import _
from frappe.utils import cint, flt, get_datetime

from ury.ury.api.store_settings import (
    LEGACY_UNUSED_PAYMENT_MODES,
    _ensure_mode_of_payment,
    _require_manager_permission,
    _resolve_default_branch_name,
    format_payment_mode_label,
)


TOKEN_CACHE_KEY = "ury:ifood:access_token"
TOKEN_EXPIRY_CACHE_KEY = "ury:ifood:access_token_expiry"
POLLING_PATH = "/events/v1.0/events:polling"
ACKNOWLEDGMENT_PATH = "/events/v1.0/events/acknowledgment"
TOKEN_PATH = "/authentication/v1.0/oauth/token"
DEFAULT_IFOOD_API_URL = "https://merchant-api.ifood.com.br"
CHANNEL_QUICK_PRESETS = ["iFood", "WhatsApp", "99Food"]
REQUEST_TIMEOUT = 20

IFOOD_STATUS_ACTIONS = {
    "Confirm": 1,
    "Start Preparation": 2,
    "Ready for Pickup": 3,
    "Dispatch": 4,
}

IFOOD_EVENT_STATUS_RANK = {
    "PLACED": 0,
    "CONFIRMED": 1,
    "SEPARATION_STARTED": 2,
    "SEPARATION_ENDED": 2,
    "PREPARATION_STARTED": 2,
    "READY_TO_PICKUP": 3,
    "DISPATCHED": 4,
    "ASSIGN_DRIVER": 4,
    "GOING_TO_ORIGIN": 5,
    "ARRIVED_AT_ORIGIN": 5,
    "COLLECTED": 6,
    "ARRIVED_AT_DESTINATION": 7,
    "CONCLUDED": 8,
}

PRICE_LIST_LABELS_PTBR = {
    "default menu": "Preço Padrão do Cardápio",
    "standard selling": "Preço Padrão de Venda",
    "ifood": "Tabela Exclusiva iFood",
}


def _settings():
    return frappe.get_single("iFood Settings")


def _api_url(settings, path):
    return f"{settings.api_base_url.rstrip('/')}/{path.lstrip('/')}"


def _get_access_token(settings):
    cached_token = frappe.cache().get_value(TOKEN_CACHE_KEY)
    cached_expiry = frappe.cache().get_value(TOKEN_EXPIRY_CACHE_KEY)
    if cached_token and cached_expiry:
        expiry = datetime.fromisoformat(cached_expiry)
        if expiry > datetime.now(timezone.utc) + timedelta(seconds=30):
            return cached_token

    if not settings.client_id or not settings.get_password("client_secret", raise_exception=False):
        frappe.throw(_("Configure o Client ID e o Client Secret do iFood antes de conectar."))

    response = requests.post(
        _api_url(settings, TOKEN_PATH),
        data={
            "grantType": "client_credentials",
            "clientId": settings.client_id,
            "clientSecret": settings.get_password("client_secret", raise_exception=False),
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=REQUEST_TIMEOUT,
    )
    if not response.ok:
        detail = response.text[:500]
        raise requests.HTTPError(
            f"{response.status_code} response from iFood authentication: {detail}",
            response=response,
        )
    token_data = response.json()
    access_token = token_data.get("accessToken") or token_data.get("access_token")
    expires_in = int(token_data.get("expiresIn") or token_data.get("expires_in") or 3600)
    if not access_token:
        frappe.throw(_("A resposta de autenticação do iFood não retornou um token de acesso."))

    expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
    frappe.cache().set_value(TOKEN_CACHE_KEY, access_token, expires_in_sec=max(expires_in - 60, 1))
    frappe.cache().set_value(TOKEN_EXPIRY_CACHE_KEY, expiry.isoformat(), expires_in_sec=max(expires_in - 60, 1))
    return access_token


def _request(settings, method, path, **kwargs):
    token = _get_access_token(settings)
    headers = kwargs.pop("headers", {})
    headers["Authorization"] = "Bearer " + token
    response = requests.request(
        method,
        _api_url(settings, path),
        headers=headers,
        timeout=REQUEST_TIMEOUT,
        **kwargs,
    )
    if not response.ok:
        detail = response.text[:500]
        raise requests.HTTPError(f"{response.status_code} response from iFood: {detail}", response=response)
    return response


def _update_order_sync(order_id, status, error=None, pending_action=None):
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        return
    values = {
        "last_sync_status": "Failed" if error else "Success",
        "last_sync_error": str(error)[:500] if error else None,
        "last_synced_at": datetime.now(),
        "pending_action": pending_action if error else "",
    }
    if not error:
        values["external_status"] = status
    frappe.db.set_value("iFood Order", order_name, values, update_modified=False)


def _notify_ifood_cancellation(order_id, reason):
    role_holders = frappe.get_all(
        "Has Role",
        filters={"role": ["in", ["URY Admin", "System Manager"]]},
        pluck="parent",
    )
    if not role_holders:
        return

    recipients = frappe.get_all(
        "User",
        filters={"name": ["in", list(set(role_holders))]},
        pluck="name",
    )
    subject = f"Pedido iFood {order_id} cancelado"
    for user in set(recipients):
        if frappe.db.exists(
            "Notification Log",
            {"for_user": user, "subject": subject},
        ):
            continue
        frappe.get_doc(
            {
                "doctype": "Notification Log",
                "for_user": user,
                "subject": subject,
                "email_content": reason,
                "type": "Alert",
            }
        ).insert(ignore_permissions=True)


def cancel_local_ifood_order(order_id, reason="Cancelado pelo iFood"):
    """Cancel the local invoice and KOT after an iFood cancellation event."""
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        return {"status": "not_found", "order_id": order_id}

    invoice_name = frappe.db.exists("POS Invoice", {"custom_aggregator_id": order_id})
    if invoice_name:
        invoice = frappe.get_doc("POS Invoice", invoice_name)
        if invoice.docstatus != 2:
            from ury.ury.doctype.ury_order.ury_order import cancel_kot

            cancel_kot(invoice.name)
            invoice.db_set("cancel_reason", reason)
            if invoice.docstatus == 1:
                invoice.cancel()
                invoice.db_set("cancel_reason", reason)
            else:
                frappe.db.sql(
                    """UPDATE `tabPOS Invoice Item` SET docstatus = 2 WHERE parent = %s""",
                    (invoice.name,),
                )
                frappe.db.set_value("POS Invoice", invoice.name, "docstatus", 2)
                frappe.db.set_value("POS Invoice", invoice.name, "status", "Cancelled")
                frappe.db.set_value("POS Invoice", invoice.name, "cancel_reason", reason)

    frappe.db.set_value(
        "iFood Order",
        order_name,
        {"mapping_status": "Cancelled", "external_status": "CANCELLED"},
        update_modified=False,
    )
    _update_order_sync(order_id, "CANCELLED")
    _notify_ifood_cancellation(order_id, reason)
    frappe.db.commit()
    return {"status": "cancelled", "order_id": order_id, "invoice": invoice_name}


def mark_ifood_order_ready(order_id):
    """Notify iFood that an imported order is ready for driver pickup."""
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        raise ValueError(f"iFood order not found: {order_id}")

    current_status = frappe.db.get_value("iFood Order", order_name, "external_status")
    if current_status in {"READY_TO_PICKUP", "DISPATCHED", "COLLECTED", "CONCLUDED"}:
        _update_order_sync(order_id, current_status)
        frappe.db.commit()
        return {"status": "already_sent", "order_id": order_id}

    preparation = _ensure_ifood_order_preparation_started(order_id)
    if preparation["status"] == "failed":
        _update_order_sync(
            order_id,
            "READY_TO_PICKUP",
            preparation.get("error") or "Could not start iFood order preparation.",
            "Ready for Pickup",
        )
        frappe.db.commit()
        return {
            "status": "failed",
            "order_id": order_id,
            "error": preparation.get("error"),
        }

    try:
        _request(
            _settings(),
            "POST",
            f"/order/v1.0/orders/{quote(order_id, safe='')}/readyToPickup",
            headers={"Content-Type": "application/json"},
        )
    except Exception as exc:
        _update_order_sync(order_id, "READY_TO_PICKUP", exc, "Ready for Pickup")
        frappe.db.commit()
        frappe.log_error(
            title="iFood ready-to-pickup notification failed",
            message=frappe.get_traceback(),
        )
        return {"status": "failed", "order_id": order_id, "error": str(exc)[:500]}

    _update_order_sync(order_id, "READY_TO_PICKUP")
    frappe.db.commit()
    return {"status": "sent", "order_id": order_id}


def start_ifood_order_preparation(order_id):
    """Tell iFood preparation has started after an order is confirmed."""
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        raise ValueError(f"iFood order not found: {order_id}")

    current_status = frappe.db.get_value("iFood Order", order_name, "external_status")
    if current_status in {
        "PREPARATION_STARTED",
        "READY_TO_PICKUP",
        "DISPATCHED",
        "COLLECTED",
        "CONCLUDED",
    }:
        return {"status": "already_sent", "order_id": order_id}

    try:
        _request(
            _settings(),
            "POST",
            f"/order/v1.0/orders/{quote(order_id, safe='')}/startPreparation",
            headers={"Content-Type": "application/json"},
        )
    except Exception as exc:
        _update_order_sync(order_id, "PREPARATION_STARTED", exc, "Start Preparation")
        frappe.db.commit()
        frappe.log_error(
            title="iFood preparation start notification failed",
            message=frappe.get_traceback(),
        )
        return {"status": "failed", "order_id": order_id, "error": str(exc)[:500]}

    _update_order_sync(order_id, "PREPARATION_STARTED")
    frappe.db.commit()
    return {"status": "sent", "order_id": order_id}


def _ensure_ifood_order_preparation_started(order_id):
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        raise ValueError(f"iFood order not found: {order_id}")

    current_status = frappe.db.get_value("iFood Order", order_name, "external_status")
    if current_status in {
        "READY_TO_PICKUP",
        "DISPATCHED",
        "COLLECTED",
        "CONCLUDED",
        "PREPARATION_STARTED",
    }:
        return {"status": "already_sent", "order_id": order_id}

    if current_status not in {"CONFIRMED"}:
        confirmation = confirm_ifood_order(order_id)
        if confirmation["status"] == "failed":
            return confirmation

    return start_ifood_order_preparation(order_id)


def confirm_ifood_order(order_id):
    """Confirm an iFood order once it has been imported into the POS."""
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        raise ValueError(f"iFood order not found: {order_id}")

    current_status = frappe.db.get_value("iFood Order", order_name, "external_status")
    if current_status in {
        "CONFIRMED",
        "PREPARATION_STARTED",
        "READY_TO_PICKUP",
        "DISPATCHED",
        "COLLECTED",
        "CONCLUDED",
    }:
        _update_order_sync(order_id, current_status)
        frappe.db.commit()
        return {"status": "already_sent", "order_id": order_id}

    try:
        _request(
            _settings(),
            "POST",
            f"/order/v1.0/orders/{quote(order_id, safe='')}/confirm",
            headers={"Content-Type": "application/json"},
        )
    except Exception as exc:
        _update_order_sync(order_id, "CONFIRMED", exc, "Confirm")
        frappe.db.commit()
        frappe.log_error(title="iFood order confirmation failed", message=frappe.get_traceback())
        return {"status": "failed", "order_id": order_id, "error": str(exc)[:500]}

    _update_order_sync(order_id, "CONFIRMED")
    frappe.db.commit()
    return {"status": "sent", "order_id": order_id}


def dispatch_ifood_order(order_id):
    """Notify iFood that a merchant-delivered order has left the store."""
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        raise ValueError(f"iFood order not found: {order_id}")

    order_doc = frappe.get_doc("iFood Order", order_name)
    current_status = order_doc.external_status
    if current_status in {"DISPATCHED", "COLLECTED", "CONCLUDED"}:
        _update_order_sync(order_id, current_status)
        frappe.db.commit()
        return {"status": "already_sent", "order_id": order_id}

    try:
        payload = json.loads(order_doc.payload or "{}")
    except (TypeError, ValueError):
        payload = {}
    delivery = payload.get("delivery") or {}
    delivered_by = str(delivery.get("deliveredBy") or "").upper()
    if delivered_by != "MERCHANT":
        return {
            "status": "failed",
            "order_id": order_id,
            "error": "Este pedido não está configurado para entrega própria.",
        }
    if current_status != "READY_TO_PICKUP":
        return {
            "status": "failed",
            "order_id": order_id,
            "error": "O pedido precisa estar pronto para retirada antes de informar a saída do motoboy.",
        }

    try:
        _request(
            _settings(),
            "POST",
            f"/order/v1.0/orders/{quote(order_id, safe='')}/dispatch",
            json={"deliveredBy": "MERCHANT"},
            headers={"Content-Type": "application/json"},
        )
    except Exception as exc:
        _update_order_sync(order_id, "DISPATCHED", exc, "Dispatch")
        frappe.db.commit()
        frappe.log_error(
            title="iFood merchant delivery dispatch notification failed",
            message=frappe.get_traceback(),
        )
        return {"status": "failed", "order_id": order_id, "error": str(exc)[:500]}

    _update_order_sync(order_id, "DISPATCHED")
    frappe.db.commit()
    return {"status": "sent", "order_id": order_id}


def retry_ifood_order_action(order_id):
    order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    if not order_name:
        raise ValueError(f"iFood order not found: {order_id}")

    pending_action = frappe.db.get_value("iFood Order", order_name, "pending_action")
    if pending_action == "Confirm":
        result = confirm_ifood_order(order_id)
        if result["status"] != "failed":
            result = start_ifood_order_preparation(order_id)
        return result
    if pending_action == "Start Preparation":
        return start_ifood_order_preparation(order_id)
    if pending_action == "Ready for Pickup":
        return mark_ifood_order_ready(order_id)
    if pending_action == "Dispatch":
        return dispatch_ifood_order(order_id)
    return {"status": "no_pending_action", "order_id": order_id}


def _set_external_event_status(order_id, event_type, order_status=None):
    event_statuses = {
        "PLC": "PLACED",
        "PLACED": "PLACED",
        "CFM": "CONFIRMED",
        "CONFIRMED": "CONFIRMED",
        "SPS": "SEPARATION_STARTED",
        "SEPARATION_STARTED": "SEPARATION_STARTED",
        "SPE": "SEPARATION_ENDED",
        "SEPARATION_ENDED": "SEPARATION_ENDED",
        "PRS": "PREPARATION_STARTED",
        "PREPARATION_STARTED": "PREPARATION_STARTED",
        "RTP": "READY_TO_PICKUP",
        "READY_TO_PICKUP": "READY_TO_PICKUP",
        "DSP": "DISPATCHED",
        "DISPATCHED": "DISPATCHED",
        "CLT": "COLLECTED",
        "COLLECTED": "COLLECTED",
        "CON": "CONCLUDED",
        "CONCLUDED": "CONCLUDED",
        "CAN": "CANCELLED",
        "CANCELLED": "CANCELLED",
        "CAR": "CANCELLATION_REQUESTED",
        "CANCELLATION_REQUESTED": "CANCELLATION_REQUESTED",
        "CARF": "CANCELLATION_REQUEST_FAILED",
        "CANCELLATION_REQUEST_FAILED": "CANCELLATION_REQUEST_FAILED",
        "ADR": "ASSIGN_DRIVER",
        "ASSIGN_DRIVER": "ASSIGN_DRIVER",
        "GTO": "GOING_TO_ORIGIN",
        "GOING_TO_ORIGIN": "GOING_TO_ORIGIN",
        "AAO": "ARRIVED_AT_ORIGIN",
        "ARRIVED_AT_ORIGIN": "ARRIVED_AT_ORIGIN",
        "AAD": "ARRIVED_AT_DESTINATION",
        "ARRIVED_AT_DESTINATION": "ARRIVED_AT_DESTINATION",
    }
    status = order_status or event_statuses.get(event_type)
    if status:
        order_name = frappe.db.exists("iFood Order", {"order_id": order_id})
        if order_name:
            current_status = frappe.db.get_value(
                "iFood Order", order_name, "external_status"
            )
            if current_status == "CANCELLED" and status != "CANCELLED":
                return
            current_rank = IFOOD_EVENT_STATUS_RANK.get(current_status)
            incoming_rank = IFOOD_EVENT_STATUS_RANK.get(status)
            if (
                current_rank is not None
                and incoming_rank is not None
                and incoming_rank < current_rank
            ):
                return

            pending_action = frappe.db.get_value(
                "iFood Order", order_name, "pending_action"
            )
            status_action = {
                "CONFIRMED": "Confirm",
                "PREPARATION_STARTED": "Start Preparation",
                "READY_TO_PICKUP": "Ready for Pickup",
                "DISPATCHED": "Dispatch",
                "COLLECTED": "Dispatch",
                "CONCLUDED": "Dispatch",
            }.get(status)
            if (
                pending_action
                and status_action
                and IFOOD_STATUS_ACTIONS.get(status_action, 0)
                >= IFOOD_STATUS_ACTIONS.get(pending_action, 0)
            ):
                _update_order_sync(order_id, status)
            else:
                frappe.db.set_value(
                    "iFood Order",
                    order_name,
                    "external_status",
                    status,
                    update_modified=False,
                )


def _persist_event(event):
    event_id = event.get("id")
    if not event_id:
        frappe.log_error(
            title="iFood event without ID",
            message=json.dumps(event, ensure_ascii=False),
        )
        return None

    if frappe.db.exists("iFood Event Log", {"event_id": event_id}):
        return event_id, False

    event_created_at = event.get("createdAt")
    if event_created_at:
        event_created_at = get_datetime(event_created_at).replace(tzinfo=None)

    document = frappe.get_doc(
        {
            "doctype": "iFood Event Log",
            "event_id": event_id,
            "event_type": event.get("code") or event.get("type"),
            "order_id": event.get("orderId"),
            "merchant_id": event.get("merchantId"),
            "event_created_at": event_created_at,
            "status": "Received",
            "payload": json.dumps(event, ensure_ascii=False),
        }
    )
    document.insert(ignore_permissions=True)
    return event_id, True


def _acknowledge_events(settings, event_ids):
    if not event_ids:
        return
    _request(
        settings,
        "POST",
        ACKNOWLEDGMENT_PATH,
        json=[{"id": event_id} for event_id in event_ids],
        headers={"Content-Type": "application/json"},
    )


def _save_order_details(event, order):
    order_id = event.get("orderId")
    if not order_id:
        raise ValueError("iFood event does not contain an order ID.")

    order_created_at = order.get("createdAt")
    if order_created_at:
        order_created_at = get_datetime(order_created_at).replace(tzinfo=None)

    external_codes = _extract_external_codes(order)
    mapped_codes = set(
        frappe.get_all(
            "iFood Item Mapping",
            filters={"external_code": ["in", list(external_codes)], "enabled": 1},
            pluck="external_code",
        )
    ) if external_codes else set()
    unmapped_codes = sorted(external_codes - mapped_codes)

    existing_name = frappe.db.exists("iFood Order", {"order_id": order_id})
    values = {
        "order_id": order_id,
        "merchant_id": event.get("merchantId"),
        "display_id": order.get("displayId"),
        "order_status": order.get("orderStatus") or order.get("status"),
        "order_type": (order.get("orderType") or {}).get("type")
        if isinstance(order.get("orderType"), dict)
        else order.get("orderType"),
        "order_created_at": order_created_at,
        "event_id": event.get("id"),
        "external_status": order.get("orderStatus") or order.get("status"),
        "mapping_status": "Pending Mapping" if unmapped_codes else "Ready to Import",
        "unmapped_codes": ", ".join(unmapped_codes),
        "payload": json.dumps(order, ensure_ascii=False),
        "fetched_at": datetime.now(),
    }

    if existing_name:
        document = frappe.get_doc("iFood Order", existing_name)
        if (
            document.mapping_status == "Imported"
            and values["external_status"] != "CANCELLED"
        ):
            values["mapping_status"] = "Imported"
            values["unmapped_codes"] = ""
        document.update(values)
        document.save(ignore_permissions=True)
    else:
        frappe.get_doc({"doctype": "iFood Order", **values}).insert(ignore_permissions=True)


def _extract_external_codes(order):
    return {
        str(item["externalCode"])
        for item in order.get("items", [])
        if item.get("externalCode")
    }


def _processed_ifood_cancellation_order_ids(order_ids):
    if not order_ids:
        return set()

    cancelled_order_ids = set()
    events = frappe.get_all(
        "iFood Event Log",
        filters={
            "order_id": ["in", order_ids],
            "status": "Processed",
        },
        fields=["order_id", "payload"],
        limit_page_length=0,
    )
    for event_log in events:
        try:
            event = json.loads(event_log.payload or "{}")
        except (TypeError, ValueError):
            continue
        event_type = event.get("code") or event.get("type") or event.get("fullCode")
        if str(event_type or "").upper() in {"CAN", "CANCELLED"}:
            cancelled_order_ids.add(event_log.order_id)
    return cancelled_order_ids


def _item_comments(item):
    comments = []
    if item.get("observations"):
        comments.append(str(item["observations"]))
    for option in item.get("options", []):
        label = option.get("name", "Option")
        quantity = option.get("quantity", 1)
        comments.append(f"{label} x{quantity}")
        for customization in option.get("customizations", []):
            nested_label = customization.get("name", "Customization")
            nested_quantity = customization.get("quantity", 1)
            comments.append(f"{nested_label} x{nested_quantity}")
    return "; ".join(comments)[:140]


def import_ready_ifood_orders():
    profile = frappe.get_all(
        "POS Profile",
        filters={"disabled": 0},
        fields=["name", "branch", "company", "warehouse"],
        limit_page_length=1,
    ) or frappe.get_all(
        "POS Profile",
        fields=["name", "branch", "company", "warehouse"],
        limit_page_length=1,
    )
    if not profile:
        frappe.throw(_("Configure um Perfil de Caixa (PDV) antes de importar pedidos do iFood."))
    profile = profile[0]

    channel_ready = _ensure_ifood_channel_ready(profile.branch)
    customer = channel_ready["customer"]
    payment_mode = channel_ready["mode_of_payment"]

    imported = 0
    failed = 0
    orders = frappe.get_all(
        "iFood Order",
        filters={"mapping_status": ["in", ["Ready to Import", "Failed"]]},
        fields=["name", "order_id", "display_id", "payload", "external_status"],
        order_by="creation asc",
        limit_page_length=50,
    )
    cancelled_order_ids = _processed_ifood_cancellation_order_ids(
        [order.order_id for order in orders]
    )
    for order_document in orders:
        try:
            if (
                order_document.external_status == "CANCELLED"
                or order_document.order_id in cancelled_order_ids
            ):
                cancel_local_ifood_order(order_document.order_id)
                continue
            order = json.loads(order_document.payload)
            existing_invoice_name = frappe.db.exists(
                "POS Invoice", {"custom_aggregator_id": order_document.order_id}
            )
            if existing_invoice_name:
                existing_invoice = frappe.get_doc("POS Invoice", existing_invoice_name)
                has_kot = frappe.db.exists(
                    "URY KOT",
                    {"invoice": existing_invoice.name, "docstatus": 1},
                )
                if not has_kot:
                    existing_order_items = json.loads(order_document.payload).get("items", [])
                    existing_mappings = {
                        row.external_code: row.item
                        for row in frappe.get_all(
                            "iFood Item Mapping",
                            filters={"enabled": 1},
                            fields=["external_code", "item"],
                        )
                    }
                    existing_kot_items = [
                        {
                            "item": existing_mappings[str(item["externalCode"])],
                            "item_name": frappe.db.get_value(
                                "Item",
                                existing_mappings[str(item["externalCode"])],
                                "item_name",
                            ),
                            "qty": item.get("quantity", 1),
                            "comment": _item_comments(item),
                        }
                        for item in existing_order_items
                    ]
                    from ury.ury.api.ury_kot_generate import kot_execute

                    kot_execute(
                        existing_invoice.name,
                        existing_invoice.customer,
                        None,
                        existing_kot_items,
                        [],
                        existing_invoice.custom_comments,
                    )
                frappe.db.set_value(
                    "iFood Order",
                    order_document.name,
                    "mapping_status",
                    "Imported",
                    update_modified=False,
                )
                confirmation = confirm_ifood_order(order_document.order_id)
                if confirmation["status"] != "failed":
                    start_ifood_order_preparation(order_document.order_id)
                continue

            mappings = {
                row.external_code: row.item
                for row in frappe.get_all(
                    "iFood Item Mapping",
                    filters={"enabled": 1},
                    fields=["external_code", "item"],
                )
            }
            invoice = frappe.new_doc("POS Invoice")
            invoice.is_pos = 1
            invoice.update_stock = 1
            invoice.customer = customer
            invoice.company = profile.company
            invoice.branch = profile.branch
            invoice.pos_profile = profile.name
            invoice.warehouse = profile.warehouse
            invoice.order_type = "Aggregators"
            invoice.custom_aggregator_id = order_document.order_id
            invoice.custom_comments = (
                f"iFood #{order_document.display_id} | "
                f"Pagamento online: {order.get('payments', {}).get('prepaid', 0)}"
            )
            invoice.append(
                "payments",
                {"mode_of_payment": payment_mode, "amount": 0},
            )
            for item in order.get("items", []):
                item_code = mappings.get(str(item.get("externalCode")))
                if not item_code:
                    raise ValueError(
                        f"Missing iFood mapping for {item.get('externalCode')}"
                    )
                invoice.append(
                    "items",
                    {
                        "item_code": item_code,
                        "item_name": frappe.db.get_value(
                            "Item", item_code, "item_name"
                        ),
                        "qty": item.get("quantity", 1),
                        "rate": item.get("unitPrice", 0),
                        "warehouse": profile.warehouse,
                        "description": _item_comments(item)
                        or frappe.db.get_value("Item", item_code, "item_name"),
                    },
                )
            invoice.insert(ignore_permissions=True)
            kot_items = [
                {
                    "item": mappings[str(item["externalCode"])],
                    "item_name": frappe.db.get_value(
                        "Item", mappings[str(item["externalCode"])], "item_name"
                    ),
                    "qty": item.get("quantity", 1),
                    "comment": _item_comments(item),
                }
                for item in order.get("items", [])
            ]
            from ury.ury.api.ury_kot_generate import kot_execute

            kot_execute(invoice.name, customer, None, kot_items, [], invoice.custom_comments)
            frappe.db.set_value(
                "iFood Order",
                order_document.name,
                "mapping_status",
                "Imported",
                update_modified=False,
            )
            confirmation = confirm_ifood_order(order_document.order_id)
            if confirmation["status"] != "failed":
                start_ifood_order_preparation(order_document.order_id)
            imported += 1
        except Exception as exc:
            frappe.db.set_value(
                "iFood Order",
                order_document.name,
                {
                    "mapping_status": "Failed",
                    "last_sync_status": "Failed",
                    "last_sync_error": str(exc)[:500],
                },
                update_modified=False,
            )
            frappe.log_error(title="iFood order import failed", message=frappe.get_traceback())
            failed += 1
    frappe.db.commit()
    return {"imported": imported, "failed": failed}


def create_demo_ifood_mappings():
    demo_mappings = {
        "1334": ("PRODUTO 1 - TESTE", "Burguinho"),
        "8849": ("PRODUTO 2 (COMBO) - TESTE", "Burger"),
    }
    created = 0
    for external_code, (external_name, item) in demo_mappings.items():
        if not frappe.db.exists("Item", item):
            continue
        if frappe.db.exists("iFood Item Mapping", {"external_code": external_code}):
            continue
        frappe.get_doc(
            {
                "doctype": "iFood Item Mapping",
                "external_code": external_code,
                "external_name": external_name,
                "item": item,
                "enabled": 1,
            }
        ).insert(ignore_permissions=True)
        created += 1
    refresh_ifood_order_mappings()
    return {"created": created}


def refresh_ifood_order_mappings():
    refreshed = 0
    for order_document in frappe.get_all(
        "iFood Order",
        fields=["name", "order_id", "mapping_status", "external_status", "payload"],
        limit_page_length=0,
    ):
        if (
            order_document.mapping_status == "Cancelled"
            or order_document.external_status == "CANCELLED"
        ):
            continue

        already_imported = order_document.mapping_status == "Imported" or bool(
            order_document.order_id
            and frappe.db.exists("POS Invoice", {"custom_aggregator_id": order_document.order_id})
        )
        if already_imported:
            if order_document.mapping_status != "Imported":
                frappe.db.set_value(
                    "iFood Order",
                    order_document.name,
                    {"mapping_status": "Imported", "unmapped_codes": ""},
                    update_modified=False,
                )
            continue

        order = json.loads(order_document.payload or "{}")
        external_codes = _extract_external_codes(order)
        mapped_codes = set(
            frappe.get_all(
                "iFood Item Mapping",
                filters={"external_code": ["in", list(external_codes)], "enabled": 1},
                pluck="external_code",
            )
        ) if external_codes else set()
        unmapped_codes = sorted(external_codes - mapped_codes)
        frappe.db.set_value(
            "iFood Order",
            order_document.name,
            {
                "mapping_status": "Pending Mapping" if unmapped_codes else "Ready to Import",
                "unmapped_codes": ", ".join(unmapped_codes),
            },
            update_modified=False,
        )
        refreshed += 1
    frappe.db.commit()
    return refreshed


def _process_pending_events(settings):
    processed = 0
    failed = 0
    events = frappe.get_all(
        "iFood Event Log",
        filters={"status": "Received", "order_id": ["is", "set"]},
        fields=["name", "event_id", "order_id", "merchant_id", "payload"],
        order_by="creation asc",
        limit_page_length=50,
    )
    remaining_slots = 50 - len(events)
    if remaining_slots:
        retry_cutoff = get_datetime() - timedelta(minutes=5)
        events.extend(
            frappe.get_all(
                "iFood Event Log",
                filters={
                    "status": "Failed",
                    "modified": ["<=", retry_cutoff],
                    "order_id": ["is", "set"],
                },
                fields=["name", "event_id", "order_id", "merchant_id", "payload"],
                order_by="modified asc",
                limit_page_length=remaining_slots,
            )
        )

    for event_log in events:
        try:
            event = json.loads(event_log.payload)
            order = _request(
                settings,
                "GET",
                f"/order/v1.0/orders/{quote(event_log.order_id, safe='')}",
            ).json()
            _save_order_details(event, order)
            event_type = event.get("code") or event.get("type") or event.get("fullCode")
            _set_external_event_status(
                event_log.order_id,
                event_type,
                order.get("orderStatus") or order.get("status"),
            )
            if event_type in {"CAN", "CANCELLED"} or (
                order.get("orderStatus") or order.get("status")
            ) == "CANCELLED":
                cancel_local_ifood_order(
                    event_log.order_id,
                    "Cancelado pelo iFood: evento CAN recebido",
                )
            frappe.db.set_value(
                "iFood Event Log",
                event_log.name,
                {"status": "Processed", "error": None},
                update_modified=False,
            )
            processed += 1
        except Exception as exc:
            frappe.db.set_value(
                "iFood Event Log",
                event_log.name,
                {"status": "Failed", "error": str(exc)[:500]},
                update_modified=True,
            )
            failed += 1
    frappe.db.commit()
    return processed, failed


def _retry_failed_ifood_actions():
    pending_orders = frappe.get_all(
        "iFood Order",
        filters={
            "mapping_status": "Imported",
            "last_sync_status": "Failed",
            "pending_action": ["in", list(IFOOD_STATUS_ACTIONS)],
        },
        fields=["order_id", "pending_action", "last_synced_at"],
        order_by="last_synced_at asc",
        limit_page_length=50,
    )
    retried = 0
    for order in pending_orders:
        if order.last_synced_at:
            last_attempt = get_datetime(order.last_synced_at)
            if datetime.now() - last_attempt < timedelta(minutes=1):
                continue

        retry_ifood_order_action(order.order_id)
        retried += 1
    return retried


def poll_ifood_events():
    settings = _settings()
    if not settings.enabled or not settings.polling_enabled:
        return {"status": "disabled", "received": 0}

    headers = {}
    if settings.merchant_id:
        headers["x-polling-merchants"] = settings.merchant_id

    response = _request(settings, "GET", POLLING_PATH, headers=headers)
    if response.status_code == 204:
        processed, failed = _process_pending_events(settings)
        imported = import_ready_ifood_orders()
        retried = _retry_failed_ifood_actions()
        return {
            "status": "ok",
            "received": 0,
            "acknowledged": 0,
            "processed": processed,
            "failed": failed,
            "imported": imported["imported"],
            "retried": retried,
        }

    payload = response.json()
    events = payload if isinstance(payload, list) else (
        payload.get("events") if isinstance(payload, dict) else None
    )
    if not isinstance(events, list):
        frappe.throw(_("A resposta de polling do iFood deve ser uma lista de eventos."))

    persisted_events = [
        persisted
        for event in events
        if (persisted := _persist_event(event))
    ]
    event_ids = [event_id for event_id, _is_new in persisted_events]
    frappe.db.commit()
    _acknowledge_events(settings, event_ids)
    processed, failed = _process_pending_events(settings)
    imported = import_ready_ifood_orders()
    retried = _retry_failed_ifood_actions()
    return {
        "status": "ok",
        "received": sum(1 for _event_id, is_new in persisted_events if is_new),
        "acknowledged": len(event_ids),
        "processed": processed,
        "failed": failed,
        "imported": imported["imported"],
        "retried": retried,
    }


def poll_ifood_events_scheduled():
    try:
        return poll_ifood_events()
    except Exception:
        frappe.db.rollback()
        frappe.log_error(title="iFood polling failed", message=frappe.get_traceback())
        return {"status": "error"}


def format_price_list_label(pl_name: str | None) -> str:
    if not pl_name:
        return "Preço Padrão do Cardápio"
    cleaned = pl_name.strip()
    return PRICE_LIST_LABELS_PTBR.get(cleaned.lower(), cleaned)


def format_channel_label(raw_name: str | None) -> str:
    if not raw_name:
        return ""
    cleaned = raw_name.strip()
    lower = cleaned.lower()
    if lower == "ifood":
        return "iFood"
    if lower == "whatsapp":
        return "WhatsApp"
    if lower == "99food":
        return "99Food"
    return cleaned


def _ensure_customer_for_channel(channel_name: str) -> str:
    cleaned = (channel_name or "").strip()
    if not cleaned:
        frappe.throw(_("Informe o nome do canal."))

    existing = frappe.db.sql(
        """
        SELECT name FROM `tabCustomer`
        WHERE LOWER(name) = LOWER(%s) OR LOWER(customer_name) = LOWER(%s)
        LIMIT 1
        """,
        (cleaned, cleaned),
        as_dict=True,
    )
    if existing:
        return existing[0].name

    customer_group = (
        frappe.db.exists("Customer Group", "Commercial")
        or frappe.db.get_value("Customer Group", {"is_group": 0}, "name")
        or frappe.db.get_value("Customer Group", {}, "name")
        or "All Customer Groups"
    )
    territory = (
        frappe.db.exists("Territory", "All Territories")
        or frappe.db.get_value("Territory", {}, "name")
    )
    doc = frappe.get_doc(
        {
            "doctype": "Customer",
            "customer_name": cleaned,
            "customer_group": customer_group,
            "territory": territory,
        }
    )
    doc.insert(ignore_permissions=True)
    return doc.name


def _ensure_selling_price_list(pl_name: str) -> str:
    cleaned = (pl_name or "").strip()
    if not cleaned:
        return (
            frappe.db.exists("Price List", "Default Menu")
            or frappe.db.get_value("Price List", {"selling": 1, "enabled": 1}, "name")
            or "Standard Selling"
        )

    existing = frappe.db.sql(
        "SELECT name FROM `tabPrice List` WHERE LOWER(name) = LOWER(%s) LIMIT 1",
        (cleaned,),
        as_dict=True,
    )
    if existing:
        resolved = existing[0].name
        frappe.db.set_value(
            "Price List",
            resolved,
            {"selling": 1, "enabled": 1},
            update_modified=False,
        )
        return resolved

    currency = (
        frappe.db.get_single_value("Global Defaults", "default_currency")
        or "BRL"
    )
    doc = frappe.get_doc(
        {
            "doctype": "Price List",
            "price_list_name": cleaned,
            "selling": 1,
            "enabled": 1,
            "currency": currency,
        }
    )
    doc.insert(ignore_permissions=True)
    return doc.name


def _ensure_ifood_channel_ready(branch: str | None = None) -> dict:
    target_branch = _resolve_default_branch_name(branch)
    company = (
        (
            frappe.db.get_value("URY Restaurant", {"branch": target_branch}, "company")
            if target_branch
            else None
        )
        or frappe.db.get_value("POS Profile", {"disabled": 0}, "company")
        or frappe.db.get_value("Company", {}, "name")
        or ""
    )

    customer = (
        frappe.db.exists("Customer", {"name": "ifood"})
        or frappe.db.exists("Customer", {"customer_name": "iFood"})
        or _ensure_customer_for_channel("ifood")
    )
    mode_of_payment = _ensure_mode_of_payment("ifood", company)
    price_list = _ensure_selling_price_list("ifood")

    if target_branch and frappe.db.exists("Branch", target_branch):
        branch_doc = frappe.get_doc("Branch", target_branch)
        has_ifood_row = any(
            (r.customer or "").strip().lower() in ("ifood", customer.lower())
            for r in (branch_doc.custom_aggregator_settings or [])
        )
        if not has_ifood_row:
            branch_doc.append(
                "custom_aggregator_settings",
                {
                    "customer": customer,
                    "price_list": price_list,
                    "mode_of_payments": mode_of_payment,
                },
            )
            branch_doc.save(ignore_permissions=True)

    return {
        "branch": target_branch,
        "company": company,
        "customer": customer,
        "mode_of_payment": mode_of_payment,
        "price_list": price_list,
    }


def _clear_token_cache():
    frappe.cache().delete_value(TOKEN_CACHE_KEY)
    frappe.cache().delete_value(TOKEN_EXPIRY_CACHE_KEY)


def _discover_external_name_from_orders(external_code: str) -> str:
    code_str = str(external_code or "").strip()
    if not code_str:
        return ""
    for row in frappe.get_all(
        "iFood Order",
        fields=["payload"],
        order_by="creation desc",
        limit_page_length=50,
    ):
        try:
            payload = json.loads(row.payload or "{}")
        except Exception:
            continue
        for item in payload.get("items", []):
            if str(item.get("externalCode") or "").strip() == code_str:
                name = (item.get("name") or "").strip()
                if name:
                    return name
    return ""


def _collect_menu_items(branch: str | None) -> list[dict]:
    menu_rates: dict[str, float] = {}
    menu_item_codes: list[str] = []

    menu_filters = {"branch": branch} if branch else {}
    menu_names = frappe.get_all("URY Menu", filters=menu_filters, pluck="name") or frappe.get_all(
        "URY Menu", pluck="name"
    )
    for m_name in menu_names:
        m_doc = frappe.get_doc("URY Menu", m_name)
        for row in m_doc.items or []:
            if row.item and not cint(row.disabled):
                if row.item not in menu_rates:
                    menu_item_codes.append(row.item)
                menu_rates[row.item] = flt(row.rate or 0, 2)

    all_items = frappe.get_all(
        "Item",
        filters={"disabled": 0, "is_sales_item": 1},
        fields=["name", "item_name", "standard_rate", "item_group"],
        order_by="item_name asc",
        limit_page_length=500,
    )
    menu_order_index = {code: idx for idx, code in enumerate(menu_item_codes)}
    result = []
    for it in all_items:
        in_menu = it.name in menu_rates
        rate = menu_rates.get(it.name, flt(it.standard_rate or 0, 2))
        result.append(
            {
                "item_code": it.name,
                "item_name": (it.item_name or it.name).strip(),
                "rate": rate,
                "in_menu": in_menu,
                "_sort": (0 if in_menu else 1, menu_order_index.get(it.name, 9999), (it.item_name or it.name).lower()),
            }
        )
    result.sort(key=lambda r: r["_sort"])
    for r in result:
        r.pop("_sort", None)
    return result


@frappe.whitelist()
def get_ifood_panel_data(branch: str | None = None) -> dict:
    _require_manager_permission()

    target_branch = _resolve_default_branch_name(branch)
    settings = _settings()
    has_secret = bool(settings.get_password("client_secret", raise_exception=False))

    menu_items = _collect_menu_items(target_branch)
    items_by_code = {it["item_code"]: it for it in menu_items}
    items_by_norm_name = {
        it["item_name"].strip().lower(): it["item_code"] for it in menu_items
    }

    raw_mappings = frappe.get_all(
        "iFood Item Mapping",
        fields=["name", "external_code", "external_name", "item", "enabled", "modified"],
        order_by="modified desc",
        limit_page_length=500,
    )
    active_mapped_codes = set()
    mappings = []
    for m in raw_mappings:
        code = str(m.external_code or "").strip()
        is_enabled = bool(cint(m.enabled))
        if code and is_enabled:
            active_mapped_codes.add(code)
        linked = items_by_code.get(m.item) or {}
        item_name = linked.get("item_name") or (
            frappe.db.get_value("Item", m.item, "item_name") if m.item else ""
        ) or m.item
        mappings.append(
            {
                "name": m.name,
                "external_code": code,
                "external_name": (m.external_name or "").strip(),
                "item_code": m.item or "",
                "item_name": item_name or "",
                "item_rate": flt(linked.get("rate") or 0, 2),
                "enabled": is_enabled,
            }
        )

    raw_orders = frappe.get_all(
        "iFood Order",
        fields=[
            "name",
            "order_id",
            "display_id",
            "mapping_status",
            "external_status",
            "last_sync_status",
            "unmapped_codes",
            "last_sync_error",
            "pending_action",
            "order_created_at",
            "creation",
            "payload",
        ],
        order_by="creation desc",
        limit_page_length=50,
    )

    pending_by_code: dict[str, dict] = {}
    recent_orders = []
    pending_orders_count = 0
    ready_orders_count = 0
    failed_orders_count = 0
    imported_orders_count = 0

    for idx, ord_doc in enumerate(raw_orders):
        status = ord_doc.mapping_status or "Pending Mapping"
        if status == "Pending Mapping":
            pending_orders_count += 1
        elif status == "Ready to Import":
            ready_orders_count += 1
        elif status == "Failed":
            failed_orders_count += 1
        elif status == "Imported":
            imported_orders_count += 1

        try:
            payload = json.loads(ord_doc.payload or "{}")
        except Exception:
            payload = {}

        order_items = payload.get("items") or []
        display_label = str(ord_doc.display_id or ord_doc.order_id or ord_doc.name)

        if status in ("Pending Mapping", "Failed"):
            for item in order_items:
                ext_code = str(item.get("externalCode") or "").strip()
                if not ext_code or ext_code in active_mapped_codes:
                    continue
                ext_name = (item.get("name") or f"Item iFood {ext_code}").strip()
                unit_price = flt(item.get("unitPrice") or item.get("price") or 0, 2)
                entry = pending_by_code.get(ext_code)
                if not entry:
                    suggested = items_by_norm_name.get(ext_name.lower(), "")
                    entry = {
                        "external_code": ext_code,
                        "external_name": ext_name,
                        "unit_price": unit_price,
                        "orders_count": 0,
                        "order_display_ids": [],
                        "suggested_item_code": suggested,
                    }
                    pending_by_code[ext_code] = entry
                if display_label not in entry["order_display_ids"]:
                    entry["order_display_ids"].append(display_label)
                    entry["orders_count"] = len(entry["order_display_ids"])

        if idx < 15:
            invoice_name = (
                frappe.db.get_value(
                    "POS Invoice",
                    {"custom_aggregator_id": ord_doc.order_id},
                    "name",
                )
                if ord_doc.order_id
                else None
            )
            total_block = payload.get("total") or {}
            total_amount = flt(
                total_block.get("orderAmount")
                or sum(
                    flt(it.get("totalPrice") or (flt(it.get("unitPrice") or 0) * flt(it.get("quantity") or 1)))
                    for it in order_items
                ),
                2,
            )
            created_dt = ord_doc.order_created_at or ord_doc.creation
            created_display = ""
            if created_dt:
                try:
                    created_display = get_datetime(created_dt).strftime("%d/%m %H:%M")
                except Exception:
                    created_display = str(created_dt)

            recent_orders.append(
                {
                    "name": ord_doc.name,
                    "order_id": ord_doc.order_id or "",
                    "display_id": display_label,
                    "mapping_status": status,
                    "external_status": ord_doc.external_status or "",
                    "last_sync_status": ord_doc.last_sync_status or "",
                    "pending_action": ord_doc.pending_action or "",
                    "unmapped_codes": (ord_doc.unmapped_codes or "").strip(),
                    "last_sync_error": (ord_doc.last_sync_error or "").strip(),
                    "created_display": created_display,
                    "invoice_name": invoice_name or "",
                    "total_amount": total_amount,
                    "items_summary": [
                        {
                            "external_code": str(it.get("externalCode") or ""),
                            "name": (it.get("name") or "").strip(),
                            "qty": cint(it.get("quantity") or 1),
                            "unit_price": flt(it.get("unitPrice") or 0, 2),
                        }
                        for it in order_items
                    ],
                }
            )

    aggregators = []
    if target_branch and frappe.db.exists("Branch", target_branch):
        b_doc = frappe.get_doc("Branch", target_branch)
        for row in b_doc.custom_aggregator_settings or []:
            cust_id = row.customer or ""
            cust_name = (
                frappe.db.get_value("Customer", cust_id, "customer_name")
                if cust_id and frappe.db.exists("Customer", cust_id)
                else cust_id
            )
            pl = row.price_list or ""
            mop = row.mode_of_payments or ""
            aggregators.append(
                {
                    "row_name": row.name,
                    "channel_name": format_channel_label(cust_name or cust_id),
                    "customer": cust_id,
                    "price_list": pl,
                    "price_list_label": format_price_list_label(pl),
                    "mode_of_payment": mop,
                    "mode_of_payment_label": format_payment_mode_label(mop) or "-",
                }
            )

    selling_pls = frappe.get_all(
        "Price List",
        filters={"selling": 1, "enabled": 1},
        fields=["name"],
        order_by="name asc",
    )
    price_lists = [
        {"value": pl.name, "label": format_price_list_label(pl.name)}
        for pl in selling_pls
    ]

    enabled_mops = frappe.get_all(
        "Mode of Payment",
        filters={"enabled": 1},
        fields=["name"],
        order_by="name asc",
    )
    payment_modes = [
        {"value": mop.name, "label": format_payment_mode_label(mop.name)}
        for mop in enabled_mops
        if mop.name.lower() not in LEGACY_UNUSED_PAYMENT_MODES
    ]

    return {
        "branch": target_branch or "",
        "settings": {
            "enabled": bool(cint(settings.enabled)),
            "polling_enabled": bool(cint(settings.polling_enabled)),
            "api_base_url": (settings.api_base_url or DEFAULT_IFOOD_API_URL).strip(),
            "client_id": (settings.client_id or "").strip(),
            "merchant_id": (settings.merchant_id or "").strip(),
            "has_client_secret": has_secret,
        },
        "summary": {
            "pending_orders_count": pending_orders_count,
            "ready_orders_count": ready_orders_count,
            "failed_orders_count": failed_orders_count,
            "imported_orders_count": imported_orders_count,
            "pending_items_count": len(pending_by_code),
            "mapped_items_count": len(mappings),
        },
        "pending_items": list(pending_by_code.values()),
        "mappings": mappings,
        "recent_orders": recent_orders,
        "menu_items": menu_items,
        "aggregators": aggregators,
        "price_lists": price_lists,
        "payment_modes": payment_modes,
        "channel_presets": CHANNEL_QUICK_PRESETS,
    }


@frappe.whitelist(methods=["POST"])
def save_ifood_settings(
    enabled=0,
    polling_enabled=1,
    client_id: str = "",
    client_secret: str = "",
    merchant_id: str = "",
    api_base_url: str = DEFAULT_IFOOD_API_URL,
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    settings = _settings()
    cleaned_client_id = (client_id or "").strip()
    cleaned_secret = (client_secret or "").strip()
    cleaned_merchant_id = (merchant_id or "").strip()
    cleaned_url = ((api_base_url or DEFAULT_IFOOD_API_URL).strip()).rstrip("/") or DEFAULT_IFOOD_API_URL

    is_enabled = 1 if cint(enabled) else 0
    is_polling = 1 if cint(polling_enabled) else 0
    existing_secret = settings.get_password("client_secret", raise_exception=False)

    if is_enabled and (not cleaned_client_id or not (cleaned_secret or existing_secret)):
        frappe.throw(
            _("Preencha o Client ID e o Client Secret antes de ativar o recebimento automático do iFood.")
        )

    settings.enabled = is_enabled
    settings.polling_enabled = is_polling
    settings.api_base_url = cleaned_url
    settings.client_id = cleaned_client_id
    settings.merchant_id = cleaned_merchant_id
    if cleaned_secret:
        settings.client_secret = cleaned_secret

    settings.save(ignore_permissions=True)
    _clear_token_cache()
    _ensure_ifood_channel_ready(branch)
    frappe.db.commit()
    return get_ifood_panel_data(branch)


@frappe.whitelist(methods=["POST"])
def test_ifood_connection(
    client_id: str = "",
    client_secret: str = "",
    merchant_id: str = "",
    api_base_url: str = "",
) -> dict:
    _require_manager_permission()

    settings = _settings()
    eff_client_id = (client_id or "").strip() or (settings.client_id or "").strip()
    eff_secret = (client_secret or "").strip() or (
        settings.get_password("client_secret", raise_exception=False) or ""
    ).strip()
    eff_base_url = (
        (api_base_url or "").strip()
        or (settings.api_base_url or DEFAULT_IFOOD_API_URL).strip()
    ).rstrip("/")
    eff_merchant_id = (merchant_id or "").strip() or (settings.merchant_id or "").strip()

    if not eff_client_id or not eff_secret:
        return {
            "ok": False,
            "message": "Informe o Client ID e o Client Secret antes de testar a conexão.",
        }

    probe_settings = SimpleNamespace(api_base_url=eff_base_url)
    try:
        response = requests.post(
            _api_url(probe_settings, TOKEN_PATH),
            data={
                "grantType": "client_credentials",
                "clientId": eff_client_id,
                "clientSecret": eff_secret,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=REQUEST_TIMEOUT,
        )
    except requests.Timeout:
        return {
            "ok": False,
            "message": "Tempo esgotado ao conectar na API do iFood. Verifique a conexão com a internet.",
        }
    except requests.RequestException as exc:
        return {
            "ok": False,
            "message": f"Não foi possível conectar ao servidor do iFood: {str(exc)[:180]}",
        }

    if not response.ok:
        if response.status_code in (400, 401, 403):
            return {
                "ok": False,
                "status_code": response.status_code,
                "message": (
                    f"Autenticação recusada pelo iFood (código {response.status_code}). "
                    "Confira se o Client ID e o Client Secret pertencem a um aplicativo ativo no Portal iFood Developer."
                ),
            }
        return {
            "ok": False,
            "status_code": response.status_code,
            "message": f"O iFood retornou erro HTTP {response.status_code} ao validar as credenciais.",
        }

    try:
        token_data = response.json()
    except Exception:
        return {
            "ok": False,
            "message": "Resposta inesperada da API do iFood ao gerar o token OAuth.",
        }

    access_token = token_data.get("accessToken") or token_data.get("access_token")
    expires_in = cint(token_data.get("expiresIn") or token_data.get("expires_in") or 3600)
    if not access_token:
        return {
            "ok": False,
            "message": "A autenticação do iFood não retornou um token de acesso válido.",
        }

    # Cache token if testing saved credentials
    if (
        eff_client_id == (settings.client_id or "").strip()
        and not (client_secret or "").strip()
    ):
        expiry = datetime.now(timezone.utc) + timedelta(seconds=max(expires_in, 60))
        frappe.cache().set_value(
            TOKEN_CACHE_KEY, access_token, expires_in_sec=max(expires_in - 60, 1)
        )
        frappe.cache().set_value(
            TOKEN_EXPIRY_CACHE_KEY, expiry.isoformat(), expires_in_sec=max(expires_in - 60, 1)
        )

    merchant_note = ""
    if eff_merchant_id:
        try:
            m_resp = requests.get(
                _api_url(
                    probe_settings,
                    f"/merchant/v1.0/merchants/{quote(eff_merchant_id, safe='')}",
                ),
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=REQUEST_TIMEOUT,
            )
            if m_resp.ok:
                m_json = m_resp.json() or {}
                m_name = m_json.get("name") or m_json.get("corporateName") or eff_merchant_id
                merchant_note = f" Loja identificada: {m_name}."
            elif m_resp.status_code == 404:
                return {
                    "ok": False,
                    "status_code": 404,
                    "message": (
                        "Token OAuth válido, porém o Merchant ID informado não foi encontrado (404). "
                        "Confira o ID da loja no Portal iFood."
                    ),
                }
        except requests.RequestException:
            pass

    return {
        "ok": True,
        "expires_in": expires_in,
        "message": f"Conexão OAuth validada com sucesso junto ao iFood!{merchant_note}",
    }


def _upsert_single_mapping(
    external_code: str,
    item_code: str,
    external_name: str = "",
    enabled=1,
) -> str:
    cleaned_code = str(external_code or "").strip()
    cleaned_item = str(item_code or "").strip()
    if not cleaned_code:
        frappe.throw(_("Informe o código externo do item no iFood."))
    if not cleaned_item or not frappe.db.exists("Item", cleaned_item):
        frappe.throw(_("Selecione um produto válido do cardápio para vincular."))

    resolved_ext_name = (
        (external_name or "").strip()
        or _discover_external_name_from_orders(cleaned_code)
        or (frappe.db.get_value("Item", cleaned_item, "item_name") or cleaned_item)
    )
    is_enabled = 1 if cint(enabled) else 0

    existing_name = frappe.db.exists("iFood Item Mapping", {"external_code": cleaned_code})
    if existing_name:
        doc = frappe.get_doc("iFood Item Mapping", existing_name)
        doc.item = cleaned_item
        doc.external_name = resolved_ext_name
        doc.enabled = is_enabled
        doc.save(ignore_permissions=True)
        return doc.name

    doc = frappe.get_doc(
        {
            "doctype": "iFood Item Mapping",
            "external_code": cleaned_code,
            "external_name": resolved_ext_name,
            "item": cleaned_item,
            "enabled": is_enabled,
        }
    )
    doc.insert(ignore_permissions=True)
    return doc.name


@frappe.whitelist(methods=["POST"])
def save_ifood_item_mapping(
    external_code: str,
    item_code: str,
    external_name: str = "",
    enabled=1,
    auto_import=1,
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    _upsert_single_mapping(
        external_code=external_code,
        item_code=item_code,
        external_name=external_name,
        enabled=enabled,
    )
    _ensure_ifood_channel_ready(branch)
    refresh_ifood_order_mappings()

    import_result = {"imported": 0, "failed": 0}
    if cint(auto_import):
        import_result = import_ready_ifood_orders()

    frappe.db.commit()
    return {
        "import_result": import_result,
        "panel": get_ifood_panel_data(branch),
    }


@frappe.whitelist(methods=["POST"])
def save_ifood_item_mappings_batch(
    mappings,
    auto_import=1,
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    if isinstance(mappings, str):
        mappings = frappe.parse_json(mappings)

    if not mappings or not isinstance(mappings, list):
        frappe.throw(_("Selecione ao menos um item pendente para vincular."))

    saved_count = 0
    for row in mappings:
        if not isinstance(row, dict):
            continue
        ext_code = str(row.get("external_code") or "").strip()
        it_code = str(row.get("item_code") or "").strip()
        if not ext_code or not it_code:
            continue
        _upsert_single_mapping(
            external_code=ext_code,
            item_code=it_code,
            external_name=str(row.get("external_name") or ""),
            enabled=row.get("enabled", 1),
        )
        saved_count += 1

    if saved_count == 0:
        frappe.throw(_("Escolha o produto correspondente do cardápio antes de vincular."))

    _ensure_ifood_channel_ready(branch)
    refresh_ifood_order_mappings()

    import_result = {"imported": 0, "failed": 0}
    if cint(auto_import):
        import_result = import_ready_ifood_orders()

    frappe.db.commit()
    return {
        "saved_count": saved_count,
        "import_result": import_result,
        "panel": get_ifood_panel_data(branch),
    }


@frappe.whitelist(methods=["POST"])
def delete_ifood_item_mapping(
    external_code: str,
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    cleaned_code = str(external_code or "").strip()
    existing_name = frappe.db.exists("iFood Item Mapping", {"external_code": cleaned_code})
    if existing_name:
        frappe.delete_doc("iFood Item Mapping", existing_name, ignore_permissions=True)
        refresh_ifood_order_mappings()
        frappe.db.commit()

    return get_ifood_panel_data(branch)


@frappe.whitelist(methods=["POST"])
def sync_ifood_orders_now(branch: str | None = None) -> dict:
    _require_manager_permission()

    _ensure_ifood_channel_ready(branch)
    refresh_ifood_order_mappings()

    settings = _settings()
    poll_error = ""
    received = 0
    imported_total = 0
    failed_total = 0
    retried_total = 0

    has_creds = bool(
        (settings.client_id or "").strip()
        and settings.get_password("client_secret", raise_exception=False)
    )
    if cint(settings.enabled) and cint(settings.polling_enabled) and has_creds:
        try:
            poll_res = poll_ifood_events()
            received = cint(poll_res.get("received") or 0)
            imported_total += cint(poll_res.get("imported") or 0)
            failed_total += cint(poll_res.get("failed") or 0)
            retried_total += cint(poll_res.get("retried") or 0)
        except Exception as exc:
            frappe.db.rollback()
            poll_error = str(exc)[:240]
            refreshed_import = import_ready_ifood_orders()
            imported_total += cint(refreshed_import.get("imported") or 0)
            failed_total += cint(refreshed_import.get("failed") or 0)
            retried_total += _retry_failed_ifood_actions()
    else:
        local_import = import_ready_ifood_orders()
        imported_total += cint(local_import.get("imported") or 0)
        failed_total += cint(local_import.get("failed") or 0)
        if cint(settings.enabled) and has_creds:
            retried_total += _retry_failed_ifood_actions()

    frappe.db.commit()
    return {
        "received": received,
        "imported": imported_total,
        "failed": failed_total,
        "retried": retried_total,
        "poll_error": poll_error,
        "panel": get_ifood_panel_data(branch),
    }


@frappe.whitelist(methods=["POST"])
def save_branch_aggregator(
    channel_name: str,
    price_list: str = "",
    mode_of_payment: str = "",
    row_name: str = "",
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    target_branch = _resolve_default_branch_name(branch)
    if not target_branch or not frappe.db.exists("Branch", target_branch):
        frappe.throw(_("Nenhuma unidade encontrada para configurar o canal."))

    cleaned_channel = (channel_name or "").strip()
    if not cleaned_channel:
        frappe.throw(_("Informe o nome do canal de venda."))

    company = (
        frappe.db.get_value("URY Restaurant", {"branch": target_branch}, "company")
        or frappe.db.get_value("Company", {}, "name")
        or ""
    )

    customer = _ensure_customer_for_channel(cleaned_channel)
    resolved_pl = _ensure_selling_price_list(price_list or cleaned_channel)
    resolved_mop = _ensure_mode_of_payment(mode_of_payment or cleaned_channel, company)

    branch_doc = frappe.get_doc("Branch", target_branch)
    rows = list(branch_doc.custom_aggregator_settings or [])

    matched = False
    for r in rows:
        if (row_name and r.name == row_name) or (
            not row_name and (r.customer or "").strip().lower() == customer.lower()
        ):
            r.customer = customer
            r.price_list = resolved_pl
            r.mode_of_payments = resolved_mop
            matched = True
            break

    if not matched:
        branch_doc.append(
            "custom_aggregator_settings",
            {
                "customer": customer,
                "price_list": resolved_pl,
                "mode_of_payments": resolved_mop,
            },
        )

    branch_doc.save(ignore_permissions=True)
    frappe.db.commit()
    return get_ifood_panel_data(target_branch)


@frappe.whitelist(methods=["POST"])
def delete_branch_aggregator(
    row_name: str = "",
    customer: str = "",
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    target_branch = _resolve_default_branch_name(branch)
    if not target_branch or not frappe.db.exists("Branch", target_branch):
        frappe.throw(_("Nenhuma unidade encontrada."))

    branch_doc = frappe.get_doc("Branch", target_branch)
    kept = []
    for r in branch_doc.custom_aggregator_settings or []:
        if row_name and r.name == row_name:
            continue
        if not row_name and customer and (r.customer or "").strip().lower() == customer.strip().lower():
            continue
        kept.append(r)

    branch_doc.set("custom_aggregator_settings", kept)
    branch_doc.save(ignore_permissions=True)
    frappe.db.commit()
    return get_ifood_panel_data(target_branch)
