import type { LucideIcon } from 'lucide-react';
import { Wallet, ReceiptText, BarChart3, Users } from 'lucide-react';

export interface ReportEntry {
  id: string;
  label: string;
  description: string;
  group: string;
  path: string;
  icon: LucideIcon;
}

export const reportsRegistry: ReportEntry[] = [
  {
    id: 'revenue',
    label: 'Faturamento e Fechamentos',
    description: 'Resumo diário e mensal, ticket médio, pagamentos e turnos',
    group: 'Relatórios Gerenciais',
    path: 'revenue',
    icon: Wallet,
  },
  {
    id: 'orders',
    label: 'Pedidos e Cancelamentos',
    description: 'Histórico detalhado de vendas, motivos de perda e reimpressão',
    group: 'Relatórios Gerenciais',
    path: 'orders',
    icon: ReceiptText,
  },
  {
    id: 'products-channels',
    label: 'Produtos, Canais e Horários',
    description: 'Ranking de saída do cardápio, mix de delivery e horários de pico',
    group: 'Relatórios Gerenciais',
    path: 'products-channels',
    icon: BarChart3,
  },
  {
    id: 'customers',
    label: 'Clientes e Fidelidade',
    description: 'Gasto acumulado, recorrência e contato rápido no WhatsApp',
    group: 'Relatórios Gerenciais',
    path: 'customers',
    icon: Users,
  },
];

export function groupReports(reports: ReportEntry[]): Record<string, ReportEntry[]> {
  return reports.reduce<Record<string, ReportEntry[]>>((acc, report) => {
    if (!acc[report.group]) {
      acc[report.group] = [];
    }
    acc[report.group].push(report);
    return acc;
  }, {});
}
