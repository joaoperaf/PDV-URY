import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { call, formatCompactCurrency, formatCurrency, parseFrappeError } from '@ury/core';
import {
  Button,
  DataTable,
  type DataTableColumn,
  StateMessage,
  cn,
} from '@ury/ui';
import {
  Package,
  Trophy,
  Store,
  Clock,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { useBranchContext } from '../../context/BranchContext';
import {
  ReportPeriodBar,
  createDefaultReportRange,
} from '../../components/reports/ReportPeriodBar';
import type { DateRangeValue } from '../../components/reports/DateRangeFilter';
import { toApiDate } from '../../lib/reportDate';

interface ChannelBreakdown {
  channel_key: string;
  label: string;
  order_count: number;
  revenue: number;
  avg_ticket: number;
  percentage: number;
}

interface HourlyInterval {
  interval_label: string;
  start_hour: number;
  end_hour: number;
  orders: number;
  sales: number;
  avg_ticket: number;
  percentage: number;
  is_peak: boolean;
}

interface ProductRankRow {
  rank: number;
  item_code: string;
  item_name: string;
  item_group: string;
  item_group_label: string;
  qty: number;
  avg_price: number;
  amount: number;
  percentage: number;
}

interface GroupOption {
  value: string;
  label: string;
}

interface ProductsChannelsPayload {
  branch: string | null;
  start_date: string;
  end_date: string;
  bucket_size_hours: 1 | 2;
  summary: {
    total_items_qty: number;
    unique_items_count: number;
    items_revenue: number;
    total_orders: number;
    top_product: {
      item_name: string;
      qty: number;
      amount: number;
    } | null;
    top_channel: ChannelBreakdown | null;
    peak_hour: {
      label: string;
      orders: number;
      sales: number;
    } | null;
  };
  channels: ChannelBreakdown[];
  hourly_intervals: HourlyInterval[];
  items: ProductRankRow[];
  available_groups: GroupOption[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

const CHANNEL_BAR_COLORS = ['#2563EB', '#E11D48', '#059669', '#D97706', '#7C3AED'];
const PAGE_SIZE = 40;

export const ProductsChannelsReport: React.FC = () => {
  const { activeBranchId, branches } = useBranchContext();
  const [range, setRange] = useState<DateRangeValue>(createDefaultReportRange);
  const [bucketHours, setBucketHours] = useState<1 | 2>(2);
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [data, setData] = useState<ProductsChannelsPayload | null>(null);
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
  }, [activeBranchId, range, selectedGroup, debouncedSearch]);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const branch = activeBranchId === 'all' ? undefined : activeBranchId;
      const res = await call<{ message?: ProductsChannelsPayload }>(
        'ury.ury.api.consolidated_reports.get_products_channels_hours_report',
        {
          branch,
          start_date: toApiDate(range.from),
          end_date: toApiDate(range.to),
          item_group: selectedGroup === 'all' ? undefined : selectedGroup,
          search: debouncedSearch || undefined,
          bucket_size_hours: bucketHours,
          page,
          page_size: PAGE_SIZE,
        }
      );
      setData((res?.message ?? res) as ProductsChannelsPayload);
    } catch (err) {
      setError(
        parseFrappeError(
          err,
          'Não foi possível carregar o relatório de produtos, canais e horários.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeBranchId, range, selectedGroup, debouncedSearch, bucketHours, page]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const activeHours = useMemo(() => {
    const list = data?.hourly_intervals ?? [];
    const withSales = list.filter((h) => h.orders > 0);
    return withSales.length > 0 ? list : [];
  }, [data]);

  const productColumns = useMemo<DataTableColumn<ProductRankRow>[]>(
    () => [
      {
        key: 'rank',
        header: '#',
        render: (r) => (
          <span className="font-bold text-slate-700 tabular-nums">{r.rank}º</span>
        ),
      },
      {
        key: 'item_name',
        header: 'Produto',
        render: (r) => (
          <div>
            <span className="font-semibold text-slate-900">{r.item_name}</span>
            <span className="block text-xs text-slate-600">{r.item_group_label}</span>
          </div>
        ),
      },
      {
        key: 'qty',
        header: 'Qtd. Vendida',
        align: 'right',
        render: (r) => (
          <span className="font-semibold text-slate-900 tabular-nums">{r.qty}</span>
        ),
      },
      {
        key: 'avg_price',
        header: 'Preço Médio',
        align: 'right',
        render: (r) => <span className="tabular-nums">{formatCurrency(r.avg_price)}</span>,
      },
      {
        key: 'amount',
        header: 'Receita Gerada',
        align: 'right',
        render: (r) => (
          <span className="font-bold text-slate-900 tabular-nums">
            {formatCurrency(r.amount)}
          </span>
        ),
      },
      {
        key: 'percentage',
        header: 'Participação',
        align: 'right',
        render: (r) => (
          <span className="font-semibold text-slate-700 tabular-nums">
            {r.percentage}%
          </span>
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
            Produtos, Canais e Horários
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Ranking de saída do cardápio, desempenho por canal de entrega e horários de maior movimento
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
          title="Falha ao consultar produtos e canais"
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
            aria-label="Destaques de produtos, canais e horários"
            className="rounded-xl border border-slate-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Unidades Vendidas</span>
                <Package className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.total_items_qty}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.unique_items_count} item(ns) com saída no período
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Produto Campeão</span>
                <Trophy className="w-4 h-4 text-amber-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900 truncate">
                {data.summary.top_product ? data.summary.top_product.item_name : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.top_product
                  ? `${data.summary.top_product.qty} un. · ${formatCurrency(data.summary.top_product.amount)}`
                  : 'Sem vendas no intervalo'}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Canal Principal</span>
                <Store className="w-4 h-4 text-blue-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900 truncate">
                {data.summary.top_channel ? data.summary.top_channel.label : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.top_channel
                  ? `${data.summary.top_channel.percentage}% da receita (${data.summary.top_channel.order_count} pedidos)`
                  : 'Sem pedidos no intervalo'}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Faixa de Maior Pico</span>
                <Clock className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.peak_hour ? data.summary.peak_hour.label : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.peak_hour
                  ? `${data.summary.peak_hour.orders} pedido(s) · ${formatCurrency(data.summary.peak_hour.sales)}`
                  : 'Sem movimento registrado'}
              </p>
            </div>
          </section>

          {/* Channels + Hourly Peak Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Channels Mix */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Mix por Canal de Venda
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Receita, volume de pedidos e ticket médio por canal
                </p>
              </div>

              {data.channels.length === 0 ? (
                <div className="p-6 text-sm text-slate-600">
                  Nenhum canal com vendas registradas neste período.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.channels.map((ch, idx) => {
                    const color = CHANNEL_BAR_COLORS[idx % CHANNEL_BAR_COLORS.length];
                    return (
                      <div key={ch.channel_key} className="px-6 py-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-sm font-semibold text-slate-900">
                              {ch.label}
                            </span>
                            <span className="block text-xs text-slate-600 tabular-nums">
                              {ch.order_count} pedido(s) · Ticket médio{' '}
                              {formatCurrency(ch.avg_ticket)}
                            </span>
                          </div>
                          <div className="text-right tabular-nums">
                            <span className="text-sm font-bold text-slate-900">
                              {formatCurrency(ch.revenue)}
                            </span>
                            <span className="block text-xs font-semibold text-slate-600">
                              {ch.percentage}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(ch.percentage, 2)}%`,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Hourly Peak Chart */}
            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Horários de Maior Movimento
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Distribuição horária acumulada no período (pico destacado em âmbar)
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Intervalo de horas"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
                >
                  {([1, 2] as const).map((hr) => (
                    <button
                      key={hr}
                      type="button"
                      aria-pressed={bucketHours === hr}
                      onClick={() => setBucketHours(hr)}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors tabular-nums',
                        bucketHours === hr
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-700 hover:text-slate-900'
                      )}
                    >
                      A cada {hr}h
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6">
                {activeHours.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    Sem vendas registradas para exibir curva de horários.
                  </p>
                ) : (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activeHours}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis
                          dataKey="interval_label"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickLine={false}
                          axisLine={{ stroke: '#CBD5E1' }}
                        />
                        <YAxis
                          tickFormatter={(val) => formatCompactCurrency(Number(val))}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          tickLine={false}
                          axisLine={false}
                          width={64}
                        />
                        <Tooltip
                          formatter={(val: unknown, _name, item) => {
                            const ord = item?.payload?.orders ?? 0;
                            return [
                              `${formatCurrency(Number(val))} (${ord} pedido${ord === 1 ? '' : 's'})`,
                              'Movimento',
                            ];
                          }}
                        />
                        <Bar
                          dataKey="sales"
                          maxBarSize={38}
                          radius={[6, 6, 0, 0]}
                          isAnimationActive={false}
                        >
                          {activeHours.map((entry) => (
                            <Cell
                              key={entry.interval_label}
                              fill={entry.is_peak ? '#D97706' : '#2563EB'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Product Sales Ranking */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Ranking de Saída de Produtos
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Ordenado pelos itens que mais geraram faturamento no período
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {data.available_groups.length > 1 && (
                  <div>
                    <label htmlFor="products-group-filter" className="sr-only">
                      Filtrar por categoria
                    </label>
                    <select
                      id="products-group-filter"
                      value={selectedGroup}
                      onChange={(e) => setSelectedGroup(e.target.value)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="all">Todas as categorias</option>
                      {data.available_groups.map((grp) => (
                        <option key={grp.value} value={grp.value}>
                          {grp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="relative w-full sm:w-60">
                  <label htmlFor="products-report-search" className="sr-only">
                    Buscar produto
                  </label>
                  <Search
                    className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="products-report-search"
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Buscar lanche ou bebida..."
                    className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      aria-label="Limpar busca de produto"
                      onClick={() => setSearchInput('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-900"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {data.items.length === 0 && !isLoading ? (
              <div className="p-6">
                <StateMessage
                  variant="empty"
                  title="Nenhum produto encontrado"
                  description={
                    searchInput || selectedGroup !== 'all'
                      ? 'Limpe o filtro de categoria ou termo pesquisado para ver todo o cardápio vendido.'
                      : 'Ainda não há itens faturados neste intervalo.'
                  }
                  actionLabel={
                    searchInput || selectedGroup !== 'all'
                      ? 'Limpar filtros'
                      : 'Ver últimos 30 dias'
                  }
                  onAction={() => {
                    if (searchInput || selectedGroup !== 'all') {
                      setSearchInput('');
                      setSelectedGroup('all');
                    } else {
                      setRange(createDefaultReportRange());
                    }
                  }}
                />
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <DataTable
                  columns={productColumns}
                  rows={data.items}
                  isLoading={isLoading}
                />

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
