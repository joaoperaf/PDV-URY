import React, { useEffect, useMemo, useState } from 'react';
import { formatCurrency } from '@ury/core';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  StateMessage,
  cn,
} from '@ury/ui';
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
import { DashboardChartsData, DashboardPeriod } from '../../services/dashboard';

interface AnalyticsChartsProps {
  chartsData: DashboardChartsData | null;
  loading: boolean;
  error?: string | null;
  period: DashboardPeriod;
  onRetry?: () => void;
  onSelectPeriod?: (period: DashboardPeriod) => void;
}

function formatChannelName(raw?: string): string {
  switch (raw) {
    case 'Delivery':
      return 'Entrega (Delivery)';
    case 'Aggregators':
      return 'iFood / Apps';
    case 'Take Away':
      return 'Retirada / Balcão';
    case 'Phone In':
      return 'WhatsApp / Telefone';
    case 'Dine In':
      return 'Balcão';
    default:
      return raw || 'Balcão';
  }
}

const CHANNEL_COLORS = ['#2563EB', '#E11D48', '#059669', '#D97706', '#7C3AED'];
const PAYMENT_COLORS = ['#0F766E', '#2563EB', '#7C3AED', '#D97706', '#475569'];

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({
  chartsData,
  loading,
  error,
  period,
  onRetry,
  onSelectPeriod,
}) => {
  const [trendMetric, setTrendMetric] = useState<'sales' | 'orders'>('sales');
  const [multiDayMode, setMultiDayMode] = useState<'daily' | 'hourly'>('daily');

  const isSingleDay =
    chartsData?.is_single_day ??
    (period === 'today' || period === 'yesterday' || period === 'custom');

  useEffect(() => {
    setMultiDayMode('daily');
  }, [period]);

  const dailyOrSingleSeries = useMemo(() => {
    const raw = chartsData?.sales_trend || [];
    const maxVal = Math.max(
      ...raw.map((p) => (trendMetric === 'sales' ? p.sales || 0 : p.orders || 0)),
      0,
    );
    return raw.map((point) => {
      const sales = point.sales || 0;
      const orders = point.orders || 0;
      const metricVal = trendMetric === 'sales' ? sales : orders;
      return {
        label: point.label || point.date,
        date: point.date,
        sales,
        orders,
        avgTicket: point.avg_ticket || 0,
        isPeak: maxVal > 0 && metricVal === maxVal,
      };
    });
  }, [chartsData?.sales_trend, trendMetric]);

  const hourlyAggregateSeries = useMemo(() => {
    const raw = chartsData?.hourly_sales || [];
    const maxVal = Math.max(
      ...raw.map((r) => (trendMetric === 'sales' ? r.sales || 0 : r.orders || 0)),
      0,
    );
    return raw.map((r) => {
      const sales = r.sales || 0;
      const orders = r.orders || 0;
      const metricVal = trendMetric === 'sales' ? sales : orders;
      return {
        label: r.hour,
        date: r.hour,
        sales,
        orders,
        avgTicket: orders > 0 ? sales / orders : 0,
        isPeak: maxVal > 0 && metricVal === maxVal,
      };
    });
  }, [chartsData?.hourly_sales, trendMetric]);

  const activeTemporalSeries = useMemo(() => {
    if (isSingleDay) return dailyOrSingleSeries;
    return multiDayMode === 'hourly' ? hourlyAggregateSeries : dailyOrSingleSeries;
  }, [isSingleDay, multiDayMode, dailyOrSingleSeries, hourlyAggregateSeries]);

  const peakPoint = useMemo(() => {
    return activeTemporalSeries.find((p) => p.isPeak) || null;
  }, [activeTemporalSeries]);

  const hasAnyPeriodSales = useMemo(() => {
    return (
      dailyOrSingleSeries.some((p) => p.sales > 0 || p.orders > 0) ||
      (chartsData?.order_types?.length ?? 0) > 0 ||
      (chartsData?.top_items?.length ?? 0) > 0
    );
  }, [dailyOrSingleSeries, chartsData?.order_types, chartsData?.top_items]);

  const channels = useMemo(() => {
    const raw = chartsData?.order_types || [];
    const totalRevenue = raw.reduce((acc, item) => acc + (item.total || 0), 0);
    const totalCount = raw.reduce((acc, item) => acc + (item.count || 0), 0);
    return raw.map((item, idx) => ({
      label: formatChannelName(item.order_type),
      count: item.count || 0,
      total: item.total || 0,
      avgTicket:
        item.avg_ticket ?? (item.count > 0 ? item.total / item.count : 0),
      sharePct:
        totalRevenue > 0
          ? Math.round(((item.total || 0) / totalRevenue) * 100)
          : totalCount > 0
            ? Math.round(((item.count || 0) / totalCount) * 100)
            : 0,
      color: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
    }));
  }, [chartsData?.order_types]);

  const payments = useMemo(() => {
    const raw = chartsData?.payment_methods || [];
    const sum = raw.reduce((acc, p) => acc + (p.total || 0), 0);
    return raw.map((p, idx) => ({
      method: p.method || 'Outro',
      count: p.count || 0,
      total: p.total || 0,
      sharePct: sum > 0 ? Math.round(((p.total || 0) / sum) * 100) : 0,
      color: PAYMENT_COLORS[idx % PAYMENT_COLORS.length],
    }));
  }, [chartsData?.payment_methods]);

  const topItems = useMemo(() => {
    const raw = chartsData?.top_items || [];
    const maxAmount = Math.max(...raw.map((i) => i.total_amount || 0), 1);
    return raw.slice(0, 5).map((item, idx) => ({
      rank: idx + 1,
      name: item.item_name,
      group: item.item_group || 'Cardápio',
      qty: item.total_qty || 0,
      amount: item.total_amount || 0,
      widthPct: Math.max(6, Math.round(((item.total_amount || 0) / maxAmount) * 100)),
    }));
  }, [chartsData?.top_items]);

  if (loading && !chartsData) {
    return (
      <section aria-label="Análises operacionais" role="status" aria-busy="true" className="space-y-5">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-xs motion-safe:animate-pulse space-y-4">
            <div className="h-5 w-52 rounded bg-slate-200" />
            <div className="h-56 w-full rounded-lg bg-slate-100" />
          </div>
          <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs motion-safe:animate-pulse space-y-4">
            <div className="h-5 w-48 rounded bg-slate-200" />
            <div className="h-56 w-full rounded-lg bg-slate-100" />
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section aria-label="Análises operacionais">
        <StateMessage
          variant="error"
          title="Não foi possível carregar os gráficos analíticos"
          description={error}
          actionLabel="Tentar novamente"
          onAction={onRetry}
          className="rounded-xl border border-slate-200 bg-white shadow-xs"
        />
      </section>
    );
  }

  if (!hasAnyPeriodSales) {
    const emptyTitle =
      period === 'today'
        ? 'Nenhuma venda faturada hoje até o momento'
        : period === 'yesterday'
          ? 'Nenhuma venda faturada ontem'
          : 'Nenhuma venda concluída no período selecionado';

    const fallbackActionLabel =
      period === 'today' && onSelectPeriod
        ? 'Conferir Ontem'
        : period !== '30d' && onSelectPeriod
          ? 'Ver últimos 30 dias'
          : 'Atualizar dados';

    const fallbackAction =
      period === 'today' && onSelectPeriod
        ? () => onSelectPeriod('yesterday')
        : period !== '30d' && onSelectPeriod
          ? () => onSelectPeriod('30d')
          : onRetry;

    return (
      <section aria-label="Análises operacionais">
        <StateMessage
          variant="empty"
          title={emptyTitle}
          description={
            period === 'today'
              ? 'Assim que pedidos forem pagos no PDV, o movimento por horário, canais, top lanches e pagamentos aparecerão aqui.'
              : 'Não há faturas pagas ou consolidadas no intervalo selecionado.'
          }
          actionLabel={fallbackActionLabel}
          onAction={fallbackAction}
          className="rounded-xl border border-slate-200 bg-white shadow-xs"
        />
      </section>
    );
  }

  const showingHourly = isSingleDay || multiDayMode === 'hourly';

  return (
    <section aria-label="Análises operacionais" className="space-y-5">
      {/* Row 1: Unified Temporal Chart (7 cols) + Sales Channels (5 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* 1. Unified Smart Temporal & Peak Hours Chart */}
        <Card className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs xl:col-span-7">
          <CardHeader className="p-0 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
                    {showingHourly
                      ? 'Movimento por Horário'
                      : 'Evolução de Vendas e Pedidos'}
                  </CardTitle>
                  {peakPoint && (
                    <Badge className="bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold tabular-nums">
                      Pico: {peakPoint.label} ({formatCurrency(peakPoint.sales)} • {peakPoint.orders} ped.)
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  {isSingleDay
                    ? `Concentração horária de ${chartsData?.period_label?.toLowerCase() || 'vendas'} (barra dourada indica o pico)`
                    : multiDayMode === 'hourly'
                      ? 'Faixas horárias mais movimentadas acumuladas no período'
                      : 'Desempenho dia a dia no período selecionado'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isSingleDay && (
                  <div
                    role="group"
                    aria-label="Agrupamento temporal"
                    className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200"
                  >
                    <button
                      type="button"
                      aria-pressed={multiDayMode === 'daily'}
                      onClick={() => setMultiDayMode('daily')}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                        multiDayMode === 'daily'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-700 hover:text-slate-900',
                      )}
                    >
                      Por Dia
                    </button>
                    <button
                      type="button"
                      aria-pressed={multiDayMode === 'hourly'}
                      onClick={() => setMultiDayMode('hourly')}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                        multiDayMode === 'hourly'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-700 hover:text-slate-900',
                      )}
                    >
                      Pico de Horário
                    </button>
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Métrica do gráfico"
                  className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200"
                >
                  <button
                    type="button"
                    aria-pressed={trendMetric === 'sales'}
                    onClick={() => setTrendMetric('sales')}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                      trendMetric === 'sales'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-700 hover:text-slate-900',
                    )}
                  >
                    Receita (R$)
                  </button>
                  <button
                    type="button"
                    aria-pressed={trendMetric === 'orders'}
                    onClick={() => setTrendMetric('orders')}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                      trendMetric === 'orders'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-700 hover:text-slate-900',
                    )}
                  >
                    Pedidos
                  </button>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 pt-2">
            {activeTemporalSeries.length === 0 ? (
              <div className="h-60 flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-600">
                Sem movimento registrado neste intervalo.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeTemporalSeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={{ stroke: '#CBD5E1' }}
                      minTickGap={12}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickLine={false}
                      axisLine={false}
                      width={trendMetric === 'sales' ? 66 : 34}
                      allowDecimals={false}
                      tickFormatter={(val: number) =>
                        trendMetric === 'sales' ? `R$ ${val}` : String(val)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={{
                        borderRadius: '0.75rem',
                        borderColor: '#CBD5E1',
                        fontSize: '12px',
                      }}
                      formatter={(value: number, name: string, item: any) => {
                        const ordersCount = item?.payload?.orders ?? 0;
                        const salesAmt = item?.payload?.sales ?? 0;
                        if (name === 'sales') {
                          return [`${formatCurrency(value)} (${ordersCount} ped.)`, 'Receita'];
                        }
                        return [`${value} pedido(s) (${formatCurrency(salesAmt)})`, 'Volume'];
                      }}
                      labelFormatter={(label) =>
                        showingHourly ? `Horário: ${label}` : `Dia: ${label}`
                      }
                    />
                    <Bar dataKey={trendMetric} radius={[6, 6, 0, 0]} maxBarSize={36}>
                      {activeTemporalSeries.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={
                            entry.isPeak
                              ? '#D97706'
                              : trendMetric === 'sales'
                                ? '#2563EB'
                                : '#0F766E'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Sales Channels & Delivery Mix (flat rows, no nested cards) */}
        <Card className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs xl:col-span-5">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
              Canais de Venda
            </CardTitle>
            <p className="text-xs text-slate-600 mt-0.5">
              Participação na receita, volume de pedidos e ticket médio
            </p>
          </CardHeader>

          <CardContent className="p-0 pt-1">
            {channels.length === 0 ? (
              <div className="h-52 flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-600">
                Sem vendas por canal neste período.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {channels.map((ch) => (
                  <div key={ch.label} className="py-3 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ch.color }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-slate-900 truncate">
                          {ch.label}
                        </span>
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(ch.total)} ({ch.sharePct}%)
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(ch.sharePct, 4)}%`,
                          backgroundColor: ch.color,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>{ch.count} pedido(s)</span>
                      <span>Ticket médio: {formatCurrency(ch.avgTicket)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Top 5 Products (7 cols) + Payment Methods (5 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* 3. Top 5 Products */}
        <Card className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs xl:col-span-7">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
              Top 5 Produtos Mais Vendidos
            </CardTitle>
            <p className="text-xs text-slate-600 mt-0.5">
              Itens líderes em faturamento e saída no período
            </p>
          </CardHeader>

          <CardContent className="p-0 pt-1">
            {topItems.length === 0 ? (
              <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-600">
                Sem itens faturados neste período.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {topItems.map((item) => (
                  <div
                    key={`${item.rank}-${item.name}`}
                    className="py-2.5 first:pt-0 last:pb-0 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-800 font-bold text-[11px] shrink-0 tabular-nums">
                          {item.rank}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(item.amount)}
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${item.widthPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span className="truncate">{item.group}</span>
                      <span>{item.qty} un. vendida(s)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. Payment Methods (flat rows, no nested cards) */}
        <Card className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs xl:col-span-5">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
              Meios de Pagamento
            </CardTitle>
            <p className="text-xs text-slate-600 mt-0.5">
              Distribuição financeira recebida nas vendas concluídas
            </p>
          </CardHeader>

          <CardContent className="p-0 pt-1">
            {payments.length === 0 ? (
              <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-600 text-center px-3">
                Sem pagamentos liquidados neste período.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.map((pm) => (
                  <div
                    key={pm.method}
                    className="py-3 first:pt-0 last:pb-0 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-slate-900 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: pm.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{pm.method}</span>
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(pm.total)} ({pm.sharePct}%)
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(pm.sharePct, 4)}%`,
                          backgroundColor: pm.color,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>{pm.count} pedido(s)</span>
                      <span>{pm.sharePct}% do total</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default AnalyticsCharts;
