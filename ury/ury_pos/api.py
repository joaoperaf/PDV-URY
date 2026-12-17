import frappe
import json
from frappe import _
from datetime import date, datetime, timedelta
from frappe.utils import validate_phone_number


#GetTable  decripted temporarily
# @frappe.whitelist()
# def getTable(room):
#     branch_name = getBranch()
#     tables = frappe.get_all(
#         "URY Table",
#         fields=["name", "occupied", "latest_invoice_time", "is_take_away", "restaurant_room","table_shape","no_of_seats","layout_x","layout_y"],
#         filters={"branch": branch_name,"restaurant_room":room,}
#     )
#     return tables

def resolve_restaurant_menu(branch, room=None, order_type=None, cashier=False):
    """
    Resolve and return menu for a given branch, room, and order type.

    Args:
        branch: Branch name string (already resolved)
        room: Optional room name
        order_type: Optional order type
        cashier: Boolean indicating if user is a cashier

    Returns:
        Dict with keys: items, modified_time, name
    """
    menu_items = []
    menu_items_with_image = []

    restaurant = frappe.db.get_value("URY Restaurant", {"branch": branch}, "name")

    if room:

        room_wise_menu = frappe.db.get_value(
            "URY Restaurant", restaurant, "room_wise_menu"
        )

        if room_wise_menu:
            menu = frappe.db.get_value(
                "Menu for Room",
                {"parent": restaurant, "room": room},
                "menu"
            )
            if not menu:
                 menu = frappe.db.get_value("URY Restaurant", restaurant, "active_menu")
        else:
            menu = frappe.db.get_value("URY Restaurant", restaurant, "active_menu")

    elif cashier and order_type:
        order_type_wise_menu = frappe.db.get_value(
            "URY Restaurant", restaurant, "order_type_wise_menu"
        )

        if order_type_wise_menu:
            menu = frappe.db.get_value(
                "Order Type Menu",
                {"parent": restaurant, "order_type": order_type},
                "menu"
            )
            if not menu:
                 menu = frappe.db.get_value("URY Restaurant", restaurant, "active_menu")

        else:
            menu = frappe.db.get_value("URY Restaurant", restaurant, "active_menu")

    # Default menu if nothing is selected
    else:
        menu = frappe.db.get_value("URY Restaurant", restaurant, "active_menu")

    if not menu:
        frappe.throw(_("Please set an active menu for Restaurant {0}").format(restaurant))

    from frappe.utils import cint, flt
    from ury.ury.api.menu_sync import (
        _get_addons_by_parent,
        clean_item_description,
        ensure_unified_menu_bootstrap,
        format_course_label,
        get_courses_metadata,
    )

    ensure_unified_menu_bootstrap()
    courses_meta = get_courses_metadata()

    row_fields = ["item", "item_name", "rate", "special_dish", "disabled", "course"]
    has_is_addon = bool(frappe.db.has_column("URY Menu Item", "is_addon"))
    has_row_desc = bool(frappe.db.has_column("URY Menu Item", "description"))
    if has_is_addon:
        row_fields.append("is_addon")
    if has_row_desc:
        row_fields.append("description")

    all_menu_rows = frappe.get_all(
        "URY Menu Item",
        filters={"parent": menu, "disabled": 0},
        fields=row_fields,
        order_by="item_name asc",
    )

    all_codes = list({r.item for r in all_menu_rows if r.item})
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

    active_addon_map = {}
    product_rows = []
    for row in all_menu_rows:
        item_doc = item_docs.get(row.item) or {}
        if cint(item_doc.get("disabled")):
            continue
        if has_is_addon and cint(row.get("is_addon")):
            active_addon_map[row.item] = {
                "id": row.item,
                "name": row.item_name or item_doc.get("item_name") or row.item,
                "price": flt(row.rate or 0, 2),
            }
        else:
            product_rows.append(row)

    addons_by_parent = _get_addons_by_parent([r.item for r in product_rows if r.item])

    menu_items_with_image = []
    for item in product_rows:
        item_doc = item_docs.get(item.item) or {}
        raw_desc = (
            item.get("description")
            if (has_row_desc and item.get("description"))
            else item_doc.get("description")
        )
        display_name = _(item.item_name) if item.item_name else item.item_name
        description = clean_item_description(
            raw_desc, item_name=item.item_name or "", item_code=item.item or ""
        )
        c_meta = courses_meta.get(item.course or "")
        accepts_meat_point = bool(c_meta["accepts_meat_point"]) if c_meta else False
        course_label = (
            c_meta["label"]
            if c_meta
            else (format_course_label(item.course) if item.course else item.course)
        )
        resolved_addons = [
            active_addon_map[code]
            for code in addons_by_parent.get(item.item, [])
            if code in active_addon_map
        ]

        menu_items_with_image.append(
            {
                "item": item.item,
                "item_name": display_name,
                "description": description,
                "rate": item.rate,
                "special_dish": item.special_dish,
                "disabled": item.disabled,
                "item_image": item_doc.get("image"),
                "course": item.course,
                "course_label": course_label,
                "accepts_meat_point": accepts_meat_point,
                "addons": resolved_addons,
            }
        )
    from ury.ury.api.menu_sync import (
        get_active_combo_offer,
        get_active_multi_burger_combos,
    )

    modified = frappe.db.get_value("URY Menu", menu, "modified")

    return {
        "items": menu_items_with_image,
        "modified_time": modified,
        "name": menu,
        "combo_offer": get_active_combo_offer(),
        "multi_burger_combos": get_active_multi_burger_combos(),
    }

@frappe.whitelist()
def getRestaurantMenu(pos_profile, room=None, order_type=None):
    user_role = frappe.get_roles()

    pos_profile = frappe.get_doc("POS Profile", pos_profile)

    cashier = any(
        role.role in user_role for role in pos_profile.role_allowed_for_billing
    )
    branch_name = getBranch()

    return resolve_restaurant_menu(branch_name, room, order_type, cashier)

@frappe.whitelist()
def getMenuCourses():
    from ury.ury.api.menu_sync import get_courses_metadata

    courses_meta = get_courses_metadata()
    return [
        {
            "name": meta["name"],
            "label": meta["label"],
            "icon": meta["icon"] or None,
            "accepts_meat_point": meta["accepts_meat_point"],
        }
        for meta in courses_meta.values()
    ]

@frappe.whitelist()
def getBranch():
    user = frappe.session.user
    sql_query = """
        SELECT b.branch
        FROM `tabURY User` AS a
        INNER JOIN `tabBranch` AS b ON a.parent = b.name
        WHERE a.user = %s
    """
    branch_array = frappe.db.sql(sql_query, user, as_dict=True)
    if not branch_array:
        frappe.throw(_("User is not Associated with any Branch.Please refresh Page"))

    branch_name = branch_array[0].get("branch")

    return branch_name

@frappe.whitelist()
def getBranchRoom():
    user = frappe.session.user
    sql_query = """
        SELECT b.branch , a.room
        FROM `tabURY User` AS a
        INNER JOIN `tabBranch` AS b ON a.parent = b.name
        WHERE a.user = %s
    """
    branch_array = frappe.db.sql(sql_query, user, as_dict=True)
    
    branch_name = branch_array[0].get("branch")
    room_name = branch_array[0].get("room")

    if not branch_name:
        frappe.throw(_("Branch information is missing for the user. Please contact your administrator."))

    if not room_name:
        frappe.throw(_("No room assigned to this user. Please contact your administrator."))

    return [{
        "name":room_name ,
        "branch": branch_name,
    }]

@frappe.whitelist()
def getRoom():
    user = frappe.session.user
    sql_query = """
        SELECT b.branch, a.room
        FROM `tabURY User` AS a
        INNER JOIN `tabBranch` AS b ON a.parent = b.name
        WHERE a.user = %s
    """
    branch_array = frappe.db.sql(sql_query, user, as_dict=True)
    
    if not branch_array:
        frappe.throw(_("No branch or room information found for the user. Please contact your administrator."))
    
    room_details = [
        {
            "name": row.get("room"),
            "branch": row.get("branch")
        } 
        for row in branch_array
    ]

    return room_details

@frappe.whitelist()
def getModeOfPayment():
    posDetails = getPosProfile()
    posProfile = posDetails["pos_profile"]
    posProfiles = frappe.get_doc("POS Profile", posProfile)
    mode_of_payments = posProfiles.payments
    modeOfPayments = []
    for mop in mode_of_payments:
        modeOfPayments.append(
            {"mode_of_payment": mop.mode_of_payment, "opening_amount": float(0)}
        )
    return modeOfPayments


def format_merged_table_label(primary, merged_tables=None):
    if not primary:
        return ""
    partners = [p.strip() for p in (merged_tables or "").split(",") if p.strip()]
    if not partners:
        return primary
    return " + ".join([primary] + sorted(partners))


def _backfill_split_groups(invoices):
    parent_names = [
        inv["custom_split_from"]
        for inv in invoices
        if inv.get("custom_split_from") and not inv.get("custom_split_group")
    ]
    if not parent_names:
        return

    parent_rows = frappe.get_all(
        "POS Invoice",
        filters={"name": ["in", parent_names]},
        fields=["name", "custom_split_group"],
    )
    parent_group_map = {
        row.name: row.custom_split_group
        for row in parent_rows
        if row.custom_split_group
    }
    for inv in invoices:
        if not inv.get("custom_split_group") and inv.get("custom_split_from"):
            inv["custom_split_group"] = parent_group_map.get(inv["custom_split_from"])


def _enrich_split_group_meta(invoices):
    if not invoices:
        return invoices

    _backfill_split_groups(invoices)

    groups = list(
        {inv.get("custom_split_group") for inv in invoices if inv.get("custom_split_group")}
    )
    if not groups:
        for inv in invoices:
            inv["split_index"] = 0
            inv["split_total"] = 0
            inv["split_siblings"] = []
        return invoices

    group_members = frappe.db.sql(
        """
        SELECT name, custom_split_group
        FROM `tabPOS Invoice`
        WHERE custom_split_group IN %(groups)s AND docstatus < 2
        ORDER BY creation asc
        """,
        {"groups": groups},
        as_dict=True,
    )

    group_order = {}
    for row in group_members:
        group_order.setdefault(row.custom_split_group, []).append(row.name)

    for group, names in list(group_order.items()):
        children = frappe.get_all(
            "POS Invoice",
            filters={"custom_split_from": ["in", names], "docstatus": ["<", 2]},
            fields=["name"],
            order_by="creation asc",
        )
        for child in children:
            if child.name not in names:
                names.append(child.name)

    for inv in invoices:
        group = inv.get("custom_split_group")
        if not group or group not in group_order:
            inv["split_index"] = 0
            inv["split_total"] = 0
            inv["split_siblings"] = []
            continue
        names = group_order[group]
        inv["split_total"] = len(names)
        inv["split_siblings"] = [name for name in names if name != inv["name"]]
        try:
            inv["split_index"] = names.index(inv["name"]) + 1
        except ValueError:
            inv["split_index"] = 0
            inv["split_total"] = 0
            inv["split_siblings"] = []

    return invoices


