import json
import frappe
from frappe import _
from frappe.utils import get_datetime
from ury.ury_pos.api import getBranch

VALID_KDS_KOT_TYPES = [
    "New Order",
    "Order Modified",
    "Duplicate",
    "Cancelled",
    "Partially cancelled",
]

KDS_CANCEL_CONFIRM_ROLES = {
    "URY Manager",
    "URY Admin",
    "URY Captain",
    "System Manager",
}


# Function to set order status in a KOT document
@frappe.whitelist(methods=["POST"])
def serve_kot(name, time=None):
    if frappe.request and frappe.request.method != "POST":
        frappe.throw(_("POST requests only"), frappe.PermissionError)

    kot_doc = frappe.get_doc("URY KOT", name)
    if not frappe.has_permission("URY KOT", "write", doc=kot_doc):
        frappe.throw(_("Not permitted to serve this KOT"), frappe.PermissionError)

    current_time = get_datetime()
    creation_time = kot_doc.creation

    production_time = current_time - creation_time
    production_time_minutes = production_time.total_seconds() / 60

    server_time_str = current_time.strftime("%H:%M:%S")

    frappe.db.set_value("URY KOT", name, "start_time_serv", server_time_str)
    frappe.db.set_value("URY KOT", name, "production_time", production_time_minutes)
    frappe.db.set_value("URY KOT", name, "order_status", "Served")

    if kot_doc.invoice:
        aggregator_id = frappe.db.get_value(
            "POS Invoice", kot_doc.invoice, "custom_aggregator_id"
        )
        if aggregator_id:
            from ury.ury.api.ifood import mark_ifood_order_ready

            ifood_sync = mark_ifood_order_ready(aggregator_id)
            return {"status": "Served", "ifood": ifood_sync}


def _build_ifood_sync_state(order):
    if not order:
        return {}

    try:
        payload = json.loads(order.get("payload") or "{}")
    except (TypeError, ValueError):
        payload = {}
    delivery = payload.get("delivery") or {}
    delivered_by = str(delivery.get("deliveredBy") or "").upper()
    pending_action = order.get("pending_action") or ""

    action = ""
    if pending_action:
        action = "dispatch" if pending_action == "Dispatch" else "retry"
    elif delivered_by == "MERCHANT" and order.get("external_status") == "READY_TO_PICKUP":
        action = "dispatch"

    return {
        "ifood_sync_action": action,
        "ifood_sync_error": order.get("last_sync_error") or "",
    }


def _ifood_sync_state_for_kot(kot_doc):
    if not kot_doc.invoice:
        return {}
    aggregator_id = frappe.db.get_value(
        "POS Invoice", kot_doc.invoice, "custom_aggregator_id"
    )
    if not aggregator_id:
        return {}

    order = frappe.db.get_value(
        "iFood Order",
        {"order_id": aggregator_id},
        ["external_status", "pending_action", "last_sync_error", "payload"],
        as_dict=True,
    )
    return _build_ifood_sync_state(order)


@frappe.whitelist(methods=["POST"])
def sync_ifood_kot(name):
    if frappe.request and frappe.request.method != "POST":
        frappe.throw(_("POST requests only"), frappe.PermissionError)

    kot_doc = frappe.get_doc("URY KOT", name)
    if not frappe.has_permission("URY KOT", "write", doc=kot_doc):
        frappe.throw(_("Not permitted to update this KOT"), frappe.PermissionError)
    if kot_doc.order_status != "Served":
        frappe.throw(_("Only served KOTs can send delivery status to iFood."))

    branch = getBranch()
    if branch and kot_doc.branch != branch:
        frappe.throw(
            _("You do not have permission to update KOTs from other branches."),
            frappe.PermissionError,
        )

    aggregator_id = frappe.db.get_value(
        "POS Invoice", kot_doc.invoice, "custom_aggregator_id"
    )
    if not aggregator_id:
        frappe.throw(_("This KOT is not linked to an iFood order."))

    from ury.ury.api.ifood import (
        dispatch_ifood_order,
        retry_ifood_order_action,
    )

    pending_action = frappe.db.get_value(
        "iFood Order", {"order_id": aggregator_id}, "pending_action"
    )
    if pending_action:
        result = retry_ifood_order_action(aggregator_id)
    else:
        result = dispatch_ifood_order(aggregator_id)
    return {"status": "Served", "ifood": result}


