import frappe
from frappe import _

import base64
import os

from pypdf import PdfWriter
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from ury.ury.doctype.ury_order.ury_order import release_merge_cluster_tables

no_cache = 1

base_template_path = "www/printview.html"
standard_format = "templates/print_formats/standard.html"

DEFAULT_THERMAL_PRINT_FORMAT = "Cupom Térmico 80mm"
COMPACT_THERMAL_PRINT_FORMAT = "Cupom Térmico 58mm"
THERMAL_PRINT_FORMATS = (DEFAULT_THERMAL_PRINT_FORMAT, COMPACT_THERMAL_PRINT_FORMAT)

from frappe.www.printview import validate_print_permission


def _build_thermal_receipt_html(width_mm: int = 80) -> str:
    is_compact = width_mm <= 58
    paper_w = "58mm" if is_compact else "80mm"
    wrap_w = "51mm" if is_compact else "73mm"
    page_margin = "1.5mm" if is_compact else "2.5mm"
    base_pt = "9.5pt" if is_compact else "10.5pt"
    order_pt = "17pt" if is_compact else "22pt"
    channel_pt = "10.5pt" if is_compact else "12pt"
    addr_pt = "11pt" if is_compact else "13pt"
    total_pt = "13pt" if is_compact else "15pt"
    change_pt = "13pt" if is_compact else "15.5pt"

    return f"""<style>
  @page {{
    size: {paper_w} auto;
    margin: {page_margin};
  }}
  .print-format {{
    padding: 0 !important;
    margin: 0 auto !important;
    max-width: {paper_w} !important;
    background: #fff !important;
    color: #000 !important;
    font-family: Arial, Helvetica, sans-serif !important;
    font-size: {base_pt};
    line-height: 1.32;
  }}
  .ury-thermal {{
    width: {wrap_w};
    max-width: 100%;
    margin: 0 auto;
    padding: 1.5mm 0 4mm 0;
    color: #000;
    font-variant-numeric: tabular-nums;
  }}
  .ury-thermal * {{
    color: #000 !important;
    box-sizing: border-box;
  }}
  .ury-store-header {{
    text-align: center;
    padding-bottom: 5px;
    border-bottom: 1px dashed #000;
  }}
  .ury-store-name {{
    font-size: {"12pt" if is_compact else "14pt"};
    font-weight: 800;
    letter-spacing: 0.02em;
    margin: 0;
  }}
  .ury-store-meta {{
    font-size: {"8.5pt" if is_compact else "9.5pt"};
    margin-top: 2px;
  }}
  .ury-hero-box {{
    margin-top: 6px;
    border: 2px solid #000;
    padding: 5px 6px;
    text-align: center;
  }}
  .ury-order-num {{
    font-size: {order_pt};
    font-weight: 900;
    line-height: 1.05;
    letter-spacing: -0.02em;
  }}
  .ury-invoice-ref {{
    font-size: {"8.5pt" if is_compact else "9pt"};
    font-weight: 600;
    margin-top: 1px;
  }}
  .ury-channel-pill {{
    display: inline-block;
    margin-top: 4px;
    padding: 2px 8px;
    border: 1.5px solid #000;
    font-size: {channel_pt};
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }}
  .ury-cancel-banner {{
    margin-top: 6px;
    border: 2px solid #000;
    padding: 5px 6px;
    text-align: center;
    font-weight: 900;
    text-transform: uppercase;
  }}
  .ury-section {{
    margin-top: 6px;
    padding-top: 5px;
    border-top: 1px dashed #000;
  }}
  .ury-customer-name {{
    font-size: {"11pt" if is_compact else "12.5pt"};
    font-weight: 800;
  }}
  .ury-customer-phone {{
    font-size: {"10.5pt" if is_compact else "11.5pt"};
    font-weight: 700;
    margin-top: 2px;
  }}
  .ury-address-box {{
    margin-top: 5px;
    border: 2px solid #000;
    padding: 5px 6px;
  }}
  .ury-box-title {{
    font-size: {"8.5pt" if is_compact else "9.5pt"};
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin-bottom: 2px;
  }}
  .ury-address-text {{
    font-size: {addr_pt};
    font-weight: 800;
    line-height: 1.25;
    word-break: break-word;
  }}
  .ury-notes-box {{
    margin-top: 5px;
    border: 1.5px solid #000;
    padding: 4px 6px;
    font-size: {"9.5pt" if is_compact else "10.5pt"};
    font-weight: 700;
    white-space: pre-line;
    word-break: break-word;
  }}
  .ury-items-table {{
    width: 100%;
    border-collapse: collapse;
    margin-top: 3px;
  }}
  .ury-items-table th {{
    font-size: {"8.5pt" if is_compact else "9.5pt"};
    font-weight: 800;
    text-transform: uppercase;
    border-bottom: 1.5px solid #000;
    padding: 2px 0 3px 0;
    text-align: left;
  }}
  .ury-items-table td {{
    padding: 4px 0 2px 0;
    vertical-align: top;
  }}
  .ury-item-main {{
    font-size: {"10pt" if is_compact else "11pt"};
    font-weight: 800;
  }}
  .ury-item-amt {{
    text-align: right;
    white-space: nowrap;
    font-size: {"9.5pt" if is_compact else "10.5pt"};
    font-weight: 700;
    padding-left: 4px;
  }}
  .ury-item-notes {{
    padding: 1px 0 4px 8px;
    font-size: {"9.5pt" if is_compact else "10.5pt"};
    font-weight: 700;
    border-bottom: 1px dotted #000;
    white-space: pre-line;
    word-break: break-word;
  }}
  .ury-item-sep td {{
    border-bottom: 1px dotted #000;
  }}
  .ury-totals {{
    width: 100%;
    border-collapse: collapse;
    margin-top: 4px;
  }}
  .ury-totals td {{
    padding: 2px 0;
    font-size: {"9.5pt" if is_compact else "10.5pt"};
  }}
  .ury-totals .val {{
    text-align: right;
    white-space: nowrap;
    font-weight: 700;
  }}
  .ury-grand-row td {{
    border-top: 2px solid #000;
    padding-top: 4px;
    font-size: {total_pt};
    font-weight: 900;
  }}
  .ury-payment-box {{
    margin-top: 6px;
    border: 2px solid #000;
    padding: 5px 6px;
  }}
  .ury-payment-status {{
    font-size: {"11pt" if is_compact else "12.5pt"};
    font-weight: 900;
    text-transform: uppercase;
  }}
  .ury-payment-modes {{
    margin-top: 2px;
    font-size: {"10pt" if is_compact else "11pt"};
    font-weight: 700;
  }}
  .ury-change-highlight {{
    margin-top: 5px;
    border-top: 1.5px dashed #000;
    padding-top: 4px;
    font-size: {change_pt};
    font-weight: 900;
  }}
  .ury-footer {{
    margin-top: 8px;
    padding-top: 4px;
    border-top: 1px dashed #000;
    text-align: center;
    font-size: {"8pt" if is_compact else "9pt"};
  }}
</style>

{{%- set rest_name = frappe.db.get_value("URY Restaurant", {{"branch": doc.branch}}, ["store_display_name", "whatsapp_phone", "contact_phone"], as_dict=True) if doc.branch else None -%}}
{{%- set store_title = (rest_name.store_display_name if rest_name and rest_name.store_display_name else None) or doc.restaurant or doc.branch or doc.company or "PDV URY" -%}}
{{%- set store_phone = (rest_name.whatsapp_phone or rest_name.contact_phone) if rest_name else "" -%}}

{{%- set raw_num = (doc.custom_ury_order_number or "") | string | trim -%}}
{{%- if raw_num -%}}
  {{%- set short_order = raw_num if raw_num.startswith("#") else ("#" ~ raw_num) -%}}
{{%- elif "-" in (doc.name or "") -%}}
  {{%- set short_order = "#" ~ ((doc.name.split("-")[-1] | int) | string) -%}}
{{%- else -%}}
  {{%- set short_order = doc.name -%}}
{{%- endif -%}}

{{%- set otype = (doc.order_type or "") | trim -%}}
{{%- if otype == "Delivery" -%}}
  {{%- set channel_label = "ENTREGA (DELIVERY)" -%}}
{{%- elif otype == "Aggregators" -%}}
  {{%- set channel_label = "IFOOD / APP" -%}}
{{%- elif otype == "Phone In" -%}}
  {{%- set channel_label = "WHATSAPP / TELEFONE" -%}}
{{%- else -%}}
  {{%- set channel_label = "RETIRADA / BALCÃO" -%}}
{{%- endif -%}}

{{%- set ns = namespace(address="", extra_notes=[], pay_hint="", change_hint="", delivery_fee=0.0, other_tax=0.0, ifood_addr="", ifood_cust="") -%}}
{{%- for raw_line in ((doc.custom_comments or "") | string).splitlines() -%}}
  {{%- set line = raw_line | trim -%}}
  {{%- if line -%}}
    {{%- if line.startswith("📍 Endereço:") -%}}
      {{%- set ns.address = line.replace("📍 Endereço:", "", 1) | trim -%}}
    {{%- elif line.lower().startswith("endereço:") or line.lower().startswith("endereco:") -%}}
      {{%- set ns.address = line.split(":", 1)[1] | trim -%}}
    {{%- elif line.lower().startswith("pagamento informado:") -%}}
      {{%- set ns.pay_hint = line.split(":", 1)[1] | trim -%}}
      {{%- set ns.extra_notes = ns.extra_notes + [line] -%}}
    {{%- elif line.lower().startswith("troco para:") -%}}
      {{%- set ns.change_hint = line.split(":", 1)[1] | trim -%}}
      {{%- set ns.extra_notes = ns.extra_notes + [line] -%}}
    {{%- else -%}}
      {{%- set ns.extra_notes = ns.extra_notes + [line] -%}}
    {{%- endif -%}}
  {{%- endif -%}}
{{%- endfor -%}}

{{%- if doc.custom_aggregator_id and not ns.address and frappe.db.exists("DocType", "iFood Order") -%}}
  {{%- set raw_payload = frappe.db.get_value("iFood Order", {{"order_id": doc.custom_aggregator_id}}, "payload") -%}}
  {{%- if raw_payload -%}}
    {{%- set parsed_ifd = json.loads(raw_payload) -%}}
    {{%- if parsed_ifd and parsed_ifd.get("delivery") and parsed_ifd.get("delivery").get("deliveryAddress") -%}}
      {{%- set daddr = parsed_ifd.get("delivery").get("deliveryAddress") -%}}
      {{%- set addr_parts = [] -%}}
      {{%- if daddr.get("formattedAddress") -%}}{{%- set addr_parts = addr_parts + [daddr.get("formattedAddress")] -%}}{{%- endif -%}}
      {{%- if daddr.get("neighborhood") -%}}{{%- set addr_parts = addr_parts + [daddr.get("neighborhood")] -%}}{{%- endif -%}}
      {{%- if daddr.get("complement") -%}}{{%- set addr_parts = addr_parts + ["Compl: " ~ daddr.get("complement")] -%}}{{%- endif -%}}
      {{%- if daddr.get("reference") -%}}{{%- set addr_parts = addr_parts + ["Ref: " ~ daddr.get("reference")] -%}}{{%- endif -%}}
      {{%- set ns.ifood_addr = addr_parts | join(" — ") -%}}
    {{%- endif -%}}
    {{%- if parsed_ifd and parsed_ifd.get("customer") and parsed_ifd.get("customer").get("name") -%}}
      {{%- set ns.ifood_cust = parsed_ifd.get("customer").get("name") -%}}
    {{%- endif -%}}
  {{%- endif -%}}
{{%- endif -%}}

{{%- if not ns.address and ns.ifood_addr -%}}
  {{%- set ns.address = ns.ifood_addr -%}}
{{%- endif -%}}
{{%- if not ns.address and otype == "Delivery" and doc.customer -%}}
  {{%- set cust_details = frappe.db.get_value("Customer", doc.customer, "customer_details") -%}}
  {{%- if cust_details -%}}
    {{%- set ns.address = (cust_details | string).replace("📍 Endereço:", "") | trim -%}}
  {{%- endif -%}}
{{%- endif -%}}

{{%- for trow in (doc.taxes or []) -%}}
  {{%- if (trow.description or "") | trim == "Taxa de Entrega" -%}}
    {{%- set ns.delivery_fee = ns.delivery_fee + frappe.utils.flt(trow.tax_amount) -%}}
  {{%- elif not trow.included_in_print_rate -%}}
    {{%- set ns.other_tax = ns.other_tax + frappe.utils.flt(trow.tax_amount) -%}}
  {{%- endif -%}}
{{%- endfor -%}}

{{%- set raw_cust_name = (ns.ifood_cust or doc.customer_name or doc.customer or "Cliente Balcão") | trim -%}}
{{%- set cust_label = "Pedido iFood" if raw_cust_name | lower == "ifood" else raw_cust_name -%}}
{{%- set raw_phone = (doc.mobile_number or "") | string | trim -%}}
{{%- set clean_raw_phone = "" if raw_phone in ("0000000000", "0") else raw_phone -%}}
{{%- set pdigits = clean_raw_phone.replace("(", "").replace(")", "").replace("-", "").replace(" ", "").replace("+", "") -%}}
{{%- set plocal = pdigits[2:] if (pdigits.startswith("55") and (pdigits | length) in (12, 13)) else pdigits -%}}
{{%- if (plocal | length) == 11 and plocal.isdigit() -%}}
  {{%- set clean_phone = "(" ~ plocal[:2] ~ ") " ~ plocal[2:7] ~ "-" ~ plocal[7:] -%}}
{{%- elif (plocal | length) == 10 and plocal.isdigit() -%}}
  {{%- set clean_phone = "(" ~ plocal[:2] ~ ") " ~ plocal[2:6] ~ "-" ~ plocal[6:] -%}}
{{%- else -%}}
  {{%- set clean_phone = clean_raw_phone -%}}
{{%- endif -%}}

{{%- set ptime_str = ((doc.posting_time or "") | string).split(".")[0] -%}}
{{%- set ptime_hhmm = ptime_str.split(":")[0].zfill(2) ~ ":" ~ ptime_str.split(":")[1].zfill(2) if ":" in ptime_str else ptime_str -%}}

<div class="ury-thermal">
  <div class="ury-store-header">
    <div class="ury-store-name">{{{{ store_title }}}}</div>
    {{%- if store_phone -%}}
      <div class="ury-store-meta">WhatsApp: {{{{ store_phone }}}}</div>
    {{%- endif -%}}
    <div class="ury-store-meta">
      {{{{ frappe.utils.formatdate(doc.posting_date, "dd/MM/yyyy") }}}}{{% if ptime_hhmm %}} às {{{{ ptime_hhmm }}}}{{% endif %}}
    </div>
  </div>

  <div class="ury-hero-box">
    <div class="ury-order-num">PEDIDO {{{{ short_order }}}}</div>
    <div class="ury-invoice-ref">Comprovante {{{{ doc.name }}}}</div>
    <div class="ury-channel-pill">{{{{ channel_label }}}}</div>
  </div>

  {{%- if doc.docstatus == 2 -%}}
    <div class="ury-cancel-banner">
      *** PEDIDO CANCELADO ***
      {{%- if doc.cancel_reason -%}}
        <div style="font-size: 9.5pt; margin-top: 2px; text-transform: none;">Motivo: {{{{ doc.cancel_reason }}}}</div>
      {{%- endif -%}}
    </div>
  {{%- endif -%}}

  <div class="ury-section">
    <div class="ury-customer-name">Cliente: {{{{ cust_label }}}}</div>
    {{%- if clean_phone -%}}
      <div class="ury-customer-phone">Tel / WhatsApp: {{{{ clean_phone }}}}</div>
    {{%- endif -%}}

    {{%- if ns.address -%}}
      <div class="ury-address-box">
        <div class="ury-box-title">Entregar no Endereço:</div>
        <div class="ury-address-text">{{{{ ns.address }}}}</div>
      </div>
    {{%- elif otype == "Delivery" -%}}
      <div class="ury-address-box">
        <div class="ury-box-title">Entregar no Endereço:</div>
        <div class="ury-address-text">ENDEREÇO NÃO INFORMADO — CONFERIR COM O CLIENTE</div>
      </div>
    {{%- endif -%}}

    {{%- if ns.extra_notes -%}}
      <div class="ury-notes-box">
        <div class="ury-box-title">Observações do Pedido:</div>
        {{{{- ns.extra_notes | join("\\n") -}}}}
      </div>
    {{%- endif -%}}
  </div>

  <div class="ury-section">
    <table class="ury-items-table">
      <thead>
        <tr>
          <th>Qtd · Item</th>
          <th style="text-align: right;">Valor</th>
        </tr>
      </thead>
      <tbody>
        {{%- for row in doc.items -%}}
          {{%- set qty_int = row.qty | int -%}}
          {{%- set qty_txt = (qty_int | string) if frappe.utils.flt(row.qty) == qty_int else (row.qty | string) -%}}
          {{%- set item_title = row.item_name or row.item_code -%}}
          {{%- set raw_comment = (row.get("comment") or "") | string | trim -%}}
          {{%- set raw_desc = (row.description or "") | string | trim -%}}
          {{%- set item_note = raw_comment if raw_comment else (raw_desc if (raw_desc and raw_desc != item_title and raw_desc != row.item_code) else "") -%}}
          <tr class="{{{{ '' if (item_note or loop.last) else 'ury-item-sep' }}}}">
            <td class="ury-item-main">{{{{ qty_txt }}}}x {{{{ item_title }}}}</td>
            <td class="ury-item-amt">{{{{ frappe.utils.fmt_money(row.amount, currency=doc.currency) }}}}</td>
          </tr>
          {{%- if item_note -%}}
            <tr>
              <td colspan="2" class="ury-item-notes" style="{{{{ 'border-bottom: none;' if loop.last else '' }}}}">&gt;&gt; {{{{ item_note }}}}</td>
            </tr>
          {{%- endif -%}}
        {{%- endfor -%}}
      </tbody>
    </table>
  </div>

  <div class="ury-section">
    <table class="ury-totals">
      <tr>
        <td>Subtotal dos Itens</td>
        <td class="val">{{{{ frappe.utils.fmt_money(doc.total, currency=doc.currency) }}}}</td>
      </tr>
      {{%- if ns.delivery_fee > 0 -%}}
        <tr>
          <td><strong>Taxa de Entrega</strong></td>
          <td class="val">{{{{ frappe.utils.fmt_money(ns.delivery_fee, currency=doc.currency) }}}}</td>
        </tr>
      {{%- elif otype == "Delivery" -%}}
        <tr>
          <td>Taxa de Entrega</td>
          <td class="val">Grátis</td>
        </tr>
      {{%- endif -%}}
      {{%- if ns.other_tax > 0 -%}}
        <tr>
          <td>Encargos / Taxas</td>
          <td class="val">{{{{ frappe.utils.fmt_money(ns.other_tax, currency=doc.currency) }}}}</td>
        </tr>
      {{%- endif -%}}
      {{%- if frappe.utils.flt(doc.discount_amount) > 0 -%}}
        <tr>
          <td>Desconto</td>
          <td class="val">- {{{{ frappe.utils.fmt_money(doc.discount_amount, currency=doc.currency) }}}}</td>
        </tr>
      {{%- endif -%}}
      <tr class="ury-grand-row">
        <td>TOTAL</td>
        <td class="val">{{{{ frappe.utils.fmt_money(doc.grand_total, currency=doc.currency) }}}}</td>
      </tr>
    </table>
  </div>

  {{%- set pay_map = {{
    "cash": "Dinheiro",
    "dinheiro": "Dinheiro",
    "pix": "PIX",
    "credit card": "Cartão de Crédito",
    "debit card": "Cartão de Débito",
    "wire transfer": "Transferência / PIX",
    "ifood": "Pago Online (iFood)"
  }} -%}}
  {{%- set pns = namespace(lines=[]) -%}}
  {{%- for p in (doc.payments or []) -%}}
    {{%- if frappe.utils.flt(p.amount) > 0 -%}}
      {{%- set mlabel = pay_map.get((p.mode_of_payment or "") | lower | trim, p.mode_of_payment) -%}}
      {{%- set pns.lines = pns.lines + [mlabel ~ ": " ~ frappe.utils.fmt_money(p.amount, currency=doc.currency)] -%}}
    {{%- endif -%}}
  {{%- endfor -%}}

  <div class="ury-payment-box">
    {{%- if otype == "Aggregators" and "pagamento online" in ((doc.custom_comments or "") | lower) -%}}
      <div class="ury-payment-status">PAGAMENTO ONLINE (APP)</div>
      <div class="ury-payment-modes">Conferir no aplicativo se há cobrança na entrega.</div>
    {{%- elif doc.docstatus == 1 -%}}
      <div class="ury-payment-status">PEDIDO PAGO</div>
      {{%- if pns.lines -%}}
        <div class="ury-payment-modes">{{{{ pns.lines | join("  |  ") }}}}</div>
      {{%- endif -%}}
      {{%- if frappe.utils.flt(doc.change_amount) > 0 -%}}
        <div class="ury-change-highlight">
          TROCO: {{{{ frappe.utils.fmt_money(doc.change_amount, currency=doc.currency) }}}}
        </div>
      {{%- endif -%}}
    {{%- elif doc.docstatus == 0 -%}}
      <div class="ury-payment-status">COBRAR DO CLIENTE: {{{{ frappe.utils.fmt_money(doc.grand_total, currency=doc.currency) }}}}</div>
      {{%- if ns.pay_hint -%}}
        <div class="ury-payment-modes">Forma combinada: {{{{ ns.pay_hint }}}}</div>
      {{%- else -%}}
        <div class="ury-payment-modes">Pagamento pendente na entrega / retirada</div>
      {{%- endif -%}}
      {{%- if ns.change_hint -%}}
        <div class="ury-change-highlight">
          TROCO PARA: {{{{ ns.change_hint }}}}
        </div>
      {{%- endif -%}}
    {{%- endif -%}}
  </div>

  <div class="ury-footer">
    Conferir itens e observações antes da saída · Bom trabalho!
  </div>
</div>
"""


