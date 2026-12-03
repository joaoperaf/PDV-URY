import os
import re
from datetime import datetime

import frappe
from frappe import _
from frappe.utils import cint, flt, validate_email_address
from frappe.utils.password import update_password

from ury.ury.api.menu_sync import sync_public_menu_json

MANAGER_ROLES = {"Administrator", "System Manager", "URY Admin", "URY Manager"}

TEAM_PROFILES = {
    "owner_manager": {
        "key": "owner_manager",
        "label": "Dono / Gerente",
        "description": "Acesso completo ao Painel Gerencial, Relatórios, Caixa e Cozinha.",
        "roles": ["URY Manager", "URY Cashier", "URY Captain"],
        "pos_billing": True,
    },
    "cashier": {
        "key": "cashier",
        "label": "Caixa / Atendente",
        "description": "Abre e fecha turno, lança vendas, gerencia entregas e recebe pagamentos no PDV.",
        "roles": ["URY Cashier", "URY Captain"],
        "pos_billing": True,
    },
    "kitchen": {
        "key": "kitchen",
        "label": "Cozinha",
        "description": "Acessa diretamente a fila ao vivo da Cozinha (KDS) para preparar e despachar pedidos.",
        "roles": ["URY Captain"],
        "pos_billing": False,
    },
}

PAYMENT_LABELS_PTBR = {
    "cash": "Dinheiro",
    "dinheiro": "Dinheiro",
    "pix": "PIX",
    "credit card": "Cartão de Crédito",
    "cartão de crédito": "Cartão de Crédito",
    "cartao de credito": "Cartão de Crédito",
    "debit card": "Cartão de Débito",
    "cartão de débito": "Cartão de Débito",
    "cartao de debito": "Cartão de Débito",
    "wire transfer": "Transferência / PIX",
    "ifood": "iFood (Online)",
}

LEGACY_UNUSED_PAYMENT_MODES = {"cheque", "bank draft"}

QUICK_PAYMENT_PRESETS = [
    "PIX",
    "Dinheiro",
    "Cartão de Crédito",
    "Cartão de Débito",
]

BACKUP_DIR_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})$")


def _has_column(doctype: str, fieldname: str) -> bool:
    try:
        return bool(frappe.db.has_column(doctype, fieldname))
    except Exception:
        return False


def _require_manager_permission():
    if frappe.session.user == "Guest":
        frappe.throw(_("Autenticação necessária."), frappe.PermissionError)
    user_roles = set(frappe.get_roles(frappe.session.user))
    if frappe.session.user != "Administrator" and not (user_roles & MANAGER_ROLES):
        frappe.throw(
            _("Apenas o Dono ou Gerente pode alterar estas configurações."),
            frappe.PermissionError,
        )


def _format_bytes_ptbr(num_bytes: int) -> str:
    if num_bytes <= 0:
        return "0 KB"
    if num_bytes < 1024 * 1024:
        kb = max(1, round(num_bytes / 1024))
        return f"{kb} KB"
    mb = num_bytes / (1024 * 1024)
    if mb < 1024:
        return f"{mb:.1f}".replace(".", ",") + " MB"
    gb = mb / 1024
    return f"{gb:.2f}".replace(".", ",") + " GB"


def format_payment_mode_label(mode_name: str | None) -> str:
    if not mode_name:
        return ""
    cleaned = mode_name.strip()
    return PAYMENT_LABELS_PTBR.get(cleaned.lower(), cleaned)


def classify_user_profile(roles: list[str] | set[str], user_name: str = "") -> str:
    role_set = set(roles or [])
    if (
        user_name == "Administrator"
        or "Administrator" in role_set
        or "System Manager" in role_set
        or "URY Manager" in role_set
        or "URY Admin" in role_set
    ):
        return "owner_manager"
    if "URY Cashier" in role_set:
        return "cashier"
    if "URY Captain" in role_set:
        return "kitchen"
    return "cashier"


def _resolve_backup_root() -> str | None:
    candidates = [
        os.environ.get("URY_BACKUP_ROOT", "").strip(),
        "/backups",
        "/mnt/hd/Backups/pdv-ury",
    ]
    for path in candidates:
        if path and os.path.isdir(path):
            return path
    return None


