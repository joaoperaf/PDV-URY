import frappe
from frappe.utils import flt


def execute():
	"""Set the BRL smallest currency fraction to R$ 0,01.

	With ``smallest_currency_fraction_value = 0`` Frappe rounds the
	``rounded_total`` to the whole real (R$ 29,90 -> R$ 30,00). POS Invoice
	(ERPNext v15) has no ``disable_rounded_total`` field, so the URY hooks cannot
	turn that rounding off, and paying the exact amount fails with
	"Partial Payment in POS Invoice is not allowed".
	"""
	if not frappe.db.exists("Currency", "BRL"):
		return

	if flt(frappe.db.get_value("Currency", "BRL", "smallest_currency_fraction_value")):
		return

	frappe.db.set_value("Currency", "BRL", "smallest_currency_fraction_value", 0.01)
	frappe.clear_cache(doctype="Currency")