def ensure_thermal_print_formats(set_default_on_empty_profiles: bool = True) -> list[str]:
    """Ensure 80mm and 58mm Delivery thermal receipt Print Formats exist and are up to date."""
    specs = [
        (DEFAULT_THERMAL_PRINT_FORMAT, 80),
        (COMPACT_THERMAL_PRINT_FORMAT, 58),
    ]
    created_or_updated = []
    for fmt_name, width_mm in specs:
        html_content = _build_thermal_receipt_html(width_mm)
        if frappe.db.exists("Print Format", fmt_name):
            current_html, current_disabled = frappe.db.get_value(
                "Print Format", fmt_name, ["html", "disabled"]
            )
            if current_html != html_content or current_disabled:
                frappe.db.set_value(
                    "Print Format",
                    fmt_name,
                    {
                        "html": html_content,
                        "disabled": 0,
                        "custom_format": 1,
                        "print_format_type": "Jinja",
                        "doc_type": "POS Invoice",
                    },
                    update_modified=False,
                )
                created_or_updated.append(fmt_name)
        else:
            pf_doc = frappe.get_doc(
                {
                    "doctype": "Print Format",
                    "name": fmt_name,
                    "doc_type": "POS Invoice",
                    "module": "URY",
                    "standard": "No",
                    "custom_format": 1,
                    "print_format_type": "Jinja",
                    "disabled": 0,
                    "font_size": 11 if width_mm == 80 else 10,
                    "margin_top": 0,
                    "margin_bottom": 0,
                    "margin_left": 0,
                    "margin_right": 0,
                    "page_number": "Hide",
                    "html": html_content,
                }
            )
            pf_doc.insert(ignore_permissions=True)
            created_or_updated.append(fmt_name)

    if set_default_on_empty_profiles:
        empty_profiles = frappe.get_all(
            "POS Profile",
            filters={"disabled": 0},
            fields=["name", "print_format"],
        )
        for prof in empty_profiles:
            if not (prof.print_format or "").strip():
                frappe.db.set_value(
                    "POS Profile",
                    prof.name,
                    "print_format",
                    DEFAULT_THERMAL_PRINT_FORMAT,
                    update_modified=False,
                )

    if created_or_updated:
        frappe.db.commit()

    return [s[0] for s in specs]