@frappe.whitelist()
def get_split_group(invoice):
    pos_invoice = frappe.get_doc("POS Invoice", invoice)
    
    if not frappe.has_permission("POS Invoice", "read", doc=pos_invoice):
        frappe.throw(frappe._("Not permitted to view this order"), frappe.PermissionError)
        
    user_branch = getBranch()
    if pos_invoice.branch and user_branch and pos_invoice.branch != user_branch:
        frappe.throw(frappe._("Not permitted to view orders outside your active branch"), frappe.PermissionError)

    group = pos_invoice.custom_split_group
    if not group:
        split_from = frappe.db.get_value("POS Invoice", invoice, "custom_split_from")
        if split_from:
            group = frappe.db.get_value("POS Invoice", split_from, "custom_split_group")
    if not group:
        return {"invoices": [], "current": invoice, "group": None}

    split_fields = [
        "name",
        "custom_split_from",
        "custom_split_group",
        "invoice_printed",
        "restaurant_table",
        "custom_merged_tables",
        "rounded_total",
        "grand_total",
        "customer",
        "customer_name",
        "status",
        "docstatus",
        "posting_date",
        "posting_time",
        "order_type",
        "cashier",
        "waiter",
        "mobile_number",
        "net_total",
        "total_taxes_and_charges",
        "creation",
        "branch",
        "additional_discount_percentage",
        "discount_amount",
    ]

    invoices = frappe.get_all(
        "POS Invoice",
        filters={"custom_split_group": group, "docstatus": ["<", 2]},
        fields=split_fields,
        order_by="creation asc",
    )

    member_names = [inv["name"] for inv in invoices]
    if member_names:
        children = frappe.get_all(
            "POS Invoice",
            filters={"custom_split_from": ["in", member_names], "docstatus": ["<", 2]},
            fields=split_fields,
            order_by="creation asc",
        )
        existing = {inv["name"] for inv in invoices}
        for child in children:
            if child.name not in existing:
                invoices.append(child)
                existing.add(child.name)

    invoices.sort(key=lambda row: row.get("creation") or row.get("name"))

    valid_invoices = []
    for inv in invoices:
        if inv.get("branch") and user_branch and inv.get("branch") != user_branch:
            continue
        if not frappe.has_permission("POS Invoice", "read", doc=inv.get("name")):
            continue
        valid_invoices.append(inv)
    invoices = valid_invoices

    total = len(invoices)
    for index, inv in enumerate(invoices, start=1):
        inv["split_index"] = index
        inv["split_total"] = total
        inv["is_original"] = not inv.get("custom_split_from")
        inv["split_siblings"] = [row["name"] for row in invoices if row["name"] != inv["name"]]

    return {"invoices": invoices, "current": invoice, "group": group}


@frappe.whitelist()
def getInvoiceForCashier(status, cashier, limit, limit_start):
    branch = getBranch()
    updatedlist = []
    limit = int(limit)+1
    limit_start = int(limit_start)
    # KDS dispatch is an operational state, independent from POS Invoice.status.
    # Keep the invoice financially open until payment.
    if status == "Draft":
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, status, mobile_number, 
                posting_date, rounded_total, order_type,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched' ELSE NULL END AS operational_status
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s AND cashier = %s
            AND (invoice_printed = 1 OR (invoice_printed = 0 AND COALESCE(restaurant_table, '') = ''))
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, status, cashier, limit,limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)
    elif status == "Unbilled":
        
        docstatus = "Draft"
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, status, mobile_number, 
                posting_date, rounded_total, order_type,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched' ELSE NULL END AS operational_status
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s AND cashier = %s
            AND (invoice_printed = 0 AND restaurant_table IS NOT NULL)
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, docstatus, cashier, limit, limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)
    elif status == "Recently Paid":
        docstatus = "Paid"
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, status, mobile_number,
                posting_date, rounded_total, order_type,additional_discount_percentage,discount_amount,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched' ELSE NULL END AS operational_status
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s AND cashier = %s
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, docstatus, cashier, limit, limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)    
    elif status == "Cancelled":
        invoices = frappe.db.sql(
            """
            SELECT
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time,
                total_taxes_and_charges, customer, status, mobile_number,
                posting_date, rounded_total, order_type, cancel_reason,
                additional_discount_percentage, discount_amount
            FROM `tabPOS Invoice`
            WHERE branch = %s AND status = 'Cancelled' AND cashier = %s
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, cashier, limit, limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)
    else:
        
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, status, mobile_number,
                posting_date, rounded_total, order_type,additional_discount_percentage,discount_amount
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s AND cashier = %s
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, status, cashier, limit, limit_start),
            as_dict=True,
        )

        updatedlist.extend(invoices)
    if len(updatedlist) == limit and status != "Recently Paid":
            next = True
            updatedlist.pop()
    else:
            next = False   
    return  { "data":updatedlist,"next":next}



@frappe.whitelist()
def getPosInvoice(status, limit, limit_start):
    branch = getBranch()
    updatedlist = []
    limit = int(limit)+1
    limit_start = int(limit_start)
    if status == "Draft":
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, customer_name, custom_comments, status, mobile_number,
                posting_date, rounded_total, order_type,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched'
                WHEN NOT EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.docstatus = 1
                ) THEN 'Pending Kitchen'
                ELSE NULL END AS operational_status,
                custom_split_group, custom_split_from,
                custom_merged_pos_invoice, custom_merged_total,
                additional_discount_percentage, discount_amount
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s 
            AND (invoice_printed = 1 OR (invoice_printed = 0 AND COALESCE(restaurant_table, '') = ''))
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, status, limit,limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)
    elif status == "Unbilled":
        
        docstatus = "Draft"
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, customer_name, custom_comments, status, mobile_number,
                posting_date, rounded_total, order_type,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched'
                WHEN NOT EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.docstatus = 1
                ) THEN 'Pending Kitchen'
                ELSE NULL END AS operational_status,
                custom_split_group, custom_split_from,
                custom_merged_pos_invoice, custom_merged_total,
                additional_discount_percentage, discount_amount
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s 
            AND (invoice_printed = 0 AND restaurant_table IS NOT NULL)
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, docstatus, limit, limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)
    elif status == "Recently Paid":
        docstatus = "Paid"
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, customer_name, custom_comments, status, mobile_number,
                posting_date, rounded_total, order_type, additional_discount_percentage,
                discount_amount,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched' ELSE NULL END AS operational_status,
                custom_split_group, custom_split_from,
                custom_merged_pos_invoice, custom_merged_total
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s 
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, docstatus, limit, limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)    
    elif status == "Cancelled":
        invoices = frappe.db.sql(
            """
            SELECT
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time,
                total_taxes_and_charges, customer, customer_name, custom_comments, status, mobile_number,
                posting_date, rounded_total, order_type, cancel_reason,
                additional_discount_percentage, discount_amount,
                custom_split_group, custom_split_from,
                custom_merged_pos_invoice, custom_merged_total
            FROM `tabPOS Invoice`
            WHERE branch = %s AND status = 'Cancelled'
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, limit, limit_start),
            as_dict=True,
        )
        updatedlist.extend(invoices)
    else:
        
        invoices = frappe.db.sql(
            """
            SELECT 
                name, invoice_printed, grand_total, restaurant_table, custom_merged_tables,
                cashier, waiter, net_total, posting_time, 
                total_taxes_and_charges, customer, customer_name, custom_comments, status, mobile_number,
                posting_date, rounded_total, order_type, additional_discount_percentage,
                discount_amount,
                CASE WHEN EXISTS (
                    SELECT 1 FROM `tabURY KOT` kot
                    WHERE kot.invoice = `tabPOS Invoice`.name
                      AND kot.order_status = 'Served'
                      AND kot.docstatus = 1
                ) THEN 'Dispatched' ELSE NULL END AS operational_status,
                custom_split_group, custom_split_from,
                custom_merged_pos_invoice, custom_merged_total
            FROM `tabPOS Invoice` 
            WHERE branch = %s AND status = %s 
            ORDER BY modified desc
            LIMIT %s OFFSET %s
            """,
            (branch, status, limit, limit_start),
            as_dict=True,
        )

        updatedlist.extend(invoices)
    if len(updatedlist) == limit and status != "Recently Paid":
            next = True
            updatedlist.pop()
    else:
            next = False
    updatedlist = _enrich_split_group_meta(updatedlist)
    return  { "data":updatedlist,"next":next}


@frappe.whitelist()
def searchPosInvoice(query,status):
    if not query:
        return {"data": [], "next": False}
    query = query.lower()
    filters = {"status": "Paid" if status == "Recently Paid" else status}
    
    try:
        branch = getBranch()
    except frappe.ValidationError:
        if frappe.session.user == "Administrator" or "System Manager" in frappe.get_roles():
            branch = None
        else:
            raise
            
    if branch:
        filters["branch"] = branch

    # Add additional conditions for Unbilled status
    if status == "Unbilled":
        filters.update({
            "status":"draft",
            "restaurant_table": ["not in", [None, ""]],  # Check if restaurant_table has value
            "invoice_printed": 0  # Check if invoice_printed is 0
        })
    pos_invoices = frappe.get_all(
        "POS Invoice",
        filters=filters,           
        or_filters=[
            ["name", "like", f"%{query}%"],
            ["customer", "like", f"%{query}%"],
            ["mobile_number", "like", f"%{query}%"],
        ],
        fields=[
            "name",
            "customer",
            "customer_name",
            "custom_comments",
            "grand_total",
            "posting_date",
            "posting_time",
            "order_type",
            "restaurant_table",
            "custom_merged_tables",
            "status",
            "cancel_reason",
            "rounded_total",
            "net_total",
            "mobile_number",
            "invoice_printed",
            "cashier",
            "waiter",
            "total_taxes_and_charges",
            "custom_split_group",
            "custom_split_from",
            "custom_merged_pos_invoice",
            "custom_merged_total",
            "additional_discount_percentage",
            "discount_amount"
        ],
        limit_page_length=10 
    )
    pos_invoices = _enrich_split_group_meta(pos_invoices)
    
    return {"data": pos_invoices, "next": len(pos_invoices) == 10}
    

@frappe.whitelist()
def get_select_field_options():
    options = frappe.get_meta("POS Invoice").get_field("order_type").options
    if options:
        return [{"name": option} for option in options.split("\n")]
    else:
        return []


