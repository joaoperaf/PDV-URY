import html
import json
import os
import re
import tempfile

import frappe
from frappe import _
from frappe.utils import cint, flt, now_datetime

COURSE_LABELS_PTBR = {
    "main course": "Hambúrgueres",
    "main courses": "Hambúrgueres",
    "main course(s)": "Hambúrgueres",
    "hamburgers": "Hambúrgueres",
    "hambúrgueres": "Hambúrgueres",
    "starters": "Porções & Entradas",
    "entradas": "Porções & Entradas",
    "beverages": "Bebidas",
    "bebidas": "Bebidas",
    "desserts": "Sobremesas",
    "sobremesas": "Sobremesas",
}

DEFAULT_ADDONS = [
    {"name": "Mais uma carne", "rate": 12.0},
    {"name": "Bacon", "rate": 8.0},
    {"name": "Cebola caramelizada", "rate": 6.0},
    {"name": "Mais queijo", "rate": 6.0},
]

DEFAULT_COMBO_OFFER = {
    "enabled": True,
    "title": "Quer transformar em Combo?",
    "subtitle": "Leve acompanhamento + bebida gelada com desconto:",
    "sides": [
        {
            "item": "Batata Frita",
            "comboPrice": 14.9,
            "comboImage": "/assets/ury/static-menu/assets/products/combo-batata.jpg?v=1",
        },
        {
            "item": "Onion Rings 100g",
            "comboPrice": 17.9,
            "comboImage": "/assets/ury/static-menu/assets/products/combo-onion.jpg?v=1",
        },
    ],
    "drinks": [
        "Coca-Cola",
        "Guaraná",
        "Sprite",
    ],
}

DEFAULT_MULTI_BURGER_COMBOS = {
    "enabled": True,
    "categoryLabel": "Pra Galera",
    "tiers": [
        {
            "id": "combo-2",
            "title": "Combo Duplo · 2 Hambúrgueres",
            "shortLabel": "Combo Duplo",
            "description": "Escolha quaisquer 2 hambúrgueres da casa (iguais ou diferentes), com ponto e adicionais individuais.",
            "image": "/assets/ury/static-menu/assets/products/combo-2.jpg?v=1",
            "burgerCount": 2,
            "discountAmount": 4.0,
        },
        {
            "id": "combo-3",
            "title": "Combo Triplo · 3 Hambúrgueres",
            "shortLabel": "Combo Triplo",
            "description": "Perfeito para 3 pessoas! Escolha quaisquer 3 hambúrgueres do cardápio com R$ 8,00 de desconto na hora.",
            "image": "/assets/ury/static-menu/assets/products/combo-3.jpg?v=1",
            "burgerCount": 3,
            "discountAmount": 8.0,
        },
    ],
}

MULTI_BURGER_MARKER_RE = re.compile(r"(?:^|\|)\s*[^|]*?\((\d+)x\)\s*#(\d+)\s*(?=\||$)")

MENU_WRITE_ROLES = {"Administrator", "System Manager", "URY Admin", "URY Manager"}
BOOTSTRAP_KEY = "ury_unified_menu_bootstrapped_v1"


def format_course_label(course_name: str | None) -> str:
    if not course_name:
        return "Geral"
    cleaned = course_name.strip()
    return COURSE_LABELS_PTBR.get(cleaned.lower(), cleaned)


