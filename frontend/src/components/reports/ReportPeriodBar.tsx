import React from 'react';
import { endOfDay, startOfDay, startOfMonth, subDays } from 'date-fns';
import { RefreshCw } from 'lucide-react';
import { Button, cn } from '@ury/ui';
import { DateRangeFilter, type DateRangeValue } from './DateRangeFilter';
import { toApiDate } from '../../lib/reportDate';

export type ReportPresetId = 'today' | 'yesterday' | '7d' | 'month' | '30d';

const PRESETS: Array<{ id: ReportPresetId; label: string; getRange: () => DateRangeValue }> = [
  {
    id: 'today',
    label: 'Hoje',
    getRange: () => ({ from: startOfDay(new Date()), to: endOfDay(new Date()) }),
  },
  {
    id: 'yesterday',
    label: 'Ontem',
    getRange: () => {
      const yest = subDays(new Date(), 1);
      return { from: startOfDay(yest), to: endOfDay(yest) };
    },
  },
  {
    id: '7d',
    label: '7 dias',
    getRange: () => ({ from: startOfDay(subDays(new Date(), 6)), to: endOfDay(new Date()) }),
  },
  {
    id: '30d',
    label: '30 dias',
    getRange: () => ({ from: startOfDay(subDays(new Date(), 29)), to: endOfDay(new Date()) }),
  },
  {
    id: 'month',
    label: 'Este mês',
    getRange: () => ({ from: startOfMonth(new Date()), to: endOfDay(new Date()) }),
  },
];

export function createDefaultReportRange(): DateRangeValue {
  return {
    from: startOfDay(subDays(new Date(), 29)),
    to: endOfDay(new Date()),
  };
}

function resolveActivePreset(range: DateRangeValue): ReportPresetId | null {
  const fromStr = toApiDate(range.from);
  const toStr = toApiDate(range.to);
  for (const preset of PRESETS) {
    const candidate = preset.getRange();
    if (toApiDate(candidate.from) === fromStr && toApiDate(candidate.to) === toStr) {
      return preset.id;
    }
  }
  return null;
}

interface ReportPeriodBarProps {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const ReportPeriodBar: React.FC<ReportPeriodBarProps> = ({
  value,
  onChange,
  onRefresh,
  isLoading = false,
}) => {
  const activePreset = resolveActivePreset(value);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Atalhos de período"
        className="inline-flex flex-wrap items-center rounded-lg border border-slate-200 bg-slate-100/80 p-1 gap-0.5"
      >
        {PRESETS.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(preset.getRange())}
              className={cn(
                'px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors min-h-8',
                isActive
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <DateRangeFilter value={value} onChange={onChange} />

      {onRefresh && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Atualizar relatório"
          className="h-9 border-slate-200 text-slate-700 hover:text-slate-900"
        >
          <RefreshCw
            className={cn('w-4 h-4', isLoading && 'motion-safe:animate-spin')}
            aria-hidden="true"
          />
          <span className="hidden sm:inline ml-1.5">Atualizar</span>
        </Button>
      )}
    </div>
  );
};