@frappe.whitelist()
def fav_items(customer):
    if not frappe.has_permission("Customer", "read", customer):
        frappe.throw(_("Not permitted to access this Customer"), frappe.PermissionError)

    filters = {"customer": customer}
    try:
        branch = getBranch()
        if branch:
            filters["branch"] = branch
    except frappe.exceptions.ValidationError:
        # Fallback if getBranch() throws (e.g., Administrator with no branch)
        pass

    pos_invoices = frappe.get_all(
        "POS Invoice", filters=filters, fields=["name"]
    )
    item_qty = {}

    for invoice in pos_invoices:
        pos_invoice = frappe.get_doc("POS Invoice", invoice.name)
        for item in pos_invoice.items:
            item_name = item.item_name
            qty = item.qty
            if item_name not in item_qty:
                item_qty[item_name] = 0
            item_qty[item_name] += qty

    favorite_items = [
        {"item_name": item_name, "qty": qty} for item_name, qty in item_qty.items()
    ]
    return favorite_items

@frappe.whitelist()
def getCashier(room):
    branch = getBranch()
    cashier = None
    pos_opening_list = frappe.db.sql("""
        SELECT DISTINCT `tabPOS Opening Entry`.name 
        FROM `tabPOS Opening Entry`
        INNER JOIN `tabMultiple Rooms` 
        ON `tabMultiple Rooms`.parent = `tabPOS Opening Entry`.name
        WHERE `tabPOS Opening Entry`.branch = %s
        AND `tabPOS Opening Entry`.status = 'Open'
        AND `tabPOS Opening Entry`.docstatus = 1
        AND `tabMultiple Rooms`.room = %s
    """, (branch, room), as_dict=True)
    if pos_opening_list:
        cashier = frappe.db.get_value(
            "POS Opening Entry",
            {"name": pos_opening_list[0].name},
            "user",)
    return cashier       
    

@frappe.whitelist()
def getPosProfile():
    branchName = getBranch()
    waiter = frappe.session.user
    bill_present = False
    qz_host = None
    printer = None
    cashier = None
    owner = None
    posProfile = frappe.db.exists("POS Profile", {"branch": branchName})
    pos_profiles = frappe.get_doc("POS Profile", posProfile)
    disable_rounded_total = 1
    

    if pos_profiles.branch == branchName:
        pos_profile_name = pos_profiles.name
        warehouse = pos_profiles.warehouse
        branch = pos_profiles.branch
        company = pos_profiles.company
        tableAttention = pos_profiles.table_attention_time
        get_cashier = frappe.get_doc("POS Profile", pos_profile_name)
        from ury.ury.api.ury_print import (
            DEFAULT_THERMAL_PRINT_FORMAT,
            ensure_thermal_print_formats,
        )

        ensure_thermal_print_formats(set_default_on_empty_profiles=True)
        print_format = pos_profiles.print_format or DEFAULT_THERMAL_PRINT_FORMAT
        paid_limit=pos_profiles.paid_limit
        enable_discount = pos_profiles.custom_enable_discount
        multiple_cashier = pos_profiles.custom_enable_multiple_cashier
        edit_order_type = pos_profiles.custom_edit_order_type
        enable_kot_reprint = pos_profiles.custom_enable_kot_reprint
        if multiple_cashier:
            details = getBranchRoom()
            room = details[0].get('name') 
            branch = details[0].get('branch')

            pos_opening_list = frappe.db.sql("""
                SELECT DISTINCT `tabPOS Opening Entry`.name 
                FROM `tabPOS Opening Entry`
                INNER JOIN `tabMultiple Rooms` 
                ON `tabMultiple Rooms`.parent = `tabPOS Opening Entry`.name
                WHERE `tabPOS Opening Entry`.branch = %s
                AND `tabPOS Opening Entry`.status = 'Open'
                AND `tabPOS Opening Entry`.docstatus = 1
                AND `tabMultiple Rooms`.room = %s
            """, (branch, room), as_dict=True)
            if pos_opening_list:
                pos_opened_cashier = frappe.db.get_value(
                    "POS Opening Entry",
                    {"name": pos_opening_list[0].name},
                    "user",)
            else:
                pos_opened_cashier = None
            for user_details in get_cashier.applicable_for_users:
                if user_details.custom_main_cashier:
                    owner = user_details.user
                
                if frappe.session.user == owner:
                    cashier = owner
                else:
                    cashier = pos_opened_cashier    
                
        else:
            applicable_users = [u.user for u in get_cashier.applicable_for_users]
            if frappe.session.user in applicable_users:
                cashier = frappe.session.user
                owner = frappe.session.user
            elif applicable_users:
                cashier = applicable_users[0]
                owner = applicable_users[0]
            else:
                cashier = frappe.session.user
                owner = frappe.session.user
        
        qz_print = pos_profiles.qz_print
        print_type = None

        printers = []
        for pos_profile in pos_profiles.printer_settings:
            
            if pos_profile.bill == 1:
                printers.append(pos_profile.printer)
                bill_present = True
                
        if printers:
            printer = ",".join(printers)

        if qz_print == 1:
            print_type = "qz"
            qz_host = pos_profiles.qz_host

        elif bill_present == True:
            print_type = "network"

        else:
            print_type = "socket"

    default_delivery_fee = 0.0
    whatsapp_phone = ""
    if pos_profiles.restaurant:
        rest_fields = []
        if frappe.db.has_column("URY Restaurant", "default_delivery_fee"):
            rest_fields.append("default_delivery_fee")
        if frappe.db.has_column("URY Restaurant", "whatsapp_phone"):
            rest_fields.append("whatsapp_phone")
        if rest_fields:
            rest_meta = frappe.db.get_value(
                "URY Restaurant", pos_profiles.restaurant, rest_fields, as_dict=True
            ) or {}
            default_delivery_fee = float(rest_meta.get("default_delivery_fee") or 0)
            whatsapp_phone = rest_meta.get("whatsapp_phone") or ""

    invoice_details = {
        "pos_profile": pos_profile_name,
        "branch": branch,
        "restaurant": pos_profiles.restaurant,
        "company": company,
        "waiter": waiter,
        "warehouse": warehouse,
        "cashier": cashier,
        "print_format": print_format,
        "qz_print": qz_print,
        "qz_host": qz_host,
        "printer": printer,
        "print_type": print_type,
        "tableAttention": tableAttention,
        "paid_limit":paid_limit,
        "disable_rounded_total":disable_rounded_total,
        "enable_discount":enable_discount,
        "multiple_cashier":multiple_cashier,
        "owner":owner,
        "edit_order_type":edit_order_type,
        "enable_kot_reprint":enable_kot_reprint,
        "default_delivery_fee": default_delivery_fee,
        "whatsapp_phone": whatsapp_phone,
    }

    return invoice_details


@frappe.whitelist()
def getPosInvoiceItems(invoice):
    itemDetails = []
    taxDetails = []
    orderdItems = frappe.get_doc("POS Invoice", invoice)
    
    if not frappe.has_permission("POS Invoice", "read", doc=orderdItems):
        frappe.throw(frappe._("Not permitted to view this order"), frappe.PermissionError)
        
    user_branch = getBranch()
    if orderdItems.branch and user_branch and orderdItems.branch != user_branch:
        frappe.throw(frappe._("Not permitted to view orders outside your active branch"), frappe.PermissionError)

    posItems = orderdItems.items
    for items in posItems:
        itemDetails.append(
            {
                "name": items.name,
                "item_name": items.item_name,
                "qty": items.qty,
                "rate": items.rate,
                "amount": items.amount,
                "comment": items.get("comment") or "",
            }
        )
    taxDetail = orderdItems.taxes
    for tax in taxDetail:
        description = tax.description
        rate = tax.tax_amount
        taxDetails.append(
            {
                "description": description,
                "rate": rate,
            }
        )
    return itemDetails, taxDetails


@frappe.whitelist()
def posOpening():
    branchName = getBranch()
    pos_opening_list = frappe.get_all(
        "POS Opening Entry",
        fields=["name", "docstatus", "status", "posting_date"],
        filters={"branch": branchName},
    )
    flag = 1
    for pos_opening in pos_opening_list:
        if pos_opening.status == "Open" and pos_opening.docstatus == 1:
            flag = 0
    if flag == 1:
        frappe.msgprint(title=_("Message"), indicator="red", msg=_("Please Open POS Entry"))
    return flag


@frappe.whitelist()
def getAggregator():
    branchName = getBranch()
    aggregatorList = frappe.get_all(
        "Aggregator Settings",
        fields=["customer"],
        filters={"parent": branchName, "parenttype": "Branch"},
    )
    return aggregatorList


@frappe.whitelist()
def getAggregatorItem(aggregator):
    branchName = getBranch()
    priceList = frappe.db.get_value(
        "Aggregator Settings",
        {"customer": aggregator, "parent": branchName, "parenttype": "Branch"},
        "price_list",
    )

    # Map of custom rates from Item Price for this aggregator's price list
    custom_prices = {}
    if priceList:
        aggregator_prices = frappe.get_all(
            "Item Price",
            fields=["item_code", "item_name", "price_list_rate"],
            filters={"selling": 1, "price_list": priceList},
        )
        for row in aggregator_prices:
            custom_prices[row.item_code] = row

    # Start from the restaurant's active menu so categories, images and courses work out of the box
    try:
        base_menu = resolve_restaurant_menu(branchName, order_type="Aggregators", cashier=True)
        base_items = base_menu.get("items", [])
    except Exception:
        base_items = []

    result = []
    seen_codes = set()
    for menu_item in base_items:
        code = menu_item.get("item")
        seen_codes.add(code)
        rate = custom_prices[code].price_list_rate if code in custom_prices else menu_item.get("rate")
        result.append(
            {
                **menu_item,
                "rate": rate,
            }
        )

    # Also include any Item Price entries that aren't in the active menu (excluding add-ons and paused items)
    has_is_addon = bool(frappe.db.has_column("URY Menu Item", "is_addon"))
    for code, row in custom_prices.items():
        if code not in seen_codes and not frappe.db.get_value("Item", code, "disabled"):
            menu_row_meta = frappe.db.get_value(
                "URY Menu Item",
                {"item": code},
                ["course", "disabled"] + (["is_addon"] if has_is_addon else []),
                as_dict=True,
            )
            if menu_row_meta and (menu_row_meta.get("disabled") or menu_row_meta.get("is_addon")):
                continue
            course = menu_row_meta.get("course") if menu_row_meta else None
            result.append(
                {
                    "item": row.item_code,
                    "item_name": _(row.item_name) if row.item_name else row.item_name,
                    "rate": row.price_list_rate,
                    "item_image": frappe.db.get_value("Item", row.item_code, "image"),
                    "course": course,
                    "course_label": _(course) if course else course,
                }
            )

    return result

