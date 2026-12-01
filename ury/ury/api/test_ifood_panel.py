import json
from datetime import datetime, timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import frappe
import requests
from frappe.tests.utils import FrappeTestCase

from ury.ury.api.ifood import (
    CHANNEL_QUICK_PRESETS,
    ACKNOWLEDGMENT_PATH,
    POLLING_PATH,
    _acknowledge_events,
    _notify_ifood_cancellation,
    _process_pending_events,
    import_ready_ifood_orders,
    _retry_failed_ifood_actions,
    confirm_ifood_order,
    delete_branch_aggregator,
    delete_ifood_item_mapping,
    dispatch_ifood_order,
    format_channel_label,
    format_price_list_label,
    get_ifood_panel_data,
    mark_ifood_order_ready,
    poll_ifood_events,
    save_branch_aggregator,
    save_ifood_item_mapping,
    save_ifood_settings,
    _save_order_details,
    _set_external_event_status,
    start_ifood_order_preparation,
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

    def test_cancellation_notifications_only_target_existing_users(self):
        with (
            patch(
                "ury.ury.api.ifood.frappe.get_all",
                side_effect=[
                    ["valid@example.com", "stale-role-parent"],
                    ["valid@example.com"],
                ],
            ) as get_all,
            patch("ury.ury.api.ifood.frappe.db.exists", return_value=None),
            patch("ury.ury.api.ifood.frappe.get_doc") as get_doc,
        ):
            _notify_ifood_cancellation("test-order", "Cancelled by iFood")

        self.assertEqual(get_all.call_count, 2)
        notification = get_doc.call_args.args[0]
        self.assertEqual(notification["for_user"], "valid@example.com")
        get_doc.return_value.insert.assert_called_once_with(ignore_permissions=True)

    def test_failed_events_are_selected_for_retry_after_cooldown(self):
        settings = SimpleNamespace()
        failed_event = SimpleNamespace(
            name="IFD-EVENT-FAILED-RETRY",
            event_id="IFD-EVENT-FAILED-RETRY",
            order_id="IFD-ORDER-FAILED-RETRY",
            merchant_id="IFD-MERCHANT",
            payload=json.dumps({"code": "PLC", "orderId": "IFD-ORDER-FAILED-RETRY"}),
        )
        response = MagicMock()
        response.json.return_value = {"orderStatus": "PLACED"}

        with (
            patch(
                "ury.ury.api.ifood.frappe.get_all",
                side_effect=[[], [failed_event]],
            ) as get_orders,
            patch("ury.ury.api.ifood._request", return_value=response),
            patch("ury.ury.api.ifood._save_order_details"),
            patch("ury.ury.api.ifood._set_external_event_status"),
            patch("ury.ury.api.ifood.frappe.db.set_value"),
        ):
            processed, failed = _process_pending_events(settings)

        self.assertEqual((processed, failed), (1, 0))
        retry_filters = get_orders.call_args_list[1].kwargs["filters"]
        self.assertEqual(retry_filters["status"], "Failed")
        self.assertIn("modified", retry_filters)

    def test_importer_skips_order_with_processed_cancellation_event(self):
        profile = SimpleNamespace(
            name="Test POS Profile",
            branch="Test Branch",
            company="Test Company",
            warehouse="Test Warehouse",
        )
        order = SimpleNamespace(
            name="stale-test-order",
            order_id="IFD-CANCELLED-ORDER",
            display_id="CANCELLED",
            payload="{}",
            external_status=None,
        )
        event = SimpleNamespace(
            order_id=order.order_id,
            payload=json.dumps({"code": "CAN", "orderId": order.order_id}),
        )
        with (
            patch(
                "ury.ury.api.ifood.frappe.get_all",
                side_effect=[[profile], [order], [event]],
            ),
            patch("ury.ury.api.ifood._ensure_ifood_channel_ready"),
            patch("ury.ury.api.ifood.cancel_local_ifood_order") as cancel_order,
            patch("ury.ury.api.ifood.frappe.db.commit"),
        ):
            result = import_ready_ifood_orders()

        self.assertEqual(result, {"imported": 0, "failed": 0})
        cancel_order.assert_called_once_with(order.order_id)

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
        empty_settings = SimpleNamespace(
            client_id="",
            api_base_url="",
            merchant_id="",
            get_password=MagicMock(return_value=""),
        )
        with patch("ury.ury.api.ifood._settings", return_value=empty_settings):
            missing = test_ifood_connection(client_id="", client_secret="")
        self.assertFalse(missing["ok"])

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


    def test_current_ifood_status_wins_over_stale_event_without_snapshot(self):
        order_id = "TEST-IFOOD-STALE-EVENT"
        frappe.get_doc(
            {
                "doctype": "iFood Order",
                "order_id": order_id,
                "external_status": "DISPATCHED",
                "mapping_status": "Imported",
                "payload": "{}",
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()

        try:
            _set_external_event_status(order_id, "PLC")
            self.assertEqual(
                frappe.db.get_value(
                    "iFood Order", {"order_id": order_id}, "external_status"
                ),
                "DISPATCHED",
            )
            frappe.db.set_value(
                "iFood Order",
                {"order_id": order_id},
                "external_status",
                "CANCELLED",
            )
            _set_external_event_status(order_id, "CFM")
            self.assertEqual(
                frappe.db.get_value(
                    "iFood Order", {"order_id": order_id}, "external_status"
                ),
                "CANCELLED",
            )
        finally:
            frappe.delete_doc(
                "iFood Order",
                frappe.db.get_value("iFood Order", {"order_id": order_id}, "name"),
                ignore_permissions=True,
                force=True,
            )
            frappe.db.commit()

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

            with (
                patch("ury.ury.api.ifood.confirm_ifood_order", return_value={"status": "sent"}),
                patch(
                    "ury.ury.api.ifood.start_ifood_order_preparation",
                    return_value={"status": "sent"},
                ),
            ):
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

    def test_scheduled_retry_only_retries_actions_older_than_one_minute(self):
        old_order = SimpleNamespace(
            order_id="TEST-IFOOD-RETRY-OLD",
            last_synced_at=datetime.now() - timedelta(minutes=2),
        )
        recent_order = SimpleNamespace(
            order_id="TEST-IFOOD-RETRY-RECENT",
            last_synced_at=datetime.now(),
        )
        with (
            patch(
                "ury.ury.api.ifood.frappe.get_all",
                return_value=[old_order, recent_order],
            ) as get_orders,
            patch(
                "ury.ury.api.ifood.retry_ifood_order_action",
                return_value={"status": "sent"},
            ) as retry,
        ):
            retried = _retry_failed_ifood_actions()

        self.assertEqual(retried, 1)
        retry.assert_called_once_with(old_order.order_id)
        self.assertEqual(
            get_orders.call_args.kwargs["filters"]["pending_action"],
            ["in", ["Confirm", "Start Preparation", "Ready for Pickup", "Dispatch"]],
        )

    def test_failed_confirmation_does_not_claim_success_and_can_retry(self):
        order_id = "TEST-IFOOD-CONFIRM-RETRY"
        frappe.get_doc(
            {
                "doctype": "iFood Order",
                "order_id": order_id,
                "external_status": "PLACED",
                "mapping_status": "Imported",
                "payload": "{}",
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()

        try:
            with (
                patch(
                    "ury.ury.api.ifood._request",
                    side_effect=[requests.HTTPError("temporary failure"), MagicMock()],
                ),
                patch("ury.ury.api.ifood.frappe.log_error"),
            ):
                failed = confirm_ifood_order(order_id)
                order_name = frappe.db.get_value(
                    "iFood Order", {"order_id": order_id}, "name"
                )
                failed_doc = frappe.get_doc("iFood Order", order_name)
                self.assertEqual(failed["status"], "failed")
                self.assertEqual(failed_doc.external_status, "PLACED")
                self.assertEqual(failed_doc.last_sync_status, "Failed")
                self.assertEqual(failed_doc.pending_action, "Confirm")

                sent = confirm_ifood_order(order_id)
                sent_doc = frappe.get_doc("iFood Order", order_name)
                self.assertEqual(sent["status"], "sent")
                self.assertEqual(sent_doc.external_status, "CONFIRMED")
                self.assertEqual(sent_doc.last_sync_status, "Success")
                self.assertFalse(sent_doc.pending_action)
        finally:
            frappe.delete_doc(
                "iFood Order",
                frappe.db.get_value("iFood Order", {"order_id": order_id}, "name"),
                ignore_permissions=True,
                force=True,
            )
            frappe.db.commit()

    def test_ready_callback_failure_is_retryable_and_merchant_dispatch_is_separate(self):
        order_id = "TEST-IFOOD-READY-RETRY"
        frappe.get_doc(
            {
                "doctype": "iFood Order",
                "order_id": order_id,
                "external_status": "PREPARATION_STARTED",
                "mapping_status": "Imported",
                "payload": json.dumps({"delivery": {"deliveredBy": "MERCHANT"}}),
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()

        try:
            with (
                patch(
                    "ury.ury.api.ifood._request",
                    side_effect=[requests.HTTPError("temporary failure"), MagicMock()],
                ),
                patch("ury.ury.api.ifood.frappe.log_error"),
            ):
                failed = mark_ifood_order_ready(order_id)
                order_name = frappe.db.get_value(
                    "iFood Order", {"order_id": order_id}, "name"
                )
                failed_doc = frappe.get_doc("iFood Order", order_name)
                self.assertEqual(failed["status"], "failed")
                self.assertEqual(failed_doc.external_status, "PREPARATION_STARTED")
                self.assertEqual(failed_doc.pending_action, "Ready for Pickup")

                sent = mark_ifood_order_ready(order_id)
                sent_doc = frappe.get_doc("iFood Order", order_name)
                self.assertEqual(sent["status"], "sent")
                self.assertEqual(sent_doc.external_status, "READY_TO_PICKUP")
                self.assertFalse(sent_doc.pending_action)

            settings = SimpleNamespace(api_base_url="https://merchant-api.ifood.com.br")
            with (
                patch("ury.ury.api.ifood._settings", return_value=settings),
                patch("ury.ury.api.ifood._request") as request,
            ):
                dispatched = dispatch_ifood_order(order_id)
                self.assertEqual(dispatched["status"], "sent")
                request.assert_called_once_with(
                    settings,
                    "POST",
                    f"/order/v1.0/orders/{order_id}/dispatch",
                    json={"deliveredBy": "MERCHANT"},
                    headers={"Content-Type": "application/json"},
                )
            self.assertEqual(
                frappe.db.get_value(
                    "iFood Order", {"order_id": order_id}, "external_status"
                ),
                "DISPATCHED",
            )
        finally:
            frappe.delete_doc(
                "iFood Order",
                frappe.db.get_value("iFood Order", {"order_id": order_id}, "name"),
                ignore_permissions=True,
                force=True,
            )
            frappe.db.commit()

    def test_polling_uses_events_api_and_retries_old_failed_callbacks(self):
        settings = SimpleNamespace(
            enabled=1,
            polling_enabled=1,
            merchant_id="merchant-test",
        )
        with (
            patch("ury.ury.api.ifood._settings", return_value=settings),
            patch(
                "ury.ury.api.ifood._request",
                return_value=SimpleNamespace(status_code=204),
            ) as request,
            patch(
                "ury.ury.api.ifood._process_pending_events",
                return_value=(0, 0),
            ),
            patch(
                "ury.ury.api.ifood.import_ready_ifood_orders",
                return_value={"imported": 0, "failed": 0},
            ),
            patch(
                "ury.ury.api.ifood._retry_failed_ifood_actions",
                return_value=1,
            ),
        ):
            result = poll_ifood_events()

        self.assertEqual(result["retried"], 1)
        request.assert_called_once_with(
            settings,
            "GET",
            POLLING_PATH,
            headers={"x-polling-merchants": "merchant-test"},
        )
        self.assertEqual(POLLING_PATH, "/events/v1.0/events:polling")
        self.assertEqual(
            ACKNOWLEDGMENT_PATH,
            "/events/v1.0/events/acknowledgment",
        )

    def test_acknowledgment_sends_event_ids_in_api_format(self):
        settings = SimpleNamespace()
        with patch("ury.ury.api.ifood._request") as request:
            _acknowledge_events(settings, ["event-1", "event-2"])
        request.assert_called_once_with(
            settings,
            "POST",
            ACKNOWLEDGMENT_PATH,
            json=[{"id": "event-1"}, {"id": "event-2"}],
            headers={"Content-Type": "application/json"},
        )

    def test_polling_persists_and_acknowledges_events_envelope(self):
        settings = SimpleNamespace(
            enabled=1,
            polling_enabled=1,
            merchant_id="",
        )
        response = MagicMock()
        response.status_code = 200
        response.json.return_value = {"events": [{"id": "event-envelope-1"}]}
        with (
            patch("ury.ury.api.ifood._settings", return_value=settings),
            patch("ury.ury.api.ifood._request", return_value=response),
            patch(
                "ury.ury.api.ifood._persist_event",
                return_value=("event-envelope-1", True),
            ),
            patch("ury.ury.api.ifood._acknowledge_events") as acknowledge,
            patch(
                "ury.ury.api.ifood._process_pending_events",
                return_value=(1, 0),
            ),
            patch(
                "ury.ury.api.ifood.import_ready_ifood_orders",
                return_value={"imported": 0, "failed": 0},
            ),
            patch(
                "ury.ury.api.ifood._retry_failed_ifood_actions",
                return_value=0,
            ),
        ):
            result = poll_ifood_events()

        self.assertEqual(result["received"], 1)
        self.assertEqual(result["processed"], 1)
        acknowledge.assert_called_once_with(settings, ["event-envelope-1"])

    def test_imported_order_stays_imported_when_iFood_sends_later_events(self):
        order_id = "TEST-IFOOD-IMPORTED-EVENT"
        frappe.get_doc(
            {
                "doctype": "iFood Order",
                "order_id": order_id,
                "external_status": "READY_TO_PICKUP",
                "mapping_status": "Imported",
                "payload": "{}",
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()
        order_name = frappe.db.get_value(
            "iFood Order", {"order_id": order_id}, "name"
        )

        try:
            _save_order_details(
                {"id": "event-collected", "orderId": order_id, "merchantId": "merchant"},
                {
                    "id": order_id,
                    "orderStatus": "COLLECTED",
                    "items": [{"externalCode": "UNMAPPED-TEST-CODE"}],
                },
            )
            _set_external_event_status(order_id, "CLT", "COLLECTED")

            order = frappe.get_doc("iFood Order", order_name)
            self.assertEqual(order.mapping_status, "Imported")
            self.assertEqual(order.external_status, "COLLECTED")
        finally:
            frappe.delete_doc(
                "iFood Order",
                order_name,
                ignore_permissions=True,
                force=True,
            )
            frappe.db.commit()

    def test_scheduler_retries_an_old_failed_ready_callback(self):
        order_id = "TEST-IFOOD-SCHEDULED-RETRY"
        frappe.get_doc(
            {
                "doctype": "iFood Order",
                "order_id": order_id,
                "external_status": "PREPARATION_STARTED",
                "mapping_status": "Imported",
                "last_sync_status": "Failed",
                "last_sync_error": "Temporary timeout",
                "last_synced_at": datetime.now() - timedelta(minutes=2),
                "pending_action": "Ready for Pickup",
                "payload": "{}",
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()
        order_name = frappe.db.get_value(
            "iFood Order", {"order_id": order_id}, "name"
        )

        try:
            with (
                patch(
                    "ury.ury.api.ifood.frappe.get_all",
                    return_value=[
                        SimpleNamespace(
                            order_id=order_id,
                            pending_action="Ready for Pickup",
                            last_synced_at=datetime.now() - timedelta(minutes=2),
                        )
                    ],
                ),
                patch("ury.ury.api.ifood._request") as request,
            ):
                retried = _retry_failed_ifood_actions()

            self.assertEqual(retried, 1)
            self.assertEqual(request.call_args.args[1:3], (
                "POST",
                f"/order/v1.0/orders/{order_id}/readyToPickup",
            ))
            order = frappe.get_doc("iFood Order", order_name)
            self.assertEqual(order.external_status, "READY_TO_PICKUP")
            self.assertEqual(order.last_sync_status, "Success")
            self.assertFalse(order.pending_action)
        finally:
            frappe.delete_doc(
                "iFood Order",
                order_name,
                ignore_permissions=True,
                force=True,
            )
            frappe.db.commit()

    def test_start_preparation_notifies_the_official_endpoint(self):
        order_id = "TEST-IFOOD-START-PREPARATION"
        frappe.get_doc(
            {
                "doctype": "iFood Order",
                "order_id": order_id,
                "external_status": "CONFIRMED",
                "mapping_status": "Imported",
                "payload": "{}",
            }
        ).insert(ignore_permissions=True)
        frappe.db.commit()
        order_name = frappe.db.get_value(
            "iFood Order", {"order_id": order_id}, "name"
        )

        try:
            with patch("ury.ury.api.ifood._request") as request:
                result = start_ifood_order_preparation(order_id)
            self.assertEqual(result["status"], "sent")
            self.assertEqual(
                request.call_args.args[1:3],
                (
                    "POST",
                    f"/order/v1.0/orders/{order_id}/startPreparation",
                ),
            )
            self.assertEqual(
                frappe.db.get_value(
                    "iFood Order", order_name, "external_status"
                ),
                "PREPARATION_STARTED",
            )
        finally:
            frappe.delete_doc(
                "iFood Order",
                order_name,
                ignore_permissions=True,
                force=True,
            )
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