@frappe.whitelist()
def get_backup_status() -> dict:
    _require_manager_permission()
    root = _resolve_backup_root()
    destination = "/mnt/hd/Backups/pdv-ury/"
    schedule_hint = "Automático a cada 4 horas (mantém as últimas 30 cópias)"

    if not root:
        return {
            "configured": False,
            "has_backup": False,
            "backup_count": 0,
            "latest_folder": None,
            "latest_timestamp": None,
            "latest_display": "Nenhum backup localizado",
            "latest_size_bytes": 0,
            "latest_size_human": "0 KB",
            "destination_path": destination,
            "schedule_hint": schedule_hint,
        }

    snapshots = []
    try:
        entries = os.listdir(root)
    except OSError:
        entries = []

    for entry in entries:
        match = BACKUP_DIR_RE.match(entry)
        if not match:
            continue
        full_dir = os.path.join(root, entry)
        if not os.path.isdir(full_dir):
            continue
        try:
            files = os.listdir(full_dir)
        except OSError:
            continue
        has_db_dump = any(f.endswith(".sql.gz") or f.endswith(".sql") for f in files)
        if not has_db_dump:
            continue
        total_bytes = 0
        for fname in files:
            fpath = os.path.join(full_dir, fname)
            if os.path.isfile(fpath):
                try:
                    total_bytes += os.path.getsize(fpath)
                except OSError:
                    pass
        dt = datetime(
            int(match.group(1)),
            int(match.group(2)),
            int(match.group(3)),
            int(match.group(4)),
            int(match.group(5)),
            int(match.group(6)),
        )
        snapshots.append(
            {
                "folder": entry,
                "dt": dt,
                "size_bytes": total_bytes,
            }
        )

    snapshots.sort(key=lambda s: s["dt"], reverse=True)
    if not snapshots:
        return {
            "configured": True,
            "has_backup": False,
            "backup_count": 0,
            "latest_folder": None,
            "latest_timestamp": None,
            "latest_display": "Aguardando primeira execução automática",
            "latest_size_bytes": 0,
            "latest_size_human": "0 KB",
            "destination_path": destination,
            "schedule_hint": schedule_hint,
        }

    latest = snapshots[0]
    latest_dt: datetime = latest["dt"]
    return {
        "configured": True,
        "has_backup": True,
        "backup_count": len(snapshots),
        "latest_folder": latest["folder"],
        "latest_timestamp": latest_dt.strftime("%Y-%m-%d %H:%M:%S"),
        "latest_display": latest_dt.strftime("%d/%m/%Y às %H:%M"),
        "latest_size_bytes": latest["size_bytes"],
        "latest_size_human": _format_bytes_ptbr(latest["size_bytes"]),
        "destination_path": destination,
        "schedule_hint": schedule_hint,
    }


def _resolve_default_branch_name(branch: str | None = None) -> str | None:
    if branch and branch not in ("all", "All Branches"):
        if frappe.db.exists("Branch", branch):
            return branch
    rest_branch = frappe.db.get_value("URY Restaurant", {}, "branch")
    if rest_branch and frappe.db.exists("Branch", rest_branch):
        return rest_branch
    return frappe.db.get_value("Branch", {}, "name")


def _ensure_branch_infrastructure(branch_name: str, company: str | None = None) -> dict:
    if not company:
        company = (
            frappe.db.get_value("URY Restaurant", {"branch": branch_name}, "company")
            or frappe.db.get_value("Company", {}, "name")
        )

    # 1. Ensure default internal URY Room exists (hidden from UI, needed by legacy hooks)
    default_room = frappe.db.get_value(
        "URY Restaurant", {"branch": branch_name}, "default_room"
    ) or frappe.db.get_value("URY Room", {"branch": branch_name}, "name")

    if not default_room:
        candidate_name = "Atendimento Principal"
        if not frappe.db.exists("URY Room", candidate_name):
            room_doc = frappe.get_doc(
                {
                    "doctype": "URY Room",
                    "name": candidate_name,
                    "room_name": candidate_name,
                    "branch": branch_name,
                }
            )
            room_doc.insert(ignore_permissions=True)
        default_room = candidate_name

    # 2. Ensure URY Production Unit exists for single-screen KDS (CFG-04)
    pos_profile = frappe.db.get_value("POS Profile", {"branch": branch_name}, "name")
    existing_prod = frappe.db.get_value(
        "URY Production Unit", {"branch": branch_name}, "name"
    )
    if not existing_prod and pos_profile and company:
        warehouse = frappe.db.get_value("POS Profile", pos_profile, "warehouse") or frappe.db.get_value(
            "Warehouse", {"company": company, "is_group": 0}, "name"
        )
        item_group = (
            frappe.db.get_value("Item Group", {"is_group": 0}, "name")
            or "All Item Groups"
        )
        prod_name = f"Kitchen - {branch_name}"
        if warehouse and not frappe.db.exists("URY Production Unit", prod_name):
            try:
                prod_doc = frappe.get_doc(
                    {
                        "doctype": "URY Production Unit",
                        "production": prod_name,
                        "pos_profile": pos_profile,
                        "branch": branch_name,
                        "warehouse": warehouse,
                        "item_groups": [{"item_group": item_group}],
                    }
                )
                prod_doc.insert(ignore_permissions=True)
            except Exception:
                pass

    return {"default_room": default_room, "company": company, "pos_profile": pos_profile}


