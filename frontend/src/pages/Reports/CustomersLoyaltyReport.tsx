import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { call, formatCurrency, parseFrappeError } from '@ury/core';
import {
  Button,
  DataTable,
  type DataTableColumn,
  StateMessage,
  showToast,
  cn,
} from '@ury/ui';
import {
  Users,
  Repeat,
  UserPlus,
  Wallet,
  Search,
  Copy,
  Check,
  MessageCircle,
  ReceiptText,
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

type CustomerSegment = 'all' | 'repeat' | 'new';

interface CustomerCrmRow {
  customer_id: string;
  customer_name: string;
  phone_display: string;
  whatsapp_digits: string;
  period_orders: number;
  lifetime_orders: number;
  total_spend: number;
  avg_ticket: number;
  first_visit: string;
  first_visit_display: string;
  last_visit: string;
  last_visit_display: string;
  is_repeat: boolean;
  is_new: boolean;
}

interface CustomerOrderItem {
  invoice: string;
  short_number: string;
  date_display: string;
  time_display: string;
  channel_label: string;
  grand_total: number;
  items_summary: string;
}

interface CustomersLoyaltyPayload {
  branch: string | null;
  start_date: string;
  end_date: string;
  segment: CustomerSegment;
  summary: {
    unique_customers: number;
    repeat_customers_count: number;
    new_customers_count: number;
    repeat_rate_pct: number;
    avg_customer_spend: number;
    total_crm_revenue: number;
    with_whatsapp_count: number;
    walkin_orders_count: number;
  };
  customers: CustomerCrmRow[];
  customer_orders: CustomerOrderItem[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

const PAGE_SIZE = 40;

export const CustomersLoyaltyReport: React.FC = () => {
  const { activeBranchId, branches } = useBranchContext();
  const [range, setRange] = useState<DateRangeValue>(createDefaultReportRange);
  const [segment, setSegment] = useState<CustomerSegment>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [copiedCustomerId, setCopiedCustomerId] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [data, setData] = useState<CustomersLoyaltyPayload | null>(null);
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
    setSelectedCustomerId(null);
  }, [activeBranchId, range, segment, debouncedSearch]);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const branch = activeBranchId === 'all' ? undefined : activeBranchId;
      const res = await call<{ message?: CustomersLoyaltyPayload }>(
        'ury.ury.api.consolidated_reports.get_customers_loyalty_report',
        {
          branch,
          start_date: toApiDate(range.from),
          end_date: toApiDate(range.to),
          segment,
          search: debouncedSearch || undefined,
          selected_customer: selectedCustomerId || undefined,
          page,
          page_size: PAGE_SIZE,
        }
      );
      setData((res?.message ?? res) as CustomersLoyaltyPayload);
    } catch (err) {
      setError(
        parseFrappeError(err, 'Não foi possível carregar a base de clientes e fidelidade.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeBranchId, range, segment, debouncedSearch, selectedCustomerId, page]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleCopyWhatsapp = useCallback(async (row: CustomerCrmRow) => {
    const targetText = row.phone_display !== '—' ? row.phone_display : row.whatsapp_digits;
    if (!targetText) return;
    try {
      await navigator.clipboard.writeText(targetText);
      setCopiedCustomerId(row.customer_id);
      showToast.success(`Telefone de ${row.customer_name} copiado!`);
      setTimeout(() => {
        setCopiedCustomerId((prev) => (prev === row.customer_id ? null : prev));
      }, 2000);
    } catch {
      showToast.error('Não foi possível copiar o número automaticamente.');
    }
  }, []);

  const selectedCustomerRow = useMemo(
    () =>
      data?.customers.find((c) => c.customer_id === selectedCustomerId) ?? null,
    [data, selectedCustomerId]
  );

  const columns = useMemo<DataTableColumn<CustomerCrmRow>[]>(
    () => [
      {
        key: 'customer_name',
        header: 'Cliente',
        render: (r) => (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{r.customer_name}</span>
            {r.is_repeat ? (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-200 tabular-nums">
                Recorrente · {r.lifetime_orders}x
              </span>
            ) : r.is_new ? (
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800 border border-blue-200">
                1ª compra
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: 'phone_display',
        header: 'WhatsApp / Telefone',
        render: (r) => (
          <span className="text-sm text-slate-800 tabular-nums">{r.phone_display}</span>
        ),
      },
      {
        key: 'period_orders',
        header: 'Pedidos',
        align: 'right',
        render: (r) => (
          <span className="font-semibold text-slate-900 tabular-nums">
            {r.period_orders}
          </span>
        ),
      },
      {
        key: 'avg_ticket',
        header: 'Ticket Médio',
        align: 'right',
        render: (r) => <span className="tabular-nums">{formatCurrency(r.avg_ticket)}</span>,
      },
      {
        key: 'total_spend',
        header: 'Total Gasto',
        align: 'right',
        render: (r) => (
          <span className="font-bold text-slate-900 tabular-nums">
            {formatCurrency(r.total_spend)}
          </span>
        ),
      },
      {
        key: 'last_visit_display',
        header: 'Última Compra',
        align: 'right',
        render: (r) => (
          <span className="text-slate-700 tabular-nums">{r.last_visit_display}</span>
        ),
      },
      {
        key: 'actions',
        header: 'Contato / Histórico',
        align: 'right',
        render: (r) => {
          const isCopied = copiedCustomerId === r.customer_id;
          const isExpanded = selectedCustomerId === r.customer_id;
          const waHref = r.whatsapp_digits
            ? `https://wa.me/${r.whatsapp_digits}?text=${encodeURIComponent(
                `Olá, ${r.customer_name}! Tudo bem?`
              )}`
            : null;

          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              {r.whatsapp_digits && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyWhatsapp(r)}
                    aria-label={`Copiar telefone de ${r.customer_name}`}
                    title="Copiar telefone"
                    className="h-8 px-2 border-slate-200 text-slate-700 hover:text-slate-900"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </Button>

                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Abrir conversa no WhatsApp com ${r.customer_name}`}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={isExpanded}
                onClick={() =>
                  setSelectedCustomerId((prev) =>
                    prev === r.customer_id ? null : r.customer_id
                  )
                }
                aria-label={`Ver pedidos de ${r.customer_name}`}
                className={cn(
                  'h-8 px-2.5 text-xs',
                  isExpanded
                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-700 hover:text-slate-900'
                )}
              >
                <ReceiptText className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                <span>Pedidos</span>
              </Button>
            </div>
          );
        },
      },
    ],
    [copiedCustomerId, handleCopyWhatsapp, selectedCustomerId]
  );

  const showMultiBranchHint = branches.length > 1 && activeBranchId === 'all';
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header + Period */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Clientes e Fidelidade
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Base unificada com total gasto, frequência de pedidos e contato rápido via WhatsApp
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
          title="Falha ao consultar clientes"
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
            aria-label="Indicadores de clientes e recorrência"
            className="rounded-xl border border-slate-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Clientes Identificados</span>
                <Users className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.unique_customers}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.with_whatsapp_count} com WhatsApp válido cadastrado
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Clientes Recorrentes</span>
                <Repeat className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.repeat_customers_count}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Taxa de fidelidade: {data.summary.repeat_rate_pct}% (2+ compras)
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Novos no Período</span>
                <UserPlus className="w-4 h-4 text-blue-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.new_customers_count}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Primeira compra realizada nas datas filtradas
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Gasto Médio por Cliente</span>
                <Wallet className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(data.summary.avg_customer_spend)}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Receita identificada: {formatCurrency(data.summary.total_crm_revenue)}
              </p>
            </div>
          </section>

          {/* Selected Customer Orders Panel (when clicked) */}
          {selectedCustomerId && (
            <section className="rounded-xl border border-blue-200 bg-white overflow-hidden">
              <div className="px-6 py-4 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Pedidos de {selectedCustomerRow?.customer_name ?? selectedCustomerId} no período
                  </h2>
                  <p className="text-xs text-slate-700">
                    {data.customer_orders.length} compra(s) registrada(s) nas datas selecionadas
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedCustomerId(null)}
                  className="h-8 border-slate-200 bg-white text-slate-700"
                >
                  <X className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                  Fechar histórico
                </Button>
              </div>

              {data.customer_orders.length === 0 ? (
                <div className="p-6 text-sm text-slate-600">
                  Carregando compras deste cliente...
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.customer_orders.map((ord) => (
                    <div
                      key={ord.invoice}
                      className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-bold text-slate-900 tabular-nums">
                            {ord.short_number}
                          </span>
                          <span className="text-xs text-slate-600 tabular-nums">
                            {ord.date_display} às {ord.time_display} · {ord.channel_label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5">{ord.items_summary}</p>
                      </div>
                      <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(ord.grand_total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* CRM Table + Segment/Search Controls */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Segmento de clientes"
                className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100/80 p-1 gap-0.5"
              >
                {(
                  [
                    {
                      id: 'all',
                      label: `Todos (${data.summary.unique_customers})`,
                    },
                    {
                      id: 'repeat',
                      label: `Recorrentes (${data.summary.repeat_customers_count})`,
                    },
                    {
                      id: 'new',
                      label: `Novos (${data.summary.new_customers_count})`,
                    },
                  ] as const
                ).map((tab) => {
                  const active = segment === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSegment(tab.id)}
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
                <label htmlFor="customers-report-search" className="sr-only">
                  Buscar cliente por nome ou telefone
                </label>
                <Search
                  className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="customers-report-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar nome ou WhatsApp..."
                  className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Limpar busca de cliente"
                    onClick={() => setSearchInput('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-900"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {data.customers.length === 0 && !isLoading ? (
              <div className="p-6">
                <StateMessage
                  variant="empty"
                  title="Nenhum cliente encontrado neste filtro"
                  description={
                    searchInput || segment !== 'all'
                      ? 'Limpe a busca ou alterne o segmento para visualizar todos os clientes atendidos.'
                      : 'Nenhum pedido com cliente nominal foi faturado neste intervalo.'
                  }
                  actionLabel={
                    searchInput || segment !== 'all'
                      ? 'Mostrar todos os clientes'
                      : 'Ver últimos 30 dias'
                  }
                  onAction={() => {
                    if (searchInput || segment !== 'all') {
                      setSearchInput('');
                      setSegment('all');
                    } else {
                      setRange(createDefaultReportRange());
                    }
                  }}
                />
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <DataTable columns={columns} rows={data.customers} isLoading={isLoading} />

                {pagination && pagination.total_pages > 1 && (
                  <div className="flex items-center justify-between pt-2 text-sm">
                    <span className="text-slate-600 tabular-nums">
                      Página {pagination.page} de {pagination.total_pages}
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