def resolve_effective_print_format(print_format: str | None = None) -> str:
    ensure_thermal_print_formats(set_default_on_empty_profiles=False)
    cleaned = (print_format or "").strip()
    if not cleaned or cleaned.lower() in ("null", "undefined", "none", "standard"):
        return DEFAULT_THERMAL_PRINT_FORMAT
    return cleaned


@frappe.whitelist()
def network_printing(
    doctype,
    name,
    printer_setting,
    print_format=None,
    doc=None,
    no_letterhead=0,
):
    validate_print_permission(frappe.get_doc(doctype, name))
    if doctype == "POS Invoice":
        print_format = resolve_effective_print_format(print_format)

    try:
        print_settings = frappe.get_doc("Network Printer Settings", printer_setting)

        try:
            import cups
        except ImportError:
            return "Failed to import cups"

        try:
            cups.setServer(print_settings.server_ip)
            cups.setPort(print_settings.port)
            conn = cups.Connection()
        except Exception as e:
            return f"Failed to connect to the printer: {str(e)}"

        try:
            output = PdfWriter()
            output = frappe.get_print(
                doctype,
                name,
                print_format,
                doc=doc,
                no_letterhead=no_letterhead,
                as_pdf=True,
                output=output,
            )
            file_path = os.path.join(
                "/", "tmp", f"frappe-pdf-{frappe.generate_hash()}.pdf"
            )
            try:
                with open(file_path, "wb") as f:
                    output.write(f)
                conn.printFile(print_settings.printer_name, file_path, name, {})

                restaurant_table, invoice_printed, name = frappe.db.get_value(
                    "POS Invoice", name, ["restaurant_table", "invoice_printed", "name"]
                )

                if restaurant_table and invoice_printed == 0:
                    frappe.db.set_value("POS Invoice", name, "invoice_printed", 1)
                    release_merge_cluster_tables(restaurant_table)
                else:
                    frappe.db.set_value("POS Invoice", name, "invoice_printed", 1)

                return "Success"
            finally:
                if os.path.exists(file_path):
                    os.remove(file_path)
        except Exception as e:
            return f"Failed to print: {str(e)}"
    except Exception as e:
        import traceback

        traceback.print_exc()  # Print the full traceback for debugging
        return f"An error occurred: {str(e)}"