def _read_restaurant_for_branch(branch_name: str) -> dict:
    fields = ["name", "company", "branch", "active_menu"]
    for extra in (
        "store_display_name",
        "whatsapp_phone",
        "contact_phone",
        "default_delivery_fee",
        "delivery_fee_mode",
        "pix_key",
        "digital_menu_status",
        "opening_time",
        "closing_time",
        "operating_hours_label",
        "store_address",
        "tax_id",
    ):
        if _has_column("URY Restaurant", extra):
            fields.append(extra)

    row = (
        frappe.db.get_value(
            "URY Restaurant", {"branch": branch_name}, fields, as_dict=True
        )
        or {}
    )
    company = row.get("company") or frappe.db.get_value("Company", {}, "name") or ""
    company_phone = (
        frappe.db.get_value("Company", company, "phone_no") if company else ""
    ) or ""
    company_tax_id = (
        frappe.db.get_value("Company", company, "tax_id") if company else ""
    ) or ""
    branch_label = frappe.db.get_value("Branch", branch_name, "branch") or branch_name

    store_name = (
        (row.get("store_display_name") or "").strip()
        or branch_label
        or row.get("name")
        or branch_name
    )
    if store_name.strip().lower() == "pericles burger":
        store_name = "Péricles Burger"

    fee_val = flt(row.get("default_delivery_fee") or 0, 2)
    raw_fee_mode = (row.get("delivery_fee_mode") or "").strip().lower()
    if raw_fee_mode in ("fixed", "free", "to_combine"):
        fee_mode = "to_combine" if (raw_fee_mode == "fixed" and fee_val <= 0) else raw_fee_mode
    else:
        fee_mode = "fixed" if fee_val > 0 else "to_combine"

    raw_menu_status = (row.get("digital_menu_status") or "open").strip().lower()
    if raw_menu_status not in ("auto", "open", "closed"):
        raw_menu_status = "open"

    return {
        "branch_id": branch_name,
        "restaurant_id": row.get("name") or "",
        "company": company,
        "store_name": store_name,
        "whatsapp_phone": (row.get("whatsapp_phone") or "").strip(),
        "contact_phone": (row.get("contact_phone") or company_phone or "").strip(),
        "default_delivery_fee": fee_val,
        "delivery_fee_mode": fee_mode,
        "pix_key": (row.get("pix_key") or "").strip(),
        "digital_menu_status": raw_menu_status,
        "opening_time": (row.get("opening_time") or "").strip(),
        "closing_time": (row.get("closing_time") or "").strip(),
        "operating_hours_label": (row.get("operating_hours_label") or "").strip(),
        "store_address": (row.get("store_address") or "").strip(),
        "tax_id": (row.get("tax_id") or company_tax_id or "").strip(),
        "active_menu": row.get("active_menu") or "",
    }


@frappe.whitelist()
def get_store_settings(branch: str | None = None) -> dict:
    _require_manager_permission()

    all_branches = frappe.get_all("Branch", fields=["name", "branch"], order_by="creation asc")
    summaries = []
    for b in all_branches:
        info = _read_restaurant_for_branch(b.name)
        summaries.append(
            {
                "branch_id": b.name,
                "store_name": info["store_name"],
                "whatsapp_phone": info["whatsapp_phone"],
                "default_delivery_fee": info["default_delivery_fee"],
                "store_address": info["store_address"],
            }
        )

    selected_branch = _resolve_default_branch_name(branch)
    store = None
    if selected_branch:
        _ensure_branch_infrastructure(selected_branch)
        store = _read_restaurant_for_branch(selected_branch)

    return {
        "branches": summaries,
        "store": store,
        "backup": get_backup_status(),
    }


