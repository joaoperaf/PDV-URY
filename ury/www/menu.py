import json

import frappe

no_cache = 1


def get_context(context):
    context.csrf_token = frappe.sessions.get_csrf_token()
    try:
        from ury.ury_pos.api import get_public_menu

        payload = get_public_menu()
    except Exception:
        frappe.log_error(frappe.get_traceback(), "Failed to inject public menu data")
        payload = None

    context.initial_menu_json = (
        json.dumps(payload, ensure_ascii=False)
        .replace("&", "\\u0026")
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
    )
    return context