@frappe.whitelist()
def select_network_printer(pos_profile, invoice_id, print_format=None):
    invoice_doc = frappe.get_doc("POS Invoice", invoice_id)
    if not frappe.has_permission("POS Invoice", "write", doc=invoice_doc):
        frappe.throw(_("Not permitted to print this invoice"), frappe.PermissionError)

    table = frappe.db.get_value("POS Invoice", invoice_id, "restaurant_table")
    effective_format = resolve_effective_print_format(
        print_format or frappe.db.get_value("POS Profile", pos_profile, "print_format")
    )

    if table:
        room = frappe.db.get_value("URY Table", table, "restaurant_room")
        room_bill_printers = frappe.get_all(
            "URY Printer Settings",
            filters={"parent": room, "parenttype": "URY Room", "bill": 1},
            pluck="printer",
            order_by="idx"
        )
        if room_bill_printers:
            for printer in room_bill_printers:
                print = network_printing(
                    "POS Invoice", invoice_id, printer, effective_format
                )
            return print

    else:
        pos_bill_printers = frappe.get_all(
            "URY Printer Settings",
            filters={"parent": pos_profile, "parenttype": "POS Profile", "bill": 1},
            pluck="printer",
            order_by="idx"
        )
        if pos_bill_printers:
            for printer in pos_bill_printers:
                print = network_printing(
                    "POS Invoice", invoice_id, printer, effective_format
                )
            return print