@frappe.whitelist(methods=["POST"])
def save_store_settings(
    branch_id: str | None = None,
    store_name: str = "",
    whatsapp_phone: str = "",
    contact_phone: str = "",
    default_delivery_fee=0,
    delivery_fee_mode: str | None = None,
    pix_key: str | None = None,
    digital_menu_status: str | None = None,
    opening_time: str | None = None,
    closing_time: str | None = None,
    operating_hours_label: str | None = None,
    store_address: str = "",
    tax_id: str = "",
) -> dict:
    _require_manager_permission()

    target_branch = _resolve_default_branch_name(branch_id)
    if not target_branch:
        frappe.throw(_("Nenhuma unidade encontrada para salvar os dados da loja."))

    cleaned_name = (store_name or "").strip()
    if not cleaned_name:
        frappe.throw(_("Informe o nome da loja."))

    parsed_fee = flt(str(default_delivery_fee or 0).replace(",", "."), 2)
    if parsed_fee < 0:
        frappe.throw(_("A taxa de entrega padrão não pode ser negativa."))

    cleaned_whatsapp = (whatsapp_phone or "").strip()
    cleaned_phone = (contact_phone or "").strip()
    cleaned_address = (store_address or "").strip()
    cleaned_tax_id = (tax_id or "").strip()

    infra = _ensure_branch_infrastructure(target_branch)
    company = infra["company"]

    # Update Branch display label without breaking primary key links
    frappe.db.set_value("Branch", target_branch, "branch", cleaned_name)

    restaurant_name = frappe.db.get_value(
        "URY Restaurant", {"branch": target_branch}, "name"
    )
    if not restaurant_name and company:
        active_menu = frappe.db.get_value("URY Menu", {"branch": target_branch}, "name") or frappe.db.get_value(
            "URY Menu", {}, "name"
        )
        rest_doc = frappe.get_doc(
            {
                "doctype": "URY Restaurant",
                "name": target_branch,
                "company": company,
                "branch": target_branch,
                "invoice_series_prefix": "INV-",
                "aggregator_series_prefix": "AGG-",
                "default_room": infra["default_room"],
                "active_menu": active_menu,
            }
        )
        rest_doc.insert(ignore_permissions=True)
        restaurant_name = rest_doc.name

    if restaurant_name:
        updates = {}
        if _has_column("URY Restaurant", "store_display_name"):
            updates["store_display_name"] = cleaned_name
        if _has_column("URY Restaurant", "whatsapp_phone"):
            updates["whatsapp_phone"] = cleaned_whatsapp
        if _has_column("URY Restaurant", "contact_phone"):
            updates["contact_phone"] = cleaned_phone
        if _has_column("URY Restaurant", "default_delivery_fee"):
            updates["default_delivery_fee"] = parsed_fee
        if delivery_fee_mode is not None and _has_column("URY Restaurant", "delivery_fee_mode"):
            normalized_fee_mode = str(delivery_fee_mode).strip().lower()
            if normalized_fee_mode not in ("fixed", "free", "to_combine"):
                normalized_fee_mode = "fixed" if parsed_fee > 0 else "to_combine"
            updates["delivery_fee_mode"] = normalized_fee_mode
        if pix_key is not None and _has_column("URY Restaurant", "pix_key"):
            updates["pix_key"] = str(pix_key).strip()[:140]
        if digital_menu_status is not None and _has_column("URY Restaurant", "digital_menu_status"):
            norm_status = str(digital_menu_status).strip().lower()
            if norm_status not in ("auto", "open", "closed"):
                norm_status = "open"
            updates["digital_menu_status"] = norm_status
        if opening_time is not None and _has_column("URY Restaurant", "opening_time"):
            updates["opening_time"] = str(opening_time).strip()[:10]
        if closing_time is not None and _has_column("URY Restaurant", "closing_time"):
            updates["closing_time"] = str(closing_time).strip()[:10]
        if operating_hours_label is not None and _has_column("URY Restaurant", "operating_hours_label"):
            updates["operating_hours_label"] = str(operating_hours_label).strip()[:120]
        if _has_column("URY Restaurant", "store_address"):
            updates["store_address"] = cleaned_address
        if _has_column("URY Restaurant", "tax_id"):
            updates["tax_id"] = cleaned_tax_id

        if updates:
            frappe.db.set_value("URY Restaurant", restaurant_name, updates)

    if company and frappe.db.exists("Company", company):
        comp_updates = {}
        if _has_column("Company", "tax_id"):
            comp_updates["tax_id"] = cleaned_tax_id
        if _has_column("Company", "phone_no") and (cleaned_phone or cleaned_whatsapp):
            comp_updates["phone_no"] = cleaned_phone or cleaned_whatsapp
        if comp_updates:
            frappe.db.set_value("Company", company, comp_updates)

    sync_public_menu_json(target_branch)
    frappe.db.commit()
    return get_store_settings(target_branch)


