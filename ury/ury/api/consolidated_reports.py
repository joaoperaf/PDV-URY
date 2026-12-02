import re
import frappe
from frappe import _
from frappe.utils import add_months, cint, flt, get_first_day, getdate, today

from ury.ury.report_api.utils import (
    date_list_cte,
    get_business_day_condition,
    get_business_day_range_condition,
    report_settings_join,
    require_manager,
)


MONTH_NAMES_PTBR = {
    1: "Janeiro",
    2: "Fevereiro",
    3: "Março",
    4: "Abril",
    5: "Maio",
    6: "Junho",
    7: "Julho",
    8: "Agosto",
    9: "Setembro",
    10: "Outubro",
    11: "Novembro",
    12: "Dezembro",
}

MONTH_SHORT_PTBR = {
    1: "Jan",
    2: "Fev",
    3: "Mar",
    4: "Abr",
    5: "Mai",
    6: "Jun",
    7: "Jul",
    8: "Ago",
    9: "Set",
    10: "Out",
    11: "Nov",
    12: "Dez",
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
    "bank draft": "Transferência",
    "ifood": "iFood (Online)",
    "whatsapp": "WhatsApp / Direto",
    "99food": "99Food (Online)",
}

CHANNEL_LABELS_PTBR = {
    "Delivery": "Entrega (Delivery)",
    "Aggregators": "iFood / Apps",
    "Take Away": "Retirada / Balcão",
    "Phone In": "WhatsApp / Telefone",
    "Dine In": "Balcão",
}

ITEM_GROUP_LABELS_PTBR = {
    "main course": "Hambúrgueres",
    "starters": "Porções & Entradas",
    "beverages": "Bebidas",
    "all item groups": "Cardápio",
    "products": "Cardápio",
    "consumable": "Cardápio Principal",
    "raw material": "Insumos",
    "services": "Serviços",
    "add-ons": "Adicionais",
    "desserts": "Sobremesas",
}

EXCLUDED_CRM_CUSTOMERS_LOWER = {
    "cliente balcão",
    "cliente balcao",
    "ifood",
    "99food",
    "rappi",
    "aiqfome",
    "walk-in",
}


def _normalize_branch(branch: str | None) -> str | None:
    if not branch or str(branch).strip() in ("", "all", "All Branches"):
        return None
    return str(branch).strip()


def _validate_range_ptbr(start_date: str, end_date: str, max_days: int = 366):
    if not start_date or not end_date:
        frappe.throw(_("Selecione a data inicial e a data final do período."))
    start_dt = getdate(start_date)
    end_dt = getdate(end_date)
    if start_dt > end_dt:
        frappe.throw(_("A data inicial não pode ser posterior à data final."))
    if (end_dt - start_dt).days > max_days:
        frappe.throw(
            _("O intervalo máximo permitido por consulta é de {0} dias.").format(max_days)
        )
    return start_dt, end_dt


def format_payment_mode_ptbr(raw_mode: str | None) -> str:
    if not raw_mode:
        return "Outro"
    cleaned = str(raw_mode).strip()
    return PAYMENT_LABELS_PTBR.get(cleaned.lower(), cleaned)


def format_channel_ptbr(raw_channel: str | None) -> str:
    cleaned = (raw_channel or "").strip()
    if not cleaned:
        return "Retirada / Balcão"
    return CHANNEL_LABELS_PTBR.get(cleaned, cleaned)


def format_item_group_ptbr(raw_group: str | None) -> str:
    cleaned = (raw_group or "").strip()
    if not cleaned:
        return "Cardápio"
    return ITEM_GROUP_LABELS_PTBR.get(cleaned.lower(), cleaned)


def format_date_br(date_val) -> str:
    if not date_val:
        return "—"
    try:
        dt = getdate(date_val)
        return dt.strftime("%d/%m/%Y")
    except Exception:
        return str(date_val)


def format_short_date_br(date_val) -> str:
    if not date_val:
        return "—"
    try:
        dt = getdate(date_val)
        return dt.strftime("%d/%m")
    except Exception:
        return str(date_val)