@frappe.whitelist()
def qz_print_update(invoice):
    try:
        invoice_doc = frappe.get_doc("POS Invoice", invoice)
        if not frappe.has_permission("POS Invoice", "write", doc=invoice_doc):
            frappe.throw(_("Not permitted to print this invoice"), frappe.PermissionError)

        table = frappe.db.get_value("POS Invoice", invoice, "restaurant_table")
        
        if table == None or table == "":
            # Update invoice_printed
            frappe.db.set_value(
                "POS Invoice", invoice, "invoice_printed", 1, update_modified=False
            )
            
            # Validate the update
            new_invoice_printed = frappe.db.get_value("POS Invoice", invoice, "invoice_printed")
            if new_invoice_printed != 1:
                return {"status": "Failure"}                
        else:
            invoice_printed = frappe.db.get_value("POS Invoice", invoice, "invoice_printed")

            if invoice_printed == 0:
                # Update invoice_printed
                frappe.db.set_value(
                    "POS Invoice", invoice, "invoice_printed", 1, update_modified=False
                )

                release_merge_cluster_tables(table)
                # Validate both updates
                new_invoice_printed = frappe.db.get_value("POS Invoice", invoice, "invoice_printed")
                new_table_status = frappe.db.get_value("URY Table", table, "occupied")
                
                if new_invoice_printed != 1 or new_table_status != 0:
                    return {"status": "Failure"}
        
        return {"status": "Success"}
        
    except Exception as e:
        frappe.log_error(message=e, title="Print Fail")
        frappe.throw(_("Error while printing order: {0}").format(e))
        return {"status": "Failure"}