def _ensure_mode_of_payment(mode_name: str, company: str) -> str:
    cleaned = (mode_name or "").strip()
    if not cleaned:
        frappe.throw(_("Informe o nome da forma de pagamento."))

    # Reuse existing Mode of Payment case-insensitively if present
    existing = frappe.db.sql(
        "SELECT name FROM `tabMode of Payment` WHERE LOWER(name) = LOWER(%s) LIMIT 1",
        (cleaned,),
        as_dict=True,
    )
    resolved_name = existing[0].name if existing else cleaned

    is_cash = resolved_name.lower() in ("cash", "dinheiro")
    cash_account = (
        frappe.db.get_value("Company", company, "default_cash_account")
        or frappe.db.get_value(
            "Account",
            {"company": company, "account_name": ["in", ["Caixa", "Cash"]], "is_group": 0},
            "name",
        )
        or frappe.db.get_value(
            "Account",
            {"company": company, "account_type": ["in", ["Cash", "Bank"]], "is_group": 0},
            "name",
        )
    )
    bank_account = (
        frappe.db.get_value("Company", company, "default_bank_account")
        or frappe.db.get_value(
            "Account",
            {"company": company, "account_name": ["in", ["Bancos", "Bank"]], "is_group": 0},
            "name",
        )
        or cash_account
    )
    target_account = cash_account if is_cash else bank_account

    if not frappe.db.exists("Mode of Payment", resolved_name):
        mop_doc = frappe.get_doc(
            {
                "doctype": "Mode of Payment",
                "mode_of_payment": resolved_name,
                "enabled": 1,
                "type": "Cash" if is_cash else "Bank",
                "accounts": (
                    [{"company": company, "default_account": target_account}]
                    if (company and target_account)
                    else []
                ),
            }
        )
        mop_doc.insert(ignore_permissions=True)
    else:
        mop_doc = frappe.get_doc("Mode of Payment", resolved_name)
        changed = False
        if not cint(mop_doc.enabled):
            mop_doc.enabled = 1
            changed = True
        if company and target_account and not any(
            acc.company == company and acc.default_account for acc in mop_doc.accounts
        ):
            mop_doc.append(
                "accounts",
                {
                    "company": company,
                    "default_account": cash_account
                    if (mop_doc.type == "Cash" or is_cash)
                    else bank_account,
                },
            )
            changed = True
        if changed:
            mop_doc.save(ignore_permissions=True)

    return resolved_name


def _ensure_pos_profile_roles(profile_doc):
    existing_billing = {r.role for r in (profile_doc.get("role_allowed_for_billing") or [])}
    for required_role in ("URY Cashier", "URY Manager"):
        if required_role not in existing_billing and frappe.db.exists("Role", required_role):
            profile_doc.append("role_allowed_for_billing", {"role": required_role})

    existing_transfer = {r.role for r in (profile_doc.get("transfer_role_permissions") or [])}
    for required_role in ("URY Manager", "URY Cashier"):
        if required_role not in existing_transfer and frappe.db.exists("Role", required_role):
            profile_doc.append("transfer_role_permissions", {"role": required_role})