# Function to mark a cancelled KOT as acknowledged/verified on the KDS.
# Kitchen staff (URY Captain) assigned to the KOT's branch and managers can
# confirm operational awareness so cancelled tickets do not stay stuck on screen.
@frappe.whitelist()
def confirm_cancel_kot(name):
    user_roles = set(frappe.get_roles())
    if (
        not KDS_CANCEL_CONFIRM_ROLES.intersection(user_roles)
        and frappe.session.user != "Administrator"
    ):
        frappe.throw(
            _("Only kitchen staff or a manager can confirm a cancelled KOT."),
            frappe.PermissionError,
        )

    try:
        kot_doc = frappe.get_doc("URY KOT", name)
    except frappe.DoesNotExistError:
        frappe.throw(_("URY KOT {0} not found.").format(name), frappe.DoesNotExistError)

    if not frappe.has_permission("URY KOT", "write", doc=kot_doc):
        frappe.throw(
            _("You do not have permission to modify this KOT."),
            frappe.PermissionError,
        )

    kot_type = getattr(kot_doc, "type", None)
    if isinstance(kot_type, str) and kot_type not in ("Cancelled", "Partially cancelled"):
        frappe.throw(_("Only cancelled KOTs can be confirmed as cancelled."))

    is_system_admin = (
        frappe.session.user == "Administrator" or "System Manager" in user_roles
    )
    try:
        session_branch = getBranch()
    except Exception:
        if is_system_admin:
            session_branch = None
        else:
            raise

    if not is_system_admin and not session_branch:
        frappe.throw(
            _("You do not have permission to modify KOTs without an assigned branch."),
            frappe.PermissionError,
        )

    if session_branch and kot_doc.branch != session_branch:
        frappe.throw(
            _("You do not have permission to modify KOTs from other branches."),
            frappe.PermissionError,
        )

    frappe.db.set_value("URY KOT", name, "verified", 1)
    frappe.db.set_value("URY KOT", name, "verified_by", frappe.session.user)


@frappe.whitelist(allow_guest=True)
def get_site_name():
    return {
        "site_name": frappe.local.site,
        "socketio_port": frappe.conf.get("socketio_port"),
    }


def build_dashboard_summary(kot_list):
    summary = {}

    for kot in kot_list:
        production = kot.get("production")

        if not production:
            continue

        if production not in summary:
            summary[production] = {
                "name": production,
                "active_orders": 0,
                "pending_orders": 0,
                "ready_orders": 0,
                "orders": [],
            }

        summary[production]["active_orders"] += 1

        if kot.get("order_status") == "Served":
            summary[production]["ready_orders"] += 1
        else:
            summary[production]["pending_orders"] += 1

        summary[production]["orders"].append(kot)

    return list(summary.values())


def _get_pos_profile_kds_settings(branch):
    settings = (
        frappe.db.get_value(
            "POS Profile",
            {"branch": branch},
            [
                "custom_kot_warning_time",
                "custom_reset_order_number_daily",
                "custom_kot_alert",
            ],
            as_dict=True,
        )
        or {}
    )
    return {
        "kot_alert_time": settings.get("custom_kot_warning_time"),
        "daily_order_number": settings.get("custom_reset_order_number_daily"),
        "audio_alert": settings.get("custom_kot_alert"),
    }


def _load_production_order_type_filters(production_names):
    if not production_names:
        return {}

    prod_units = frappe.get_all(
        "URY Production Unit",
        filters={"name": ["in", production_names]},
        fields=["name", "enable_order_type_wise_display_on_mosaic"],
        limit_page_length=0,
    )
    mosaic_units = [
        unit["name"]
        for unit in prod_units
        if unit.get("enable_order_type_wise_display_on_mosaic")
    ]

    order_types_by_unit = {unit_name: [] for unit_name in mosaic_units}
    if mosaic_units:
        order_type_rows = frappe.get_all(
            "KDS Order Type",
            filters={
                "parent": ["in", mosaic_units],
                "parenttype": "URY Production Unit",
            },
            fields=["parent", "order_type"],
            limit_page_length=0,
        )
        for row in order_type_rows:
            order_types_by_unit.setdefault(row["parent"], []).append(row["order_type"])

    filters_by_unit = {}
    for unit in prod_units:
        unit_name = unit["name"]
        filters_by_unit[unit_name] = (
            order_types_by_unit.get(unit_name, [])
            if unit.get("enable_order_type_wise_display_on_mosaic")
            else None
        )
    return filters_by_unit