@frappe.whitelist()
def print_pos_page(doctype, name, print_format):
    doc_to_check = frappe.get_doc(doctype, name)
    if not frappe.has_permission(doctype, "write", doc=doc_to_check):
        frappe.throw(_("Not permitted to print this document"), frappe.PermissionError)

    data = {"name": name, "doctype": doctype, "print_format": print_format}

    restaurant_table, branch, name = frappe.db.get_value(
        "POS Invoice", name, ["restaurant_table", "branch", "name"]
    )
    print_channel = "{}_{}".format("print", branch)
    frappe.publish_realtime(print_channel, {"data": data})

    invoice_printed = frappe.db.get_value("POS Invoice", name, "invoice_printed")

    if invoice_printed == 0:
        frappe.db.set_value("POS Invoice", name, "invoice_printed", 1)

        if restaurant_table:
            release_merge_cluster_tables(restaurant_table)


@frappe.whitelist()
def qz_certificate():
    site_config = frappe.get_site_config()
    qz_key_value = site_config.get("qz_cert")

    return qz_key_value


# Roles allowed to request QZ Tray signatures. The private key never leaves
# the server; these users may only ask the server to sign a payload.
QZ_SIGNING_ROLES = {
    "Administrator",
    "System Manager",
    "URY Admin",
    "URY Manager",
    "URY Cashier",
}