@frappe.whitelist()
def get_pos_rules(branch: str | None = None, profile_name: str | None = None) -> dict:
    _require_manager_permission()

    from ury.ury.api.ury_print import (
        DEFAULT_THERMAL_PRINT_FORMAT,
        THERMAL_PRINT_FORMATS,
        ensure_thermal_print_formats,
    )

    ensure_thermal_print_formats(set_default_on_empty_profiles=True)

    filters = {}
    if branch and branch not in ("all", "All Branches"):
        filters["branch"] = branch

    profiles = frappe.get_all(
        "POS Profile",
        filters=filters,
        fields=["name", "branch", "company", "disabled"],
        order_by="disabled asc, creation asc",
    )
    if not profiles and filters:
        profiles = frappe.get_all(
            "POS Profile",
            fields=["name", "branch", "company", "disabled"],
            order_by="disabled asc, creation asc",
        )

    target_name = profile_name if (profile_name and frappe.db.exists("POS Profile", profile_name)) else (
        profiles[0].name if profiles else None
    )

    profile_payload = None
    active_modes_lower = set()
    if target_name:
        doc = frappe.get_doc("POS Profile", target_name)
        payments = []
        for row in doc.payments or []:
            if not row.mode_of_payment:
                continue
            active_modes_lower.add(row.mode_of_payment.lower())
            payments.append(
                {
                    "mode_of_payment": row.mode_of_payment,
                    "label": format_payment_mode_label(row.mode_of_payment),
                    "default": bool(cint(row.default)),
                }
            )

        profile_payload = {
            "name": doc.name,
            "branch": doc.branch or "",
            "company": doc.company or "",
            "disabled": bool(cint(doc.disabled)),
            "enable_discount": bool(cint(doc.get("custom_enable_discount"))),
            "require_daily_close": bool(cint(doc.get("custom_daily_pos_close"))),
            "reset_order_number_daily": bool(cint(doc.get("custom_reset_order_number_daily"))),
            "kitchen_warning_minutes": max(1, cint(doc.get("custom_kot_warning_time") or 15)),
            "enable_kot_reprint": bool(cint(doc.get("custom_enable_kot_reprint"))),
            "print_format": doc.print_format or "",
            "qz_print": bool(cint(doc.get("qz_print"))),
            "qz_host": doc.get("qz_host") or "",
            "payments": payments,
        }

    all_mops = frappe.get_all(
        "Mode of Payment",
        filters={"enabled": 1},
        fields=["name", "type"],
        order_by="name asc",
    )
    available_modes = []
    seen_labels = set()
    for mop in all_mops:
        if (
            mop.name.lower() in LEGACY_UNUSED_PAYMENT_MODES
            and mop.name.lower() not in active_modes_lower
        ):
            continue
        label = format_payment_mode_label(mop.name)
        available_modes.append(
            {
                "value": mop.name,
                "label": label,
            }
        )
        seen_labels.add(label.lower())

    for preset in QUICK_PAYMENT_PRESETS:
        if preset.lower() not in seen_labels:
            available_modes.append({"value": preset, "label": preset})
            seen_labels.add(preset.lower())

    print_formats = frappe.get_all(
        "Print Format",
        filters={"doc_type": "POS Invoice", "disabled": 0},
        fields=["name"],
        order_by="name asc",
    )
    ordered_formats: list[str] = list(THERMAL_PRINT_FORMATS)
    for pf in print_formats:
        if pf.name not in ordered_formats:
            ordered_formats.append(pf.name)

    return {
        "profiles": [
            {
                "name": p.name,
                "branch": p.branch or "",
                "disabled": bool(cint(p.disabled)),
            }
            for p in profiles
        ],
        "profile": profile_payload,
        "available_payment_modes": available_modes,
        "quick_payment_presets": QUICK_PAYMENT_PRESETS,
        "available_print_formats": ordered_formats,
        "backup": get_backup_status(),
    }


@frappe.whitelist(methods=["POST"])
def save_pos_rules(
    profile_name: str,
    enable_discount=0,
    require_daily_close=0,
    reset_order_number_daily=0,
    kitchen_warning_minutes=15,
    enable_kot_reprint=0,
    print_format: str = "",
    qz_print=0,
    qz_host: str = "",
    payments=None,
) -> dict:
    _require_manager_permission()

    if not profile_name or not frappe.db.exists("POS Profile", profile_name):
        frappe.throw(_("Perfil de caixa não encontrado."))

    if isinstance(payments, str):
        payments = frappe.parse_json(payments)

    doc = frappe.get_doc("POS Profile", profile_name)
    company = doc.company or frappe.db.get_value("Company", {}, "name") or ""

    warning_mins = cint(kitchen_warning_minutes or 15)
    if warning_mins < 1 or warning_mins > 180:
        frappe.throw(_("Informe um tempo de alerta da cozinha entre 1 e 180 minutos."))

    cleaned_payments = []
    seen_modes = set()
    for row in payments or []:
        raw_mode = (row.get("mode_of_payment") if isinstance(row, dict) else str(row or "")).strip()
        if not raw_mode:
            continue
        resolved_mode = _ensure_mode_of_payment(raw_mode, company)
        if resolved_mode.lower() in seen_modes:
            continue
        seen_modes.add(resolved_mode.lower())
        is_def = cint(row.get("default")) if isinstance(row, dict) else 0
        cleaned_payments.append(
            {
                "mode_of_payment": resolved_mode,
                "default": 1 if is_def else 0,
            }
        )

    if not cleaned_payments:
        frappe.throw(_("Mantenha pelo menos uma forma de pagamento ativa no caixa."))

    # Guarantee exactly one default payment mode
    default_indices = [idx for idx, p in enumerate(cleaned_payments) if p["default"] == 1]
    if not default_indices:
        cleaned_payments[0]["default"] = 1
    elif len(default_indices) > 1:
        first_idx = default_indices[0]
        for idx, p in enumerate(cleaned_payments):
            p["default"] = 1 if idx == first_idx else 0

    doc.custom_enable_discount = 1 if cint(enable_discount) else 0
    doc.custom_daily_pos_close = 1 if cint(require_daily_close) else 0
    doc.custom_reset_order_number_daily = 1 if cint(reset_order_number_daily) else 0
    doc.custom_kot_warning_time = warning_mins
    doc.custom_enable_kot_reprint = 1 if cint(enable_kot_reprint) else 0
    doc.print_format = (print_format or "").strip() or None
    doc.qz_print = 1 if cint(qz_print) else 0
    doc.qz_host = (qz_host or "").strip() or None

    doc.set("payments", cleaned_payments)
    _ensure_pos_profile_roles(doc)
    doc.save(ignore_permissions=True)
    frappe.db.commit()

    return get_pos_rules(doc.branch, doc.name)