@frappe.whitelist()
def getAggregatorMOP(aggregator):
    branchName = getBranch()
    
    modeOfPayment = frappe.db.get_value(
        "Aggregator Settings",
        {"customer": aggregator, "parent": branchName, "parenttype": "Branch"},
        "mode_of_payments",
    )
    if modeOfPayment:
        company = frappe.defaults.get_user_default("Company") or frappe.db.get_single_value("Global Defaults", "default_company") or frappe.db.get_value("Company", {}, "name")
        if company and not frappe.db.exists("Mode of Payment Account", {"parent": modeOfPayment, "company": company}):
            default_acc = (
                frappe.db.get_value("Company", company, "default_bank_account")
                or frappe.db.get_value("Company", company, "default_cash_account")
                or frappe.db.get_value("Account", {"company": company, "account_type": ["in", ["Bank", "Cash"]], "is_group": 0}, "name")
            )
            if default_acc:
                mop_doc = frappe.get_doc("Mode of Payment", modeOfPayment)
                mop_doc.append("accounts", {"company": company, "default_account": default_acc})
                mop_doc.save(ignore_permissions=True)
                frappe.db.commit()

    modeOfPaymentsList = []
    modeOfPaymentsList.append(
            {"mode_of_payment": modeOfPayment, "opening_amount": float(0)}
    )
    return modeOfPaymentsList


@frappe.whitelist()
def create_customer(
    customer_name,
    mobile_number=None,
    customer_group="Individual",
    territory="All Territories",
    address=None,
):
    if not frappe.has_permission("Customer", "create"):
        frappe.throw(_("Not permitted to create customers"), frappe.PermissionError)

    customer_name = (customer_name or "").strip()
    mobile_number = (mobile_number or "").strip()
    clean_address = (address or "").strip()

    if not customer_name:
        frappe.throw(_("Customer name is required"))
    if mobile_number:
        try:
            validate_phone_number(mobile_number, throw=True)
        except Exception:
            frappe.throw(_("Invalid mobile number format"))

    if not frappe.db.exists("Territory", territory):
        territory = frappe.db.get_value("Territory", {}, "name") or "All Territories"
    if not frappe.db.exists("Customer Group", customer_group):
        customer_group = frappe.db.get_value("Customer Group", {}, "name") or "Individual"

    """Create a new customer"""
    try:
        customer_doc_data = {
            "doctype": "Customer",
            "customer_name": customer_name,
            "customer_group": customer_group,
            "territory": territory,
        }
        if mobile_number:
            customer_doc_data["mobile_number"] = mobile_number
        if clean_address:
            customer_doc_data["customer_details"] = clean_address
            customer_doc_data["primary_address"] = clean_address

        customer = frappe.get_doc(customer_doc_data)
        customer.insert()
        frappe.db.commit()

        return {
            "status": "success",
            "message": _("Customer created successfully"),
            "name": customer.name,
            "customer_name": customer.customer_name,
            "mobile_number": customer.mobile_number or "",
            "address": customer.customer_details or customer.primary_address or "",
            "customer_group": customer_group,
            "territory": territory,
        }

    except Exception as e:
        frappe.log_error(message=frappe.get_traceback(), title="Customer Creation Failed")
        return {
            "status": "error",
            "message": str(e),
        }

@frappe.whitelist()
def get_open_pos_opening_entries(pos_profile):
    """Currently open (status=Open, submitted) POS Opening Entries for the
    given POS Profile. Backs the React Closing flow (pos-closing-api.ts's
    getOpenPosOpeningEntries) so it can find the requesting user's own
    session -- referenced there since the POSClosingDialog work landed, but
    never actually implemented until now (found via a live E2E test: the
    Close Shift dialog failed outright with "no attribute
    'get_open_pos_opening_entries'").

    Read-only, no cross-branch/company filtering beyond `pos_profile` itself
    -- matches this file's existing convention for closing-flow helpers
    (validate_pos_close, _get_main_cashier_status), which likewise scope by
    pos_profile alone and rely on frappe.has_permission on the returned
    POS Invoice-adjacent data downstream for anything more granular.
    """
    if not frappe.has_permission("POS Opening Entry", "read"):
        frappe.throw(_("Not permitted to view POS Opening Entries."), frappe.PermissionError)

    return frappe.get_all(
        "POS Opening Entry",
        filters={
            "pos_profile": pos_profile,
            "status": "Open",
            "docstatus": 1,
        },
        fields=["name", "period_start_date", "user", "pos_profile"],
    )


@frappe.whitelist()
def validate_pos_close(pos_profile):
    enable_unclosed_pos_check = frappe.db.get_value("POS Profile",pos_profile,"custom_daily_pos_close")
    
    if enable_unclosed_pos_check:
        current_datetime = frappe.utils.now_datetime()
        start_of_day = current_datetime.replace(hour=5, minute=0, second=0, microsecond=0)
        
        if current_datetime > start_of_day:
            previous_day = start_of_day - timedelta(days=1)
            
        else:
            previous_day = start_of_day
    
        unclosed_pos_opening = frappe.db.exists(
            "POS Opening Entry",
            {
                "posting_date": previous_day.date(),
                "status": "Open",
                "pos_profile": pos_profile,
                "docstatus": 1
            }
        )
    
        if unclosed_pos_opening:
            return "Failed"
        
        return "Success"
    
    return "Success"


def _get_allowed_pos_profiles(company: str, user: str) -> list:
    """Return POS Profiles the user may open for the given company.

    Replicates ``erpnext.accounts.doctype.pos_profile.pos_profile.pos_profile_query``:
    non-disabled profiles for the company where the user is listed in
    ``applicable_for_users`` or where ``applicable_for_users`` is empty.

    Returns a list of ``{"name": ..., "label": ...}`` dicts suitable for the
    ORI POS Opening screen.
    """
    if not company or not user:
        return []

    profiles = frappe.get_all(
        "POS Profile",
        filters={"company": company, "disabled": 0},
        fields=["name"],
    )
    if not profiles:
        return []

    profile_names = [p["name"] for p in profiles]

    # Bulk-fetch applicable users for all candidate profiles.
    user_rows = frappe.get_all(
        "POS Profile User",
        filters={"parent": ["in", profile_names], "parenttype": "POS Profile"},
        fields=["parent", "user"],
    )

    profile_users = {}
    for row in user_rows:
        profile_users.setdefault(row["parent"], set()).add(row["user"])

    allowed_names = [
        name
        for name in profile_names
        if not profile_users.get(name) or user in profile_users[name]
    ]

    if not allowed_names:
        return []

    return [{"name": name, "label": name} for name in sorted(allowed_names)]


def _get_main_cashier_status(pos_profile_name: str) -> dict:
    """Return multi-cashier status for the given POS Profile.

    Returns ``{"enabled": bool, "main_cashier_configured": bool,
    "main_cashier_open": bool}``.
    """
    if not pos_profile_name:
        return {"enabled": False, "main_cashier_configured": False, "main_cashier_open": False}

    try:
        pos_profile_doc = frappe.get_doc("POS Profile", pos_profile_name)
        enabled = bool(pos_profile_doc.custom_enable_multiple_cashier)

        main_cashier = None
        for user_row in pos_profile_doc.applicable_for_users:
            if user_row.custom_main_cashier:
                main_cashier = user_row.user
                break

        main_cashier_configured = bool(main_cashier)
        main_cashier_open = False
        if main_cashier:
            today = frappe.utils.today()
            main_cashier_open = bool(
                frappe.db.exists(
                    "POS Opening Entry",
                    {
                        "user": main_cashier,
                        "pos_profile": pos_profile_name,
                        "posting_date": today,
                        "status": "Open",
                        "docstatus": 1,
                    },
                )
            )

        return {
            "enabled": enabled,
            "main_cashier_configured": main_cashier_configured,
            "main_cashier_open": main_cashier_open,
        }
    except Exception:
        return {"enabled": False, "main_cashier_configured": False, "main_cashier_open": False}


@frappe.whitelist()
def create_pos_opening_entry(pos_profile: str, company: str, balance_details) -> dict:
    """Create and submit a POS Opening Entry for the ORI native screen.

    Wraps the standard ERPNext flow but fills URY-mandatory fields
    (branch and restaurant) from the selected POS Profile so ORI users do not
    need to leave the React app.

    ``balance_details`` may be a JSON string (legacy Desk shape) or a list of
    ``{"mode_of_payment": ..., "opening_amount": ...}`` dicts.
    """
    if not frappe.has_permission("POS Opening Entry", "create"):
        frappe.throw(_("Not permitted to create POS Opening Entry"), frappe.PermissionError)

    if not frappe.has_permission("POS Opening Entry", "submit"):
        frappe.throw(_("Not permitted to submit POS Opening Entry"), frappe.PermissionError)

    if isinstance(balance_details, str):
        balance_details = json.loads(balance_details)

    pos_profile_doc = frappe.get_doc("POS Profile", pos_profile)

    if not pos_profile_doc.branch:
        frappe.throw(_("Selected POS Profile has no Branch."))
    if not pos_profile_doc.restaurant:
        frappe.throw(_("Selected POS Profile has no Restaurant."))

    if not frappe.has_permission("POS Profile", "read", doc=pos_profile_doc):
        frappe.throw(_("Not permitted to use this POS Profile."), frappe.PermissionError)

    for entry in balance_details or []:
        opening_amount = entry.get("opening_amount") if isinstance(entry, dict) else None
        if opening_amount is not None and frappe.utils.flt(opening_amount) < 0:
            frappe.throw(_("Opening amount cannot be negative."))

    opening = frappe.get_doc(
        {
            "doctype": "POS Opening Entry",
            "period_start_date": frappe.utils.get_datetime(),
            "posting_date": frappe.utils.getdate(),
            "user": frappe.session.user,
            "company": company,
            "pos_profile": pos_profile,
            "branch": pos_profile_doc.branch,
            "restaurant": pos_profile_doc.restaurant,
        }
    )
    opening.set("balance_details", balance_details)
    opening.submit()

    return opening.as_dict()