def clean_item_description(
    raw_description: str | None, item_name: str = "", item_code: str = ""
) -> str:
    if not raw_description:
        return ""
    text = str(raw_description)
    text = re.sub(r"(?i)<\s*br\s*/?\s*>", "\n", text)
    text = re.sub(r"(?i)</\s*(p|div|li)\s*>", "\n", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    cleaned = " ".join(lines).strip()
    if cleaned.lower() in {
        (item_name or "").strip().lower(),
        (item_code or "").strip().lower(),
    }:
        return ""
    return cleaned


def _require_menu_write_permission():
    if frappe.session.user == "Guest":
        frappe.throw(_("Authentication required."), frappe.PermissionError)
    user_roles = set(frappe.get_roles(frappe.session.user))
    if frappe.session.user != "Administrator" and not (user_roles & MENU_WRITE_ROLES):
        frappe.throw(
            _("You do not have permission to modify the menu."),
            frappe.PermissionError,
        )


def _has_column(doctype: str, fieldname: str) -> bool:
    try:
        return bool(frappe.db.has_column(doctype, fieldname))
    except Exception:
        return False


def _parse_hhmm_minutes(raw: str | None) -> int | None:
    if not raw:
        return None
    match = re.match(r"^\s*(\d{1,2}):(\d{2})\s*$", str(raw))
    if not match:
        return None
    hh, mm = int(match.group(1)), int(match.group(2))
    if hh < 0 or hh > 23 or mm < 0 or mm > 59:
        return None
    return hh * 60 + mm


def evaluate_store_open_status(
    digital_menu_status: str | None,
    opening_time: str | None,
    closing_time: str | None,
    operating_hours_label: str | None = None,
    now_dt=None,
) -> dict:
    mode = (digital_menu_status or "open").strip().lower()
    if mode not in ("auto", "open", "closed"):
        mode = "open"

    open_str = (opening_time or "").strip()
    close_str = (closing_time or "").strip()
    hours_label = (operating_hours_label or "").strip()
    if not hours_label and open_str and close_str:
        hours_label = f"{open_str} às {close_str}"

    open_min = _parse_hhmm_minutes(open_str)
    close_min = _parse_hhmm_minutes(close_str)

    if mode == "closed":
        is_open = False
    elif mode == "open":
        is_open = True
    else:
        if open_min is None or close_min is None:
            is_open = True
        else:
            ref_dt = now_dt or now_datetime()
            cur_min = ref_dt.hour * 60 + ref_dt.minute
            if open_min == close_min:
                is_open = True
            elif open_min < close_min:
                is_open = open_min <= cur_min < close_min
            else:
                # Overnight window (e.g. 18:00 -> 01:00)
                is_open = cur_min >= open_min or cur_min < close_min

    if is_open:
        label = f"Aberto agora · {hours_label}" if hours_label else "Aberto para pedidos"
    else:
        label = (
            f"Fechado no momento · Horário: {hours_label}"
            if hours_label
            else "Fechado no momento"
        )

    return {
        "isOpen": bool(is_open),
        "mode": mode,
        "openingTime": open_str,
        "closingTime": close_str,
        "hoursLabel": hours_label,
        "label": label,
    }


def _resolve_store_context(branch: str | None = None) -> dict:
    if branch in ("all", "", None):
        branch = None

    if not branch:
        branch = frappe.db.get_value("URY Restaurant", {}, "branch") or frappe.db.get_value(
            "Branch", {}, "name"
        )

    restaurant_fields = ["name", "active_menu", "branch", "company"]
    for optional_col in (
        "store_display_name",
        "whatsapp_phone",
        "default_delivery_fee",
        "delivery_fee_mode",
        "pix_key",
        "digital_menu_status",
        "opening_time",
        "closing_time",
        "operating_hours_label",
        "store_address",
        "instagram_handle",
    ):
        if _has_column("URY Restaurant", optional_col):
            restaurant_fields.append(optional_col)

    restaurant_doc = (
        frappe.db.get_value(
            "URY Restaurant",
            {"branch": branch} if branch else {},
            restaurant_fields,
            as_dict=True,
        )
        or frappe.db.get_value("URY Restaurant", {}, restaurant_fields, as_dict=True)
        or {}
    )

    resolved_branch = restaurant_doc.get("branch") or branch
    company = restaurant_doc.get("company") or frappe.db.get_value("Company", {}, "name")
    company_phone = (
        frappe.db.get_value("Company", company, "phone_no") if company else None
    ) or ""

    whatsapp_phone = (restaurant_doc.get("whatsapp_phone") or company_phone or "").strip()
    default_delivery_fee = flt(restaurant_doc.get("default_delivery_fee") or 0, 2)
    raw_fee_mode = (restaurant_doc.get("delivery_fee_mode") or "").strip().lower()
    if raw_fee_mode in ("fixed", "free", "to_combine"):
        delivery_fee_mode = (
            "to_combine"
            if (raw_fee_mode == "fixed" and default_delivery_fee <= 0)
            else raw_fee_mode
        )
    else:
        delivery_fee_mode = "fixed" if default_delivery_fee > 0 else "to_combine"

    pix_key = (restaurant_doc.get("pix_key") or "").strip()
    store_address = (restaurant_doc.get("store_address") or "").strip()
    instagram_handle = (
        (restaurant_doc.get("instagram_handle") or "periclesburger")
        .strip()
        .lstrip("@")
    )
    store_status = evaluate_store_open_status(
        digital_menu_status=restaurant_doc.get("digital_menu_status"),
        opening_time=restaurant_doc.get("opening_time"),
        closing_time=restaurant_doc.get("closing_time"),
        operating_hours_label=restaurant_doc.get("operating_hours_label"),
    )

    active_menu = restaurant_doc.get("active_menu")
    if not active_menu or not frappe.db.exists("URY Menu", active_menu):
        active_menu = frappe.db.get_value(
            "URY Menu",
            {"branch": resolved_branch, "enabled": 1} if resolved_branch else {"enabled": 1},
            "name",
        ) or frappe.db.get_value(
            "URY Menu",
            {"branch": resolved_branch} if resolved_branch else {},
            "name",
        )
        if active_menu and restaurant_doc.get("name"):
            frappe.db.set_value(
                "URY Restaurant",
                restaurant_doc["name"],
                "active_menu",
                active_menu,
                update_modified=False,
            )

    restaurant_display_name = (
        (restaurant_doc.get("store_display_name") or "").strip()
        or restaurant_doc.get("name")
        or resolved_branch
        or "Péricles Burger"
    )
    if restaurant_display_name.strip().lower() == "pericles burger":
        restaurant_display_name = "Péricles Burger"

    return {
        "branch": resolved_branch,
        "company": company,
        "restaurant_doc_name": restaurant_doc.get("name"),
        "restaurant_name": restaurant_display_name,
        "active_menu": active_menu,
        "whatsapp_phone": whatsapp_phone,
        "default_delivery_fee": default_delivery_fee,
        "delivery_fee_mode": delivery_fee_mode,
        "pix_key": pix_key,
        "store_address": store_address,
        "instagram_handle": instagram_handle,
        "store_status": store_status,
    }


def _ensure_active_menu(branch: str | None = None) -> tuple[dict, any]:
    ctx = _resolve_store_context(branch)
    menu_name = ctx.get("active_menu")
    if menu_name and frappe.db.exists("URY Menu", menu_name):
        return ctx, frappe.get_doc("URY Menu", menu_name)

    resolved_branch = ctx.get("branch")
    if not resolved_branch:
        frappe.throw(_("Configure a branch before creating menu items."), frappe.ValidationError)

    new_menu = frappe.get_doc(
        {
            "doctype": "URY Menu",
            "name": "Cardápio Principal",
            "branch": resolved_branch,
            "enabled": 1,
            "items": [],
        }
    )
    new_menu.flags.ignore_mandatory = True
    new_menu.insert(ignore_permissions=True)
    if ctx.get("restaurant_doc_name"):
        frappe.db.set_value(
            "URY Restaurant",
            ctx["restaurant_doc_name"],
            "active_menu",
            new_menu.name,
            update_modified=False,
        )
    ctx["active_menu"] = new_menu.name
    return ctx, new_menu


def _get_default_item_group() -> str:
    for candidate in ("Consumable", "Products", "All Item Groups"):
        if frappe.db.exists("Item Group", candidate):
            return candidate
    return frappe.db.get_value("Item Group", {}, "name") or "All Item Groups"


def _get_default_stock_uom() -> str:
    for candidate in ("Nos", "Unit", "Un"):
        if frappe.db.exists("UOM", candidate):
            return candidate
    return frappe.db.get_value("UOM", {}, "name") or "Nos"


def _is_likely_meat_point_course(course_name: str | None) -> bool:
    if not course_name:
        return False
    lowered = course_name.strip().lower()
    return any(
        token in lowered
        for token in ("main course", "hamburg", "burger", "lanche", "artesanal", "carne")
    )


def ensure_unified_menu_bootstrap():
    """One-time idempotent bootstrap so meat-point courses and initial add-ons are ready."""
    if not _has_column("URY Menu Course", "accepts_meat_point") or not _has_column(
        "URY Menu Item", "is_addon"
    ):
        return

    already_done = frappe.db.get_default(BOOTSTRAP_KEY)
    if already_done:
        return

    previous_user = frappe.session.user
    try:
        if previous_user == "Guest":
            frappe.set_user("Administrator")

        # 1. Mark existing burger/main courses with accepts_meat_point = 1
        courses = frappe.get_all(
            "URY Menu Course", fields=["name", "course", "accepts_meat_point"]
        )
        for course in courses:
            if not cint(course.accepts_meat_point) and _is_likely_meat_point_course(course.name):
                frappe.db.set_value(
                    "URY Menu Course",
                    course.name,
                    "accepts_meat_point",
                    1,
                    update_modified=False,
                )

        # 2. Seed the 4 standard burger add-ons if no add-ons exist yet
        ctx = _resolve_store_context()
        active_menu = ctx.get("active_menu")
        has_any_addon = bool(
            frappe.db.exists("URY Menu Item", {"is_addon": 1})
            or frappe.db.exists("Item Add On", {})
        )
        if active_menu and not has_any_addon:
            menu_doc = frappe.get_doc("URY Menu", active_menu)
            item_group = _get_default_item_group()
            stock_uom = _get_default_stock_uom()
            created_addon_codes = []

            for spec in DEFAULT_ADDONS:
                addon_name = spec["name"]
                existing_code = frappe.db.get_value(
                    "Item", {"item_name": addon_name}, "name"
                ) or (addon_name if frappe.db.exists("Item", addon_name) else None)

                if not existing_code:
                    item_doc = frappe.get_doc(
                        {
                            "doctype": "Item",
                            "item_code": addon_name,
                            "item_name": addon_name,
                            "description": addon_name,
                            "item_group": item_group,
                            "stock_uom": stock_uom,
                            "standard_rate": spec["rate"],
                            "is_sales_item": 1,
                            "is_stock_item": 0,
                        }
                    )
                    item_doc.insert(ignore_permissions=True)
                    existing_code = item_doc.name

                created_addon_codes.append(existing_code)
                existing_row = next(
                    (r for r in menu_doc.items if r.item == existing_code), None
                )
                if existing_row:
                    existing_row.is_addon = 1
                    existing_row.rate = spec["rate"]
                else:
                    menu_doc.append(
                        "items",
                        {
                            "item": existing_code,
                            "item_name": addon_name,
                            "rate": spec["rate"],
                            "is_addon": 1,
                            "disabled": 0,
                        },
                    )

            menu_doc.flags.ury_skip_public_sync = True
            menu_doc.save(ignore_permissions=True)

            # Link seeded add-ons to burger/meat-point items on the menu
            meat_courses = {
                c.name
                for c in frappe.get_all(
                    "URY Menu Course",
                    filters={"accepts_meat_point": 1},
                    fields=["name"],
                )
            }
            for row in menu_doc.items:
                if cint(getattr(row, "is_addon", 0)):
                    continue
                if row.course in meat_courses:
                    _set_item_addons(row.item, created_addon_codes)

        frappe.db.set_default(BOOTSTRAP_KEY, "1")
        frappe.db.commit()
        sync_public_menu_json()
    finally:
        if frappe.session.user != previous_user:
            frappe.set_user(previous_user)


def _set_item_addons(item_code: str, addon_codes: list[str]):
    if not item_code or not frappe.db.exists("Item", item_code):
        return
    deduped = []
    for code in addon_codes:
        if code and code != item_code and code not in deduped:
            deduped.append(code)

    frappe.db.delete("Item Add On", {"parenttype": "Item", "parent": item_code})
    for idx, addon_code in enumerate(deduped, start=1):
        row_doc = frappe.get_doc(
            {
                "doctype": "Item Add On",
                "parent": item_code,
                "parenttype": "Item",
                "parentfield": "custom_pos_add_on_items",
                "idx": idx,
                "item": addon_code,
            }
        )
        row_doc.db_insert()


def _get_addons_by_parent(parent_item_codes: list[str]) -> dict[str, list[str]]:
    if not parent_item_codes:
        return {}
    rows = frappe.get_all(
        "Item Add On",
        filters={"parenttype": "Item", "parent": ["in", parent_item_codes]},
        fields=["parent", "item", "idx"],
        order_by="idx asc",
    )
    mapping: dict[str, list[str]] = {}
    for row in rows:
        mapping.setdefault(row.parent, []).append(row.item)
    return mapping


def get_courses_metadata() -> dict[str, dict]:
    has_meat_col = _has_column("URY Menu Course", "accepts_meat_point")
    fields = ["name", "course", "icon"] + (["accepts_meat_point"] if has_meat_col else [])
    rows = frappe.get_all("URY Menu Course", fields=fields, order_by="creation asc")
    result = {}
    for row in rows:
        accepts = (
            bool(cint(row.get("accepts_meat_point")))
            if has_meat_col
            else _is_likely_meat_point_course(row.name)
        )
        result[row.name] = {
            "name": row.name,
            "label": format_course_label(row.name),
            "icon": row.get("icon") or "",
            "accepts_meat_point": accepts,
        }
    return result


def ensure_comment_fields_small_text() -> None:
    """Idempotently upgrade 140-char Data comment fields on POS Invoice / KOT to Small Text."""
    cache_key = "ury:comment_fields_small_text_v1"
    try:
        if frappe.cache().get_value(cache_key):
            return
    except Exception:
        pass

    upgraded_any = False
    for cf_name, dt in (
        ("POS Invoice-custom_comments", "POS Invoice"),
        ("POS Invoice Item-comment", "POS Invoice Item"),
    ):
        if frappe.db.exists("Custom Field", cf_name):
            cur_type = frappe.db.get_value("Custom Field", cf_name, "fieldtype")
            if cur_type == "Data":
                cf_doc = frappe.get_doc("Custom Field", cf_name)
                cf_doc.fieldtype = "Small Text"
                cf_doc.save(ignore_permissions=True)
                frappe.clear_cache(doctype=dt)
                upgraded_any = True

    for module_name, dn, dt in (
        ("ury", "ury_kot", "URY KOT"),
        ("ury", "ury_kot_items", "URY KOT Items"),
    ):
        meta = frappe.get_meta(dt)
        comments_df = meta.get_field("comments")
        if comments_df and comments_df.fieldtype == "Data":
            frappe.reload_doc(module_name, "doctype", dn, force=True)
            frappe.clear_cache(doctype=dt)
            upgraded_any = True

    if upgraded_any:
        frappe.db.commit()

    try:
        frappe.cache().set_value(cache_key, 1)
    except Exception:
        pass


def _money(value) -> float:
    if value in (None, ""):
        return 0.0
    try:
        return round(float(value), 2)
    except (TypeError, ValueError):
        return 0.0


def _normalize_combo_offer(raw: dict | None) -> dict | None:
    if not isinstance(raw, dict):
        return None
    raw_sides = raw.get("sides")
    raw_drinks = raw.get("drinks")
    if not isinstance(raw_sides, list) or not isinstance(raw_drinks, list):
        return None

    sides = []
    for entry in raw_sides:
        if not isinstance(entry, dict):
            continue
        item_code = str(entry.get("item") or entry.get("id") or "").strip()
        price = _money(
            entry.get("comboPrice") if "comboPrice" in entry else entry.get("combo_price")
        )
        if item_code and price > 0:
            default_combo_img = (
                "/assets/ury/static-menu/assets/products/combo-onion.jpg?v=1"
                if "onion" in item_code.lower()
                else (
                    "/assets/ury/static-menu/assets/products/combo-batata.jpg?v=1"
                    if "batata" in item_code.lower()
                    else ""
                )
            )
            combo_img = str(
                entry.get("comboImage")
                or entry.get("combo_image")
                or entry.get("image")
                or default_combo_img
            ).strip()
            side_obj = {"item": item_code, "comboPrice": price}
            if combo_img:
                side_obj["comboImage"] = combo_img
            sides.append(side_obj)

    drinks = [str(d).strip() for d in raw_drinks if str(d).strip()]
    if not sides or not drinks:
        return None

    return {
        "enabled": bool(raw.get("enabled", True)),
        "title": str(raw.get("title") or DEFAULT_COMBO_OFFER["title"]).strip(),
        "subtitle": str(raw.get("subtitle") or DEFAULT_COMBO_OFFER["subtitle"]).strip(),
        "sides": sides,
        "drinks": drinks,
    }


def get_active_combo_offer() -> dict:
    """Return configured comboOffer (preserving custom edits in static-menu/menu.json if present)."""
    try:
        app_pkg_dir = frappe.get_app_path("ury")
        repo_root = os.path.dirname(app_pkg_dir)
        candidates = [
            os.path.join(repo_root, "static-menu", "menu.json"),
            os.path.join(app_pkg_dir, "public", "static-menu", "menu.json"),
        ]
        for path in candidates:
            if os.path.isfile(path):
                with open(path, "r", encoding="utf-8") as handle:
                    data = json.load(handle)
                parsed = _normalize_combo_offer(
                    data.get("comboOffer") or data.get("combo_offer")
                )
                if parsed is not None:
                    return parsed
    except Exception:
        pass

    return json.loads(json.dumps(DEFAULT_COMBO_OFFER))


def _normalize_multi_burger_combos(raw: dict | None) -> dict | None:
    if not isinstance(raw, dict):
        return None
    raw_tiers = raw.get("tiers")
    if not isinstance(raw_tiers, list):
        return None

    tiers = []
    seen_ids = set()
    for idx, entry in enumerate(raw_tiers):
        if not isinstance(entry, dict):
            continue
        burger_count = int(entry.get("burgerCount") or entry.get("burger_count") or 0)
        if burger_count < 2:
            continue
        tier_id = str(entry.get("id") or f"combo-{burger_count}-{idx + 1}").strip()
        if not tier_id or tier_id in seen_ids:
            continue
        discount = max(
            0.0,
            _money(
                entry.get("discountAmount")
                if "discountAmount" in entry
                else entry.get("discount_amount")
            ),
        )
        default_short = (
            "Combo Duplo"
            if burger_count == 2
            else ("Combo Triplo" if burger_count == 3 else f"Combo {burger_count}x")
        )
        short_label = str(
            entry.get("shortLabel") or entry.get("short_label") or default_short
        ).strip()
        title = str(
            entry.get("title") or f"{short_label} · {burger_count} Hambúrgueres"
        ).strip()
        description = str(entry.get("description") or "").strip()
        default_image = (
            "/assets/ury/static-menu/assets/products/combo-2.jpg?v=1"
            if burger_count == 2
            else (
                "/assets/ury/static-menu/assets/products/combo-3.jpg?v=1"
                if burger_count == 3
                else ""
            )
        )
        image = str(entry.get("image") or default_image).strip()
        seen_ids.add(tier_id)
        tiers.append(
            {
                "id": tier_id,
                "title": title,
                "shortLabel": short_label,
                "description": description,
                "image": image,
                "burgerCount": burger_count,
                "discountAmount": discount,
            }
        )

    if not tiers:
        return None

    return {
        "enabled": bool(raw.get("enabled", True)),
        "categoryLabel": str(
            raw.get("categoryLabel") or raw.get("category_label") or "Pra Galera"
        ).strip()
        or "Pra Galera",
        "tiers": tiers,
    }


def get_active_multi_burger_combos() -> dict:
    """Return configured multiBurgerCombos (preserving custom edits in static-menu/menu.json)."""
    try:
        app_pkg_dir = frappe.get_app_path("ury")
        repo_root = os.path.dirname(app_pkg_dir)
        candidates = [
            os.path.join(repo_root, "static-menu", "menu.json"),
            os.path.join(app_pkg_dir, "public", "static-menu", "menu.json"),
        ]
        for path in candidates:
            if os.path.isfile(path):
                with open(path, "r", encoding="utf-8") as handle:
                    data = json.load(handle)
                parsed = _normalize_multi_burger_combos(
                    data.get("multiBurgerCombos") or data.get("multi_burger_combos")
                )
                if parsed is not None:
                    return parsed
    except Exception:
        pass

    return json.loads(json.dumps(DEFAULT_MULTI_BURGER_COMBOS))


def has_any_combo_marker(comment: str | None) -> bool:
    text = comment or ""
    if "Combo:" in text or "Combo c/" in text:
        return True
    return bool(MULTI_BURGER_MARKER_RE.search(text))


def compute_invoice_combo_discount(
    invoice_items: list,
    combo_offer: dict | None = None,
    multi_burger_combos: dict | None = None,
) -> float:
    """Compute total discount across side+drink kits (Etapa 1) and multi-burger bundles (Etapa 2)."""
    offer = _normalize_combo_offer(combo_offer) if combo_offer else get_active_combo_offer()
    multi_cfg = (
        _normalize_multi_burger_combos(multi_burger_combos)
        if multi_burger_combos
        else get_active_multi_burger_combos()
    )

    side_price_by_code = (
        {entry["item"]: _money(entry["comboPrice"]) for entry in (offer.get("sides") or [])}
        if (offer and offer.get("enabled"))
        else {}
    )
    drink_codes = (
        set(offer.get("drinks") or []) if (offer and offer.get("enabled")) else set()
    )
    tier_discount_by_count = (
        {
            int(t["burgerCount"]): _money(t["discountAmount"])
            for t in (multi_cfg.get("tiers") or [])
            if int(t.get("burgerCount") or 0) >= 2 and _money(t.get("discountAmount")) > 0
        }
        if (multi_cfg and multi_cfg.get("enabled"))
        else {}
    )

    combo_burger_units = 0
    side_units = []
    drink_units = []
    bundle_group_units: dict[tuple[int, str], int] = {}
    bundle_group_subtotal: dict[tuple[int, str], float] = {}

    addon_prefixes = ("Adicional p/", "Add-on for", "Supplément pour", "إضافة لـ")

    for row in invoice_items or []:
        code = (
            row.get("item_code") or row.get("item")
            if isinstance(row, dict)
            else getattr(row, "item_code", None)
        )
        raw_qty = row.get("qty") if isinstance(row, dict) else getattr(row, "qty", 0)
        raw_rate = row.get("rate") if isinstance(row, dict) else getattr(row, "rate", 0)
        raw_comment = (
            (row.get("comment") if isinstance(row, dict) else getattr(row, "comment", ""))
            or ""
        )
        unit_count = max(0, int(round(_money(raw_qty))))
        if not code or unit_count <= 0:
            continue

        rate_val = _money(raw_rate)
        trimmed_comment = raw_comment.strip()
        is_addon_line = any(trimmed_comment.startswith(p) for p in addon_prefixes)
        is_marked_child = "Combo c/" in raw_comment

        if not is_addon_line and not is_marked_child and tier_discount_by_count:
            if code not in side_price_by_code and code not in drink_codes:
                match = MULTI_BURGER_MARKER_RE.search(raw_comment)
                if match:
                    b_count = int(match.group(1))
                    g_id = match.group(2)
                    if b_count in tier_discount_by_count:
                        g_key = (b_count, g_id)
                        bundle_group_units[g_key] = bundle_group_units.get(g_key, 0) + unit_count
                        bundle_group_subtotal[g_key] = _money(
                            bundle_group_subtotal.get(g_key, 0.0) + _money(rate_val * unit_count)
                        )

        if (
            "Combo:" in raw_comment
            and not is_addon_line
            and code not in side_price_by_code
            and code not in drink_codes
        ):
            combo_burger_units += unit_count
        elif code in side_price_by_code:
            combo_price = side_price_by_code[code]
            for _ in range(unit_count):
                side_units.append((0 if is_marked_child else 1, rate_val, combo_price))
        elif code in drink_codes:
            for _ in range(unit_count):
                drink_units.append((0 if is_marked_child else 1, rate_val))

    kit_discount = 0.0
    if combo_burger_units > 0 and side_units and drink_units:
        side_units.sort(key=lambda item: item[0])
        drink_units.sort(key=lambda item: item[0])
        pair_count = min(combo_burger_units, len(side_units), len(drink_units))
        for idx in range(pair_count):
            _, side_rate, side_combo_price = side_units[idx]
            _, drink_rate = drink_units[idx]
            unit_disc = max(0.0, _money(side_rate + drink_rate - side_combo_price))
            kit_discount = _money(kit_discount + unit_disc)

    multi_burger_discount = 0.0
    for (b_count, g_id), units in bundle_group_units.items():
        complete_bundles = units // b_count
        if complete_bundles > 0:
            raw_disc = _money(complete_bundles * tier_discount_by_count[b_count])
            capped_disc = min(bundle_group_subtotal.get((b_count, g_id), 0.0), raw_disc)
            multi_burger_discount = _money(multi_burger_discount + capped_disc)

    return _money(kit_discount + multi_burger_discount)


def build_public_menu_payload(branch: str | None = None) -> dict:
    ctx = _resolve_store_context(branch)
    active_menu = ctx.get("active_menu")
    courses_meta = get_courses_metadata()

    has_is_addon = _has_column("URY Menu Item", "is_addon")
    has_row_desc = _has_column("URY Menu Item", "description")
    row_fields = ["name", "item", "item_name", "rate", "special_dish", "disabled", "course", "idx"]
    if has_is_addon:
        row_fields.append("is_addon")
    if has_row_desc:
        row_fields.append("description")

    menu_rows = (
        frappe.get_all(
            "URY Menu Item",
            filters={"parent": active_menu},
            fields=row_fields,
            order_by="idx asc, item_name asc",
        )
        if active_menu
        else []
    )

    all_codes = list({r.item for r in menu_rows if r.item})
    item_docs = (
        {
            d.name: d
            for d in frappe.get_all(
                "Item",
                filters={"name": ["in", all_codes]},
                fields=["name", "item_name", "image", "description", "disabled"],
            )
        }
        if all_codes
        else {}
    )

    addon_rows = [r for r in menu_rows if cint(r.get("is_addon"))]
    product_rows = [r for r in menu_rows if not cint(r.get("is_addon"))]

    active_addons = []
    active_addon_ids = set()
    for addon in addon_rows:
        item_doc = item_docs.get(addon.item) or {}
        if cint(addon.disabled) or cint(item_doc.get("disabled")):
            continue
        addon_entry = {
            "id": addon.item,
            "name": addon.item_name or item_doc.get("item_name") or addon.item,
            "price": flt(addon.rate or 0, 2),
        }
        active_addons.append(addon_entry)
        active_addon_ids.add(addon.item)

    addons_by_parent = _get_addons_by_parent([r.item for r in product_rows if r.item])

    public_items = []
    present_courses = []
    for row in product_rows:
        item_doc = item_docs.get(row.item) or {}
        is_available = not cint(row.disabled) and not cint(item_doc.get("disabled"))
        course_key = row.course or ""
        course_info = courses_meta.get(course_key) or {
            "name": course_key or "Geral",
            "label": format_course_label(course_key),
            "icon": "",
            "accepts_meat_point": _is_likely_meat_point_course(course_key),
        }
        if course_key and course_key not in present_courses:
            present_courses.append(course_key)

        item_name = row.item_name or item_doc.get("item_name") or row.item
        raw_desc = (
            row.get("description")
            if (has_row_desc and row.get("description"))
            else item_doc.get("description")
        )
        description = clean_item_description(raw_desc, item_name=item_name, item_code=row.item)
        image_url = item_doc.get("image") or ""
        linked_addons = [
            code for code in addons_by_parent.get(row.item, []) if code in active_addon_ids
        ]

        public_items.append(
            {
                "id": row.item,
                "item": row.item,
                "name": item_name,
                "item_name": item_name,
                "description": description,
                "category": course_info["label"],
                "course": course_key,
                "course_label": course_info["label"],
                "price": flt(row.rate or 0, 2),
                "rate": flt(row.rate or 0, 2),
                "image": image_url,
                "item_image": image_url,
                "featured": bool(cint(row.special_dish)),
                "special_dish": cint(row.special_dish),
                "available": bool(is_available),
                "acceptsMeatPoint": bool(course_info["accepts_meat_point"]),
                "addOnIds": linked_addons,
            }
        )

    categories_payload = []
    for course_key in present_courses:
        c_info = courses_meta.get(course_key) or {
            "name": course_key,
            "label": format_course_label(course_key),
            "icon": "",
            "accepts_meat_point": _is_likely_meat_point_course(course_key),
        }
        categories_payload.append(
            {
                "id": course_key,
                "label": c_info["label"],
                "icon": c_info["icon"],
                "acceptsMeatPoint": bool(c_info["accepts_meat_point"]),
            }
        )

    effective_fee = (
        ctx["default_delivery_fee"] if ctx["delivery_fee_mode"] == "fixed" else 0.0
    )
    combo_offer = get_active_combo_offer()
    multi_burger_combos = get_active_multi_burger_combos()

    return {
        "restaurantName": ctx["restaurant_name"],
        "restaurant_name": ctx["restaurant_name"],
        "branch": ctx["branch"],
        "menuName": active_menu,
        "menu_name": active_menu,
        "whatsappPhone": ctx["whatsapp_phone"],
        "whatsapp_phone": ctx["whatsapp_phone"],
        "instagramHandle": ctx.get("instagram_handle") or "periclesburger",
        "instagram_handle": ctx.get("instagram_handle") or "periclesburger",
        "deliveryFee": effective_fee,
        "delivery_fee": effective_fee,
        "deliveryFeeMode": ctx["delivery_fee_mode"],
        "delivery_fee_mode": ctx["delivery_fee_mode"],
        "pixKey": ctx["pix_key"],
        "pix_key": ctx["pix_key"],
        "storeAddress": ctx["store_address"],
        "store_address": ctx["store_address"],
        "storeStatus": ctx["store_status"],
        "store_status": ctx["store_status"],
        "currency": "BRL",
        "updatedAt": now_datetime().isoformat(),
        "comboOffer": combo_offer,
        "combo_offer": combo_offer,
        "multiBurgerCombos": multi_burger_combos,
        "multi_burger_combos": multi_burger_combos,
        "categories": categories_payload,
        "addOns": active_addons,
        "items": public_items,
    }


def _write_json_atomic(path: str, payload: dict):
    parent_dir = os.path.dirname(path)
    if not os.path.isdir(parent_dir):
        return
    fd, tmp_path = tempfile.mkstemp(prefix=".menu-", suffix=".json", dir=parent_dir)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.chmod(tmp_path, 0o664)
        os.replace(tmp_path, path)
    except Exception:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass
        raise


def sync_public_menu_json(branch: str | None = None) -> dict:
    """Regenerate static-menu/menu.json and ury/public/static-menu/menu.json from live DB."""
    payload = build_public_menu_payload(branch=branch)
    # Keep static file compact with canonical keys while preserving full public schema
    app_pkg_dir = frappe.get_app_path("ury")
    repo_root = os.path.dirname(app_pkg_dir)
    targets = [
        os.path.join(app_pkg_dir, "public", "static-menu", "menu.json"),
        os.path.join(repo_root, "static-menu", "menu.json"),
    ]
    for target in targets:
        try:
            _write_json_atomic(target, payload)
        except Exception:
            frappe.log_error(
                title="Static Menu Sync Warning",
                message=frappe.get_traceback(),
            )
    return payload


def sync_public_menu_hook(doc=None, method=None):
    """DocEvent hook wrapper — never aborts the main transaction if static write fails."""
    if doc and getattr(doc.flags, "ury_skip_public_sync", False):
        return
    if getattr(frappe.flags, "in_install", False) or getattr(
        frappe.flags, "in_migrate", False
    ):
        return
    try:
        sync_public_menu_json()
    except Exception:
        frappe.log_error(
            title="Menu Public JSON Sync Hook Error",
            message=frappe.get_traceback(),
        )


@frappe.whitelist()
def get_menu_management_data(branch: str | None = None) -> dict:
    ensure_unified_menu_bootstrap()
    ctx, menu_doc = _ensure_active_menu(branch)
    courses_meta = get_courses_metadata()

    all_codes = list({r.item for r in menu_doc.items if r.item})
    item_docs = (
        {
            d.name: d
            for d in frappe.get_all(
                "Item",
                filters={"name": ["in", all_codes]},
                fields=["name", "item_name", "image", "description", "disabled"],
            )
        }
        if all_codes
        else {}
    )

    product_rows = [r for r in menu_doc.items if not cint(getattr(r, "is_addon", 0))]
    addon_rows = [r for r in menu_doc.items if cint(getattr(r, "is_addon", 0))]

    addons_by_parent = _get_addons_by_parent([r.item for r in product_rows if r.item])

    items_out = []
    course_counts: dict[str, int] = {}
    for row in product_rows:
        item_doc = item_docs.get(row.item) or {}
        course_key = row.course or ""
        if course_key:
            course_counts[course_key] = course_counts.get(course_key, 0) + 1
        item_name = row.item_name or item_doc.get("item_name") or row.item
        raw_desc = getattr(row, "description", None) or item_doc.get("description")
        description = clean_item_description(raw_desc, item_name=item_name, item_code=row.item)
        course_info = courses_meta.get(course_key) or {
            "label": format_course_label(course_key),
            "accepts_meat_point": _is_likely_meat_point_course(course_key),
        }
        items_out.append(
            {
                "row_name": row.name,
                "item": row.item,
                "item_name": item_name,
                "description": description,
                "rate": flt(row.rate or 0, 2),
                "course": course_key,
                "course_label": course_info["label"],
                "accepts_meat_point": bool(course_info["accepts_meat_point"]),
                "image": item_doc.get("image") or getattr(row, "image", None) or "",
                "special_dish": cint(row.special_dish),
                "disabled": cint(row.disabled) or cint(item_doc.get("disabled")),
                "addon_items": addons_by_parent.get(row.item, []),
            }
        )

    # Reverse map: addon_code -> list of product item codes using it
    products_by_addon: dict[str, list[str]] = {}
    for parent_code, linked_list in addons_by_parent.items():
        for addon_code in linked_list:
            products_by_addon.setdefault(addon_code, []).append(parent_code)

    addons_out = []
    for row in addon_rows:
        item_doc = item_docs.get(row.item) or {}
        addons_out.append(
            {
                "row_name": row.name,
                "item": row.item,
                "item_name": row.item_name or item_doc.get("item_name") or row.item,
                "rate": flt(row.rate or 0, 2),
                "disabled": cint(row.disabled) or cint(item_doc.get("disabled")),
                "linked_items": products_by_addon.get(row.item, []),
            }
        )

    categories_out = []
    seen_courses = set()
    for name, meta in courses_meta.items():
        seen_courses.add(name)
        categories_out.append(
            {
                "name": name,
                "label": meta["label"],
                "icon": meta["icon"],
                "accepts_meat_point": bool(meta["accepts_meat_point"]),
                "item_count": course_counts.get(name, 0),
            }
        )
    for extra_course, cnt in course_counts.items():
        if extra_course and extra_course not in seen_courses:
            categories_out.append(
                {
                    "name": extra_course,
                    "label": format_course_label(extra_course),
                    "icon": "",
                    "accepts_meat_point": _is_likely_meat_point_course(extra_course),
                    "item_count": cnt,
                }
            )

    return {
        "menu": {
            "name": menu_doc.name,
            "branch": menu_doc.branch,
            "enabled": cint(menu_doc.enabled),
        },
        "store": {
            "restaurant_doc_name": ctx["restaurant_doc_name"],
            "restaurant_name": ctx["restaurant_name"],
            "branch": ctx["branch"],
            "whatsapp_phone": ctx["whatsapp_phone"],
            "default_delivery_fee": ctx["default_delivery_fee"],
            "public_menu_url": "/menu",
        },
        "categories": categories_out,
        "items": items_out,
        "addons": addons_out,
    }


@frappe.whitelist()
def save_menu_product(
    item_name: str,
    rate,
    course: str | None = None,
    description: str | None = None,
    image: str | None = None,
    special_dish=0,
    disabled=0,
    addon_items=None,
    item_code: str | None = None,
    new_course_name: str | None = None,
    new_course_accepts_meat_point=0,
    branch: str | None = None,
) -> dict:
    _require_menu_write_permission()

    clean_name = (item_name or "").strip()
    if not clean_name:
        frappe.throw(_("Product name is required."), frappe.ValidationError)

    parsed_rate = flt(rate, 2)
    if parsed_rate < 0:
        frappe.throw(_("Price cannot be negative."), frappe.ValidationError)

    if isinstance(addon_items, str):
        addon_items = json.loads(addon_items) if addon_items.strip() else []
    addon_codes = [str(a).strip() for a in (addon_items or []) if str(a).strip()]

    sanitized_image = (image or "").strip()
    if sanitized_image.startswith(("data:", "blob:")):
        frappe.throw(_("Invalid image URL. Please upload the image file first."), frappe.ValidationError)

    resolved_course = (course or "").strip()
    if new_course_name and new_course_name.strip():
        resolved_course = new_course_name.strip()
        if not frappe.db.exists("URY Menu Course", resolved_course):
            course_doc = frappe.get_doc(
                {
                    "doctype": "URY Menu Course",
                    "course": resolved_course,
                    "accepts_meat_point": 1 if cint(new_course_accepts_meat_point) else 0,
                }
            )
            course_doc.flags.ury_skip_public_sync = True
            course_doc.insert(ignore_permissions=True)

    clean_desc = clean_item_description(description, item_name=clean_name, item_code=item_code or clean_name)

    _ctx, menu_doc = _ensure_active_menu(branch)

    if item_code and frappe.db.exists("Item", item_code):
        target_code = item_code
        frappe.db.set_value(
            "Item",
            target_code,
            {
                "item_name": clean_name,
                "description": clean_desc or clean_name,
                "standard_rate": parsed_rate,
                "image": sanitized_image or None,
            },
        )
    else:
        existing_item = frappe.db.get_value("Item", {"item_name": clean_name}, "name")
        if existing_item and not any(r.item == existing_item for r in menu_doc.items):
            target_code = existing_item
            frappe.db.set_value(
                "Item",
                target_code,
                {
                    "item_name": clean_name,
                    "description": clean_desc or clean_name,
                    "standard_rate": parsed_rate,
                    "image": sanitized_image or None,
                },
            )
        else:
            candidate_code = clean_name
            suffix = 2
            while frappe.db.exists("Item", candidate_code):
                candidate_code = f"{clean_name} ({suffix})"
                suffix += 1
            item_doc = frappe.get_doc(
                {
                    "doctype": "Item",
                    "item_code": candidate_code,
                    "item_name": clean_name,
                    "description": clean_desc or clean_name,
                    "item_group": _get_default_item_group(),
                    "stock_uom": _get_default_stock_uom(),
                    "standard_rate": parsed_rate,
                    "is_sales_item": 1,
                    "is_stock_item": 0,
                    "image": sanitized_image or None,
                }
            )
            item_doc.flags.ury_skip_public_sync = True
            item_doc.insert(ignore_permissions=True)
            target_code = item_doc.name

    target_row = next((r for r in menu_doc.items if r.item == target_code), None)
    if target_row:
        target_row.item_name = clean_name
        target_row.description = clean_desc
        target_row.rate = parsed_rate
        target_row.course = resolved_course or None
        target_row.special_dish = 1 if cint(special_dish) else 0
        target_row.disabled = 1 if cint(disabled) else 0
        target_row.is_addon = 0
    else:
        menu_doc.append(
            "items",
            {
                "item": target_code,
                "item_name": clean_name,
                "description": clean_desc,
                "rate": parsed_rate,
                "course": resolved_course or None,
                "special_dish": 1 if cint(special_dish) else 0,
                "disabled": 1 if cint(disabled) else 0,
                "is_addon": 0,
            },
        )

    menu_doc.flags.ury_skip_public_sync = True
    menu_doc.save(ignore_permissions=True)

    _set_item_addons(target_code, addon_codes)
    sync_public_menu_json(branch=menu_doc.branch)

    return {"item": target_code, "menu": menu_doc.name}


@frappe.whitelist()
def toggle_menu_item_availability(
    item_code: str, disabled, branch: str | None = None
) -> dict:
    _require_menu_write_permission()
    if not item_code:
        frappe.throw(_("Product code is required."), frappe.ValidationError)

    _ctx, menu_doc = _ensure_active_menu(branch)
    new_disabled = 1 if cint(disabled) else 0

    matched = False
    for row in menu_doc.items:
        if row.item == item_code:
            frappe.db.set_value(
                "URY Menu Item", row.name, "disabled", new_disabled, update_modified=False
            )
            matched = True

    if not matched:
        frappe.throw(_("Item not found on the active menu."), frappe.DoesNotExistError)

    frappe.db.set_value(
        "URY Menu", menu_doc.name, "modified", now_datetime(), update_modified=False
    )
    sync_public_menu_json(branch=menu_doc.branch)

    return {"item": item_code, "disabled": new_disabled}


@frappe.whitelist()
def delete_menu_product(item_code: str, branch: str | None = None) -> dict:
    _require_menu_write_permission()
    if not item_code:
        frappe.throw(_("Product code is required."), frappe.ValidationError)

    _ctx, menu_doc = _ensure_active_menu(branch)
    remaining = [row for row in menu_doc.items if row.item != item_code]
    if len(remaining) == len(menu_doc.items):
        frappe.throw(_("Item not found on the active menu."), frappe.DoesNotExistError)

    menu_doc.set("items", remaining)
    menu_doc.flags.ury_skip_public_sync = True
    menu_doc.flags.ignore_mandatory = True
    menu_doc.save(ignore_permissions=True)

    # Clean any Item Add On references if this item was an add-on
    frappe.db.delete("Item Add On", {"item": item_code})
    sync_public_menu_json(branch=menu_doc.branch)
    return {"deleted": item_code}


@frappe.whitelist()
def save_menu_addon(
    addon_name: str,
    rate,
    disabled=0,
    addon_code: str | None = None,
    linked_items=None,
    branch: str | None = None,
) -> dict:
    _require_menu_write_permission()

    clean_name = (addon_name or "").strip()
    if not clean_name:
        frappe.throw(_("Add-on name is required."), frappe.ValidationError)

    parsed_rate = flt(rate, 2)
    if parsed_rate < 0:
        frappe.throw(_("Add-on price cannot be negative."), frappe.ValidationError)

    if isinstance(linked_items, str):
        linked_items = json.loads(linked_items) if linked_items.strip() else None

    _ctx, menu_doc = _ensure_active_menu(branch)

    if addon_code and frappe.db.exists("Item", addon_code):
        target_code = addon_code
        frappe.db.set_value(
            "Item",
            target_code,
            {"item_name": clean_name, "standard_rate": parsed_rate},
        )
    else:
        existing_item = frappe.db.get_value("Item", {"item_name": clean_name}, "name")
        if existing_item:
            target_code = existing_item
            frappe.db.set_value(
                "Item",
                target_code,
                {"item_name": clean_name, "standard_rate": parsed_rate},
            )
        else:
            item_doc = frappe.get_doc(
                {
                    "doctype": "Item",
                    "item_code": clean_name,
                    "item_name": clean_name,
                    "description": clean_name,
                    "item_group": _get_default_item_group(),
                    "stock_uom": _get_default_stock_uom(),
                    "standard_rate": parsed_rate,
                    "is_sales_item": 1,
                    "is_stock_item": 0,
                }
            )
            item_doc.flags.ury_skip_public_sync = True
            item_doc.insert(ignore_permissions=True)
            target_code = item_doc.name

    target_row = next((r for r in menu_doc.items if r.item == target_code), None)
    if target_row:
        target_row.item_name = clean_name
        target_row.rate = parsed_rate
        target_row.disabled = 1 if cint(disabled) else 0
        target_row.is_addon = 1
    else:
        menu_doc.append(
            "items",
            {
                "item": target_code,
                "item_name": clean_name,
                "rate": parsed_rate,
                "disabled": 1 if cint(disabled) else 0,
                "is_addon": 1,
            },
        )

    menu_doc.flags.ury_skip_public_sync = True
    menu_doc.save(ignore_permissions=True)

    # Update product-to-addon links if explicitly provided
    if linked_items is not None:
        desired_parents = {str(p).strip() for p in linked_items if str(p).strip()}
        product_codes = [
            r.item for r in menu_doc.items if not cint(getattr(r, "is_addon", 0))
        ]
        current_map = _get_addons_by_parent(product_codes)
        for p_code in product_codes:
            existing_addons = list(current_map.get(p_code, []))
            if p_code in desired_parents and target_code not in existing_addons:
                existing_addons.append(target_code)
                _set_item_addons(p_code, existing_addons)
            elif p_code not in desired_parents and target_code in existing_addons:
                existing_addons = [a for a in existing_addons if a != target_code]
                _set_item_addons(p_code, existing_addons)

    sync_public_menu_json(branch=menu_doc.branch)
    return {"item": target_code, "menu": menu_doc.name}


@frappe.whitelist()
def save_menu_category(
    course_name: str,
    accepts_meat_point=0,
    icon: str | None = None,
    existing_name: str | None = None,
) -> dict:
    _require_menu_write_permission()
    clean_course = (course_name or "").strip()
    if not clean_course:
        frappe.throw(_("Category name is required."), frappe.ValidationError)

    target_name = (existing_name or clean_course).strip()
    if frappe.db.exists("URY Menu Course", target_name):
        if clean_course != target_name:
            frappe.rename_doc(
                "URY Menu Course", target_name, clean_course, force=False
            )
            target_name = clean_course
        frappe.db.set_value(
            "URY Menu Course",
            target_name,
            {
                "accepts_meat_point": 1 if cint(accepts_meat_point) else 0,
                "icon": (icon or "").strip() or None,
            },
        )
    else:
        doc = frappe.get_doc(
            {
                "doctype": "URY Menu Course",
                "course": clean_course,
                "accepts_meat_point": 1 if cint(accepts_meat_point) else 0,
                "icon": (icon or "").strip() or None,
            }
        )
        doc.flags.ury_skip_public_sync = True
        doc.insert(ignore_permissions=True)
        target_name = doc.name

    sync_public_menu_json()
    return {
        "name": target_name,
        "label": format_course_label(target_name),
        "accepts_meat_point": bool(cint(accepts_meat_point)),
    }


@frappe.whitelist()
def save_store_menu_settings(
    whatsapp_phone: str | None = None,
    default_delivery_fee=0,
    branch: str | None = None,
) -> dict:
    _require_menu_write_permission()
    ctx = _resolve_store_context(branch)
    restaurant_name = ctx.get("restaurant_doc_name")
    if not restaurant_name:
        frappe.throw(_("Restaurant configuration not found."), frappe.DoesNotExistError)

    digits = re.sub(r"\D", "", whatsapp_phone or "")
    if digits and len(digits) < 10:
        frappe.throw(
            _("Enter a valid WhatsApp number with area code (DDD)."),
            frappe.ValidationError,
        )

    fee = flt(default_delivery_fee or 0, 2)
    if fee < 0:
        frappe.throw(_("Delivery fee cannot be negative."), frappe.ValidationError)

    frappe.db.set_value(
        "URY Restaurant",
        restaurant_name,
        {
            "whatsapp_phone": (whatsapp_phone or "").strip(),
            "default_delivery_fee": fee,
        },
    )
    if ctx.get("company") and digits:
        frappe.db.set_value(
            "Company",
            ctx["company"],
            "phone_no",
            (whatsapp_phone or "").strip(),
            update_modified=False,
        )

    sync_public_menu_json(branch=ctx.get("branch"))
    return {
        "whatsapp_phone": (whatsapp_phone or "").strip(),
        "default_delivery_fee": fee,
    }


@frappe.whitelist()
def import_menu_items_bulk(rows, branch: str | None = None) -> dict:
    _require_menu_write_permission()
    if isinstance(rows, str):
        rows = json.loads(rows)
    if not isinstance(rows, list) or not rows:
        frappe.throw(_("No items found in the imported file."), frappe.ValidationError)

    _ctx, menu_doc = _ensure_active_menu(branch)
    existing_by_name = {
        (r.item_name or r.item or "").strip().lower(): r for r in menu_doc.items
    }
    created_count = 0
    updated_count = 0

    for entry in rows:
        name = str(entry.get("name") or "").strip()
        if not name:
            continue
        course = str(entry.get("course") or "").strip()
        price = flt(entry.get("price") or 0, 2)
        description = clean_item_description(entry.get("description"), item_name=name)

        if course and not frappe.db.exists("URY Menu Course", course):
            c_doc = frappe.get_doc(
                {
                    "doctype": "URY Menu Course",
                    "course": course,
                    "accepts_meat_point": 1 if _is_likely_meat_point_course(course) else 0,
                }
            )
            c_doc.flags.ury_skip_public_sync = True
            c_doc.insert(ignore_permissions=True)

        existing_row = existing_by_name.get(name.lower())
        if existing_row:
            existing_row.rate = price
            if course:
                existing_row.course = course
            if description:
                existing_row.description = description
            existing_row.is_addon = 0
            updated_count += 1
        else:
            item_code = frappe.db.get_value("Item", {"item_name": name}, "name")
            if not item_code:
                item_doc = frappe.get_doc(
                    {
                        "doctype": "Item",
                        "item_code": name,
                        "item_name": name,
                        "description": description or name,
                        "item_group": _get_default_item_group(),
                        "stock_uom": _get_default_stock_uom(),
                        "standard_rate": price,
                        "is_sales_item": 1,
                        "is_stock_item": 0,
                    }
                )
                item_doc.flags.ury_skip_public_sync = True
                item_doc.insert(ignore_permissions=True)
                item_code = item_doc.name

            menu_doc.append(
                "items",
                {
                    "item": item_code,
                    "item_name": name,
                    "description": description,
                    "rate": price,
                    "course": course or None,
                    "is_addon": 0,
                    "disabled": 0,
                },
            )
            created_count += 1

    menu_doc.flags.ury_skip_public_sync = True
    menu_doc.save(ignore_permissions=True)
    sync_public_menu_json(branch=menu_doc.branch)

    return {"created": created_count, "updated": updated_count}
