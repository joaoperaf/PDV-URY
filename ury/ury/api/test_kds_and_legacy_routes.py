import frappe
from frappe.tests.utils import FrappeTestCase

from ury.ury_pos.api import get_production_units_for_branch
from ury.www import mosaic as www_mosaic
from ury.www import order as www_order
from ury.www import urypos as www_urypos


class TestKdsAndLegacyRouteRedirects(FrappeTestCase):
    def setUp(self):
        frappe.set_user("Administrator")

    def test_get_production_units_for_branch_returns_default_unit(self):
        res = get_production_units_for_branch()
        self.assertIn("production_units", res)
        self.assertIsInstance(res["production_units"], list)
        self.assertGreaterEqual(len(res["production_units"]), 1)

    def test_legacy_www_routes_redirect_to_official_surfaces(self):
        with self.assertRaises(frappe.Redirect):
            www_mosaic.get_context({})
        self.assertEqual(frappe.local.flags.redirect_location, "/pos/kitchen")

        with self.assertRaises(frappe.Redirect):
            www_urypos.get_context({})
        self.assertEqual(frappe.local.flags.redirect_location, "/pos")

        with self.assertRaises(frappe.Redirect):
            www_order.get_context({})
        self.assertEqual(frappe.local.flags.redirect_location, "/menu")
