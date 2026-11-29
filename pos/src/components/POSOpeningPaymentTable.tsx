import { Banknote } from 'lucide-react';
import { Input } from '@ury/ui';
import { formatCurrency } from '@ury/core';
import { t } from '../i18n';
import type { POSOpeningPayment } from '../lib/pos-opening-api';

interface POSOpeningPaymentTableProps {
  payments: POSOpeningPayment[];
  onChange: (payments: POSOpeningPayment[]) => void;
  readOnly?: boolean;
  disabled?: boolean;
}

function isCashPaymentMode(mode: string): boolean {
  const normalized = (mode || '').trim().toLowerCase();
  return (
    normalized === 'cash' ||
    normalized === 'dinheiro' ||
    normalized.includes('cash') ||
    normalized.includes('dinheiro')
  );
}

const POSOpeningPaymentTable = ({
  payments,
  onChange,
  readOnly = false,
  disabled = false,
}: POSOpeningPaymentTableProps) => {
  const cashModes = payments.filter((p) => isCashPaymentMode(p.mode_of_payment));
  const visiblePayments = cashModes.length > 0 ? cashModes : payments.slice(0, 1);

  const handleAmountChange = (mode: string, value: string) => {
    const parsed = value === '' ? 0 : parseFloat(value);
    const amount = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);

    const nextPayments = payments.map((payment) =>
      payment.mode_of_payment === mode
        ? { ...payment, opening_amount: amount }
        : isCashPaymentMode(payment.mode_of_payment)
          ? payment
          : { ...payment, opening_amount: 0 }
    );

    onChange(nextPayments);
  };

  const total = visiblePayments.reduce(
    (sum, payment) => sum + (payment.opening_amount || 0),
    0
  );

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500 leading-relaxed">
        {t('pos_opening.opening_balance_help')}
      </p>

      <div className="space-y-2">
        {visiblePayments.map((payment) => (
          <div
            key={payment.mode_of_payment}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <Banknote className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-gray-900">
                  {t('pos_opening.cash_drawer_label')}
                </div>
                <div className="text-xs text-gray-500">
                  {t('pos_opening.digital_modes_zero_hint')}
                </div>
              </div>
            </div>

            <div className="w-full sm:w-44">
              <Input
                type="number"
                min="0"
                step="0.01"
                value={payment.opening_amount || ''}
                onChange={(e) => handleAmountChange(payment.mode_of_payment, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'Minus') {
                    e.preventDefault();
                  }
                }}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text');
                  if (/-/.test(pasted)) {
                    e.preventDefault();
                  }
                }}
                disabled={disabled || readOnly}
                className="bg-white text-right text-base font-semibold tabular-nums"
                placeholder="0,00"
                aria-label={t('pos_opening.cash_drawer_label')}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center text-sm px-1">
        <span className="font-medium text-gray-700">
          {t('pos_opening.total_opening_balance')}
        </span>
        <span className="font-semibold text-gray-900 tabular-nums">
          {formatCurrency(total)}
        </span>
      </div>
    </div>
  );
};

export default POSOpeningPaymentTable;
