import json
from unittest.mock import MagicMock, patch

import frappe
from frappe.tests.utils import FrappeTestCase

from ury.ury.api.ifood import (
    CHANNEL_QUICK_PRESETS,
    delete_branch_aggregator,
    delete_ifood_item_mapping,
    format_channel_label,
    format_price_list_label,
    get_ifood_panel_data,
    save_branch_aggregator,
    save_ifood_item_mapping,
    save_ifood_settings,
    test_ifood_connection,
)


class TestIFoodPanelAPI(FrappeTestCase):
    def setUp(self):
        frappe.set_user("Administrator")

    def test_labels_and_presets_ptbr(self):
        self.assertEqual(format_price_list_label("Default Menu"), "Preço Padrão do Cardápio")
        self.assertEqual(format_price_list_label("Standard Selling"), "Preço Padrão de Venda")
        self.assertEqual(format_price_list_label("ifood"), "Tabela Exclusiva iFood")
        self.assertEqual(format_channel_label("ifood"), "iFood")
        self.assertEqual(format_channel_label("whatsapp"), "WhatsApp")
        self.assertEqual(CHANNEL_QUICK_PRESETS, ["iFood", "WhatsApp", "99Food"])

    def test_panel_data_masks_secret_and_lists_catalog(self):
        data = get_ifood_panel_data()
        self.assertIn("settings", data)
        self.assertNotIn("client_secret", data["settings"])
        self.assertIsInstance(data["settings"]["has_client_secret"], bool)
        self.assertIsInstance(data["pending_items"], list)
        self.assertIsInstance(data["mappings"], list)
        self.assertGreater(len(data["menu_items"]), 0)

    def test_save_ifood_settings_preserves_secret_when_blank(self):
        settings_doc = frappe.get_single("iFood Settings")
        orig_enabled = settings_doc.enabled
        orig_polling = settings_doc.polling_enabled
        orig_url = settings_doc.api_base_url
        orig_client_id = settings_doc.client_id
        orig_merchant_id = settings_doc.merchant_id
        orig_secret = settings_doc.get_password("client_secret", raise_exception=False)

        try:
            updated = save_ifood_settings(
                enabled=1,
                polling_enabled=1,
                client_id="client-id-teste-36",
                client_secret="segredo-teste-36",
                merchant_id="merchant-teste-36",
            )
            self.assertTrue(updated["settings"]["enabled"])
            self.assertEqual(updated["settings"]["client_id"], "client-id-teste-36")
            self.assertEqual(updated["settings"]["merchant_id"], "merchant-teste-36")
            self.assertTrue(updated["settings"]["has_client_secret"])

            # Save again with blank secret — must preserve stored password
            updated_blank = save_ifood_settings(
                enabled=1,
                polling_enabled=0,
                client_id="client-id-teste-36",
                client_secret="",
                merchant_id="merchant-teste-36-b",
            )
            self.assertFalse(updated_blank["settings"]["polling_enabled"])
            self.assertEqual(updated_blank["settings"]["merchant_id"], "merchant-teste-36-b")
            reloaded = frappe.get_single("iFood Settings")
            self.assertEqual(
                reloaded.get_password("client_secret", raise_exception=False),
                "segredo-teste-36",
            )
        finally:
            restored = frappe.get_single("iFood Settings")
            restored.enabled = orig_enabled
            restored.polling_enabled = orig_polling
            restored.api_base_url = orig_url
            restored.client_id = orig_client_id
            restored.merchant_id = orig_merchant_id
            if orig_secret:
                restored.client_secret = orig_secret
            restored.save(ignore_permissions=True)
            frappe.db.commit()

    def test_ifood_connection_oauth_and_merchant_validation(self):
        missing = test_ifood_connection(client_id="", client_secret="")
        # If live DB has credentials, explicitly test 401 & 200 via mock
        mock_401 = MagicMock()
        mock_401.ok = False
        mock_401.status_code = 401
        mock_401.text = "Unauthorized"

        with patch("ury.ury.api.ifood.requests.post", return_value=mock_401):
            res_fail = test_ifood_connection(
                client_id="bad-id",
                client_secret="bad-secret",
            )
            self.assertFalse(res_fail["ok"])
            self.assertEqual(res_fail["status_code"], 401)
            self.assertIn("401", res_fail["message"])

        mock_200 = MagicMock()
        mock_200.ok = True
        mock_200.status_code = 200
        mock_200.json.return_value = {"accessToken": "tok-123", "expiresIn": 3600}

        mock_merchant = MagicMock()
        mock_merchant.ok = True
        mock_merchant.status_code = 200
        mock_merchant.json.return_value = {"name": "Péricles Burger Oficial"}

        with (
            patch("ury.ury.api.ifood.requests.post", return_value=mock_200),
            patch("ury.ury.api.ifood.requests.get", return_value=mock_merchant),
        ):
            res_ok = test_ifood_connection(
                client_id="good-id",
                client_secret="good-secret",
                merchant_id="merch-99",
            )
            self.assertTrue(res_ok["ok"])
            self.assertIn("Péricles Burger Oficial", res_ok["message"])

        self.assertIsInstance(missing, dict)

    def test_mapping_unblocks_and_imports_pending_order(self):
        test_order_id = "TEST-IFOOD-36-001"
        test_ext_code = "TEST_EXT_3601"
        target_item = (
            frappe.db.exists("Item", "Burger")
            or frappe.db.get_value("Item", {"disabled": 0, "is_sales_item": 1}, "name")
        )
        self.assertTrue(target_item)

        payload = {
            "id": test_order_id,
            "displayId": "3601",
            "orderStatus": "PLACED",
            "orderType": "DELIVERY",
            "payments": {"prepaid": 39.9},
            "total": {"orderAmount": 39.9},
            "items": [
                {
                    "externalCode": test_ext_code,
                    "name": "Smash Duplo Teste iFood",
                    "quantity": 1,
                    "unitPrice": 39.9,
                    "totalPrice": 39.9,
                    "observations": "Sem picles",
                    "options": [],
                }
            ],
        }

        try:
            frappe.get_doc(
                {
                    "doctype": "iFood Order",
                    "order_id": test_order_id,
                    "display_id": "3601",
                    "order_status": "PLACED",
                    "external_status": "PLACED",
                    "mapping_status": "Pending Mapping",
                    "unmapped_codes": test_ext_code,
                    "payload": json.dumps(payload, ensure_ascii=False),
                }
            ).insert(ignore_permissions=True)
            frappe.db.commit()

            before = get_ifood_panel_data()
            pending_codes = {p["external_code"]: p for p in before["pending_items"]}
            self.assertIn(test_ext_code, pending_codes)
            self.assertEqual(pending_codes[test_ext_code]["external_name"], "Smash Duplo Teste iFood")
            self.assertIn("3601", pending_codes[test_ext_code]["order_display_ids"])

            with patch("ury.ury.api.ifood.confirm_ifood_order", return_value={"status": "sent"}):
                saved = save_ifood_item_mapping(
                    external_code=test_ext_code,
                    item_code=target_item,
                    auto_import=1,
                )

            self.assertGreaterEqual(saved["import_result"]["imported"], 1)
            after_codes = {p["external_code"] for p in saved["panel"]["pending_items"]}
            self.assertNotIn(test_ext_code, after_codes)

            order_status = frappe.db.get_value(
                "iFood Order", {"order_id": test_order_id}, "mapping_status"
            )
            self.assertEqual(order_status, "Imported")

            inv_name = frappe.db.get_value(
                "POS Invoice", {"custom_aggregator_id": test_order_id}, "name"
            )
            self.assertTrue(inv_name)
        finally:
            inv_names = frappe.get_all(
                "POS Invoice", filters={"custom_aggregator_id": test_order_id}, pluck="name"
            )
            for inv_n in inv_names:
                kots = frappe.get_all("URY KOT", filters={"invoice": inv_n}, pluck="name")
                for kot_n in kots:
                    frappe.db.sql("DELETE FROM `tabURY KOT Items` WHERE parent = %s", (kot_n,))
                    frappe.db.sql("DELETE FROM `tabURY KOT` WHERE name = %s", (kot_n,))
                frappe.db.sql("DELETE FROM `tabPOS Invoice Item` WHERE parent = %s", (inv_n,))
                frappe.db.sql("DELETE FROM `tabSales Invoice Payment` WHERE parent = %s", (inv_n,))
                frappe.db.sql("DELETE FROM `tabPOS Invoice` WHERE name = %s", (inv_n,))

            ord_names = frappe.get_all(
                "iFood Order", filters={"order_id": test_order_id}, pluck="name"
            )
            for ord_n in ord_names:
                frappe.delete_doc("iFood Order", ord_n, ignore_permissions=True, force=True)

            delete_ifood_item_mapping(test_ext_code)
            frappe.db.commit()

    def test_save_and_delete_branch_aggregator(self):
        channel = "Canal Teste 36"
        try:
            after_save = save_branch_aggregator(channel_name=channel)
            names = [a["channel_name"] for a in after_save["aggregators"]]
            self.assertIn(channel, names)

            after_del = delete_branch_aggregator(customer=channel)
            names_after = [a["channel_name"] for a in after_del["aggregators"]]
            self.assertNotIn(channel, names_after)
        finally:
            delete_branch_aggregator(customer=channel)
            if frappe.db.exists("Price List", channel):
                frappe.delete_doc("Price List", channel, ignore_permissions=True, force=True)
            if frappe.db.exists("Mode of Payment", channel):
                frappe.delete_doc("Mode of Payment", channel, ignore_permissions=True, force=True)
            if frappe.db.exists("Customer", channel):
                frappe.delete_doc("Customer", channel, ignore_permissions=True, force=True)
            frappe.db.commit()