def format_time_24h(time_val) -> str:
    if time_val is None or time_val == "":
        return "—"
    if hasattr(time_val, "total_seconds"):
        total_secs = int(time_val.total_seconds())
        hours = (total_secs // 3600) % 24
        minutes = (total_secs % 3600) // 60
        return f"{hours:02d}:{minutes:02d}"
    parts = str(time_val).strip().split(":")
    if len(parts) >= 2:
        try:
            return f"{int(parts[0]) % 24:02d}:{int(parts[1]):02d}"
        except ValueError:
            pass
    return str(time_val)


def format_short_order_number(order_num: str | None, invoice_name: str | None) -> str:
    cleaned = (order_num or "").strip()
    if cleaned:
        cleaned_compact = re.sub(r"\s*-\s*", "-", cleaned)
        return cleaned_compact if cleaned_compact.startswith("#") else f"#{cleaned_compact}"
    inv = (invoice_name or "").strip()
    if "-" in inv:
        tail = inv.rsplit("-", 1)[-1].lstrip("0") or "0"
        return f"#{tail}"
    return inv or "—"


def normalize_whatsapp_br(raw_phone: str | None) -> str:
    """Return digits with Brazil country code (55...) when valid, else empty string."""
    if not raw_phone:
        return ""
    digits = re.sub(r"\D", "", str(raw_phone))
    if not digits or set(digits) == {"0"} or len(digits) < 10:
        return ""
    if digits.startswith("55") and len(digits) in (12, 13):
        return digits
    if len(digits) in (10, 11):
        return f"55{digits}"
    return digits


def format_phone_display_br(raw_phone: str | None) -> str:
    if not raw_phone:
        return ""
    digits = re.sub(r"\D", "", str(raw_phone))
    if not digits or set(digits) == {"0"}:
        return ""
    local = digits[2:] if (digits.startswith("55") and len(digits) in (12, 13)) else digits
    if len(local) == 11:
        return f"({local[:2]}) {local[2:7]}-{local[7:]}"
    if len(local) == 10:
        return f"({local[:2]}) {local[2:6]}-{local[6:]}"
    return str(raw_phone).strip()


@frappe.whitelist()
def get_revenue_and_closings_report(start_date, end_date, branch=None, months_back=6):
    """Visão 1: Faturamento, Ticket Médio, Meios de Pagamento e Fechamentos de Caixa."""
    require_manager()
    start_dt, end_dt = _validate_range_ptbr(start_date, end_date)
    branch_norm = _normalize_branch(branch)
    months_back = max(3, min(cint(months_back or 6), 24))

    date_list = date_list_cte()
    if branch_norm:
        day_cond = get_business_day_condition(date_expr="date_list.`date`", prefix="b")
        range_cond = get_business_day_range_condition(prefix="b")
        rs_join = report_settings_join(prefix="b")
        params = {
            "branch": branch_norm,
            "start_date": str(start_dt),
            "end_date": str(end_dt),
        }
        inv_join = "b.`branch` = %(branch)s AND b.`status` IN ('Consolidated', 'Paid') AND b.`docstatus` = 1"
        branch_where = "b.`branch` = %(branch)s AND"
    else:
        day_cond = "b.`posting_date` = date_list.`date`"
        range_cond = "b.`posting_date` BETWEEN %(start_date)s AND %(end_date)s"
        rs_join = ""
        params = {"start_date": str(start_dt), "end_date": str(end_dt)}
        inv_join = "b.`status` IN ('Consolidated', 'Paid') AND b.`docstatus` = 1"
        branch_where = ""

    # 1. Daily trend rows (keeprs_join before LEFT JOIN b so zero-sale days remain in timeline)
    raw_daily = frappe.db.sql(
        f"""
        SELECT
            date_list.`date` AS date,
            COUNT(b.`name`) AS total_invoices,
            COALESCE(ROUND(SUM(b.`net_total`), 2), 0) AS item_total,
            COALESCE(ROUND(SUM(b.`total_taxes_and_charges`), 2), 0) AS total_taxes,
            COALESCE(ROUND(SUM(b.`discount_amount`), 2), 0) AS discount_amount,
            COALESCE(ROUND(SUM(b.`grand_total`), 2), 0) AS grand_total
        FROM {date_list}
        {rs_join}
        LEFT JOIN `tabPOS Invoice` b ON ({inv_join} AND {day_cond})
        GROUP BY date_list.`date`
        ORDER BY date_list.`date` ASC
        """,
        params,
        as_dict=True,
    )

    daily_rows = []
    for r in raw_daily:
        inv_count = cint(r.total_invoices)
        gt = flt(r.grand_total, 2)
        daily_rows.append(
            {
                "date": str(r.date),
                "date_display": format_date_br(r.date),
                "short_date": format_short_date_br(r.date),
                "total_invoices": inv_count,
                "item_total": flt(r.item_total, 2),
                "total_taxes": flt(r.total_taxes, 2),
                "discount_amount": flt(r.discount_amount, 2),
                "avg_ticket": round(gt / inv_count, 2) if inv_count > 0 else 0.0,
                "grand_total": gt,
            }
        )

    # Delivery fees in range
    fee_row = frappe.db.sql(
        f"""
        SELECT COALESCE(ROUND(SUM(t.`tax_amount`), 2), 0) AS delivery_fees
        FROM `tabPOS Invoice` b
        INNER JOIN `tabSales Taxes and Charges` t
            ON t.`parent` = b.`name` AND t.`parenttype` = 'POS Invoice'
        {rs_join}
        WHERE
            {branch_where}
            b.`docstatus` = 1
            AND b.`status` IN ('Consolidated', 'Paid')
            AND t.`description` = 'Taxa de Entrega'
            AND {range_cond}
        """,
        params,
        as_dict=True,
    )
    delivery_fees = flt(fee_row[0].delivery_fees if fee_row else 0, 2)

    grand_total = round(sum(r["grand_total"] for r in daily_rows), 2)
    item_total = round(sum(r["item_total"] for r in daily_rows), 2)
    discount_total = round(sum(r["discount_amount"] for r in daily_rows), 2)
    total_invoices = sum(r["total_invoices"] for r in daily_rows)
    active_days = [r for r in daily_rows if r["total_invoices"] > 0]
    peak_day = max(active_days, key=lambda r: r["grand_total"], default=None)

    # 2. Monthly rollup (trailing N months)
    m_start = getdate(add_months(get_first_day(today()), -(months_back - 1)))
    m_end = getdate(today())
    m_params = {
        **({"branch": branch_norm} if branch_norm else {}),
        "start_date": str(m_start),
        "end_date": str(m_end),
    }
    raw_monthly = frappe.db.sql(
        f"""
        SELECT
            YEAR(date_list.`date`) AS yr,
            MONTH(date_list.`date`) AS mo,
            COUNT(b.`name`) AS total_invoices,
            COALESCE(ROUND(SUM(b.`net_total`), 2), 0) AS item_total,
            COALESCE(ROUND(SUM(b.`discount_amount`), 2), 0) AS discount_amount,
            COALESCE(ROUND(SUM(b.`grand_total`), 2), 0) AS grand_total
        FROM {date_list}
        {rs_join}
        LEFT JOIN `tabPOS Invoice` b ON ({inv_join} AND {day_cond})
        GROUP BY YEAR(date_list.`date`), MONTH(date_list.`date`)
        ORDER BY yr ASC, mo ASC
        """,
        m_params,
        as_dict=True,
    )

    monthly_rows = []
    prev_m_total = None
    for mr in raw_monthly:
        yr = cint(mr.yr)
        mo = cint(mr.mo)
        m_inv = cint(mr.total_invoices)
        m_gt = flt(mr.grand_total, 2)
        growth = (
            round(((m_gt - prev_m_total) / prev_m_total) * 100, 1)
            if (prev_m_total and prev_m_total > 0)
            else None
        )
        prev_m_total = m_gt
        monthly_rows.append(
            {
                "year_month": f"{yr:04d}-{mo:02d}",
                "short_label": f"{MONTH_SHORT_PTBR.get(mo, str(mo))}/{str(yr)[-2:]}",
                "month_label": f"{MONTH_NAMES_PTBR.get(mo, str(mo))} de {yr}",
                "total_invoices": m_inv,
                "item_total": flt(mr.item_total, 2),
                "discount_amount": flt(mr.discount_amount, 2),
                "avg_ticket": round(m_gt / m_inv, 2) if m_inv > 0 else 0.0,
                "grand_total": m_gt,
                "growth_percentage": growth,
            }
        )

    # 3. Payment methods breakdown
    raw_payments = frappe.db.sql(
        f"""
        SELECT
            COALESCE(NULLIF(p.`mode_of_payment`, ''), b.`customer`, 'Outro') AS raw_mode,
            COUNT(DISTINCT b.`name`) AS invoice_count,
            COALESCE(
                ROUND(
                    SUM(
                        CASE
                            WHEN p.`amount` > 0 THEN (
                                CASE
                                    WHEN b.`change_amount` > 0 AND LOWER(p.`mode_of_payment`) IN ('cash', 'dinheiro')
                                    THEN GREATEST(p.`amount` - b.`change_amount`, 0)
                                    ELSE p.`amount`
                                END
                            )
                            WHEN b.`order_type` = 'Aggregators' THEN b.`grand_total`
                            ELSE 0
                        END
                    ),
                    2
                ),
                0
            ) AS amount
        FROM `tabPOS Invoice` b
        LEFT JOIN `tabSales Invoice Payment` p
            ON p.`parent` = b.`name` AND p.`parenttype` = 'POS Invoice'
        {rs_join}
        WHERE
            {branch_where}
            b.`docstatus` = 1
            AND b.`status` IN ('Consolidated', 'Paid')
            AND {range_cond}
        GROUP BY COALESCE(NULLIF(p.`mode_of_payment`, ''), b.`customer`, 'Outro')
        """,
        params,
        as_dict=True,
    )

    merged_payments: dict[str, dict] = {}
    for pr in raw_payments:
        amt = flt(pr.amount, 2)
        cnt = cint(pr.invoice_count)
        if amt <= 0 and cnt <= 0:
            continue
        label = format_payment_mode_ptbr(pr.raw_mode)
        bucket = merged_payments.setdefault(
            label, {"label": label, "invoice_count": 0, "amount": 0.0}
        )
        bucket["invoice_count"] += cnt
        bucket["amount"] = round(bucket["amount"] + amt, 2)

    payment_total = round(sum(m["amount"] for m in merged_payments.values()), 2)
    payment_methods = sorted(
        [
            {
                **m,
                "percentage": round((m["amount"] / payment_total) * 100, 1)
                if payment_total > 0
                else 0.0,
            }
            for m in merged_payments.values()
            if m["amount"] > 0
        ],
        key=lambda x: x["amount"],
        reverse=True,
    )

    # 4. POS Closings in range
    closing_params = {"start_date": str(start_dt), "end_date": str(end_dt)}
    closing_branch_sql = ""
    if branch_norm and frappe.db.has_column("POS Closing Entry", "branch"):
        closing_branch_sql = "AND c.`branch` = %(branch)s"
        closing_params["branch"] = branch_norm

    raw_closings = frappe.db.sql(
        f"""
        SELECT
            c.`name` AS name,
            c.`posting_date` AS posting_date,
            c.`posting_time` AS posting_time,
            c.`user` AS user,
            c.`pos_profile` AS pos_profile,
            COALESCE(c.`grand_total`, 0) AS grand_total,
            COALESCE(SUM(d.`expected_amount`), 0) AS expected_amount,
            COALESCE(SUM(d.`closing_amount`), 0) AS closing_amount,
            COALESCE(SUM(d.`difference`), 0) AS difference
        FROM `tabPOS Closing Entry` c
        LEFT JOIN `tabPOS Closing Entry Detail` d
            ON d.`parent` = c.`name` AND d.`parenttype` = 'POS Closing Entry'
        WHERE
            c.`docstatus` = 1
            AND c.`posting_date` BETWEEN %(start_date)s AND %(end_date)s
            {closing_branch_sql}
        GROUP BY c.`name`
        ORDER BY c.`posting_date` DESC, c.`posting_time` DESC
        LIMIT 25
        """,
        closing_params,
        as_dict=True,
    )

    closings = []
    for cl in raw_closings:
        user_full = (
            frappe.db.get_value("User", cl.user, "full_name") if cl.user else None
        ) or cl.user or "—"
        closings.append(
            {
                "name": cl.name,
                "date_display": format_date_br(cl.posting_date),
                "time_display": format_time_24h(cl.posting_time),
                "operator": user_full,
                "pos_profile": cl.pos_profile or "—",
                "grand_total": flt(cl.grand_total, 2),
                "expected_amount": flt(cl.expected_amount, 2),
                "closing_amount": flt(cl.closing_amount, 2),
                "difference": flt(cl.difference, 2),
            }
        )

    return {
        "branch": branch_norm,
        "start_date": str(start_dt),
        "end_date": str(end_dt),
        "summary": {
            "grand_total": grand_total,
            "item_total": item_total,
            "delivery_fees": delivery_fees,
            "discount_total": discount_total,
            "total_invoices": total_invoices,
            "avg_ticket": round(grand_total / total_invoices, 2)
            if total_invoices > 0
            else 0.0,
            "daily_avg": round(grand_total / len(daily_rows), 2)
            if daily_rows
            else 0.0,
            "active_days_count": len(active_days),
            "peak_day_display": peak_day["date_display"] if peak_day else None,
            "peak_day_total": peak_day["grand_total"] if peak_day else 0.0,
            "closings_count": len(closings),
        },
        "daily_rows": daily_rows,
        "monthly_rows": monthly_rows,
        "payment_methods": payment_methods,
        "closings": closings,
    }


@frappe.whitelist()
def get_orders_and_cancellations_report(
    start_date,
    end_date,
    branch=None,
    status_filter="all",
    search=None,
    page=1,
    page_size=40,
):
    """Visão 2: Histórico Detalhado de Pedidos Faturados + Auditoria de Cancelamentos."""
    require_manager()
    start_dt, end_dt = _validate_range_ptbr(start_date, end_date)
    branch_norm = _normalize_branch(branch)

    page = max(1, cint(page or 1))
    page_size = max(1, min(cint(page_size or 40), 200))
    offset = (page - 1) * page_size

    status_key = (status_filter or "all").strip().lower()
    if status_key not in ("all", "paid", "cancelled"):
        status_key = "all"

    params = {
        "start_date": str(start_dt),
        "end_date": str(end_dt),
        "limit": page_size,
        "offset": offset,
    }

    if branch_norm:
        range_cond = get_business_day_range_condition(prefix="b")
        rs_join = report_settings_join(prefix="b")
        params["branch"] = branch_norm
        branch_where = "b.`branch` = %(branch)s AND"
    else:
        range_cond = "b.`posting_date` BETWEEN %(start_date)s AND %(end_date)s"
        rs_join = ""
        branch_where = ""

    search_sql = ""
    cleaned_search = (search or "").strip()
    if cleaned_search:
        stripped_hash = cleaned_search.lstrip("#").strip()
        params["search_like"] = f"%{cleaned_search}%"
        params["search_num_like"] = f"%{stripped_hash}%"
        search_sql = """
            AND (
                b.`name` LIKE %(search_like)s
                OR b.`customer_name` LIKE %(search_like)s
                OR b.`mobile_number` LIKE %(search_num_like)s
                OR b.`custom_ury_order_number` LIKE %(search_num_like)s
            )
        """

    # Period KPIs (always computed across both paid and cancelled so summary stays stable)
    kpi_rows = frappe.db.sql(
        f"""
        SELECT
            CASE WHEN b.`docstatus` = 2 THEN 'cancelled' ELSE 'paid' END AS bucket,
            COUNT(b.`name`) AS cnt,
            COALESCE(ROUND(SUM(b.`grand_total`), 2), 0) AS total_amount,
            COALESCE(ROUND(AVG(b.`grand_total`), 2), 0) AS avg_amount,
            COUNT(DISTINCT CASE WHEN b.`docstatus` = 2 THEN b.`modified_by` END) AS unique_cancellers
        FROM `tabPOS Invoice` b
        {rs_join}
        WHERE
            {branch_where}
            (
                (b.`docstatus` = 1 AND b.`status` IN ('Consolidated', 'Paid'))
                OR b.`docstatus` = 2
            )
            AND {range_cond}
            {search_sql}
        GROUP BY bucket
        """,
        params,
        as_dict=True,
    )

    kpi_map = {r.bucket: r for r in kpi_rows}
    paid_kpi = kpi_map.get("paid") or {}
    canc_kpi = kpi_map.get("cancelled") or {}

    paid_count = cint(paid_kpi.get("cnt"))
    paid_total = flt(paid_kpi.get("total_amount"), 2)
    cancelled_count = cint(canc_kpi.get("cnt"))
    cancelled_total = flt(canc_kpi.get("total_amount"), 2)
    avg_cancelled = flt(canc_kpi.get("avg_amount"), 2)
    unique_cancellers = cint(canc_kpi.get("unique_cancellers"))
    combined_count = paid_count + cancelled_count

    reason_rows = frappe.db.sql(
        f"""
        SELECT
            COALESCE(NULLIF(TRIM(b.`cancel_reason`), ''), 'Sem motivo informado') AS reason,
            COUNT(b.`name`) AS cnt,
            COALESCE(ROUND(SUM(b.`grand_total`), 2), 0) AS total_amount
        FROM `tabPOS Invoice` b
        {rs_join}
        WHERE
            {branch_where}
            b.`docstatus` = 2
            AND {range_cond}
            {search_sql}
        GROUP BY COALESCE(NULLIF(TRIM(b.`cancel_reason`), ''), 'Sem motivo informado')
        ORDER BY cnt DESC, total_amount DESC
        LIMIT 5
        """,
        params,
        as_dict=True,
    )

    if status_key == "paid":
        status_sql = "b.`docstatus` = 1 AND b.`status` IN ('Consolidated', 'Paid')"
        filtered_total = paid_count
    elif status_key == "cancelled":
        status_sql = "b.`docstatus` = 2"
        filtered_total = cancelled_count
    else:
        status_sql = "((b.`docstatus` = 1 AND b.`status` IN ('Consolidated', 'Paid')) OR b.`docstatus` = 2)"
        filtered_total = combined_count

    raw_orders = frappe.db.sql(
        f"""
        SELECT
            b.`name` AS invoice,
            b.`custom_ury_order_number` AS order_number,
            b.`posting_date` AS posting_date,
            b.`posting_time` AS posting_time,
            b.`customer` AS customer,
            b.`customer_name` AS customer_name,
            b.`mobile_number` AS mobile_number,
            b.`order_type` AS order_type,
            b.`docstatus` AS docstatus,
            b.`status` AS status,
            b.`grand_total` AS grand_total,
            b.`discount_amount` AS discount_amount,
            b.`modified_by` AS modified_by,
            b.`cancel_reason` AS cancel_reason,
            GROUP_CONCAT(
                DISTINCT CASE
                    WHEN p.`amount` > 0 THEN p.`mode_of_payment`
                    WHEN b.`order_type` = 'Aggregators' THEN p.`mode_of_payment`
                END
                SEPARATOR ', '
            ) AS payment_modes
        FROM `tabPOS Invoice` b
        LEFT JOIN `tabSales Invoice Payment` p
            ON p.`parent` = b.`name` AND p.`parenttype` = 'POS Invoice'
        {rs_join}
        WHERE
            {branch_where}
            {status_sql}
            AND {range_cond}
            {search_sql}
        GROUP BY b.`name`
        ORDER BY b.`posting_date` DESC, b.`posting_time` DESC
        LIMIT %(limit)s OFFSET %(offset)s
        """,
        params,
        as_dict=True,
    )

    user_cache: dict[str, str] = {}
    high_cancel_threshold = avg_cancelled * 2 if avg_cancelled > 0 else float("inf")

    orders = []
    for row in raw_orders:
        is_cancelled = cint(row.docstatus) == 2
        raw_modes = [
            m.strip() for m in (row.payment_modes or "").split(",") if m.strip()
        ]
        if raw_modes:
            payment_label = " + ".join(
                dict.fromkeys(format_payment_mode_ptbr(m) for m in raw_modes)
            )
        elif row.order_type == "Aggregators":
            payment_label = "iFood (Online)"
        else:
            payment_label = "—"

        cancelled_by_name = ""
        if is_cancelled and row.modified_by:
            if row.modified_by not in user_cache:
                user_cache[row.modified_by] = (
                    frappe.db.get_value("User", row.modified_by, "full_name")
                    or row.modified_by
                )
            cancelled_by_name = user_cache[row.modified_by]

        raw_cust = (row.customer_name or row.customer or "Cliente Balcão").strip()
        if raw_cust.lower() == "ifood":
            cust_display = "Pedido iFood"
        else:
            cust_display = raw_cust

        gt = flt(row.grand_total, 2)
        orders.append(
            {
                "invoice": row.invoice,
                "short_number": format_short_order_number(row.order_number, row.invoice),
                "date": str(row.posting_date),
                "date_display": format_date_br(row.posting_date),
                "time_display": format_time_24h(row.posting_time),
                "customer_name": cust_display,
                "phone_display": format_phone_display_br(row.mobile_number),
                "channel_key": row.order_type or "Take Away",
                "channel_label": format_channel_ptbr(row.order_type),
                "status_key": "cancelled" if is_cancelled else "paid",
                "status_label": "Cancelado" if is_cancelled else "Pago",
                "payment_label": payment_label,
                "cancelled_by": cancelled_by_name,
                "cancel_reason": (row.cancel_reason or "").strip() or None,
                "grand_total": gt,
                "discount_amount": flt(row.discount_amount, 2),
                "is_high_value_cancel": bool(is_cancelled and gt > high_cancel_threshold),
            }
        )

    return {
        "branch": branch_norm,
        "start_date": str(start_dt),
        "end_date": str(end_dt),
        "status_filter": status_key,
        "summary": {
            "paid_count": paid_count,
            "paid_total": paid_total,
            "avg_paid_ticket": round(paid_total / paid_count, 2)
            if paid_count > 0
            else 0.0,
            "cancelled_count": cancelled_count,
            "cancelled_total": cancelled_total,
            "avg_cancelled_amount": avg_cancelled,
            "unique_cancellers": unique_cancellers,
            "cancellation_rate_pct": round(
                (cancelled_count / combined_count) * 100, 1
            )
            if combined_count > 0
            else 0.0,
            "top_cancel_reasons": [
                {
                    "reason": r.reason,
                    "count": cint(r.cnt),
                    "total_amount": flt(r.total_amount, 2),
                }
                for r in reason_rows
            ],
        },
        "orders": orders,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": filtered_total,
            "total_pages": (filtered_total + page_size - 1) // page_size
            if filtered_total
            else 0,
        },
    }


