from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase

from ury.ury.api.dashboard import (
    _format_item_group_label,
    _format_payment_label,
    _resolve_period_dates,
    get_dashboard_charts,
    get_dashboard_summary,
)


class TestDashboardPeriodsAndFormatting(FrappeTestCase):
    def setUp(self):
        frappe.set_user("Administrator")

    @patch("ury.ury.api.dashboard.today", return_value="2026-11-30")
    def test_resolve_period_yesterday_and_custom_date(self, _mock_today):
        yest = _resolve_period_dates("yesterday")
        self.assertEqual(yest["period"], "yesterday")
        self.assertTrue(yest["is_single_day"])
        self.assertEqual(yest["start_date"], "2026-11-29")
        self.assertEqual(yest["end_date"], "2026-11-29")
        self.assertEqual(yest["prev_start_date"], "2026-11-28")
        self.assertEqual(yest["label"], "Ontem")
        self.assertEqual(yest["comparison_label"], "vs. anteontem")

        custom = _resolve_period_dates("custom", custom_date="2026-11-25")
        self.assertEqual(custom["period"], "custom")
        self.assertTrue(custom["is_single_day"])
        self.assertEqual(custom["start_date"], "2026-11-25")
        self.assertEqual(custom["end_date"], "2026-11-25")
        self.assertEqual(custom["prev_start_date"], "2026-11-24")
        self.assertEqual(custom["label"], "25/11/2026")
        self.assertEqual(custom["comparison_label"], "vs. dia anterior")

        seven_days = _resolve_period_dates("7d")
        self.assertFalse(seven_days["is_single_day"])
        self.assertEqual(seven_days["start_date"], "2026-11-24")
        self.assertEqual(seven_days["end_date"], "2026-11-30")

    def test_payment_and_group_labels_ptbr(self):
        self.assertEqual(_format_payment_label("Cash"), "Dinheiro")
        self.assertEqual(_format_payment_label("Credit Card"), "Cartão de Crédito")
        self.assertEqual(_format_payment_label("ifood"), "iFood (Online)")
        self.assertEqual(_format_item_group_label("All Item Groups"), "Cardápio")
        self.assertEqual(_format_item_group_label("Bebidas"), "Bebidas")

    def test_live_summary_and_charts_accept_yesterday_and_30d(self):
        summary_yest = get_dashboard_summary(period="yesterday")
        self.assertEqual(summary_yest["period"], "yesterday")
        self.assertEqual(summary_yest["period_label"], "Ontem")

        charts_yest = get_dashboard_charts(period="yesterday")
        self.assertEqual(charts_yest["period"], "yesterday")
        self.assertTrue(charts_yest["is_single_day"])

        charts_30d = get_dashboard_charts(period="30d")
        self.assertEqual(charts_30d["period"], "30d")
        self.assertFalse(charts_30d["is_single_day"])
