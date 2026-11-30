import unittest
from unittest.mock import MagicMock, patch

import frappe
from frappe.tests.utils import FrappeTestCase

from ury.ury.api.menu_sync import (
    build_public_menu_payload,
    clean_item_description,
    format_course_label,
    save_store_menu_settings,
    toggle_menu_item_availability,
)


class TestMenuSyncHelpers(FrappeTestCase):
    def test_clean_item_description_strips_html_and_suppresses_echo(self):
        self.assertEqual(
            clean_item_description("<div><p>Burger</p></div>", item_name="Burger"),
            "",
        )
        self.assertEqual(
            clean_item_description(
                "<p>Pão brioche &amp; 2 carnes de 120g</p><br><div>Cheddar inglês</div>",
                item_name="Duplo Cheddar",
            ),
            "Pão brioche & 2 carnes de 120g Cheddar inglês",
        )

    def test_format_course_label_translates_known_courses_and_preserves_custom(self):
        self.assertEqual(format_course_label("Main Course"), "Hambúrgueres")
        self.assertEqual(format_course_label("Starters"), "Porções & Entradas")
        self.assertEqual(format_course_label("Beverages"), "Bebidas")
        self.assertEqual(format_course_label("Combos Artesanais"), "Combos Artesanais")

    @patch("ury.ury.api.menu_sync.sync_public_menu_json")
    @patch("ury.ury.api.menu_sync.frappe.db.set_value")
    @patch("ury.ury.api.menu_sync._ensure_active_menu")
    @patch("ury.ury.api.menu_sync._require_menu_write_permission")
    def test_toggle_menu_item_availability_updates_row_and_syncs(
        self,
        _mock_perm,
        mock_ensure_menu,
        mock_set_value,
        mock_sync_json,
    ):
        row = MagicMock()
        row.item = "Burger"
        row.name = "ROW-001"
        menu_doc = MagicMock()
        menu_doc.name = "Default Menu"
        menu_doc.branch = "Pericles Burger"
        menu_doc.items = [row]
        mock_ensure_menu.return_value = ({"branch": "Pericles Burger"}, menu_doc)

        result = toggle_menu_item_availability("Burger", 1)
        self.assertEqual(result, {"item": "Burger", "disabled": 1})
        mock_set_value.assert_any_call(
            "URY Menu Item", "ROW-001", "disabled", 1, update_modified=False
        )
        mock_sync_json.assert_called_once_with(branch="Pericles Burger")

    @patch("ury.ury.api.menu_sync._resolve_store_context")
    @patch("ury.ury.api.menu_sync._require_menu_write_permission")
    def test_save_store_menu_settings_rejects_short_whatsapp(
        self, _mock_perm, mock_ctx
    ):
        mock_ctx.return_value = {
            "restaurant_doc_name": "Pericles Burger",
            "branch": "Pericles Burger",
            "company": "Pericles Burger",
        }
        with self.assertRaises(frappe.ValidationError):
            save_store_menu_settings(whatsapp_phone="9999", default_delivery_fee=5)

    @patch("ury.ury.api.menu_sync._get_addons_by_parent")
    @patch("ury.ury.api.menu_sync.frappe.get_all")
    @patch("ury.ury.api.menu_sync.get_courses_metadata")
    @patch("ury.ury.api.menu_sync._has_column", return_value=True)
    @patch("ury.ury.api.menu_sync._resolve_store_context")
    def test_build_public_menu_payload_excludes_paused_addons_and_marks_availability(
        self,
        mock_ctx,
        _mock_has_col,
        mock_courses,
        mock_get_all,
        mock_addons_map,
    ):
        mock_ctx.return_value = {
            "restaurant_name": "Péricles Burger",
            "branch": "Pericles Burger",
            "active_menu": "Default Menu",
            "whatsapp_phone": "11988887777",
            "default_delivery_fee": 7.5,
        }
        mock_courses.return_value = {
            "Main Course": {
                "name": "Main Course",
                "label": "Hambúrgueres",
                "icon": "Sandwich",
                "accepts_meat_point": True,
            }
        }
        mock_get_all.side_effect = [
            # URY Menu Item rows
            [
                frappe._dict(
                    name="R1",
                    item="Burger",
                    item_name="Burger Casa",
                    description="Blend 160g",
                    rate=32.9,
                    special_dish=1,
                    disabled=0,
                    is_addon=0,
                    course="Main Course",
                ),
                frappe._dict(
                    name="R2",
                    item="Bacon",
                    item_name="Bacon",
                    description="",
                    rate=8.0,
                    special_dish=0,
                    disabled=0,
                    is_addon=1,
                    course=None,
                ),
                frappe._dict(
                    name="R3",
                    item="CheddarExtra",
                    item_name="Cheddar Extra",
                    description="",
                    rate=6.0,
                    special_dish=0,
                    disabled=1,  # paused!
                    is_addon=1,
                    course=None,
                ),
            ],
            # Item docs
            [
                frappe._dict(name="Burger", item_name="Burger Casa", image="/files/b.png", description="", disabled=0),
                frappe._dict(name="Bacon", item_name="Bacon", image="", description="", disabled=0),
                frappe._dict(name="CheddarExtra", item_name="Cheddar Extra", image="", description="", disabled=0),
            ],
        ]
        mock_addons_map.return_value = {"Burger": ["Bacon", "CheddarExtra"]}

        payload = build_public_menu_payload()
        self.assertEqual(payload["whatsappPhone"], "11988887777")
        self.assertEqual(payload["deliveryFee"], 7.5)
        self.assertEqual(len(payload["addOns"]), 1)
        self.assertEqual(payload["addOns"][0]["id"], "Bacon")
        self.assertEqual(len(payload["items"]), 1)
        burger = payload["items"][0]
        self.assertTrue(burger["acceptsMeatPoint"])
        self.assertTrue(burger["featured"])
        self.assertEqual(burger["addOnIds"], ["Bacon"])


if __name__ == "__main__":
    unittest.main()
