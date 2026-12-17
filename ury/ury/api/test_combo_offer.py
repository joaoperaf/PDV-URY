import unittest
from unittest.mock import MagicMock, patch

import frappe
from ury.ury.api.menu_sync import (
    DEFAULT_COMBO_OFFER,
    DEFAULT_MULTI_BURGER_COMBOS,
    _normalize_combo_offer,
    _normalize_multi_burger_combos,
    compute_invoice_combo_discount,
    has_any_combo_marker,
)


class TestComboOfferLogic(unittest.TestCase):
    def test_normalize_combo_offer_valid(self):
        normalized = _normalize_combo_offer(DEFAULT_COMBO_OFFER)
        self.assertIsNotNone(normalized)
        self.assertTrue(normalized["enabled"])
        self.assertEqual(
            normalized["sides"],
            [
                {
                    "item": "Batata Frita",
                    "comboPrice": 14.9,
                    "comboImage": "/assets/ury/static-menu/assets/products/combo-batata.jpg?v=1",
                },
                {
                    "item": "Onion Rings 150g",
                    "comboPrice": 17.9,
                    "comboImage": "/assets/ury/static-menu/assets/products/combo-onion.jpg?v=1",
                },
            ],
        )
        self.assertEqual(normalized["drinks"], ["Coca-Cola", "Guaraná", "Sprite"])

    def test_normalize_combo_offer_rejects_empty_sides_or_drinks(self):
        self.assertIsNone(_normalize_combo_offer({"sides": [], "drinks": ["Coca-Cola"]}))
        self.assertIsNone(
            _normalize_combo_offer(
                {"sides": [{"item": "Batata Frita", "comboPrice": 14.9}], "drinks": []}
            )
        )

    def test_compute_discount_fries_and_coca(self):
        items = [
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo: Batata Frita + Coca-Cola",
            },
            {
                "item_code": "Batata Frita",
                "qty": 1,
                "rate": 12.9,
                "comment": "Combo c/ Original",
            },
            {
                "item_code": "Coca-Cola",
                "qty": 1,
                "rate": 6.0,
                "comment": "Combo c/ Original",
            },
        ]
        # 12.90 + 6.00 - 14.90 = 4.00
        self.assertEqual(
            compute_invoice_combo_discount(items, DEFAULT_COMBO_OFFER), 4.0
        )

    def test_compute_discount_onion_rings_and_guarana(self):
        items = [
            {
                "item_code": "Barbecue Bacon",
                "qty": 1,
                "rate": 28.9,
                "comment": "Bem passado | Combo: Onion Rings 150g + Guaraná",
            },
            {
                "item_code": "Onion Rings 150g",
                "qty": 1,
                "rate": 15.9,
                "comment": "Combo c/ Barbecue Bacon",
            },
            {
                "item_code": "Guaraná",
                "qty": 1,
                "rate": 5.0,
                "comment": "Combo c/ Barbecue Bacon",
            },
        ]
        # 15.90 + 5.00 - 17.90 = 3.00
        self.assertEqual(
            compute_invoice_combo_discount(items, DEFAULT_COMBO_OFFER), 3.0
        )

    def test_compute_discount_cashier_drink_swap_without_child_comment(self):
        """If cashier deletes Coca-Cola (R$ 6) and adds Guaraná (R$ 5) from POS grid,
        combo price stays closed at +R$ 14.90 (discount adjusts from 4.00 to 3.00)."""
        items = [
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo: Batata Frita + Coca-Cola",
            },
            {
                "item_code": "Batata Frita",
                "qty": 1,
                "rate": 12.9,
                "comment": "Combo c/ Original",
            },
            {
                "item_code": "Guaraná",
                "qty": 1,
                "rate": 5.0,
                "comment": "",
            },
        ]
        self.assertEqual(
            compute_invoice_combo_discount(items, DEFAULT_COMBO_OFFER), 3.0
        )

    def test_compute_discount_drops_to_zero_when_side_or_drink_removed(self):
        only_burger_and_drink = [
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo: Batata Frita + Coca-Cola",
            },
            {
                "item_code": "Coca-Cola",
                "qty": 1,
                "rate": 6.0,
                "comment": "Combo c/ Original",
            },
        ]
        self.assertEqual(
            compute_invoice_combo_discount(only_burger_and_drink, DEFAULT_COMBO_OFFER),
            0.0,
        )

    def test_compute_discount_does_not_discount_uncomboed_burger(self):
        items = [
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo: Batata Frita + Coca-Cola",
            },
            {
                "item_code": "Batata Frita",
                "qty": 2,
                "rate": 12.9,
                "comment": "Combo c/ Original",
            },
            {
                "item_code": "Coca-Cola",
                "qty": 2,
                "rate": 6.0,
                "comment": "Combo c/ Original",
            },
            {
                "item_code": "Salada",
                "qty": 1,
                "rate": 20.9,
                "comment": "Ao ponto",
            },
        ]
        # Only 1 burger has 'Combo:', so only 1 combo discount (4.00) is granted
        self.assertEqual(
            compute_invoice_combo_discount(items, DEFAULT_COMBO_OFFER), 4.0
        )

    def test_compute_discount_multiplies_with_quantity(self):
        items = [
            {
                "item_code": "Original",
                "qty": 2,
                "rate": 22.9,
                "comment": "Ao ponto | Combo: Batata Frita + Coca-Cola",
            },
            {
                "item_code": "Batata Frita",
                "qty": 2,
                "rate": 12.9,
                "comment": "Combo c/ Original",
            },
            {
                "item_code": "Coca-Cola",
                "qty": 2,
                "rate": 6.0,
                "comment": "Combo c/ Original",
            },
        ]
        self.assertEqual(
            compute_invoice_combo_discount(items, DEFAULT_COMBO_OFFER), 8.0
        )

    def test_normalize_multi_burger_combos_valid(self):
        normalized = _normalize_multi_burger_combos(DEFAULT_MULTI_BURGER_COMBOS)
        self.assertIsNotNone(normalized)
        self.assertTrue(normalized["enabled"])
        self.assertEqual(normalized["categoryLabel"], "Pra Galera")
        self.assertEqual(len(normalized["tiers"]), 2)
        self.assertEqual(normalized["tiers"][0]["burgerCount"], 2)
        self.assertEqual(normalized["tiers"][0]["discountAmount"], 4.0)
        self.assertEqual(normalized["tiers"][1]["burgerCount"], 3)
        self.assertEqual(normalized["tiers"][1]["discountAmount"], 8.0)

    def test_multi_burger_combo_duplo_without_kits(self):
        items = [
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo Duplo (2x) #1",
            },
            {
                "item_code": "Tasty",
                "qty": 1,
                "rate": 27.9,
                "comment": "Bem passado | Combo Duplo (2x) #1",
            },
        ]
        self.assertTrue(has_any_combo_marker(items[0]["comment"]))
        self.assertEqual(
            compute_invoice_combo_discount(
                items, DEFAULT_COMBO_OFFER, DEFAULT_MULTI_BURGER_COMBOS
            ),
            4.0,
        )

    def test_multi_burger_combo_triplo_with_two_kits(self):
        items = [
            {
                "item_code": "Salada",
                "qty": 1,
                "rate": 20.9,
                "comment": "Ao ponto | Combo Triplo (3x) #1 | Combo: Batata Frita + Coca-Cola",
            },
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo Triplo (3x) #1 | Combo: Onion Rings 150g + Guaraná",
            },
            {
                "item_code": "Onion",
                "qty": 1,
                "rate": 29.9,
                "comment": "Bem passado | Combo Triplo (3x) #1",
            },
            {
                "item_code": "Batata Frita",
                "qty": 1,
                "rate": 12.9,
                "comment": "Combo c/ Combo Triplo #1",
            },
            {
                "item_code": "Coca-Cola",
                "qty": 1,
                "rate": 6.0,
                "comment": "Combo c/ Combo Triplo #1",
            },
            {
                "item_code": "Onion Rings 150g",
                "qty": 1,
                "rate": 15.9,
                "comment": "Combo c/ Combo Triplo #1",
            },
            {
                "item_code": "Guaraná",
                "qty": 1,
                "rate": 5.0,
                "comment": "Combo c/ Combo Triplo #1",
            },
        ]
        # Multi-burger Triplo (-8.00) + Kit 1 (-4.00) + Kit 2 (-3.00) = 15.00
        self.assertEqual(
            compute_invoice_combo_discount(
                items, DEFAULT_COMBO_OFFER, DEFAULT_MULTI_BURGER_COMBOS
            ),
            15.0,
        )

    def test_multi_burger_discount_drops_when_burger_removed_breaking_pair(self):
        # Cashier removed the 2nd burger of Combo Duplo, leaving only 1 burger (no kits)
        items = [
            {
                "item_code": "Original",
                "qty": 1,
                "rate": 22.9,
                "comment": "Ao ponto | Combo Duplo (2x) #1",
            },
            {
                "item_code": "Bacon",
                "qty": 1,
                "rate": 8.0,
                "comment": "Adicional p/ Original",
            },
        ]
        self.assertEqual(
            compute_invoice_combo_discount(
                items, DEFAULT_COMBO_OFFER, DEFAULT_MULTI_BURGER_COMBOS
            ),
            0.0,
        )


if __name__ == "__main__":
    unittest.main()