@frappe.whitelist()
def get_pos_opening_screen_data() -> dict:
    """Return the full context needed by the ORI native POS Opening screen.

    This is a read-only, permission-aware context call. It aggregates the
    current user/company, the POS Profiles the user may open, the active
    POS Profile data (including branch, restaurant and multi-cashier flags),
    payment modes seeded with an opening amount of zero, the daily-close
    pre-check status, create/submit permission flags, and any existing open
    POS Opening Entry for the current user.

    The method does not create or mutate any document; submit-time
    validations (payment accounts, duplicate entries, multi-cashier rules)
    remain on the server.
    """
    user = frappe.session.user

    # Company resolution: user default first, then global default.
    company = frappe.defaults.get_user_default("Company")
    if not company:
        company = frappe.db.get_default("Company")

    allowed_profiles = _get_allowed_pos_profiles(company, user)

    # Resolve the active POS Profile. Prefer the existing URY helper; fall
    # back to the first allowed profile if the helper cannot resolve one.
    pos_profile_data = None
    pos_profile_name = None
    try:
        pos_profile_data = getPosProfile()
        pos_profile_name = pos_profile_data.get("pos_profile")
    except Exception:
        pos_profile_data = None
        pos_profile_name = None

    if not pos_profile_name and allowed_profiles:
        pos_profile_name = allowed_profiles[0]["name"]
        try:
            pos_profile_doc = frappe.get_doc("POS Profile", pos_profile_name)
            pos_profile_data = {
                "pos_profile": pos_profile_doc.name,
                "branch": pos_profile_doc.branch,
                "company": pos_profile_doc.company,
                "restaurant": pos_profile_doc.restaurant,
                "warehouse": pos_profile_doc.warehouse,
                "cashier": user,
                "multiple_cashier": pos_profile_doc.custom_enable_multiple_cashier,
                "custom_daily_pos_close": pos_profile_doc.custom_daily_pos_close,
            }
        except Exception:
            pos_profile_data = None

    # Payment modes with opening_amount default 0.
    payment_modes = []
    if pos_profile_name:
        try:
            pos_profile_doc = frappe.get_doc("POS Profile", pos_profile_name)
            payment_modes = [
                {"mode_of_payment": mop.mode_of_payment, "opening_amount": 0.0}
                for mop in pos_profile_doc.payments
            ]
        except Exception:
            payment_modes = []

    # Daily close pre-check for the selected POS Profile.
    daily_close_pending = False
    if pos_profile_name:
        try:
            daily_close_pending = validate_pos_close(pos_profile_name) == "Failed"
        except Exception:
            daily_close_pending = False

    # Multi-cashier status for the selected POS Profile.
    multi_cashier = _get_main_cashier_status(pos_profile_name)

    # DocType permission flags for POS Opening Entry.
    can_create = bool(frappe.has_permission("POS Opening Entry", "create"))
    can_submit = bool(frappe.has_permission("POS Opening Entry", "submit"))

    # Existing open entries for the current user (user-wide check).
    open_entries = frappe.get_all(
        "POS Opening Entry",
        filters={
            "user": user,
            "docstatus": 1,
            "status": "Open",
        },
        fields=[
            "name",
            "company",
            "pos_profile",
            "period_start_date",
            "branch",
            "status",
        ],
        order_by="period_start_date desc",
    )

    # Currency information for display.
    company_currency = None
    currency_symbol = None
    if company:
        try:
            company_doc = frappe.get_doc("Company", company)
            company_currency = company_doc.default_currency
            currency_symbol = frappe.db.get_value(
                "Currency", company_currency, "symbol"
            )
        except Exception:
            company_currency = None
            currency_symbol = None

    user_full_name = None
    try:
        user_full_name = frappe.db.get_value("User", user, "full_name")
    except Exception:
        user_full_name = None

    return {
        "user": user,
        "user_full_name": user_full_name,
        "company": company,
        "company_currency": company_currency,
        "currency_symbol": currency_symbol,
        "allowed_profiles": allowed_profiles,
        "selected_profile": pos_profile_name,
        "branch": pos_profile_data.get("branch") if pos_profile_data else None,
        "restaurant": pos_profile_data.get("restaurant") if pos_profile_data else None,
        "payment_modes": payment_modes,
        "daily_close_pending": daily_close_pending,
        "multi_cashier": multi_cashier,
        "permissions": {"create": can_create, "submit": can_submit},
        "open_entries": open_entries,
    }


@frappe.whitelist()

def _validate_checklist_branch(pos_profile):
    """Ensure the session user's branch matches the given POS Profile's branch."""
    session_branch = getBranch()
    profile_branch = frappe.db.get_value("POS Profile", pos_profile, "branch")

    if not profile_branch:
        frappe.throw(
            _("POS Profile {0} not found.").format(pos_profile),
            frappe.DoesNotExistError,
        )

    if profile_branch != session_branch:
        frappe.throw(
            _("You do not have permission to access the checklist for POS Profile {0}.").format(
                pos_profile
            ),
            frappe.PermissionError,
        )


@frappe.whitelist()
def get_checklist(pos_profile, checklist_type):
    _validate_checklist_branch(pos_profile)

    has_checklist = frappe.db.exists("URY Checklist Item", {"parent": pos_profile})
    if not has_checklist:
        return {
            "items": [],
            "log_name": None,
            "log_status": "Complete",
        }

    configured_items = frappe.get_all(
        "URY Checklist Item",
        fields=["item_label", "applies_to", "is_mandatory"],
        filters={"parent": pos_profile, "applies_to": ["in", [checklist_type, "Both"]]},
        parent_doctype="POS Profile",
    )

    existing_log = frappe.get_all(
        "URY POS Checklist Log",
        fields=["name", "status"],
        filters={
            "pos_profile": pos_profile,
            "checklist_type": checklist_type,
            "shift_date": date.today(),
        },
        limit=1,
    )

    log_name = None
    log_status = None
    if existing_log:
        log_name = existing_log[0].name
        log_status = existing_log[0].status
    elif not configured_items:
        log_status = "Complete"

    return {
        "items": configured_items,
        "log_name": log_name,
        "log_status": log_status,
    }


@frappe.whitelist()
def submit_checklist(pos_profile, checklist_type, items, pos_opening_entry=None):
    _validate_checklist_branch(pos_profile)

    has_checklist = frappe.db.exists("URY Checklist Item", {"parent": pos_profile})
    if not has_checklist:
        return {
            "status": "Complete",
            "name": None,
        }

    items = json.loads(items)

    configured_items = frappe.get_all(
        "URY Checklist Item",
        fields=["item_label", "is_mandatory"],
        filters={"parent": pos_profile, "applies_to": ["in", [checklist_type, "Both"]]},
        parent_doctype="POS Profile",
    )
    
    if not configured_items:
        return {
            "status": "Complete",
            "name": None,
        }
    mandatory_by_label = {row.item_label: row.is_mandatory for row in configured_items}

    existing_log = frappe.get_all(
        "URY POS Checklist Log",
        fields=["name"],
        filters={
            "pos_profile": pos_profile,
            "checklist_type": checklist_type,
            "shift_date": date.today(),
        },
        limit=1,
    )

    if existing_log:
        log_doc = frappe.get_doc("URY POS Checklist Log", existing_log[0].name)
    else:
        log_doc = frappe.new_doc("URY POS Checklist Log")
        log_doc.pos_profile = pos_profile
        log_doc.branch = getBranch()
        log_doc.checklist_type = checklist_type
        log_doc.shift_date = date.today()

    if pos_opening_entry:
        log_doc.pos_opening_entry = pos_opening_entry

    log_doc.set("items", [])
    for item in items:
        log_doc.append(
            "items",
            {
                "item_label": item.get("item_label"),
                "is_mandatory": mandatory_by_label.get(item.get("item_label"), 0),
                "is_checked": item.get("is_checked"),
                "remarks": item.get("remarks"),
            },
        )

    all_mandatory_checked = all(
        row.is_checked for row in log_doc.items if row.is_mandatory
    )

    if all_mandatory_checked:
        log_doc.status = "Complete"
        log_doc.completed_by = frappe.session.user
        log_doc.completed_at = frappe.utils.now()
    else:
        log_doc.status = "In Progress"

    log_doc.save()

    return {
        "status": log_doc.status,
        "name": log_doc.name,
    }


@frappe.whitelist()

def merge_bills(primary_invoice, secondary_invoice):

    try:

        if primary_invoice == secondary_invoice:
            frappe.throw(_("Cannot merge an invoice with itself."))

        primary_doc = frappe.get_doc("POS Invoice", primary_invoice)
        secondary_doc = frappe.get_doc("POS Invoice", secondary_invoice)

        # Authorization: caller must have write permission on both invoices
        if not frappe.has_permission("POS Invoice", "write", doc=primary_doc):
            frappe.throw(
                _("You do not have permission to merge this bill."),
                frappe.PermissionError,
            )

        if not frappe.has_permission("POS Invoice", "write", doc=secondary_doc):
            frappe.throw(
                _("You do not have permission to merge the selected bill."),
                frappe.PermissionError,
            )

          # Prevent cross-branch merging
        if primary_doc.branch != secondary_doc.branch:
            frappe.throw(
                _("Cannot merge bills from different branches."),
                frappe.PermissionError,
            )

        # Validation
        if (primary_doc.docstatus != 0 or secondary_doc.docstatus != 0):
            frappe.throw(_("Both invoices must be in Draft state to merge."))

        if primary_doc.branch != secondary_doc.branch:
            frappe.throw(_("Cannot merge bills from different branches."))

        if primary_doc.custom_merged_pos_invoice:
            frappe.throw(_("This bill already includes a merged bill."))

        if secondary_doc.custom_merged_pos_invoice:
            frappe.throw(_("The selected bill already includes another bill."))

        if not secondary_doc.items:
            frappe.throw(_("The selected bill has no items to merge."))


        def update_merge_details(target_invoice,source_invoice,):

            doc = frappe.get_doc("POS Invoice",target_invoice,)

            # clear old rows
            doc.set("custom_merged_pos_invoice_details",[],)

            # only linked invoice items
            for item in source_invoice.items:

                doc.append(
                    "custom_merged_pos_invoice_details",
                    {
                        "item_code": item.item_code,
                        "item_name": item.item_name,
                        "qty": item.qty,
                        "rate": item.rate,
                        "amount": item.amount,
                    },
                )

            doc.custom_merged_total = source_invoice.grand_total

            doc.flags.ignore_version = True

            doc.save(
                ignore_version=True,
            )


        # Update merge references directly
        frappe.db.set_value(
            "POS Invoice",
            primary_doc.name,
            "custom_merged_pos_invoice",
            secondary_doc.name,
            update_modified=False,
        )

        frappe.db.set_value(
            "POS Invoice",
            secondary_doc.name,
            "custom_merged_pos_invoice",
            primary_doc.name,
            update_modified=False,
        )


        # Build detail table
        update_merge_details(primary_doc.name,secondary_doc,)

        update_merge_details(secondary_doc.name,primary_doc,)


        frappe.db.commit()


        return {
            "status": "success",
            "message": "Bills merged successfully",
            "name": primary_doc.name,
        }


    except frappe.PermissionError:

        frappe.db.rollback()

        raise


    except Exception as e:

        frappe.db.rollback()

        frappe.log_error(
            title="Bill Merge Error",
            message=frappe.get_traceback(),
        )

        return {
            "status": "error",
            "message": str(e),
        }


@frappe.whitelist(allow_guest=True)
def get_public_menu(branch=None):
    """Retorna o cardápio público sincronizado da loja para compartilhamento com clientes (Delivery / Retirada)."""
    from ury.ury.api.menu_sync import (
        build_public_menu_payload,
        ensure_unified_menu_bootstrap,
    )

    ensure_unified_menu_bootstrap()
    return build_public_menu_payload(branch=branch)


