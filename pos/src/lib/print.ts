import { printWithQz } from '@ury/core';
import {
  getInvoicePrintHtml,
  networkPrint,
  selectNetworkPrinter,
  updatePrintStatus,
} from './invoice-api';
import { PosProfileCombined } from './pos-profile-api';
import { getActiveLanguage, t } from '../i18n';

export const DEFAULT_THERMAL_PRINT_FORMAT = 'Cupom Térmico 80mm';

interface PrintOrderParams {
  orderId: string;
  posProfile: PosProfileCombined;
  printFormat?: string | null;
}

function normalizePrintFormatName(rawFormat?: string | null): string {
  const cleaned = (rawFormat || '').trim();
  if (!cleaned || ['null', 'undefined', 'none', 'standard'].includes(cleaned.toLowerCase())) {
    return DEFAULT_THERMAL_PRINT_FORMAT;
  }
  return cleaned;
}

export async function printOrder({
  orderId,
  posProfile,
  printFormat,
}: PrintOrderParams): Promise<'qz' | 'network' | 'socket'> {
  const { print_type, qz_host, print_format, printer, name, cashier, multiple_cashier } =
    posProfile;
  const format = normalizePrintFormatName(printFormat || print_format);

  if (print_type === 'qz') {
    if (!qz_host) {
      throw new Error(t('errors.qz_host_not_set'));
    }
    const html = await getInvoicePrintHtml(orderId, format);
    await printWithQz(qz_host, html);
    await updatePrintStatus(orderId);
    return 'qz';
  } else if (print_type === 'network') {
    if (cashier && !multiple_cashier) {
      await networkPrint(orderId, printer as string, format);
    } else {
      await selectNetworkPrinter(orderId, name, format);
    }
    await updatePrintStatus(orderId);
    return 'network';
  } else {
    const lang = encodeURIComponent(getActiveLanguage() || 'pt-BR');
    const url = `/printview?doctype=${encodeURIComponent('POS Invoice')}&name=${encodeURIComponent(orderId)}&format=${encodeURIComponent(format)}&no_letterhead=1&settings={}&letterhead=${encodeURIComponent('No Letterhead')}&trigger_print=1&_lang=${lang}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    await updatePrintStatus(orderId);
    return 'socket';
  }
}