def _sync_user_operational_links(
    email: str,
    profile_key: str,
    enabled: bool,
    branch: str | None = None,
):
    target_branch = _resolve_default_branch_name(branch)
    if not target_branch:
        return

    infra = _ensure_branch_infrastructure(target_branch)
    default_room = infra["default_room"]

    # 1. Sync Branch.user (URY User child table)
    branch_doc = frappe.get_doc("Branch", target_branch)
    branch_changed = False
    existing_rows = [row for row in (branch_doc.user or []) if row.user == email]

    if enabled:
        if not existing_rows:
            branch_doc.append("user", {"user": email, "room": default_room})
            branch_changed = True
        else:
            for row in existing_rows:
                if not row.room and default_room:
                    row.room = default_room
                    branch_changed = True
    else:
        if existing_rows and email != "Administrator":
            branch_doc.set(
                "user",
                [row for row in (branch_doc.user or []) if row.user != email],
            )
            branch_changed = True

    if branch_changed:
        branch_doc.save(ignore_permissions=True)

    # 2. Sync POS Profile(s) for this branch
    pos_profiles = frappe.get_all(
        "POS Profile", filters={"branch": target_branch}, pluck="name"
    ) or frappe.get_all("POS Profile", pluck="name")

    needs_pos_register = bool(
        enabled and TEAM_PROFILES.get(profile_key, {}).get("pos_billing", False)
    )

    for prof_name in pos_profiles:
        prof_doc = frappe.get_doc("POS Profile", prof_name)
        _ensure_pos_profile_roles(prof_doc)
        users_list = list(prof_doc.applicable_for_users or [])
        has_user = any(u.user == email for u in users_list)

        if needs_pos_register and not has_user:
            prof_doc.append(
                "applicable_for_users",
                {"user": email, "default": 1},
            )
            prof_doc.save(ignore_permissions=True)
        elif not needs_pos_register and has_user and email != "Administrator":
            prof_doc.set(
                "applicable_for_users",
                [u for u in users_list if u.user != email],
            )
            prof_doc.save(ignore_permissions=True)
        else:
            # Persist role_allowed_for_billing / transfer_role_permissions if updated
            prof_doc.save(ignore_permissions=True)


@frappe.whitelist()
def get_team_members(branch: str | None = None) -> dict:
    _require_manager_permission()

    target_branch = _resolve_default_branch_name(branch)
    branch_users = set()
    pos_users = set()

    if target_branch and frappe.db.exists("Branch", target_branch):
        branch_rows = frappe.get_all(
            "URY User",
            filters={"parent": target_branch, "parenttype": "Branch"},
            pluck="user",
        )
        branch_users = set(branch_rows)

        prof_names = frappe.get_all(
            "POS Profile", filters={"branch": target_branch}, pluck="name"
        ) or frappe.get_all("POS Profile", pluck="name")
        if prof_names:
            pos_rows = frappe.get_all(
                "POS Profile User",
                filters={"parent": ["in", prof_names], "parenttype": "POS Profile"},
                pluck="user",
            )
            pos_users = set(pos_rows)

    user_rows = frappe.get_all(
        "User",
        filters={
            "name": ["not in", ["Guest"]],
            "user_type": "System User",
        },
        fields=["name", "email", "first_name", "last_name", "full_name", "enabled"],
        order_by="enabled desc, first_name asc",
    )

    members = []
    for u in user_rows:
        roles = frappe.get_all(
            "Has Role", filters={"parent": u.name, "parenttype": "User"}, pluck="role"
        )
        profile_key = classify_user_profile(roles, u.name)
        profile_meta = TEAM_PROFILES[profile_key]
        in_branch = u.name in branch_users or u.name == "Administrator"
        in_pos = (
            (u.name in pos_users or u.name == "Administrator")
            if profile_meta["pos_billing"]
            else True
        )
        members.append(
            {
                "name": u.name,
                "email": u.email or u.name,
                "first_name": u.first_name or "",
                "last_name": u.last_name or "",
                "full_name": (u.full_name or u.first_name or u.name).strip(),
                "enabled": bool(cint(u.enabled)),
                "profile_key": profile_key,
                "profile_label": profile_meta["label"],
                "is_system_admin": u.name == "Administrator",
                "ready_for_pos": bool(cint(u.enabled)) and in_branch and in_pos,
            }
        )

    return {
        "profiles": list(TEAM_PROFILES.values()),
        "members": members,
        "branch": target_branch,
    }