@frappe.whitelist(allow_guest=True)
def create_public_order(
    items,
    customer_name,
    customer_phone=None,
    delivery_type="Delivery",
    address=None,
    neighborhood=None,
    complement=None,
    payment_method=None,
    change_for=None,
    order_notes=None,
    client_order_id=None,
):
    """Create or update a public-menu order as an unpaid POS Invoice draft.

    The customer still receives the formatted WhatsApp message, while the
    invoice remains in the POS Orders queue for staff confirmation/payment.
    Prices, add-ons, and store delivery fee are always resolved server-side.
    """
    import re
    from frappe.utils import flt
    from ury.ury.doctype.ury_order.ury_order import (
        _apply_delivery_fee_tax,
        _compose_order_comments,
        _get_or_create_walkin_customer,
    )

    if isinstance(items, str):
        items = json.loads(items)
    if not isinstance(items, list) or not items:
        frappe.throw(_("Add at least one item to the order."), frappe.ValidationError)
    if len(items) > 50:
        frappe.throw(_("The order contains too many different items."), frappe.ValidationError)

    customer_name = (customer_name or "").strip()[:140]
    customer_phone = (customer_phone or "").strip()[:40]
    base_street = (address or "").strip()[:260]
    clean_complement = (complement or "").strip()[:120]
    clean_neighborhood = (neighborhood or "").strip()[:120]

    address_parts = [p for p in (base_street, clean_complement) if p]
    clean_address = ", ".join(address_parts)
    if clean_neighborhood:
        clean_address = (
            f"{clean_address} — {clean_neighborhood}"
            if clean_address
            else clean_neighborhood
        )
    clean_address = clean_address[:400]

    clean_client_order_id = re.sub(
        r"[^a-zA-Z0-9_-]", "", str(client_order_id or "")
    )[:48]

    if not customer_name:
        frappe.throw(_("Customer name is required."), frappe.ValidationError)
    if delivery_type not in ("Delivery", "Retirada"):
        frappe.throw(_("Invalid delivery type."), frappe.ValidationError)
    if delivery_type == "Delivery" and not clean_address:
        frappe.throw(_("Delivery address is required."), frappe.ValidationError)

    previous_user = frappe.session.user
    try:
        if previous_user == "Guest":
            frappe.set_user("Administrator")
        return _create_public_order_elevated(
            items=items,
            customer_name=customer_name,
            customer_phone=customer_phone,
            delivery_type=delivery_type,
            clean_address=clean_address,
            payment_method=payment_method,
            change_for=change_for,
            order_notes=order_notes,
            client_order_id=clean_client_order_id,
        )
    finally:
        if frappe.session.user != previous_user:
            frappe.set_user(previous_user)


def _format_brl_value(amount: float) -> str:
    from frappe.utils import flt

    formatted = f"{flt(amount, 2):,.2f}"
    formatted = formatted.replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {formatted}"


def _normalize_change_for_text(change_for, grand_total: float) -> str | None:
    from frappe.utils import flt

    if change_for is None:
        return None
    raw = str(change_for).strip()
    if not raw:
        return None
    lowered = raw.lower()
    if "sem troco" in lowered or "não preciso" in lowered or "nao preciso" in lowered or "exato" in lowered:
        return "Sem troco (valor exato)"

    import re
    numeric_candidate = re.sub(r"[^\d.,-]", "", raw)
    if "," in numeric_candidate and "." in numeric_candidate:
        numeric_candidate = numeric_candidate.replace(".", "").replace(",", ".")
    elif "," in numeric_candidate:
        numeric_candidate = numeric_candidate.replace(",", ".")

    try:
        parsed_val = round(float(numeric_candidate), 2)
    except ValueError:
        return raw[:100]

    if parsed_val <= 0:
        return None
    if grand_total > 0 and parsed_val + 0.009 < flt(grand_total, 2):
        frappe.throw(
            _("Change amount must be greater than or equal to the order total."),
            frappe.ValidationError,
        )
    diff = round(parsed_val - flt(grand_total, 2), 2)
    if diff > 0.009:
        return f"{_format_brl_value(parsed_val)} (levar {_format_brl_value(diff)} de troco)"
    return f"{_format_brl_value(parsed_val)} (sem troco)"


def _find_reusable_public_draft(branch: str | None, clean_client_order_id: str) -> str | None:
    if not clean_client_order_id:
        return None
    po_marker = f"MENU-{clean_client_order_id}"
    twelve_hours_ago = frappe.utils.add_to_date(frappe.utils.now(), hours=-12)
    candidate_name = None

    if frappe.db.has_column("POS Invoice", "po_no"):
        filters = {
            "po_no": po_marker,
            "docstatus": 0,
            "creation": (">=", twelve_hours_ago),
        }
        if branch:
            filters["branch"] = branch
        rows = frappe.get_all(
            "POS Invoice",
            filters=filters,
            fields=["name"],
            order_by="creation desc",
            limit_page_length=1,
        )
        if rows:
            candidate_name = rows[0]["name"]

    if not candidate_name:
        cached = frappe.cache().get_value(f"ury:public_order_id:{clean_client_order_id}")
        if cached and frappe.db.get_value("POS Invoice", cached, "docstatus") == 0:
            candidate_name = cached

    if not candidate_name:
        return None

    # Do not overwrite if a kitchen ticket was already submitted for this invoice
    if frappe.db.exists("URY KOT", {"invoice": candidate_name, "docstatus": 1}):
        return None

    return candidate_name


