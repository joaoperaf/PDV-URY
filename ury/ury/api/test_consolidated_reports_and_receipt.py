import unittest
import frappe

from ury.ury.api.consolidated_reports import (
    format_channel_ptbr,
    format_item_group_ptbr,
    format_payment_mode_ptbr,
    format_phone_display_br,
    format_short_order_number,
    format_time_24h,
    get_customers_loyalty_report,
    get_orders_and_cancellations_report,
    get_products_channels_hours_report,
    get_revenue_and_closings_report,
    normalize_whatsapp_br,
)
from ury.ury.api.ury_print import (
    COMPACT_THERMAL_PRINT_FORMAT,
    DEFAULT_THERMAL_PRINT_FORMAT,
    ensure_thermal_print_formats,
    resolve_effective_print_format,
)


class TestConsolidatedReportsAndReceipt(unittest.TestCase):
    def setUp(self):
        frappe.set_user("Administrator")

    def test_ptbr_format_helpers(self):
        self.assertEqual(format_payment_mode_ptbr("Cash"), "Dinheiro")
        self.assertEqual(format_payment_mode_ptbr("Credit Card"), "Cartão de Crédito")
        self.assertEqual(format_payment_mode_ptbr("ifood"), "iFood (Online)")
        self.assertEqual(format_channel_ptbr("Delivery"), "Entrega (Delivery)")
        self.assertEqual(format_channel_ptbr("Take Away"), "Retirada / Balcão")
        self.assertEqual(format_channel_ptbr("Aggregators"), "iFood / Apps")
        self.assertEqual(format_item_group_ptbr("Main Course"), "Hambúrgueres")
        self.assertEqual(format_item_group_ptbr("Consumable"), "Cardápio Principal")
        self.assertEqual(format_short_order_number("12", "INV-00016"), "#12")
        self.assertEqual(format_short_order_number("AGR - 8", "AGG-00015"), "#AGR-8")
        self.assertEqual(format_short_order_number("", "INV-00016"), "#16")
        self.assertEqual(format_time_24h("19:05:33"), "19:05")

    def test_whatsapp_and_phone_normalization(self):
        self.assertEqual(normalize_whatsapp_br("(71) 99544-7711"), "5571995447711")
        self.assertEqual(normalize_whatsapp_br("5571995447711"), "5571995447711")
        self.assertEqual(normalize_whatsapp_br("0000000000"), "")
        self.assertEqual(normalize_whatsapp_br("12345"), "")
        self.assertEqual(format_phone_display_br("71995447711"), "(71) 99544-7711")
        self.assertEqual(format_phone_display_br("0000000000"), "")

    def test_all_four_consolidated_reports_execute_cleanly(self):
        rev = get_revenue_and_closings_report("2026-11-01", "2026-12-01")
        self.assertEqual(len(rev["daily_rows"]), 31)
        self.assertGreaterEqual(len(rev["monthly_rows"]), 6)
        self.assertIn("grand_total", rev["summary"])
        self.assertIn("payment_methods", rev)
        self.assertIn("closings", rev)

        ords = get_orders_and_cancellations_report(
            "2026-11-01", "2026-12-01", status_filter="all"
        )
        self.assertIn("paid_count", ords["summary"])
        self.assertIn("cancelled_count", ords["summary"])
        for row in ords["orders"]:
            self.assertNotIn("AM", row["time_display"])
            self.assertNotIn("PM", row["time_display"])
            self.assertTrue(row["short_number"].startswith("#"))

        prod = get_products_channels_hours_report(
            "2026-11-01", "2026-12-01", bucket_size_hours=2
        )
        self.assertEqual(len(prod["hourly_intervals"]), 12)
        self.assertIn("channels", prod)
        self.assertIn("items", prod)

        cust = get_customers_loyalty_report("2026-11-01", "2026-12-01")
        self.assertIn("unique_customers", cust["summary"])
        for c in cust["customers"]:
            self.assertNotIn(
                c["customer_name"].lower(), {"cliente balcão", "ifood"}
            )

        # Also validate branch-scoped queries and customer drill-down
        branch_name = frappe.db.get_value("Branch", {}, "name")
        if branch_name:
            rev_b = get_revenue_and_closings_report(
                "2026-11-01", "2026-12-01", branch=branch_name
            )
            self.assertEqual(len(rev_b["daily_rows"]), 31)
            ords_b = get_orders_and_cancellations_report(
                "2026-11-01", "2026-12-01", branch=branch_name
            )
            self.assertIn("orders", ords_b)
            prod_b = get_products_channels_hours_report(
                "2026-11-01", "2026-12-01", branch=branch_name
            )
            self.assertIn("items", prod_b)
            first_cid = cust["customers"][0]["customer_id"] if cust["customers"] else None
            cust_b = get_customers_loyalty_report(
                "2026-11-01",
                "2026-12-01",
                branch=branch_name,
                selected_customer=first_cid,
            )
            self.assertIn("customers", cust_b)
            if first_cid:
                self.assertGreaterEqual(len(cust_b["customer_orders"]), 1)

    def test_thermal_print_formats_highlight_delivery_address_notes_and_change(self):
        fmts = ensure_thermal_print_formats(set_default_on_empty_profiles=True)
        self.assertIn(DEFAULT_THERMAL_PRINT_FORMAT, fmts)
        self.assertIn(COMPACT_THERMAL_PRINT_FORMAT, fmts)
        self.assertEqual(
            resolve_effective_print_format(None), DEFAULT_THERMAL_PRINT_FORMAT
        )
        self.assertEqual(
            resolve_effective_print_format("null"), DEFAULT_THERMAL_PRINT_FORMAT
        )

        # Render template with an in-memory Delivery POS Invoice carrying address,
        # meat point/add-ons comment, delivery fee, and cash change for the courier.
        sample_invoice = frappe.get_all(
            "POS Invoice", filters={"docstatus": 1}, pluck="name", limit=1
        )
        self.assertTrue(sample_invoice, "Expected at least one paid POS Invoice in test DB")
        doc = frappe.get_doc("POS Invoice", sample_invoice[0])
        doc.order_type = "Delivery"
        doc.custom_ury_order_number = "42"
        doc.customer_name = "Cliente Motoboy Teste"
        doc.mobile_number = "(71) 98888-7766"
        doc.custom_comments = (
            "📍 Endereço: Av. Oceânica, 500 - Barra, Apt 302\n"
            "Interfone 302 · Portão branco"
        )
        if doc.items:
            doc.items[0].comment = "Ponto: Ao ponto | + 2x Bacon | Sem cebola"
        doc.taxes = []
        doc.append(
            "taxes",
            {
                "charge_type": "Actual",
                "account_head": doc.items[0].income_account,
                "description": "Taxa de Entrega",
                "tax_amount": 8.50,
            },
        )
        doc.discount_amount = 5.00
        doc.grand_total = 63.40
        doc.change_amount = 36.60
        doc.payments = []
        doc.append("payments", {"mode_of_payment": "Dinheiro", "amount": 100.00})

        html_80 = frappe.get_print(
            "POS Invoice", doc.name, DEFAULT_THERMAL_PRINT_FORMAT, doc=doc
        )
        html_58 = frappe.get_print(
            "POS Invoice", doc.name, COMPACT_THERMAL_PRINT_FORMAT, doc=doc
        )

        for rendered in (html_80, html_58):
            self.assertIn("PEDIDO #42", rendered)
            self.assertIn("ENTREGA (DELIVERY)", rendered)
            self.assertIn("Cliente Motoboy Teste", rendered)
            self.assertIn("(71) 98888-7766", rendered)
            self.assertIn("Av. Oceânica, 500 - Barra, Apt 302", rendered)
            self.assertIn("Interfone 302 · Portão branco", rendered)
            self.assertIn("Ponto: Ao ponto | + 2x Bacon | Sem cebola", rendered)
            self.assertIn("Taxa de Entrega", rendered)
            self.assertIn("Dinheiro", rendered)
            self.assertIn("TROCO:", rendered)
            self.assertIn("36,60", rendered)