def _get_qz_private_key():
    """Read the QZ private key server-side.

    `qz_private_key` in site_config may hold the PEM contents directly or a
    path relative to the site's `private` folder.
    """
    key_value = (frappe.get_site_config().get("qz_private_key") or "").strip()

    if not key_value:
        frappe.throw(_("QZ private key is not configured in site config"))

    if key_value.startswith("-----BEGIN"):
        return key_value.encode()

    private_root = os.path.abspath(frappe.get_site_path("private"))
    key_path = os.path.abspath(frappe.get_site_path("private", key_value))

    if os.path.commonpath([key_path, private_root]) != private_root:
        frappe.throw(_("Invalid QZ private key path in site config"))

    with open(key_path, "rb") as key_file:
        return key_file.read()


@frappe.whitelist()
def signature_promise(toSign=None):
    """Server-side QZ Tray signing endpoint (sign-only)."""
    if frappe.session.user == "Guest":
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    if not QZ_SIGNING_ROLES.intersection(frappe.get_roles()):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    if not toSign:
        frappe.throw(_("Missing payload to sign"))

    private_key = serialization.load_pem_private_key(
        _get_qz_private_key(), password=None
    )

    signature = private_key.sign(
        toSign.encode("utf-8"),
        padding.PKCS1v15(),
        hashes.SHA512(),
    )

    return base64.b64encode(signature).decode("ascii")
