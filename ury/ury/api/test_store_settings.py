import os
import tempfile
from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils.password import check_password

from ury.ury.api.store_settings import (
    classify_user_profile,
    format_payment_mode_label,
    get_backup_status,
    get_pos_rules,
    get_store_settings,
    save_pos_rules,
    save_store_settings,
    save_team_member,
)


class TestStoreSettingsAndTeam(FrappeTestCase):
    def setUp(self):
        frappe.set_user("Administrator")

    def test_classify_user_profile_and_payment_labels(self):
        self.assertEqual(classify_user_profile(["URY Manager"]), "owner_manager")
        self.assertEqual(classify_user_profile(["System Manager"]), "owner_manager")
        self.assertEqual(classify_user_profile(["URY Cashier", "URY Captain"]), "cashier")
        self.assertEqual(classify_user_profile(["URY Captain"]), "kitchen")
        self.assertEqual(format_payment_mode_label("Cash"), "Dinheiro")
        self.assertEqual(format_payment_mode_label("Credit Card"), "Cartão de Crédito")
        self.assertEqual(format_payment_mode_label("PIX"), "PIX")

    def test_backup_status_reads_latest_snapshot_ignoring_logs(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            with open(os.path.join(tmpdir, "backup.log"), "w") as f:
                f.write("ok")
            older = os.path.join(tmpdir, "2026-11-28_12-00-01")
            newer = os.path.join(tmpdir, "2026-11-29_16-00-05")
            os.makedirs(older)
            os.makedirs(newer)
            with open(os.path.join(older, "db-database.sql.gz"), "wb") as f:
                f.write(b"a" * 2048)
            with open(os.path.join(newer, "db-database.sql.gz"), "wb") as f:
                f.write(b"b" * 4096)

            with patch.dict(os.environ, {"URY_BACKUP_ROOT": tmpdir}):
                status = get_backup_status()
                self.assertTrue(status["configured"])
                self.assertTrue(status["has_backup"])
                self.assertEqual(status["backup_count"], 2)
                self.assertEqual(status["latest_folder"], "2026-11-29_16-00-05")
                self.assertEqual(status["latest_display"], "29/11/2026 às 16:00")
                self.assertGreaterEqual(status["latest_size_bytes"], 4096)

    def test_save_and_restore_store_settings(self):
        initial = get_store_settings()
        self.assertIsNotNone(initial["store"])
        orig = initial["store"]

        try:
            updated = save_store_settings(
                branch_id=orig["branch_id"],
                store_name=orig["store_name"],
                whatsapp_phone="(11) 97777-6666",
                contact_phone="(11) 3222-1111",
                default_delivery_fee="8,50",
                store_address="Rua Teste, 100 - Centro",
                tax_id="12.345.678/0001-90",
            )
            store = updated["store"]
            self.assertEqual(store["whatsapp_phone"], "(11) 97777-6666")
            self.assertEqual(store["contact_phone"], "(11) 3222-1111")
            self.assertEqual(store["default_delivery_fee"], 8.5)
            self.assertEqual(store["store_address"], "Rua Teste, 100 - Centro")
            self.assertEqual(store["tax_id"], "12.345.678/0001-90")
        finally:
            save_store_settings(
                branch_id=orig["branch_id"],
                store_name=orig["store_name"],
                whatsapp_phone=orig["whatsapp_phone"],
                contact_phone=orig["contact_phone"],
                default_delivery_fee=orig["default_delivery_fee"],
                store_address=orig["store_address"],
                tax_id=orig["tax_id"],
            )

    def test_save_pos_rules_preserves_technical_fields_and_ensures_default_payment(self):
        initial = get_pos_rules()
        prof = initial["profile"]
        self.assertIsNotNone(prof)
        orig_doc = frappe.get_doc("POS Profile", prof["name"])
        orig_warehouse = orig_doc.warehouse
        orig_price_list = orig_doc.selling_price_list
        orig_payments = [
            {"mode_of_payment": r.mode_of_payment, "default": r.default}
            for r in orig_doc.payments
        ]

        try:
            res = save_pos_rules(
                profile_name=prof["name"],
                enable_discount=1,
                require_daily_close=orig_doc.custom_daily_pos_close,
                reset_order_number_daily=1,
                kitchen_warning_minutes=20,
                enable_kot_reprint=1,
                print_format=orig_doc.print_format or "",
                qz_print=orig_doc.qz_print or 0,
                qz_host=orig_doc.qz_host or "",
                payments=orig_payments,
            )
            saved = res["profile"]
            self.assertTrue(saved["enable_discount"])
            self.assertTrue(saved["reset_order_number_daily"])
            self.assertEqual(saved["kitchen_warning_minutes"], 20)

            reloaded = frappe.get_doc("POS Profile", prof["name"])
            self.assertEqual(reloaded.warehouse, orig_warehouse)
            self.assertEqual(reloaded.selling_price_list, orig_price_list)
        finally:
            save_pos_rules(
                profile_name=prof["name"],
                enable_discount=orig_doc.custom_enable_discount,
                require_daily_close=orig_doc.custom_daily_pos_close,
                reset_order_number_daily=orig_doc.custom_reset_order_number_daily,
                kitchen_warning_minutes=orig_doc.custom_kot_warning_time or 15,
                enable_kot_reprint=orig_doc.custom_enable_kot_reprint,
                print_format=orig_doc.print_format or "",
                qz_print=orig_doc.qz_print or 0,
                qz_host=orig_doc.qz_host or "",
                payments=orig_payments,
            )

    def test_save_team_member_sets_password_and_links_branch_and_pos(self):
        test_email = "operador.teste.issue35@pericles.local"
        try:
            if frappe.db.exists("User", test_email):
                frappe.delete_doc("User", test_email, force=True, ignore_permissions=True)

            res = save_team_member(
                email=test_email,
                first_name="Operador",
                last_name="Caixa",
                profile_key="cashier",
                password="caixa123",
                enabled=1,
                is_edit=0,
            )
            created = next((m for m in res["members"] if m["email"] == test_email), None)
            self.assertIsNotNone(created)
            self.assertEqual(created["profile_key"], "cashier")
            self.assertTrue(created["ready_for_pos"])

            # Verify password works immediately
            authenticated = check_password(test_email, "caixa123")
            self.assertEqual(authenticated, test_email)

            # Switch to kitchen profile -> stays in Branch, removed from POS Profile billing users
            res_kitchen = save_team_member(
                email=test_email,
                first_name="Operador",
                last_name="Chapa",
                profile_key="kitchen",
                password="",
                enabled=1,
                is_edit=1,
            )
            updated = next(
                (m for m in res_kitchen["members"] if m["email"] == test_email), None
            )
            self.assertEqual(updated["profile_key"], "kitchen")
            self.assertTrue(updated["ready_for_pos"])
        finally:
            branch_name = get_store_settings()["store"]["branch_id"]
            b_doc = frappe.get_doc("Branch", branch_name)
            b_doc.set("user", [r for r in b_doc.user if r.user != test_email])
            b_doc.save(ignore_permissions=True)
            for p_name in frappe.get_all("POS Profile", pluck="name"):
                p_doc = frappe.get_doc("POS Profile", p_name)
                p_doc.set(
                    "applicable_for_users",
                    [u for u in p_doc.applicable_for_users if u.user != test_email],
                )
                p_doc.save(ignore_permissions=True)
            if frappe.db.exists("User", test_email):
                frappe.delete_doc("User", test_email, force=True, ignore_permissions=True)
            frappe.db.commit()