def _create_public_order_elevated(
    items,
    customer_name,
    customer_phone,
    delivery_type,
    clean_address,
    payment_method,
    change_for,
    order_notes,
    client_order_id="",
):
    from frappe.utils import flt
    from ury.ury.api.menu_sync import (
        ensure_comment_fields_small_text,
        evaluate_store_open_status,
    )
    from ury.ury.doctype.ury_order.ury_order import (
        _apply_delivery_fee_tax,
        _compose_order_comments,
        _get_or_create_walkin_customer,
    )

    ensure_comment_fields_small_text()

    branch = frappe.db.get_value("URY Restaurant", {}, "branch") or frappe.db.get_value(
        "Branch", {}, "name"
    )
    rest_fields = ["name", "active_menu", "branch"]
    for opt_col in (
        "default_delivery_fee",
        "delivery_fee_mode",
        "digital_menu_status",
        "opening_time",
        "closing_time",
        "operating_hours_label",
    ):
        if frappe.db.has_column("URY Restaurant", opt_col):
            rest_fields.append(opt_col)
    restaurant_doc = frappe.db.get_value(
        "URY Restaurant",
        {"branch": branch} if branch else {},
        rest_fields,
        as_dict=True,
    )
    if not restaurant_doc or not restaurant_doc.active_menu:
        frappe.throw(_("The restaurant has no active menu configured."), frappe.ValidationError)

    store_status = evaluate_store_open_status(
        digital_menu_status=restaurant_doc.get("digital_menu_status"),
        opening_time=restaurant_doc.get("opening_time"),
        closing_time=restaurant_doc.get("closing_time"),
        operating_hours_label=restaurant_doc.get("operating_hours_label"),
    )
    if not store_status["isOpen"]:
        frappe.throw(
            _("Store is currently closed and not accepting online pre-orders."),
            frappe.ValidationError,
        )

    pos_profile_name = frappe.db.get_value("POS Profile", {"branch": branch}, "name")
    if not pos_profile_name:
        frappe.throw(_("No POS Profile is configured for this branch."), frappe.ValidationError)
    pos_profile = frappe.get_doc("POS Profile", pos_profile_name)

    from ury.ury.api.menu_sync import (
        _is_likely_meat_point_course,
        compute_invoice_combo_discount,
        get_active_combo_offer,
        get_active_multi_burger_combos,
        get_courses_metadata,
    )

    menu_rows = frappe.get_all(
        "URY Menu Item",
        filters={"parent": restaurant_doc.active_menu, "disabled": 0},
        fields=["item", "item_name", "rate", "course"],
    )
    menu_by_item = {row.item: row for row in menu_rows}
    courses_meta = get_courses_metadata()
    combo_offer = get_active_combo_offer()
    multi_burger_combos = get_active_multi_burger_combos()
    multi_tiers_by_id = {
        str(t.get("id")): t
        for t in (multi_burger_combos.get("tiers") or [])
        if isinstance(t, dict) and t.get("id")
    }
    combo_side_prices = {
        entry["item"]: flt(entry["comboPrice"], 2)
        for entry in (combo_offer.get("sides") or [])
        if isinstance(entry, dict) and entry.get("item")
    }
    combo_drink_codes = set(combo_offer.get("drinks") or [])
    bundle_group_seq = 0
    invoice_items = []
    for raw_item in items:
        if isinstance(raw_item, dict) and raw_item.get("bundle_tier"):
            if not multi_burger_combos.get("enabled"):
                frappe.throw(_("Combo package is not available."), frappe.ValidationError)

            tier_id = str(raw_item.get("bundle_tier") or "").strip()
            tier = multi_tiers_by_id.get(tier_id)
            if not tier:
                frappe.throw(_("Invalid combo package selection."), frappe.ValidationError)

            try:
                raw_bundle_qty = float(raw_item.get("qty", 0))
                bundle_qty = int(round(raw_bundle_qty))
            except (TypeError, ValueError):
                raw_bundle_qty = 0
                bundle_qty = 0
            if (
                bundle_qty <= 0
                or bundle_qty > 99
                or abs(raw_bundle_qty - bundle_qty) > 0.001
            ):
                frappe.throw(_("Invalid item quantity."), frappe.ValidationError)

            burger_count = int(tier.get("burgerCount") or 0)
            raw_burgers = raw_item.get("burgers")
            if not isinstance(raw_burgers, list) or len(raw_burgers) != burger_count:
                frappe.throw(
                    _("Combo package requires {0} burgers.").format(burger_count),
                    frappe.ValidationError,
                )

            raw_kits = raw_item.get("kits") or []
            if not isinstance(raw_kits, list) or len(raw_kits) > burger_count:
                frappe.throw(_("Invalid combo kit count."), frappe.ValidationError)

            bundle_group_seq += 1
            short_label = str(tier.get("shortLabel") or f"Combo {burger_count}x").strip()
            group_marker = f"{short_label} ({burger_count}x) #{bundle_group_seq}"

            kit_note_tokens = []
            bundle_kit_lines = []
            if raw_kits:
                if not combo_offer.get("enabled"):
                    frappe.throw(_("Combo offer is not available."), frappe.ValidationError)
                for raw_kit in raw_kits:
                    if not isinstance(raw_kit, dict):
                        frappe.throw(
                            _("Invalid combo side or drink selection."),
                            frappe.ValidationError,
                        )
                    side_code = str(raw_kit.get("side") or raw_kit.get("sideId") or "").strip()
                    drink_code = str(raw_kit.get("drink") or raw_kit.get("drinkId") or "").strip()
                    if side_code not in combo_side_prices or drink_code not in combo_drink_codes:
                        frappe.throw(
                            _("Invalid combo side or drink selection."),
                            frappe.ValidationError,
                        )
                    side_menu_row = menu_by_item.get(side_code)
                    drink_menu_row = menu_by_item.get(drink_code)
                    if not side_menu_row or not drink_menu_row:
                        frappe.throw(
                            _("Selected combo item is currently unavailable."),
                            frappe.ValidationError,
                        )
                    side_meta = (
                        frappe.db.get_value(
                            "Item",
                            side_code,
                            ["item_name", "stock_uom", "description"],
                            as_dict=True,
                        )
                        or {}
                    )
                    drink_meta = (
                        frappe.db.get_value(
                            "Item",
                            drink_code,
                            ["item_name", "stock_uom", "description"],
                            as_dict=True,
                        )
                        or {}
                    )
                    side_label = side_meta.get("item_name") or side_menu_row.item_name or side_code
                    drink_label = (
                        drink_meta.get("item_name") or drink_menu_row.item_name or drink_code
                    )
                    kit_note_tokens.append(f"Combo: {side_label} + {drink_label}")
                    bundle_kit_lines.append(
                        {
                            "item_code": side_code,
                            "item_name": side_label,
                            "description": side_meta.get("description") or side_label,
                            "qty": bundle_qty,
                            "uom": side_meta.get("stock_uom") or "Nos",
                            "stock_uom": side_meta.get("stock_uom") or "Nos",
                            "rate": float(side_menu_row.rate or 0),
                            "warehouse": pos_profile.warehouse,
                            **(
                                {"custom_course": side_menu_row.course}
                                if side_menu_row.course
                                else {}
                            ),
                            "comment": f"Combo c/ {short_label} #{bundle_group_seq}"[:500],
                        }
                    )
                    bundle_kit_lines.append(
                        {
                            "item_code": drink_code,
                            "item_name": drink_label,
                            "description": drink_meta.get("description") or drink_label,
                            "qty": bundle_qty,
                            "uom": drink_meta.get("stock_uom") or "Nos",
                            "stock_uom": drink_meta.get("stock_uom") or "Nos",
                            "rate": float(drink_menu_row.rate or 0),
                            "warehouse": pos_profile.warehouse,
                            **(
                                {"custom_course": drink_menu_row.course}
                                if drink_menu_row.course
                                else {}
                            ),
                            "comment": f"Combo c/ {short_label} #{bundle_group_seq}"[:500],
                        }
                    )

            for b_idx, raw_b in enumerate(raw_burgers):
                b_code = (
                    (raw_b.get("item") or raw_b.get("id"))
                    if isinstance(raw_b, dict)
                    else None
                )
                b_menu_row = menu_by_item.get(b_code) if b_code else None
                if not b_menu_row:
                    frappe.throw(
                        _("Item {0} is not available on the active menu.").format(b_code or ""),
                        frappe.ValidationError,
                    )
                b_course_key = b_menu_row.course or ""
                b_eligible = (
                    bool(courses_meta[b_course_key]["accepts_meat_point"])
                    if b_course_key in courses_meta
                    else _is_likely_meat_point_course(b_course_key)
                )
                b_meta = (
                    frappe.db.get_value(
                        "Item",
                        b_code,
                        ["item_name", "stock_uom", "description"],
                        as_dict=True,
                    )
                    or {}
                )
                b_label = b_meta.get("item_name") or b_menu_row.item_name or b_code
                if not b_eligible:
                    frappe.throw(
                        _("Item {0} is not eligible for a combo.").format(b_label),
                        frappe.ValidationError,
                    )

                b_addons = raw_b.get("addons") if isinstance(raw_b, dict) else None
                b_addon_parts = []
                b_addon_lines = []
                if isinstance(b_addons, list):
                    for addon_entry in b_addons:
                        if not isinstance(addon_entry, dict):
                            continue
                        addon_code = addon_entry.get("id") or addon_entry.get("item")
                        addon_qty_per_unit = flt(
                            addon_entry.get("qty") or addon_entry.get("quantity") or 0
                        )
                        if not addon_code or addon_qty_per_unit <= 0:
                            continue
                        addon_menu_row = menu_by_item.get(addon_code)
                        if not addon_menu_row:
                            frappe.throw(
                                _("Item {0} is not available on the active menu.").format(
                                    addon_code
                                ),
                                frappe.ValidationError,
                            )
                        addon_meta = (
                            frappe.db.get_value(
                                "Item", addon_code, ["item_name", "stock_uom"], as_dict=True
                            )
                            or {}
                        )
                        addon_label = (
                            addon_meta.get("item_name")
                            or addon_menu_row.item_name
                            or addon_code
                        )
                        qty_disp = (
                            int(addon_qty_per_unit)
                            if addon_qty_per_unit == int(addon_qty_per_unit)
                            else addon_qty_per_unit
                        )
                        b_addon_parts.append(f"+{qty_disp}x {addon_label}")
                        b_addon_lines.append(
                            {
                                "item_code": addon_code,
                                "item_name": addon_label,
                                "description": addon_label,
                                "qty": flt(addon_qty_per_unit * bundle_qty, 3),
                                "uom": addon_meta.get("stock_uom") or "Nos",
                                "stock_uom": addon_meta.get("stock_uom") or "Nos",
                                "rate": float(addon_menu_row.rate or 0),
                                "warehouse": pos_profile.warehouse,
                                "comment": f"Adicional p/ {b_label}"[:500],
                            }
                        )

                b_note_tokens = []
                b_meat_point = (raw_b.get("meat_point") or "").strip()
                if b_meat_point:
                    b_note_tokens.append(b_meat_point)
                b_note_tokens.append(group_marker)
                if b_idx < len(kit_note_tokens):
                    b_note_tokens.append(kit_note_tokens[b_idx])
                b_raw_note = (raw_b.get("notes") or "").strip()
                if b_raw_note:
                    b_note_tokens.append(b_raw_note)
                b_note_tokens.extend(b_addon_parts)

                invoice_items.append(
                    {
                        "item_code": b_code,
                        "item_name": b_label,
                        "description": b_meta.get("description") or b_label,
                        "qty": bundle_qty,
                        "uom": b_meta.get("stock_uom") or "Nos",
                        "stock_uom": b_meta.get("stock_uom") or "Nos",
                        "rate": float(b_menu_row.rate or 0),
                        "warehouse": pos_profile.warehouse,
                        **(
                            {"custom_course": b_menu_row.course}
                            if b_menu_row.course
                            else {}
                        ),
                        "comment": " | ".join(b_note_tokens)[:500],
                    }
                )
                invoice_items.extend(b_addon_lines)

            invoice_items.extend(bundle_kit_lines)
            continue

        item_code = (
            (raw_item.get("item") or raw_item.get("id"))
            if isinstance(raw_item, dict)
            else None
        )
        try:
            qty = float(raw_item.get("qty", 0))
        except (TypeError, ValueError, AttributeError):
            qty = 0
        if not item_code or qty <= 0 or qty > 99:
            frappe.throw(_("Invalid item quantity."), frappe.ValidationError)
        menu_item = menu_by_item.get(item_code)
        if not menu_item:
            frappe.throw(
                _("Item {0} is not available on the active menu.").format(item_code),
                frappe.ValidationError,
            )

        item_meta = frappe.db.get_value(
            "Item", item_code, ["item_name", "stock_uom", "description"], as_dict=True
        ) or {}
        parent_label = item_meta.get("item_name") or menu_item.item_name or item_code

        raw_addons = raw_item.get("addons") if isinstance(raw_item, dict) else None
        addon_summary_parts = []
        linked_addon_lines = []
        if isinstance(raw_addons, list):
            for addon_entry in raw_addons:
                if not isinstance(addon_entry, dict):
                    continue
                addon_code = addon_entry.get("id") or addon_entry.get("item")
                addon_qty_per_unit = flt(addon_entry.get("qty") or addon_entry.get("quantity") or 0)
                if not addon_code or addon_qty_per_unit <= 0:
                    continue
                addon_menu_row = menu_by_item.get(addon_code)
                if not addon_menu_row:
                    frappe.throw(
                        _("Item {0} is not available on the active menu.").format(addon_code),
                        frappe.ValidationError,
                    )
                addon_meta = frappe.db.get_value(
                    "Item", addon_code, ["item_name", "stock_uom"], as_dict=True
                ) or {}
                addon_label = addon_meta.get("item_name") or addon_menu_row.item_name or addon_code
                addon_summary_parts.append(f"+{int(addon_qty_per_unit) if addon_qty_per_unit == int(addon_qty_per_unit) else addon_qty_per_unit}x {addon_label}")
                linked_addon_lines.append(
                    {
                        "item_code": addon_code,
                        "item_name": addon_label,
                        "description": addon_label,
                        "qty": flt(addon_qty_per_unit * qty, 3),
                        "uom": addon_meta.get("stock_uom") or "Nos",
                        "stock_uom": addon_meta.get("stock_uom") or "Nos",
                        "rate": float(addon_menu_row.rate or 0),
                        "warehouse": pos_profile.warehouse,
                        "comment": f"Adicional p/ {parent_label}"[:500],
                    }
                )

        raw_combo = raw_item.get("combo") if isinstance(raw_item, dict) else None
        linked_combo_lines = []
        combo_note_token = ""
        if raw_combo:
            if not isinstance(raw_combo, dict) or not combo_offer.get("enabled"):
                frappe.throw(_("Combo offer is not available."), frappe.ValidationError)

            course_key = menu_item.course or ""
            course_accepts_combo = (
                bool(courses_meta[course_key]["accepts_meat_point"])
                if course_key in courses_meta
                else _is_likely_meat_point_course(course_key)
            )
            if not course_accepts_combo:
                frappe.throw(
                    _("Item {0} is not eligible for a combo.").format(parent_label),
                    frappe.ValidationError,
                )

            side_code = str(raw_combo.get("side") or raw_combo.get("sideId") or "").strip()
            drink_code = str(raw_combo.get("drink") or raw_combo.get("drinkId") or "").strip()
            if side_code not in combo_side_prices or drink_code not in combo_drink_codes:
                frappe.throw(_("Invalid combo side or drink selection."), frappe.ValidationError)

            side_menu_row = menu_by_item.get(side_code)
            drink_menu_row = menu_by_item.get(drink_code)
            if not side_menu_row or not drink_menu_row:
                frappe.throw(
                    _("Selected combo item is currently unavailable."),
                    frappe.ValidationError,
                )

            side_meta = (
                frappe.db.get_value(
                    "Item", side_code, ["item_name", "stock_uom", "description"], as_dict=True
                )
                or {}
            )
            drink_meta = (
                frappe.db.get_value(
                    "Item", drink_code, ["item_name", "stock_uom", "description"], as_dict=True
                )
                or {}
            )
            side_label = side_meta.get("item_name") or side_menu_row.item_name or side_code
            drink_label = drink_meta.get("item_name") or drink_menu_row.item_name or drink_code
            combo_note_token = f"Combo: {side_label} + {drink_label}"

            linked_combo_lines.append(
                {
                    "item_code": side_code,
                    "item_name": side_label,
                    "description": side_meta.get("description") or side_label,
                    "qty": qty,
                    "uom": side_meta.get("stock_uom") or "Nos",
                    "stock_uom": side_meta.get("stock_uom") or "Nos",
                    "rate": float(side_menu_row.rate or 0),
                    "warehouse": pos_profile.warehouse,
                    **({"custom_course": side_menu_row.course} if side_menu_row.course else {}),
                    "comment": f"Combo c/ {parent_label}"[:500],
                }
            )
            linked_combo_lines.append(
                {
                    "item_code": drink_code,
                    "item_name": drink_label,
                    "description": drink_meta.get("description") or drink_label,
                    "qty": qty,
                    "uom": drink_meta.get("stock_uom") or "Nos",
                    "stock_uom": drink_meta.get("stock_uom") or "Nos",
                    "rate": float(drink_menu_row.rate or 0),
                    "warehouse": pos_profile.warehouse,
                    **({"custom_course": drink_menu_row.course} if drink_menu_row.course else {}),
                    "comment": f"Combo c/ {parent_label}"[:500],
                }
            )

        note_tokens = []
        meat_point = (raw_item.get("meat_point") or "").strip() if isinstance(raw_item, dict) else ""
        if meat_point:
            note_tokens.append(meat_point)
        if combo_note_token:
            note_tokens.append(combo_note_token)
        raw_note = (raw_item.get("notes") or "").strip() if isinstance(raw_item, dict) else ""
        if raw_note:
            note_tokens.append(raw_note)
        note_tokens.extend(addon_summary_parts)

        invoice_items.append(
            {
                "item_code": item_code,
                "item_name": parent_label,
                "description": item_meta.get("description") or parent_label,
                "qty": qty,
                "uom": item_meta.get("stock_uom") or "Nos",
                "stock_uom": item_meta.get("stock_uom") or "Nos",
                "rate": float(menu_item.rate or 0),
                "warehouse": pos_profile.warehouse,
                **({"custom_course": menu_item.course} if menu_item.course else {}),
                "comment": " | ".join(note_tokens)[:500],
            }
        )
        invoice_items.extend(linked_addon_lines)
        invoice_items.extend(linked_combo_lines)

    customer = None
    if customer_phone:
        customer = frappe.db.get_value("Customer", {"mobile_number": customer_phone}, "name")
    if not customer and customer_name:
        customer = frappe.db.get_value(
            "Customer", {"customer_name": customer_name, "disabled": 0}, "name"
        )
    if not customer:
        if customer_phone or customer_name:
            cust_data = {
                "doctype": "Customer",
                "customer_name": customer_name,
                "customer_group": frappe.db.exists("Customer Group", "Individual")
                or frappe.db.get_value("Customer Group", {}, "name"),
                "territory": frappe.db.exists("Territory", "All Territories")
                or frappe.db.get_value("Territory", {}, "name"),
            }
            if customer_phone:
                cust_data["mobile_number"] = customer_phone
            if clean_address:
                cust_data["customer_details"] = clean_address
                cust_data["primary_address"] = clean_address
            customer = frappe.get_doc(cust_data).insert(ignore_permissions=True).name
        else:
            customer = _get_or_create_walkin_customer()
    elif clean_address:
        frappe.db.set_value(
            "Customer",
            customer,
            {"customer_details": clean_address, "primary_address": clean_address},
            update_modified=False,
        )

    # Resolve active shift cashier/waiter if POS is open
    active_cashier = frappe.db.get_value(
        "POS Opening Entry",
        {"branch": branch, "status": "Open", "docstatus": 1},
        "user",
    )
    if not active_cashier:
        applicable = [u.user for u in (pos_profile.applicable_for_users or [])]
        active_cashier = applicable[0] if applicable else "Administrator"

    effective_order_type = "Delivery" if delivery_type == "Delivery" else "Take Away"
    raw_fee_mode = (restaurant_doc.get("delivery_fee_mode") or "").strip().lower()
    raw_default_fee = flt(restaurant_doc.get("default_delivery_fee") or 0, 2)
    if raw_fee_mode in ("free", "to_combine"):
        store_delivery_fee = 0.0
    else:
        store_delivery_fee = raw_default_fee if effective_order_type == "Delivery" else 0.0

    items_subtotal = sum(
        flt(row.get("rate") or 0) * flt(row.get("qty") or 0) for row in invoice_items
    )
    computed_combo_discount = compute_invoice_combo_discount(
        invoice_items,
        combo_offer=combo_offer,
        multi_burger_combos=multi_burger_combos,
    )
    total_combo_discount = min(flt(computed_combo_discount, 2), flt(items_subtotal, 2))
    expected_grand_total = flt(
        max(0.0, items_subtotal - total_combo_discount) + store_delivery_fee, 2
    )
    normalized_change_for = (
        _normalize_change_for_text(change_for, expected_grand_total)
        if (payment_method or "").strip().lower() in ("dinheiro", "cash", "")
        or change_for
        else None
    )

    combo_discount_label = (
        f"Desconto Combo: -R$ {total_combo_discount:.2f}".replace(".", ",")
        if total_combo_discount > 0
        else None
    )

    extra_notes = [
        f"[WhatsApp · {customer_name}]",
        combo_discount_label,
        f"Pagamento informado: {(payment_method or '').strip()}"
        if (payment_method or "").strip()
        else None,
        f"Troco para: {normalized_change_for}" if normalized_change_for else None,
        "Taxa de entrega: a combinar conforme bairro"
        if (
            effective_order_type == "Delivery"
            and store_delivery_fee <= 0
            and raw_fee_mode != "free"
        )
        else None,
        f"Obs.: {(order_notes or '').strip()}" if (order_notes or "").strip() else None,
    ]
    composed_comments = _compose_order_comments(
        comments="\n".join(filter(None, extra_notes)),
        delivery_address=clean_address if delivery_type == "Delivery" else None,
    )[:1400]

    reusable_invoice_name = _find_reusable_public_draft(branch, client_order_id)
    po_marker = f"MENU-{client_order_id}" if client_order_id else ""

    if reusable_invoice_name:
        invoice = frappe.get_doc("POS Invoice", reusable_invoice_name)
        invoice.customer = customer
        invoice.mobile_number = customer_phone
        invoice.order_type = effective_order_type
        invoice.cashier = active_cashier
        invoice.waiter = active_cashier
        invoice.custom_comments = composed_comments
        if po_marker and frappe.db.has_column("POS Invoice", "po_no"):
            invoice.po_no = po_marker
        invoice.set("items", [])
        invoice.set("taxes", [])
        for item in invoice_items:
            invoice.append("items", item)
        invoice.set_missing_values()
        invoice.apply_discount_on = "Net Total"
        invoice.additional_discount_percentage = 0
        invoice.discount_amount = flt(total_combo_discount, 2)
        _apply_delivery_fee_tax(
            invoice, pos_profile, effective_order_type, store_delivery_fee
        )
        invoice.calculate_taxes_and_totals()
        invoice.save(ignore_permissions=True)
        was_updated = True
    else:
        invoice = frappe.new_doc("POS Invoice")
        invoice_payload = {
            "is_pos": 1,
            "update_stock": 1,
            "disable_rounded_total": 1,
            "naming_series": frappe.db.get_value(
                "URY Restaurant", restaurant_doc.name, "invoice_series_prefix"
            ),
            "restaurant": restaurant_doc.name,
            "branch": branch,
            "pos_profile": pos_profile_name,
            "company": pos_profile.company,
            "warehouse": pos_profile.warehouse,
            "cashier": active_cashier,
            "waiter": active_cashier,
            "customer": customer,
            "mobile_number": customer_phone,
            "order_type": effective_order_type,
            "selling_price_list": frappe.db.get_value(
                "Price List",
                {"restaurant_menu": restaurant_doc.active_menu, "enabled": 1},
                "name",
            ),
            "taxes_and_charges": frappe.db.get_value(
                "URY Restaurant", restaurant_doc.name, "default_tax_template"
            ),
            "invoice_printed": 0,
            "invoice_created": 0,
            "custom_comments": composed_comments,
        }
        if po_marker and frappe.db.has_column("POS Invoice", "po_no"):
            invoice_payload["po_no"] = po_marker
        invoice.update(invoice_payload)
        for item in invoice_items:
            invoice.append("items", item)

        invoice.set_missing_values()
        invoice.apply_discount_on = "Net Total"
        invoice.additional_discount_percentage = 0
        invoice.discount_amount = flt(total_combo_discount, 2)
        _apply_delivery_fee_tax(
            invoice, pos_profile, effective_order_type, store_delivery_fee
        )
        invoice.calculate_taxes_and_totals()
        invoice.insert(ignore_permissions=True)
        was_updated = False

    if client_order_id:
        frappe.cache().set_value(
            f"ury:public_order_id:{client_order_id}",
            invoice.name,
            expires_in_sec=43200,
        )

    return {
        "invoice": invoice.name,
        "order_number": invoice.get("custom_ury_order_number") or invoice.name,
        "status": "Draft",
        "updated": was_updated,
        "subtotal": flt(invoice.net_total, 2),
        "delivery_fee": store_delivery_fee,
        "grand_total": flt(invoice.grand_total, 2),
        "message": _("Order received and awaiting payment confirmation."),
    }


