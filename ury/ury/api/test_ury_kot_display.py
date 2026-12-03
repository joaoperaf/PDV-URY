import io
from contextlib import redirect_stdout
from unittest.mock import MagicMock, patch

import frappe
from frappe.tests.utils import FrappeTestCase

from ury.ury.api.ury_kot_display import (
    build_dashboard_summary,
    confirm_cancel_kot,
    kot_list,
    served_kot_list,
)


class TestURYKOTDisplaySEC06(FrappeTestCase):
    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_normal_user_without_kitchen_or_manager_role(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "cashier@test.com"
        mock_get_roles.return_value = ["URY Cashier"]

        with self.assertRaisesRegex(
            frappe.PermissionError,
            "Only kitchen staff or a manager can confirm a cancelled KOT",
        ):
            confirm_cancel_kot("KOT-001")

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_kitchen_captain_same_branch_success(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "cozinha@test.com"
        mock_get_roles.return_value = ["URY Captain"]

        mock_doc = MagicMock()
        mock_doc.branch = "Matriz"
        mock_doc.type = "Cancelled"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.return_value = "Matriz"

        confirm_cancel_kot("KOT-001")

        self.assertEqual(mock_set_value.call_count, 2)
        mock_set_value.assert_any_call("URY KOT", "KOT-001", "verified", 1)
        mock_set_value.assert_any_call(
            "URY KOT", "KOT-001", "verified_by", "cozinha@test.com"
        )

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_kitchen_captain_other_branch_denied(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "cozinha@test.com"
        mock_get_roles.return_value = ["URY Captain"]

        mock_doc = MagicMock()
        mock_doc.branch = "Filial B"
        mock_doc.type = "Partially cancelled"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.return_value = "Matriz"

        with self.assertRaisesRegex(
            frappe.PermissionError,
            "You do not have permission to modify KOTs from other branches",
        ):
            confirm_cancel_kot("KOT-002")

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_kitchen_captain_without_branch_denied(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "cozinha@test.com"
        mock_get_roles.return_value = ["URY Captain"]

        mock_doc = MagicMock()
        mock_doc.branch = "Matriz"
        mock_doc.type = "Cancelled"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.return_value = None

        with self.assertRaisesRegex(
            frappe.PermissionError,
            "without an assigned branch",
        ):
            confirm_cancel_kot("KOT-003")

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_non_cancelled_kot_rejected(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "cozinha@test.com"
        mock_get_roles.return_value = ["URY Captain"]

        mock_doc = MagicMock()
        mock_doc.branch = "Matriz"
        mock_doc.type = "New Order"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.return_value = "Matriz"

        with self.assertRaisesRegex(
            frappe.ValidationError,
            "Only cancelled KOTs can be confirmed as cancelled",
        ):
            confirm_cancel_kot("KOT-004")

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_manager_success(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "manager@test.com"
        mock_get_roles.return_value = ["URY Manager"]

        mock_doc = MagicMock()
        mock_doc.branch = "Branch A"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.return_value = "Branch A"

        confirm_cancel_kot("KOT-001")

        self.assertEqual(mock_set_value.call_count, 2)
        mock_set_value.assert_any_call("URY KOT", "KOT-001", "verified", 1)
        mock_set_value.assert_any_call(
            "URY KOT", "KOT-001", "verified_by", "manager@test.com"
        )

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_document_permission_fails(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "manager@test.com"
        mock_get_roles.return_value = ["URY Manager"]

        mock_doc = MagicMock()
        mock_get_doc.return_value = mock_doc
        mock_has_permission.return_value = False

        with self.assertRaisesRegex(
            frappe.PermissionError, "You do not have permission to modify this KOT"
        ):
            confirm_cancel_kot("KOT-001")

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_branch_permission_fails(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "manager@test.com"
        mock_get_roles.return_value = ["URY Manager"]

        mock_doc = MagicMock()
        mock_doc.branch = "Branch B"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.return_value = "Branch A"

        with self.assertRaisesRegex(
            frappe.PermissionError,
            "You do not have permission to modify KOTs from other branches",
        ):
            confirm_cancel_kot("KOT-001")

    @patch("ury.ury.api.ury_kot_display.frappe.db.set_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    @patch("ury.ury.api.ury_kot_display.frappe.has_permission")
    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_roles")
    @patch("ury.ury.api.ury_kot_display.frappe.session")
    def test_administrator_bypasses_branch(
        self,
        mock_session,
        mock_get_roles,
        mock_get_doc,
        mock_has_permission,
        mock_get_branch,
        mock_set_value,
    ):
        mock_session.user = "Administrator"
        mock_get_roles.return_value = ["Administrator"]

        mock_doc = MagicMock()
        mock_doc.branch = "Branch C"
        mock_get_doc.return_value = mock_doc

        mock_has_permission.return_value = True
        mock_get_branch.side_effect = frappe.ValidationError("No branch")

        confirm_cancel_kot("KOT-001")

        self.assertEqual(mock_set_value.call_count, 2)
        mock_set_value.assert_any_call("URY KOT", "KOT-001", "verified", 1)
        mock_set_value.assert_any_call(
            "URY KOT", "KOT-001", "verified_by", "Administrator"
        )


class TestURYKOTDisplayBatchAndSummary(FrappeTestCase):
    def test_dashboard_summary_counts_ready_for_prepare_as_pending(self):
        summary = build_dashboard_summary(
            [
                {"name": "KOT-1", "production": "Chapa", "order_status": "Ready For Prepare"},
                {"name": "KOT-2", "production": "Chapa", "order_status": "Ready For Prepare"},
                {"name": "KOT-3", "production": "Chapa", "order_status": "Served"},
            ]
        )
        self.assertEqual(len(summary), 1)
        self.assertEqual(summary[0]["active_orders"], 3)
        self.assertEqual(summary[0]["pending_orders"], 2)
        self.assertEqual(summary[0]["ready_orders"], 1)

    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_all")
    @patch("ury.ury.api.ury_kot_display.frappe.get_list")
    @patch("ury.ury.api.ury_kot_display.frappe.db.get_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    def test_kot_list_25_orders_constant_queries_and_zero_prints(
        self,
        mock_get_branch,
        mock_get_value,
        mock_get_list,
        mock_get_all,
        mock_get_doc,
    ):
        mock_get_branch.return_value = "Matriz"
        mock_get_value.return_value = {
            "custom_kot_warning_time": 12,
            "custom_reset_order_number_daily": 1,
            "custom_kot_alert": 1,
        }

        kot_rows = [
            frappe._dict(
                {
                    "name": f"KOT-{i:03d}",
                    "invoice": f"INV-{i:03d}",
                    "production": "Chapa",
                    "order_status": "Ready For Prepare",
                    "type": "New Order",
                    "branch": "Matriz",
                    "creation": "2026-12-03 10:00:00",
                    "order_no": str(100 + i),
                }
            )
            for i in range(1, 26)
        ]
        mock_get_list.return_value = kot_rows

        def fake_get_all(doctype, **kwargs):
            if doctype == "URY Production Unit":
                return [
                    {
                        "name": "Chapa",
                        "enable_order_type_wise_display_on_mosaic": 1,
                    }
                ]
            if doctype == "KDS Order Type":
                return [
                    {"parent": "Chapa", "order_type": "Delivery"},
                    {"parent": "Chapa", "order_type": "Take Away"},
                ]
            if doctype == "POS Invoice":
                return [
                    {
                        "name": f"INV-{i:03d}",
                        "order_type": "Delivery" if i % 5 != 0 else "Dine In",
                        "custom_aggregator_id": None,
                        "custom_ury_order_number": str(100 + i),
                        "customer_name": f"Cliente {i}",
                    }
                    for i in range(1, 26)
                ]
            if doctype == "URY KOT Items":
                return [
                    {
                        "name": f"ITM-{i:03d}",
                        "parent": f"KOT-{i:03d}",
                        "item": "BURGER-01",
                        "item_name": "Péricles Smash",
                        "quantity": 2,
                        "comments": "Ao ponto, sem cebola",
                    }
                    for i in range(1, 26)
                    if i % 5 != 0
                ]
            raise AssertionError(f"Unexpected doctype in get_all: {doctype}")

        mock_get_all.side_effect = fake_get_all

        buf = io.StringIO()
        with redirect_stdout(buf):
            result = kot_list()

        self.assertEqual(buf.getvalue(), "")
        mock_get_doc.assert_not_called()
        self.assertEqual(mock_get_value.call_count, 1)
        self.assertEqual(mock_get_list.call_count, 1)
        self.assertEqual(mock_get_all.call_count, 4)
        # 25 KOTs minus 5 filtered out ("Dine In" not in Chapa's allowed order types) = 20 kept
        self.assertEqual(len(result["KOT"]), 20)
        self.assertEqual(result["KOT"][0]["order_type"], "Delivery")
        self.assertEqual(result["KOT"][0]["custom_ury_order_number"], "101")
        self.assertEqual(result["KOT"][0]["customer_name"], "Cliente 1")
        self.assertEqual(len(result["KOT"][0]["kot_items"]), 1)
        self.assertEqual(result["Dashboard"][0]["pending_orders"], 20)
        self.assertEqual(result["Dashboard"][0]["ready_orders"], 0)

    @patch("ury.ury.api.ury_kot_display.frappe.get_doc")
    @patch("ury.ury.api.ury_kot_display.frappe.get_all")
    @patch("ury.ury.api.ury_kot_display.frappe.get_list")
    @patch("ury.ury.api.ury_kot_display.frappe.db.get_value")
    @patch("ury.ury.api.ury_kot_display.getBranch")
    def test_served_kot_list_batches_ifood_and_emits_zero_prints(
        self,
        mock_get_branch,
        mock_get_value,
        mock_get_list,
        mock_get_all,
        mock_get_doc,
    ):
        mock_get_branch.return_value = "Matriz"
        mock_get_value.return_value = {
            "custom_kot_warning_time": 15,
            "custom_reset_order_number_daily": 1,
            "custom_kot_alert": 1,
        }

        kot_rows = [
            frappe._dict(
                {
                    "name": f"KOT-S{i:02d}",
                    "invoice": f"INV-S{i:02d}",
                    "production": "Chapa",
                    "order_status": "Served",
                    "type": "New Order",
                    "branch": "Matriz",
                    "creation": "2026-12-03 10:00:00",
                }
            )
            for i in range(1, 22)
        ]
        mock_get_list.return_value = kot_rows

        def fake_get_all(doctype, **kwargs):
            if doctype == "URY Production Unit":
                return [
                    {
                        "name": "Chapa",
                        "enable_order_type_wise_display_on_mosaic": 0,
                    }
                ]
            if doctype == "POS Invoice":
                return [
                    {
                        "name": f"INV-S{i:02d}",
                        "order_type": "Aggregators",
                        "custom_aggregator_id": f"IFOOD-{i:02d}",
                        "custom_ury_order_number": str(200 + i),
                        "customer_name": f"iFood {i}",
                    }
                    for i in range(1, 22)
                ]
            if doctype == "URY KOT Items":
                return [
                    {
                        "name": f"ITMS-{i:02d}",
                        "parent": f"KOT-S{i:02d}",
                        "item": "BURGER-01",
                        "item_name": "Péricles Duplo",
                        "quantity": 1,
                    }
                    for i in range(1, 22)
                ]
            if doctype == "iFood Order":
                return [
                    {
                        "order_id": "IFOOD-01",
                        "external_status": "READY_TO_PICKUP",
                        "pending_action": "",
                        "last_sync_error": "",
                        "payload": '{"delivery":{"deliveredBy":"MERCHANT"}}',
                    },
                    {
                        "order_id": "IFOOD-02",
                        "external_status": "CONFIRMED",
                        "pending_action": "ReadyToPickup",
                        "last_sync_error": "Timeout",
                        "payload": "{}",
                    },
                ]
            raise AssertionError(f"Unexpected doctype in get_all: {doctype}")

        mock_get_all.side_effect = fake_get_all

        buf = io.StringIO()
        with redirect_stdout(buf):
            result = served_kot_list()

        self.assertEqual(buf.getvalue(), "")
        mock_get_doc.assert_not_called()
        self.assertEqual(mock_get_value.call_count, 1)
        self.assertEqual(mock_get_list.call_count, 1)
        self.assertEqual(mock_get_all.call_count, 4)
        self.assertEqual(len(result["KOT"]), 21)
        self.assertEqual(result["KOT"][0]["ifood_sync_action"], "dispatch")
        self.assertEqual(result["KOT"][1]["ifood_sync_action"], "retry")
        self.assertEqual(result["KOT"][1]["ifood_sync_error"], "Timeout")
