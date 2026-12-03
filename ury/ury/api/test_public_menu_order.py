from datetime import datetime
from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase

from ury.ury.api.menu_sync import evaluate_store_open_status
from ury.ury_pos.api import (
    _create_public_order_elevated,
    _find_reusable_public_draft,
    _normalize_change_for_text,
)


class TestPublicMenuOrderFlow(FrappeTestCase):
    def test_evaluate_store_open_status_modes_and_overnight(self):
        closed = evaluate_store_open_status("closed", "18:00", "23:30")
        self.assertFalse(closed["isOpen"])
        self.assertIn("Fechado", closed["label"])

        forced_open = evaluate_store_open_status("open", "18:00", "23:30")
        self.assertTrue(forced_open["isOpen"])

        # Overnight window: 18:30 -> 01:30
        late_night_open = evaluate_store_open_status(
            "auto",
            "18:30",
            "01:30",
            now_dt=datetime(2026, 12, 3, 0, 45),
        )
        self.assertTrue(late_night_open["isOpen"])

        dawn_closed = evaluate_store_open_status(
            "auto",
            "18:30",
            "01:30",
            now_dt=datetime(2026, 12, 3, 3, 15),
        )
        self.assertFalse(dawn_closed["isOpen"])

    def test_normalize_change_for_text_validates_and_formats(self):
        exact = _normalize_change_for_text("Sem troco", 68.0)
        self.assertEqual(exact, "Sem troco (valor exato)")

        with_change = _normalize_change_for_text("R$ 100,00", 68.5)
        self.assertEqual(with_change, "R$ 100,00 (levar R$ 31,50 de troco)")

        with self.assertRaisesRegex(
            frappe.ValidationError,
            "Change amount must be greater than or equal to the order total",
        ):
            _normalize_change_for_text("50,00", 68.5)

    @patch("ury.ury_pos.api.frappe.db.exists")
    @patch("ury.ury_pos.api.frappe.get_all")
    @patch("ury.ury_pos.api.frappe.db.has_column")
    def test_find_reusable_public_draft_skips_kot_submitted(
        self, mock_has_col, mock_get_all, mock_exists
    ):
        mock_has_col.return_value = True
        mock_get_all.return_value = [{"name": "INV-0042"}]

        # No KOT yet -> reusable!
        mock_exists.return_value = False
        self.assertEqual(
            _find_reusable_public_draft("Matriz", "sess_abc123"),
            "INV-0042",
        )

        # KOT already submitted -> do NOT overwrite!
        mock_exists.return_value = True
        self.assertIsNone(_find_reusable_public_draft("Matriz", "sess_abc123"))

    @patch("ury.ury_pos.api.frappe.db.has_column")
    @patch("ury.ury_pos.api.frappe.db.get_value")
    def test_closed_store_blocks_silent_draft_creation(
        self, mock_get_value, mock_has_col
    ):
        mock_has_col.return_value = True

        def fake_get_value(doctype, filters=None, fieldname=None, as_dict=False):
            if doctype == "URY Restaurant" and not as_dict:
                return "Matriz"
            if doctype == "URY Restaurant" and as_dict:
                return frappe._dict(
                    {
                        "name": "Pericles Burger",
                        "active_menu": "Cardápio Principal",
                        "branch": "Matriz",
                        "default_delivery_fee": 7.0,
                        "delivery_fee_mode": "fixed",
                        "digital_menu_status": "closed",
                        "opening_time": "18:00",
                        "closing_time": "23:30",
                        "operating_hours_label": "18h às 23h30",
                    }
                )
            return None

        mock_get_value.side_effect = fake_get_value

        with self.assertRaisesRegex(
            frappe.ValidationError,
            "Store is currently closed",
        ):
            _create_public_order_elevated(
                items=[{"item": "BURGER-1", "qty": 1}],
                customer_name="Maria",
                customer_phone="11999998888",
                delivery_type="Delivery",
                clean_address="Rua A, 10 — Centro",
                payment_method="PIX",
                change_for=None,
                order_notes=None,
                client_order_id="cid_001",
            )
