import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { call, formatCompactCurrency, formatCurrency, parseFrappeError } from '@ury/core';
import { DataTable, type DataTableColumn, StateMessage, cn } from '@ury/ui';
import {
  Wallet,
  Receipt,
  TrendingUp,
  Tag,
  CreditCard,
  Lock,
  ArrowUpRight,
  ArrowDownRight,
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

interface DailyRow {
  date: string;
  date_display: string;
  short_date: string;
  total_invoices: number;
  item_total: number;
  total_taxes: number;
  discount_amount: number;
  avg_ticket: number;
  grand_total: number;
}

interface MonthlyRow {
  year_month: string;
  short_label: string;
  month_label: string;
  total_invoices: number;
  item_total: number;
  discount_amount: number;
  avg_ticket: number;
  grand_total: number;
  growth_percentage: number | null;
}

interface PaymentMethodBreakdown {
  label: string;
  invoice_count: number;
  amount: number;
  percentage: number;
}

interface ClosingEntryRow {
  name: string;
  date_display: string;
  time_display: string;
  operator: string;
  pos_profile: string;
  grand_total: number;
  expected_amount: number;
  closing_amount: number;
  difference: number;
}

interface RevenueReportPayload {
  branch: string | null;
  start_date: string;
  end_date: string;
  summary: {
    grand_total: number;
    item_total: number;
    delivery_fees: number;
    discount_total: number;
    total_invoices: number;
    avg_ticket: number;
    daily_avg: number;
    active_days_count: number;
    peak_day_display: string | null;
    peak_day_total: number;
    closings_count: number;
  };
  daily_rows: DailyRow[];
  monthly_rows: MonthlyRow[];
  payment_methods: PaymentMethodBreakdown[];
  closings: ClosingEntryRow[];
}

const PAYMENT_BAR_COLORS = ['#0F766E', '#2563EB', '#7C3AED', '#D97706', '#475569'];

export const RevenueClosingsReport: React.FC = () => {
  const { activeBranchId, branches } = useBranchContext();
  const [range, setRange] = useState<DateRangeValue>(createDefaultReportRange);
  const [timelineMode, setTimelineMode] = useState<'daily' | 'monthly'>('daily');
  const [monthsBack, setMonthsBack] = useState<6 | 12>(6);
  const [data, setData] = useState<RevenueReportPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const branch = activeBranchId === 'all' ? undefined : activeBranchId;
      const res = await call<{ message?: RevenueReportPayload }>(
        'ury.ury.api.consolidated_reports.get_revenue_and_closings_report',
        {
          branch,
          start_date: toApiDate(range.from),
          end_date: toApiDate(range.to),
          months_back: monthsBack,
        }
      );
      const payload = (res?.message ?? res) as RevenueReportPayload;
      setData(payload);
    } catch (err) {
      setError(
        parseFrappeError(err, 'Não foi possível carregar o relatório de faturamento.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeBranchId, range, monthsBack]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const dailyColumns = useMemo<DataTableColumn<DailyRow>[]>(
    () => [
      {
        key: 'date_display',
        header: 'Data',
        render: (r) => <span className="font-medium text-slate-900 tabular-nums">{r.date_display}</span>,
      },
      {
        key: 'total_invoices',
        header: 'Pedidos',
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.total_invoices}</span>,
      },
      {
        key: 'item_total',
        header: 'Subtotal Itens',
        align: 'right',
        render: (r) => <span className="tabular-nums">{formatCurrency(r.item_total)}</span>,
      },
      {
        key: 'total_taxes',
        header: 'Taxas / Entrega',
        align: 'right',
        render: (r) => <span className="tabular-nums">{formatCurrency(r.total_taxes)}</span>,
      },
      {
        key: 'discount_amount',
        header: 'Descontos',
        align: 'right',
        render: (r) => (
          <span className="tabular-nums text-slate-600">
            {r.discount_amount > 0 ? `- ${formatCurrency(r.discount_amount)}` : formatCurrency(0)}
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
        key: 'grand_total',
        header: 'Faturamento',
        align: 'right',
        render: (r) => (
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatCurrency(r.grand_total)}
          </span>
        ),
      },
    ],
    []
  );

  const monthlyColumns = useMemo<DataTableColumn<MonthlyRow>[]>(
    () => [
      {
        key: 'month_label',
        header: 'Mês',
        render: (r) => <span className="font-medium text-slate-900">{r.month_label}</span>,
      },
      {
        key: 'total_invoices',
        header: 'Pedidos',
        align: 'right',
        render: (r) => <span className="tabular-nums">{r.total_invoices}</span>,
      },
      {
        key: 'avg_ticket',
        header: 'Ticket Médio',
        align: 'right',
        render: (r) => <span className="tabular-nums">{formatCurrency(r.avg_ticket)}</span>,
      },
      {
        key: 'growth_percentage',
        header: 'Variação Mensal',
        align: 'right',
        render: (r) => {
          if (r.growth_percentage === null) {
            return <span className="text-slate-600">—</span>;
          }
          const isPositive = r.growth_percentage >= 0;
          return (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-semibold tabular-nums',
                isPositive ? 'text-emerald-700' : 'text-red-700'
              )}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isPositive ? '+' : ''}
              {r.growth_percentage}%
            </span>
          );
        },
      },
      {
        key: 'grand_total',
        header: 'Faturamento',
        align: 'right',
        render: (r) => (
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatCurrency(r.grand_total)}
          </span>
        ),
      },
    ],
    []
  );

  const activeDailyRows = useMemo(
    () => (data?.daily_rows ?? []).filter((r) => r.total_invoices > 0),
    [data]
  );

  const peakDateDisplay = data?.summary.peak_day_display ?? null;
  const showMultiBranchHint = branches.length > 1 && activeBranchId === 'all';

  return (
    <div className="space-y-6">
      {/* Header + Period Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Faturamento e Fechamentos
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Resumo financeiro diário e mensal, ticket médio, formas de recebimento e turnos de caixa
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
          title="Falha ao consultar faturamento"
          description={error}
          actionLabel="Tentar novamente"
          onAction={fetchReport}
          className="rounded-xl border border-slate-200 bg-white"
        />
      )}

      {isLoading && !data && !error && (
        <div role="status" aria-busy="true" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-28 rounded-xl border border-slate-200 bg-white p-5 motion-safe:animate-pulse"
              >
                <div className="h-3.5 w-28 rounded bg-slate-200" />
                <div className="mt-4 h-7 w-36 rounded bg-slate-200" />
              </div>
            ))}
          </div>
          <div className="h-80 rounded-xl border border-slate-200 bg-white p-6 motion-safe:animate-pulse" />
        </div>
      )}

      {data && !error && (
        <>
          {/* KPI Summary Strip */}
          <section
            aria-label="Indicadores do período"
            className="rounded-xl border border-slate-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Faturamento Bruto</span>
                <Wallet className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(data.summary.grand_total)}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Itens: {formatCurrency(data.summary.item_total)} · Taxas:{' '}
                {formatCurrency(data.summary.delivery_fees)}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Pedidos Faturados</span>
                <Receipt className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary.total_invoices}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.active_days_count} dia(s) com movimento no período
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Ticket Médio Real</span>
                <TrendingUp className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(data.summary.avg_ticket)}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {peakDateDisplay
                  ? `Pico em ${peakDateDisplay} (${formatCurrency(data.summary.peak_day_total)})`
                  : 'Sem pico registrado no período'}
              </p>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-xs font-semibold">Descontos Concedidos</span>
                <Tag className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(data.summary.discount_total)}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {data.summary.closings_count} fechamento(s) de turno no período
              </p>
            </div>
          </section>

          {/* Temporal Chart + Table (Daily | Monthly Switch) */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Evolução de Faturamento
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {timelineMode === 'daily'
                    ? 'Desempenho diário dentro do intervalo selecionado'
                    : `Consolidado mês a mês nos últimos ${monthsBack} meses`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {timelineMode === 'monthly' && (
                  <div
                    role="group"
                    aria-label="Janela de meses"
                    className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
                  >
                    {([6, 12] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={monthsBack === m}
                        onClick={() => setMonthsBack(m)}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors tabular-nums',
                          monthsBack === m
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        )}
                      >
                        {m} meses
                      </button>
                    ))}
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Modo de agrupamento temporal"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={timelineMode === 'daily'}
                    onClick={() => setTimelineMode('daily')}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
                      timelineMode === 'daily'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    )}
                  >
                    Por Dia
                  </button>
                  <button
                    type="button"
                    aria-pressed={timelineMode === 'monthly'}
                    onClick={() => setTimelineMode('monthly')}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
                      timelineMode === 'monthly'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    )}
                  >
                    Por Mês
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {timelineMode === 'daily' ? (
                data.summary.total_invoices === 0 ? (
                  <StateMessage
                    variant="empty"
                    title="Nenhuma venda faturada neste período"
                    description="Experimente ampliar o intervalo para os últimos 30 dias ou conferir pedidos em aberto no PDV."
                    actionLabel="Ver últimos 30 dias"
                    onAction={() => setRange(createDefaultReportRange())}
                  />
                ) : (
                  <>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.daily_rows}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                          <XAxis
                            dataKey="short_date"
                            tick={{ fontSize: 12, fill: '#475569' }}
                            tickLine={false}
                            axisLine={{ stroke: '#CBD5E1' }}
                          />
                          <YAxis
                            tickFormatter={(val) => formatCompactCurrency(Number(val))}
                            tick={{ fontSize: 12, fill: '#475569' }}
                            tickLine={false}
                            axisLine={false}
                            width={68}
                          />
                          <Tooltip
                            formatter={(val: unknown) => [formatCurrency(Number(val)), 'Faturamento']}
                            labelFormatter={(_, payload) =>
                              payload?.[0]?.payload?.date_display ?? ''
                            }
                          />
                          <Bar dataKey="grand_total" maxBarSize={44} radius={[6, 6, 0, 0]} isAnimationActive={false}>
                            {data.daily_rows.map((entry) => (
                              <Cell
                                key={entry.date}
                                fill={
                                  peakDateDisplay && entry.date_display === peakDateDisplay
                                    ? '#D97706'
                                    : '#2563EB'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <DataTable
                      columns={dailyColumns}
                      rows={activeDailyRows}
                      isLoading={isLoading}
                    />
                  </>
                )
              ) : (
                <>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.monthly_rows}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis
                          dataKey="short_label"
                          tick={{ fontSize: 12, fill: '#475569' }}
                          tickLine={false}
                          axisLine={{ stroke: '#CBD5E1' }}
                        />
                        <YAxis
                          tickFormatter={(val) => formatCompactCurrency(Number(val))}
                          tick={{ fontSize: 12, fill: '#475569' }}
                          tickLine={false}
                          axisLine={false}
                          width={68}
                        />
                        <Tooltip
                          formatter={(val: unknown) => [formatCurrency(Number(val)), 'Faturamento']}
                          labelFormatter={(_, payload) =>
                            payload?.[0]?.payload?.month_label ?? ''
                          }
                        />
                        <Bar
                          dataKey="grand_total"
                          fill="#2563EB"
                          maxBarSize={52}
                          radius={[6, 6, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <DataTable
                    columns={monthlyColumns}
                    rows={[...data.monthly_rows].reverse()}
                    isLoading={isLoading}
                  />
                </>
              )}
            </div>
          </section>

          {/* Bottom Split: Payment Methods + POS Closings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Methods */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Meios de Pagamento
                  </h2>
                  <p className="text-xs text-slate-600">
                    Participação real já descontando troco em espécie
                  </p>
                </div>
              </div>

              {data.payment_methods.length === 0 ? (
                <div className="p-6 text-sm text-slate-600">
                  Nenhum pagamento liquidado neste período.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.payment_methods.map((pm, index) => {
                    const barColor = PAYMENT_BAR_COLORS[index % PAYMENT_BAR_COLORS.length];
                    return (
                      <div key={pm.label} className="px-6 py-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="text-sm font-semibold text-slate-900">
                              {pm.label}
                            </span>
                            <span className="ml-2 text-xs text-slate-600 tabular-nums">
                              {pm.invoice_count} pedido(s)
                            </span>
                          </div>
                          <div className="text-right tabular-nums">
                            <span className="text-sm font-bold text-slate-900">
                              {formatCurrency(pm.amount)}
                            </span>
                            <span className="ml-2 text-xs font-semibold text-slate-600">
                              {pm.percentage}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(pm.percentage, 2)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* POS Shift Closings */}
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Fechamentos de Turno do Caixa
                  </h2>
                  <p className="text-xs text-slate-600">
                    Conferência de gaveta e diferenças registradas no período
                  </p>
                </div>
              </div>

              {data.closings.length === 0 ? (
                <div className="p-6 text-sm text-slate-600">
                  Nenhum fechamento formal de turno registrado neste intervalo.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.closings.map((cl) => {
                    const hasDiff = Math.abs(cl.difference) >= 0.01;
                    return (
                      <div
                        key={cl.name}
                        className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900 tabular-nums">
                            {cl.date_display} às {cl.time_display}
                          </div>
                          <div className="text-xs text-slate-600">
                            Operador: {cl.operator} · {cl.name}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="text-sm font-bold text-slate-900">
                            {formatCurrency(cl.closing_amount || cl.grand_total)}
                          </div>
                          <div
                            className={cn(
                              'text-xs font-semibold',
                              hasDiff ? 'text-red-700' : 'text-emerald-700'
                            )}
                          >
                            {hasDiff
                              ? `Diferença: ${formatCurrency(cl.difference)}`
                              : 'Conferido sem diferença'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