@frappe.whitelist(methods=["POST"])
def save_team_member(
    email: str,
    first_name: str,
    last_name: str = "",
    profile_key: str = "cashier",
    password: str = "",
    enabled=1,
    is_edit=0,
    branch: str | None = None,
) -> dict:
    _require_manager_permission()

    cleaned_email = (email or "").strip()
    if not cleaned_email:
        frappe.throw(_("Informe o e-mail de login do membro da equipe."))

    if cleaned_email != "Administrator":
        cleaned_email = cleaned_email.lower()
        validate_email_address(cleaned_email, throw=True)

    cleaned_first = (first_name or "").strip()
    cleaned_last = (last_name or "").strip()
    if not cleaned_first:
        frappe.throw(_("Informe o nome do colaborador."))

    if profile_key not in TEAM_PROFILES:
        frappe.throw(_("Selecione um cargo válido (Dono / Gerente, Caixa / Atendente ou Cozinha)."))

    is_enabled = bool(cint(enabled))
    editing = bool(cint(is_edit))
    cleaned_password = password or ""

    if cleaned_email in ("Administrator", frappe.session.user) and not is_enabled:
        frappe.throw(_("Você não pode desativar sua própria conta ou o Administrador principal."))

    exists = bool(frappe.db.exists("User", cleaned_email))
    if not editing and exists:
        frappe.throw(_("Já existe um usuário cadastrado com o e-mail {0}.").format(cleaned_email))

    if not exists and len(cleaned_password) < 4:
        frappe.throw(_("Defina uma senha inicial com pelo menos 4 caracteres."))

    if exists and cleaned_password and len(cleaned_password) < 4:
        frappe.throw(_("A nova senha deve ter pelo menos 4 caracteres."))

    target_roles = list(TEAM_PROFILES[profile_key]["roles"])

    if exists:
        user_doc = frappe.get_doc("User", cleaned_email)
        user_doc.first_name = cleaned_first
        user_doc.last_name = cleaned_last
        user_doc.enabled = 1 if is_enabled else 0
        user_doc.user_type = "System User"
        if not user_doc.language:
            user_doc.language = "pt-BR"

        if cleaned_email != "Administrator":
            preserved_admin_roles = [
                r.role
                for r in (user_doc.roles or [])
                if r.role in ("System Manager", "Desk User", "URY Admin")
                and profile_key == "owner_manager"
            ]
            merged_roles = list(dict.fromkeys([*target_roles, *preserved_admin_roles]))
            user_doc.set("roles", [{"role": r} for r in merged_roles if frappe.db.exists("Role", r)])

        user_doc.flags.ignore_password_policy = True
        user_doc.save(ignore_permissions=True)
    else:
        valid_roles = [{"role": r} for r in target_roles if frappe.db.exists("Role", r)]
        user_doc = frappe.get_doc(
            {
                "doctype": "User",
                "email": cleaned_email,
                "first_name": cleaned_first,
                "last_name": cleaned_last,
                "enabled": 1 if is_enabled else 0,
                "send_welcome_email": 0,
                "user_type": "System User",
                "language": "pt-BR",
                "roles": valid_roles,
            }
        )
        user_doc.flags.ignore_password_policy = True
        user_doc.insert(ignore_permissions=True)

    if cleaned_password:
        update_password(user=cleaned_email, pwd=cleaned_password)

    _sync_user_operational_links(
        email=user_doc.name,
        profile_key=profile_key,
        enabled=is_enabled,
        branch=branch,
    )

    frappe.db.commit()
    return get_team_members(branch)