def _fetch_branch_kots(branch, order_status, include_ifood_sync=False):
    three_hours_ago = frappe.utils.add_to_date(frappe.utils.now(), hours=-3)
    profile_settings = _get_pos_profile_kds_settings(branch)

    kot_rows = frappe.get_list(
        "URY KOT",
        fields=["*"],
        filters={
            "order_status": order_status,
            "branch": branch,
            "type": ["in", VALID_KDS_KOT_TYPES],
            "docstatus": 1,
            "verified": 0,
            "creation": (">=", three_hours_ago),
        },
        order_by="creation desc",
        limit_page_length=0,
    )

    if not kot_rows:
        return [], profile_settings

    production_names = sorted(
        {row.get("production") for row in kot_rows if row.get("production")}
    )
    production_filters = _load_production_order_type_filters(production_names)

    invoice_names = sorted(
        {row.get("invoice") for row in kot_rows if row.get("invoice")}
    )
    invoices_by_name = {}
    if invoice_names:
        invoice_rows = frappe.get_all(
            "POS Invoice",
            filters={"name": ["in", invoice_names]},
            fields=[
                "name",
                "order_type",
                "custom_aggregator_id",
                "custom_ury_order_number",
                "customer_name",
            ],
            limit_page_length=0,
        )
        invoices_by_name = {inv["name"]: inv for inv in invoice_rows}

    kept_rows = []
    for row in kot_rows:
        production = row.get("production")
        if production:
            allowed_order_types = production_filters.get(production)
            if allowed_order_types is not None:
                inv = invoices_by_name.get(row.get("invoice")) or {}
                if inv.get("order_type") not in allowed_order_types:
                    continue
        kept_rows.append(row)

    if not kept_rows:
        return [], profile_settings

    kept_names = [row["name"] for row in kept_rows]
    items_by_kot = {}
    item_rows = frappe.get_all(
        "URY KOT Items",
        filters={"parent": ["in", kept_names], "parenttype": "URY KOT"},
        fields=["*"],
        order_by="idx asc",
        limit_page_length=0,
    )
    for item in item_rows:
        items_by_kot.setdefault(item["parent"], []).append(dict(item))

    ifood_by_order_id = {}
    if include_ifood_sync:
        aggregator_ids = sorted(
            {
                (
                    (invoices_by_name.get(row.get("invoice")) or {}).get(
                        "custom_aggregator_id"
                    )
                    or row.get("aggregator_id")
                )
                for row in kept_rows
                if (
                    (invoices_by_name.get(row.get("invoice")) or {}).get(
                        "custom_aggregator_id"
                    )
                    or row.get("aggregator_id")
                )
            }
        )
        if aggregator_ids:
            ifood_rows = frappe.get_all(
                "iFood Order",
                filters={"order_id": ["in", aggregator_ids]},
                fields=[
                    "order_id",
                    "external_status",
                    "pending_action",
                    "last_sync_error",
                    "payload",
                ],
                limit_page_length=0,
            )
            ifood_by_order_id = {order["order_id"]: order for order in ifood_rows}

    assembled = []
    for row in kept_rows:
        kot_dict = dict(row)
        kot_dict["doctype"] = "URY KOT"
        kot_dict["kot_items"] = items_by_kot.get(row["name"], [])

        inv = invoices_by_name.get(row.get("invoice")) or {}
        if not kot_dict.get("order_type") and inv.get("order_type"):
            kot_dict["order_type"] = inv["order_type"]
        if not kot_dict.get("custom_ury_order_number"):
            order_no = inv.get("custom_ury_order_number") or kot_dict.get("order_no")
            if order_no:
                kot_dict["custom_ury_order_number"] = order_no
        if not kot_dict.get("customer_name") and inv.get("customer_name"):
            kot_dict["customer_name"] = inv["customer_name"]

        if include_ifood_sync:
            agg_id = inv.get("custom_aggregator_id") or kot_dict.get("aggregator_id")
            kot_dict.update(
                _build_ifood_sync_state(
                    ifood_by_order_id.get(agg_id) if agg_id else None
                )
            )

        assembled.append(kot_dict)

    return json.loads(frappe.as_json(assembled)), profile_settings


@frappe.whitelist()
def kot_list():
    branch = getBranch()
    kots, settings = _fetch_branch_kots(
        branch, order_status="Ready For Prepare", include_ifood_sync=False
    )
    dashboard = build_dashboard_summary(kots)
    return {
        "KOT": kots,
        "Dashboard": dashboard,
        "Branch": branch,
        "kot_alert_time": settings["kot_alert_time"],
        "audio_alert": settings["audio_alert"],
        "daily_order_number": settings["daily_order_number"],
    }


@frappe.whitelist()
def served_kot_list():
    branch = getBranch()
    kots, settings = _fetch_branch_kots(
        branch, order_status="Served", include_ifood_sync=True
    )
    return {
        "KOT": kots,
        "Branch": branch,
        "kot_alert_time": settings["kot_alert_time"],
        "audio_alert": settings["audio_alert"],
        "daily_order_number": settings["daily_order_number"],
    }