@frappe.whitelist()
def get_products_channels_hours_report(
    start_date,
    end_date,
    branch=None,
    item_group=None,
    search=None,
    bucket_size_hours=2,
    page=1,
    page_size=40,
):
    """Visão 3: Ranking de Saída de Produtos, Mix de Canais e Horários de Movimento."""
    require_manager()
    start_dt, end_dt = _validate_range_ptbr(start_date, end_date)
    branch_norm = _normalize_branch(branch)

    bucket_size = cint(bucket_size_hours or 2)
    if bucket_size not in (1, 2):
        bucket_size = 2

    page = max(1, cint(page or 1))
    page_size = max(1, min(cint(page_size or 40), 200))
    offset = (page - 1) * page_size

    params = {
        "start_date": str(start_dt),
        "end_date": str(end_dt),
        "limit": page_size,
        "offset": offset,
    }
    if branch_norm:
        range_cond = get_business_day_range_condition(prefix="a")
        rs_join = report_settings_join(prefix="a")
        params["branch"] = branch_norm
        branch_where = "a.`branch` = %(branch)s AND"
    else:
        range_cond = "a.`posting_date` BETWEEN %(start_date)s AND %(end_date)s"
        rs_join = ""
        branch_where = ""

    # 1. Channels mix across range
    raw_channels = frappe.db.sql(
        f"""
        SELECT
            COALESCE(NULLIF(a.`order_type`, ''), 'Take Away') AS channel_key,
            COUNT(a.`name`) AS order_count,
            COALESCE(ROUND(SUM(a.`grand_total`), 2), 0) AS revenue
        FROM `tabPOS Invoice` a
        {rs_join}
        WHERE
            {branch_where}
            a.`docstatus` = 1
            AND a.`status` IN ('Consolidated', 'Paid')
            AND {range_cond}
        GROUP BY COALESCE(NULLIF(a.`order_type`, ''), 'Take Away')
        ORDER BY revenue DESC, order_count DESC
        """,
        params,
        as_dict=True,
    )

    channels_revenue = round(sum(flt(c.revenue) for c in raw_channels), 2)
    channels_orders = sum(cint(c.order_count) for c in raw_channels)
    channels = []
    for ch in raw_channels:
        cnt = cint(ch.order_count)
        rev = flt(ch.revenue, 2)
        if cnt <= 0 and rev <= 0:
            continue
        channels.append(
            {
                "channel_key": ch.channel_key,
                "label": format_channel_ptbr(ch.channel_key),
                "order_count": cnt,
                "revenue": rev,
                "avg_ticket": round(rev / cnt, 2) if cnt > 0 else 0.0,
                "percentage": round((rev / channels_revenue) * 100, 1)
                if channels_revenue > 0
                else 0.0,
            }
        )

    # 2. Hourly buckets aggregated over the full selected period
    raw_hours = frappe.db.sql(
        f"""
        SELECT
            HOUR(a.`posting_time`) AS hr,
            COUNT(a.`name`) AS orders,
            COALESCE(ROUND(SUM(a.`grand_total`), 2), 0) AS sales
        FROM `tabPOS Invoice` a
        {rs_join}
        WHERE
            {branch_where}
            a.`docstatus` = 1
            AND a.`status` IN ('Consolidated', 'Paid')
            AND {range_cond}
        GROUP BY HOUR(a.`posting_time`)
        ORDER BY hr ASC
        """,
        params,
        as_dict=True,
    )

    num_buckets = 24 // bucket_size
    buckets = [{"orders": 0, "sales": 0.0} for _ in range(num_buckets)]
    for hr_row in raw_hours:
        hr_val = cint(hr_row.hr) % 24
        idx = min(hr_val // bucket_size, num_buckets - 1)
        buckets[idx]["orders"] += cint(hr_row.orders)
        buckets[idx]["sales"] = round(buckets[idx]["sales"] + flt(hr_row.sales), 2)

    total_hour_sales = round(sum(b["sales"] for b in buckets), 2)
    hourly_intervals = []
    for i, b in enumerate(buckets):
        sh = i * bucket_size
        eh = sh + bucket_size
        label = f"{sh:02d}h–{eh:02d}h" if bucket_size > 1 else f"{sh:02d}h"
        sales = flt(b["sales"], 2)
        orders = cint(b["orders"])
        hourly_intervals.append(
            {
                "interval_label": label,
                "start_hour": sh,
                "end_hour": eh,
                "orders": orders,
                "sales": sales,
                "avg_ticket": round(sales / orders, 2) if orders > 0 else 0.0,
                "percentage": round((sales / total_hour_sales) * 100, 1)
                if total_hour_sales > 0
                else 0.0,
                "is_peak": False,
            }
        )

    peak_bucket = max(
        [h for h in hourly_intervals if h["orders"] > 0],
        key=lambda x: (x["sales"], x["orders"]),
        default=None,
    )
    if peak_bucket:
        peak_bucket["is_peak"] = True

    # 3. Item ranking
    item_filters_sql = ""
    if item_group and item_group != "all":
        params["item_group"] = item_group
        item_filters_sql += " AND COALESCE(c.`item_group`, '') = %(item_group)s"

    cleaned_search = (search or "").strip()
    if cleaned_search:
        params["item_search"] = f"%{cleaned_search}%"
        item_filters_sql += " AND (COALESCE(c.`item_name`, b.`item_name`, b.`item_code`) LIKE %(item_search)s OR b.`item_code` LIKE %(item_search)s)"

    base_item_from = f"""
        FROM `tabPOS Invoice` a
        INNER JOIN `tabPOS Invoice Item` b ON b.`parent` = a.`name` AND b.`parenttype` = 'POS Invoice'
        LEFT JOIN `tabItem` c ON c.`item_code` = b.`item_code`
        {rs_join}
        WHERE
            {branch_where}
            a.`docstatus` = 1
            AND a.`status` IN ('Consolidated', 'Paid')
            AND {range_cond}
            {item_filters_sql}
    """

    item_totals_row = frappe.db.sql(
        f"""
        SELECT
            COUNT(DISTINCT b.`item_code`) AS unique_items,
            COALESCE(ROUND(SUM(b.`qty`), 2), 0) AS total_qty,
            COALESCE(ROUND(SUM(b.`amount`), 2), 0) AS total_amount
        {base_item_from}
        """,
        params,
        as_dict=True,
    )[0]

    unique_items = cint(item_totals_row.unique_items)
    total_qty = flt(item_totals_row.total_qty, 2)
    items_revenue = flt(item_totals_row.total_amount, 2)

    raw_items = frappe.db.sql(
        f"""
        SELECT
            b.`item_code` AS item_code,
            COALESCE(NULLIF(c.`item_name`, ''), NULLIF(b.`item_name`, ''), b.`item_code`) AS item_name,
            COALESCE(c.`item_group`, '') AS item_group,
            COALESCE(ROUND(SUM(b.`qty`), 2), 0) AS qty,
            COALESCE(ROUND(SUM(b.`amount`), 2), 0) AS amount
        {base_item_from}
        GROUP BY b.`item_code`
        ORDER BY amount DESC, qty DESC
        LIMIT %(limit)s OFFSET %(offset)s
        """,
        params,
        as_dict=True,
    )

    items = []
    for idx, ir in enumerate(raw_items):
        qty = flt(ir.qty, 2)
        amt = flt(ir.amount, 2)
        items.append(
            {
                "rank": offset + idx + 1,
                "item_code": ir.item_code,
                "item_name": ir.item_name,
                "item_group": ir.item_group or "",
                "item_group_label": format_item_group_ptbr(ir.item_group),
                "qty": qty,
                "avg_price": round(amt / qty, 2) if qty > 0 else 0.0,
                "amount": amt,
                "percentage": round((amt / items_revenue) * 100, 1)
                if items_revenue > 0
                else 0.0,
            }
        )

    # Distinct item groups that actually have sales in period (for clean filter dropdown)
    group_rows = frappe.db.sql(
        f"""
        SELECT DISTINCT COALESCE(c.`item_group`, '') AS item_group
        FROM `tabPOS Invoice` a
        INNER JOIN `tabPOS Invoice Item` b ON b.`parent` = a.`name`
        LEFT JOIN `tabItem` c ON c.`item_code` = b.`item_code`
        {rs_join}
        WHERE
            {branch_where}
            a.`docstatus` = 1
            AND a.`status` IN ('Consolidated', 'Paid')
            AND {range_cond}
        ORDER BY item_group ASC
        """,
        params,
        as_dict=True,
    )
    available_groups = [
        {
            "value": g.item_group,
            "label": format_item_group_ptbr(g.item_group),
        }
        for g in group_rows
        if g.item_group
    ]

    top_product = items[0] if (page == 1 and items and not cleaned_search and not item_group) else None
    if top_product is None and unique_items > 0:
        top_row = frappe.db.sql(
            f"""
            SELECT
                COALESCE(NULLIF(c.`item_name`, ''), NULLIF(b.`item_name`, ''), b.`item_code`) AS item_name,
                COALESCE(ROUND(SUM(b.`qty`), 2), 0) AS qty,
                COALESCE(ROUND(SUM(b.`amount`), 2), 0) AS amount
            FROM `tabPOS Invoice` a
            INNER JOIN `tabPOS Invoice Item` b ON b.`parent` = a.`name`
            LEFT JOIN `tabItem` c ON c.`item_code` = b.`item_code`
            {rs_join}
            WHERE
                {branch_where}
                a.`docstatus` = 1
                AND a.`status` IN ('Consolidated', 'Paid')
                AND {range_cond}
            GROUP BY b.`item_code`
            ORDER BY amount DESC, qty DESC
            LIMIT 1
            """,
            params,
            as_dict=True,
        )
        if top_row:
            top_product = {
                "item_name": top_row[0].item_name,
                "qty": flt(top_row[0].qty, 2),
                "amount": flt(top_row[0].amount, 2),
            }

    top_channel = channels[0] if channels else None

    return {
        "branch": branch_norm,
        "start_date": str(start_dt),
        "end_date": str(end_dt),
        "bucket_size_hours": bucket_size,
        "summary": {
            "total_items_qty": total_qty,
            "unique_items_count": unique_items,
            "items_revenue": items_revenue,
            "total_orders": channels_orders,
            "top_product": top_product,
            "top_channel": top_channel,
            "peak_hour": {
                "label": peak_bucket["interval_label"],
                "orders": peak_bucket["orders"],
                "sales": peak_bucket["sales"],
            }
            if peak_bucket
            else None,
        },
        "channels": channels,
        "hourly_intervals": hourly_intervals,
        "items": items,
        "available_groups": available_groups,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": unique_items,
            "total_pages": (unique_items + page_size - 1) // page_size
            if unique_items
            else 0,
        },
    }