@frappe.whitelist()
def send_invoice_to_kitchen(invoice_id):
    """Approve an unconfirmed Draft POS Invoice (e.g. from /menu WhatsApp) and generate its KOT."""
    from ury.ury.api.ury_kot_generate import kot_execute

    if not invoice_id:
        frappe.throw(_("Order reference is required."), frappe.ValidationError)

    invoice = frappe.get_doc("POS Invoice", invoice_id)
    if not frappe.has_permission("POS Invoice", "write", doc=invoice):
        frappe.throw(_("Not permitted to update this order."), frappe.PermissionError)

    if invoice.docstatus != 0:
        frappe.throw(_("Only open orders can be sent to the kitchen."), frappe.ValidationError)

    already_sent = frappe.db.exists(
        "URY KOT", {"invoice": invoice.name, "docstatus": 1}
    )
    if already_sent:
        return {"invoice": invoice.name, "already_sent": True}

    items_payload = [
        {
            "item": row.item_code,
            "item_name": row.item_name,
            "qty": row.qty,
            "rate": row.rate,
            "comment": row.get("comment") or "",
        }
        for row in invoice.items
    ]
    kot_execute(
        invoice.name,
        invoice.customer,
        invoice.restaurant_table,
        items_payload,
        [],
        invoice.custom_comments or "",
    )
    return {"invoice": invoice.name, "sent": True}


@frappe.whitelist()
def get_production_units_for_branch() -> dict:
    try:
        branch_name = getBranch()
    except Exception:
        branch_name = frappe.db.get_value("Branch", {}, "name")

    if not branch_name:
        return {"production_units": []}

    units = frappe.get_all(
        "URY Production Unit",
        filters={"branch": branch_name},
        pluck="name",
    )
    if not units:
        try:
            from ury.ury.api.store_settings import _ensure_branch_infrastructure

            _ensure_branch_infrastructure(branch_name)
            units = frappe.get_all(
                "URY Production Unit",
                filters={"branch": branch_name},
                pluck="name",
            )
        except Exception:
            units = []

    return {"production_units": units or []}
