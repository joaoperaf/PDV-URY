import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { call, formatCurrency, parseFrappeError } from '@ury/core';
import {
  Button,
  DataTable,
  type DataTableColumn,
  StateMessage,
  cn,
} from '@ury/ui';
import {
  CheckCircle2,
  Ban,
  AlertTriangle,
  Search,
  Printer,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useBranchContext } from '../../context/BranchContext';
import {
  ReportPeriodBar,
  createDefaultReportRange,
} from '../../components/reports/ReportPeriodBar';
import type { DateRangeValue } from '../../components/reports/DateRangeFilter';
import { toApiDate } from '../../lib/reportDate';

type OrderStatusFilter = 'all' | 'paid' | 'cancelled';

interface CancelReasonSummary {
  reason: string;
  count: number;
  total_amount: number;
}

interface OrderHistoryRow {
  invoice: string;
  short_number: string;
  date: string;
  date_display: string;
  time_display: string;
  customer_name: string;
  phone_display: string;
  channel_key: string;
  channel_label: string;
  status_key: 'paid' | 'cancelled';
  status_label: string;
  payment_label: string;
  cancelled_by: string;
  cancel_reason: string | null;
  grand_total: number;
  discount_amount: number;
  is_high_value_cancel: boolean;
}

interface OrdersReportPayload {
  branch: string | null;
  start_date: string;
  end_date: string;
  status_filter: OrderStatusFilter;
  summary: {
    paid_count: number;
    paid_total: number;
    avg_paid_ticket: number;
    cancelled_count: number;
    cancelled_total: number;
    avg_cancelled_amount: number;
    unique_cancellers: number;
    cancellation_rate_pct: number;
    top_cancel_reasons: CancelReasonSummary[];
  };
  orders: OrderHistoryRow[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

const PAGE_SIZE = 40;
const THERMAL_RECEIPT_FORMAT = 'Cupom Térmico 80mm';

function openThermalReceiptPreview(invoiceName: string) {
  const format = encodeURIComponent(THERMAL_RECEIPT_FORMAT);
  const name = encodeURIComponent(invoiceName);
  const url = `/printview?doctype=POS%20Invoice&name=${name}&format=${format}&no_letterhead=1&letterhead=No%20Letterhead&trigger_print=1&_lang=pt-BR`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export const OrdersCancellationsReport: React.FC = () => {
  const { activeBranchId, branches } = useBranchContext();
  const [range, setRange] = useState<DateRangeValue>(createDefaultReportRange);
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [data, setData] = useState<OrdersReportPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [activeBranchId, range, statusFilter, debouncedSearch]);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const branch = activeBranchId === 'all' ? undefined : activeBranchId;
      const res = await call<{ message?: OrdersReportPayload }>(
        'ury.ury.api.consolidated_reports.get_orders_and_cancellations_report',
        {
          branch,
          start_date: toApiDate(range.from),
          end_date: toApiDate(range.to),
          status_filter: statusFilter,
          search: debouncedSearch || undefined,
          page,
          page_size: PAGE_SIZE,
        }
      );
      setData((res?.message ?? res) as OrdersReportPayload);
    } catch (err) {
      setError(
        parseFrappeError(err, 'Não foi possível carregar o histórico de pedidos.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeBranchId, range, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const columns = useMemo<DataTableColumn<OrderHistoryRow>[]>(
    () => [
      {
        key: 'short_number',
        header: 'Pedido',
        render: (r) => (
          <div className="tabular-nums whitespace-nowrap">
            <span className="font-bold text-slate-900">{r.short_number}</span>
            <span className="block text-[11px] text-slate-600">{r.invoice}</span>
          </div>
        ),
      },
      {
        key: 'date_display',
        header: 'Data / Hora',
        render: (r) => (
          <div className="tabular-nums whitespace-nowrap text-slate-800">
            <span>{r.date_display}</span>
            <span className="block text-xs text-slate-600">{r.time_display}</span>
          </div>
        ),
      },
      {
        key: 'customer_name',
        header: 'Cliente / Canal',
        render: (r) => (
          <div>
            <span className="font-medium text-slate-900">{r.customer_name}</span>
            <span className="block text-xs text-slate-600">
              {r.channel_label}
              {r.phone_display ? ` · ${r.phone_display}` : ''}
            </span>
          </div>
        ),
      },
      {
        key: 'status_label',
        header: 'Situação',
        render: (r) =>
          r.status_key === 'cancelled' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800 border border-red-200">
              <Ban className="w-3 h-3" aria-hidden="true" />
              Cancelado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              Pago
            </span>
          ),
      },
      {
        key: 'payment_label',
        header: 'Pagamento / Motivo do Cancelamento',
        render: (r) =>
          r.status_key === 'cancelled' ? (
            <div className="max-w-xs">
              <span className="text-sm font-medium text-red-800">
                {r.cancel_reason || 'Motivo não informado'}
              </span>
              {r.cancelled_by && (
                <span className="block text-xs text-slate-600">
                  Por: {r.cancelled_by}
                </span>
              )}
            </div>
          ) : (
            <span className="text-sm text-slate-800">{r.payment_label}</span>
          ),
      },
      {
        key: 'grand_total',
        header: 'Valor',
        align: 'right',
        render: (r) => (
          <span
            className={cn(
              'inline-flex items-center justify-end gap-1 font-semibold tabular-nums',
              r.is_high_value_cancel
                ? 'text-red-700'
                : r.status_key === 'cancelled'
                  ? 'text-slate-600 line-through'
                  : 'text-slate-900'
            )}
            title={
              r.is_high_value_cancel
                ? 'Cancelamento acima do dobro da média do período'
                : undefined
            }
          >
            {r.is_high_value_cancel && (
              <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
            )}
            {formatCurrency(r.grand_total)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Cupom',
        align: 'right',
        render: (r) =>
          r.status_key === 'paid' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openThermalReceiptPreview(r.invoice)}
              aria-label={`Imprimir cupom do pedido ${r.short_number}`}
              className="h-8 px-2.5 border-slate-200 text-slate-700 hover:text-slate-900"
            >
              <Printer className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              <span className="text-xs">Cupom</span>
            </Button>
          ) : (
            <span className="text-xs text-slate-600">—</span>
          ),
      },
    ],
    []
  );

  const showMultiBranchHint = branches.length > 1 && activeBranchId === 'all';
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header + Period */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Histórico de Pedidos e Cancelamentos
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Consulta detalhada de vendas faturadas, auditoria de perdas e reimpressão de cupom térmico
            {showMultiBranchHint ? ' · Todas as Filiais' : ''}
          </p>
        </div>

        <ReportPeriodBar
          value={range}
          onChange={setRange}
          onRefresh={fetchReport}
          isLoading={isLoading}
        />
      </div>

      {error && (
        <StateMessage
          variant="error"
          title="Falha ao carregar histórico de pedidos"
          description={error}
          actionLabel="Tentar novamente"
          onAction={fetchReport}
          className="rounded-xl border border-slate-200 bg-white"
        />
      )}

      {data && !error && (
        <>
          {/* KPI Strip */}
          <section
            aria-label="Resumo de pedidos e cancelamentos"
            className="rounded-xl border border-slate-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-3"
          >
            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Pedidos Faturados</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.paid_count}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Total pago: {formatCurrency(data.summary.paid_total)} · Ticket:{' '}
                {formatCurrency(data.summary.avg_paid_ticket)}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Pedidos Cancelados</span>
                <Ban className="w-4 h-4 text-red-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.cancelled_count}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Valor cancelado: {formatCurrency(data.summary.cancelled_total)} (
                {data.summary.cancellation_rate_pct}% do volume)
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Principais Motivos</span>
                <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
              </div>
              {data.summary.top_cancel_reasons.length === 0 ? (
                <p className="mt-2 text-sm font-semibold text-emerald-800">
                  Zero cancelamentos no período
                </p>
              ) : (
                <div className="mt-2 space-y-1">
                  {data.summary.top_cancel_reasons.slice(0, 2).map((item) => (
                    <div
                      key={item.reason}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-slate-800 truncate" title={item.reason}>
                        {item.reason}
                      </span>
                      <span className="font-semibold text-slate-700 tabular-nums shrink-0">
                        {item.count}x ({formatCurrency(item.total_amount)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Filter Bar + Orders Table */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filtrar por situação do pedido"
                className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100/80 p-1 gap-0.5"
              >
                {(
                  [
                    {
                      id: 'all',
                      label: `Todos (${data.summary.paid_count + data.summary.cancelled_count})`,
                    },
                    { id: 'paid', label: `Pagos (${data.summary.paid_count})` },
                    {
                      id: 'cancelled',
                      label: `Cancelados (${data.summary.cancelled_count})`,
                    },
                  ] as const
                ).map((tab) => {
                  const active = statusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(tab.id)}
                      className={cn(
                        'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors tabular-nums',
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-700 hover:text-slate-900'
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-72">
                <label htmlFor="orders-report-search" className="sr-only">
                  Buscar por número, código ou cliente
                </label>
                <Search
                  className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="orders-report-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar #pedido, cliente ou tel..."
                  className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setSearchInput('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-900"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {data.orders.length === 0 && !isLoading ? (
              <div className="p-6">
                <StateMessage
                  variant="empty"
                  title="Nenhum pedido encontrado com estes filtros"
                  description={
                    searchInput || statusFilter !== 'all'
                      ? 'Limpe a busca ou alterne o filtro de situação para visualizar todos os registros do período.'
                      : 'Ainda não há vendas ou cancelamentos registrados nas datas selecionadas.'
                  }
                  actionLabel={
                    searchInput || statusFilter !== 'all'
                      ? 'Limpar filtros'
                      : 'Ver últimos 30 dias'
                  }
                  onAction={() => {
                    if (searchInput || statusFilter !== 'all') {
                      setSearchInput('');
                      setStatusFilter('all');
                    } else {
                      setRange(createDefaultReportRange());
                    }
                  }}
                />
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <DataTable columns={columns} rows={data.orders} isLoading={isLoading} />

                {pagination && pagination.total_pages > 1 && (
                  <div className="flex items-center justify-between pt-2 text-sm">
                    <span className="text-slate-600 tabular-nums">
                      Página {pagination.page} de {pagination.total_pages} ({pagination.total}{' '}
                      registros)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="w-4 h-4 mr-1" aria-hidden="true" />
                        Anterior
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page >= pagination.total_pages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Próxima
                        <ChevronRight className="w-4 h-4 ml-1" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