@frappe.whitelist()
def get_customers_loyalty_report(
    start_date,
    end_date,
    branch=None,
    segment="all",
    search=None,
    selected_customer=None,
    page=1,
    page_size=40,
):
    """Visão 4: Base Unificada de Clientes, Recorrência, Ticket Médio e WhatsApp (CRM)."""
    require_manager()
    start_dt, end_dt = _validate_range_ptbr(start_date, end_date)
    branch_norm = _normalize_branch(branch)

    segment_key = (segment or "all").strip().lower()
    if segment_key not in ("all", "repeat", "new"):
        segment_key = "all"

    page = max(1, cint(page or 1))
    page_size = max(1, min(cint(page_size or 40), 200))
    offset = (page - 1) * page_size

    params = {
        "start_date": str(start_dt),
        "end_date": str(end_dt),
    }
    if branch_norm:
        range_cond = get_business_day_range_condition(prefix="b")
        rs_join = report_settings_join(prefix="b")
        params["branch"] = branch_norm
        branch_where = "b.`branch` = %(branch)s AND"
        hist_branch_where = "AND h.`branch` = %(branch)s"
    else:
        range_cond = "b.`posting_date` BETWEEN %(start_date)s AND %(end_date)s"
        rs_join = ""
        branch_where = ""
        hist_branch_where = ""

    raw_customers = frappe.db.sql(
        f"""
        SELECT
            b.`customer` AS customer_id,
            MAX(COALESCE(NULLIF(b.`customer_name`, ''), b.`customer`)) AS customer_name,
            MAX(COALESCE(NULLIF(b.`mobile_number`, ''), NULLIF(cust.`mobile_no`, ''), NULLIF(cust.`mobile_number`, ''), '')) AS mobile_number,
            MAX(COALESCE(b.`customer_group`, cust.`customer_group`, '')) AS customer_group,
            COUNT(b.`name`) AS period_orders,
            COALESCE(ROUND(SUM(b.`grand_total`), 2), 0) AS total_spend,
            MIN(b.`posting_date`) AS period_first_visit,
            MAX(b.`posting_date`) AS last_visit,
            COALESCE(MAX(hist.`lifetime_orders`), COUNT(b.`name`)) AS lifetime_orders,
            COALESCE(MAX(hist.`lifetime_first_visit`), MIN(b.`posting_date`)) AS lifetime_first_visit
        FROM `tabPOS Invoice` b
        LEFT JOIN `tabCustomer` cust ON cust.`name` = b.`customer`
        LEFT JOIN (
            SELECT
                h.`customer` AS customer_id,
                COUNT(h.`name`) AS lifetime_orders,
                MIN(h.`posting_date`) AS lifetime_first_visit
            FROM `tabPOS Invoice` h
            WHERE h.`docstatus` = 1
                AND h.`status` IN ('Consolidated', 'Paid')
                {hist_branch_where}
            GROUP BY h.`customer`
        ) hist ON hist.`customer_id` = b.`customer`
        {rs_join}
        WHERE
            {branch_where}
            b.`docstatus` = 1
            AND b.`status` IN ('Consolidated', 'Paid')
            AND {range_cond}
        GROUP BY b.`customer`
        ORDER BY total_spend DESC, period_orders DESC
        """,
        params,
        as_dict=True,
    )

    cleaned_search = (search or "").strip().lower()
    cleaned_search_digits = re.sub(r"\D", "", cleaned_search)

    real_customers = []
    walkin_orders = 0
    for row in raw_customers:
        cid = (row.customer_id or "").strip()
        cname = (row.customer_name or cid).strip()
        cgroup = (row.customer_group or "").strip().lower()
        if (
            cname.lower() in EXCLUDED_CRM_CUSTOMERS_LOWER
            or cid.lower() in EXCLUDED_CRM_CUSTOMERS_LOWER
            or cgroup == "aggregators"
        ):
            if cname.lower() in ("cliente balcão", "cliente balcao"):
                walkin_orders += cint(row.period_orders)
            continue

        lifetime_orders = max(cint(row.lifetime_orders), cint(row.period_orders))
        is_repeat = lifetime_orders >= 2
        first_ever = getdate(row.lifetime_first_visit) if row.lifetime_first_visit else start_dt
        is_new = start_dt <= first_ever <= end_dt

        wa_digits = normalize_whatsapp_br(row.mobile_number)
        phone_disp = format_phone_display_br(row.mobile_number)
        spend = flt(row.total_spend, 2)
        p_orders = cint(row.period_orders)

        real_customers.append(
            {
                "customer_id": cid,
                "customer_name": cname,
                "phone_display": phone_disp or "—",
                "whatsapp_digits": wa_digits,
                "period_orders": p_orders,
                "lifetime_orders": lifetime_orders,
                "total_spend": spend,
                "avg_ticket": round(spend / p_orders, 2) if p_orders > 0 else 0.0,
                "first_visit": str(row.lifetime_first_visit or row.period_first_visit),
                "first_visit_display": format_date_br(
                    row.lifetime_first_visit or row.period_first_visit
                ),
                "last_visit": str(row.last_visit),
                "last_visit_display": format_date_br(row.last_visit),
                "is_repeat": is_repeat,
                "is_new": is_new,
            }
        )

    # Summary KPIs over all real customers in period (before segment/search filter)
    unique_customers = len(real_customers)
    repeat_customers_count = sum(1 for c in real_customers if c["is_repeat"])
    new_customers_count = sum(1 for c in real_customers if c["is_new"])
    total_crm_revenue = round(sum(c["total_spend"] for c in real_customers), 2)
    with_whatsapp_count = sum(1 for c in real_customers if c["whatsapp_digits"])

    # Apply segment + search filters
    filtered = real_customers
    if segment_key == "repeat":
        filtered = [c for c in filtered if c["is_repeat"]]
    elif segment_key == "new":
        filtered = [c for c in filtered if c["is_new"]]

    if cleaned_search:
        filtered = [
            c
            for c in filtered
            if cleaned_search in c["customer_name"].lower()
            or cleaned_search in c["customer_id"].lower()
            or (
                cleaned_search_digits
                and cleaned_search_digits in c["whatsapp_digits"]
            )
        ]

    total_filtered = len(filtered)
    paged_customers = filtered[offset : offset + page_size]

    # Optional drill-down for a selected customer's orders in the period
    customer_orders = []
    if selected_customer:
        order_params = {
            **params,
            "selected_customer": selected_customer,
        }
        raw_cust_orders = frappe.db.sql(
            f"""
            SELECT
                b.`name` AS invoice,
                b.`custom_ury_order_number` AS order_number,
                b.`posting_date` AS posting_date,
                b.`posting_time` AS posting_time,
                b.`order_type` AS order_type,
                b.`grand_total` AS grand_total,
                GROUP_CONCAT(
                    CONCAT(TRIM(TRAILING '.0' FROM FORMAT(bi.`qty`, 1)), 'x ', COALESCE(bi.`item_name`, bi.`item_code`))
                    SEPARATOR ', '
                ) AS items_summary
            FROM `tabPOS Invoice` b
            LEFT JOIN `tabPOS Invoice Item` bi
                ON bi.`parent` = b.`name` AND bi.`parenttype` = 'POS Invoice'
            {rs_join}
            WHERE
                {branch_where}
                b.`customer` = %(selected_customer)s
                AND b.`docstatus` = 1
                AND b.`status` IN ('Consolidated', 'Paid')
                AND {range_cond}
            GROUP BY b.`name`
            ORDER BY b.`posting_date` DESC, b.`posting_time` DESC
            LIMIT 30
            """,
            order_params,
            as_dict=True,
        )
        for co in raw_cust_orders:
            customer_orders.append(
                {
                    "invoice": co.invoice,
                    "short_number": format_short_order_number(
                        co.order_number, co.invoice
                    ),
                    "date_display": format_date_br(co.posting_date),
                    "time_display": format_time_24h(co.posting_time),
                    "channel_label": format_channel_ptbr(co.order_type),
                    "grand_total": flt(co.grand_total, 2),
                    "items_summary": co.items_summary or "—",
                }
            )

    return {
        "branch": branch_norm,
        "start_date": str(start_dt),
        "end_date": str(end_dt),
        "segment": segment_key,
        "summary": {
            "unique_customers": unique_customers,
            "repeat_customers_count": repeat_customers_count,
            "new_customers_count": new_customers_count,
            "repeat_rate_pct": round(
                (repeat_customers_count / unique_customers) * 100, 1
            )
            if unique_customers > 0
            else 0.0,
            "avg_customer_spend": round(total_crm_revenue / unique_customers, 2)
            if unique_customers > 0
            else 0.0,
            "total_crm_revenue": total_crm_revenue,
            "with_whatsapp_count": with_whatsapp_count,
            "walkin_orders_count": walkin_orders,
        },
        "customers": paged_customers,
        "customer_orders": customer_orders,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total_filtered,
            "total_pages": (total_filtered + page_size - 1) // page_size
            if total_filtered
            else 0,
        },
    }
