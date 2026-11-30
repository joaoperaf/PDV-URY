import React from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '@ury/core';
import { Card, CardHeader, CardTitle, CardContent, Badge, StateMessage } from '@ury/ui';
import { ArrowRight } from 'lucide-react';
import { TransactionRecord } from '../../services/dashboard';

interface ReportWidgetsProps {
  recentTransactions: TransactionRecord[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

function formatOrderTypeLabel(orderType?: string): string {
  switch (orderType) {
    case 'Delivery':
      return 'Entrega';
    case 'Aggregators':
      return 'iFood / App';
    case 'Take Away':
      return 'Retirada';
    case 'Phone In':
      return 'WhatsApp';
    case 'Dine In':
      return 'Balcão';
    default:
      return orderType || 'Entrega';
  }
}

function formatStatusBadge(status: string, docstatus?: number) {
  if (status === 'Cancelled' || docstatus === 2) {
    return {
      label: 'Cancelado',
      className: 'bg-red-50 text-red-800 border border-red-200',
    };
  }
  if (status === 'Paid' || status === 'Consolidated' || status === 'Submitted') {
    return {
      label: 'Pago',
      className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  return {
    label: 'Em Aberto',
    className: 'bg-amber-50 text-amber-900 border border-amber-200',
  };
}

function formatShortOrderNumber(tx: TransactionRecord): string {
  if (tx.custom_ury_order_number !== undefined && tx.custom_ury_order_number !== null && String(tx.custom_ury_order_number).trim() !== '') {
    return `#${String(tx.custom_ury_order_number).replace(/^#/, '')}`;
  }
  const trailingDigits = String(tx.name || '').match(/(\d+)\s*$/);
  if (trailingDigits) {
    const num = parseInt(trailingDigits[1], 10);
    return `#${Number.isFinite(num) ? num : trailingDigits[1]}`;
  }
  return tx.name;
}

function formatPostingDateTime(postingDate?: string, postingTime?: string): string {
  const dateStr = postingDate
    ? postingDate.split('-').reverse().join('/')
    : '';
  const timeStr = postingTime ? postingTime.slice(0, 5) : '';
  return [dateStr, timeStr].filter(Boolean).join(' às ');
}

export const ReportWidgets: React.FC<ReportWidgetsProps> = ({
  recentTransactions,
  loading,
  error,
  onRetry,
}) => {
  return (
    <section aria-label="Últimos pedidos do PDV">
      <Card padding="none" className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <CardHeader className="border-b border-slate-200 bg-slate-50/70 px-4 sm:px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
                Movimentações Recentes
              </CardTitle>
              <p className="text-xs text-slate-600 mt-0.5">
                Últimos pedidos registrados no caixa, em aberto ou concluídos
              </p>
            </div>

            <Link
              to="/reports/daywise-invoices"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
            >
              <span>Ver histórico completo</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading && recentTransactions.length === 0 ? (
            <div role="status" aria-busy="true" className="p-5 space-y-3 motion-safe:animate-pulse">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-10 w-full rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : error ? (
            <StateMessage
              variant="error"
              title="Não foi possível carregar as movimentações recentes"
              description={error}
              actionLabel="Tentar novamente"
              onAction={onRetry}
              className="min-h-52 py-8"
            />
          ) : recentTransactions.length === 0 ? (
            <StateMessage
              variant="empty"
              title="Nenhuma movimentação registrada"
              description="Os pedidos lançados, pagos ou cancelados no PDV aparecerão automaticamente aqui."
              actionLabel={onRetry ? 'Atualizar lista' : undefined}
              onAction={onRetry}
              className="min-h-52 py-8"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th scope="col" className="px-4 sm:px-6 py-3">
                      Pedido
                    </th>
                    <th scope="col" className="px-4 sm:px-6 py-3">
                      Cliente
                    </th>
                    <th scope="col" className="px-4 sm:px-6 py-3">
                      Canal
                    </th>
                    <th scope="col" className="px-4 sm:px-6 py-3 hidden md:table-cell">
                      Data e Hora
                    </th>
                    <th scope="col" className="px-4 sm:px-6 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-4 sm:px-6 py-3 text-right">
                      Valor
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {recentTransactions.map((tx) => {
                    const statusInfo = formatStatusBadge(tx.status, tx.docstatus);
                    const shortOrder = formatShortOrderNumber(tx);
                    return (
                      <tr key={tx.name} className="hover:bg-slate-50 transition-colors">
                        <td
                          title={`Referência interna: ${tx.name}`}
                          className="px-4 sm:px-6 py-3.5 font-bold text-slate-900 tabular-nums whitespace-nowrap"
                        >
                          {shortOrder}
                        </td>
                        <td className="px-4 sm:px-6 py-3.5 text-slate-900 font-semibold max-w-[180px] truncate">
                          {tx.customer_name || tx.customer || 'Cliente Balcão'}
                        </td>
                        <td className="px-4 sm:px-6 py-3.5 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className="border-slate-200 bg-slate-100 text-slate-800 font-semibold"
                          >
                            {formatOrderTypeLabel(tx.order_type)}
                          </Badge>
                        </td>
                        <td className="px-4 sm:px-6 py-3.5 text-slate-600 tabular-nums whitespace-nowrap hidden md:table-cell">
                          {formatPostingDateTime(tx.posting_date, tx.posting_time)}
                        </td>
                        <td className="px-4 sm:px-6 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusInfo.className}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="px-4 sm:px-6 py-3.5 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(tx.grand_total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
};

export default ReportWidgets;
