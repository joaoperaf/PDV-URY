import React from 'react';
import { HardDriveDownload, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { Button } from '@ury/ui';

export interface BackupStatusData {
  configured: boolean;
  has_backup: boolean;
  backup_count: number;
  latest_folder: string | null;
  latest_timestamp: string | null;
  latest_display: string;
  latest_size_bytes: number;
  latest_size_human: string;
  destination_path: string;
  schedule_hint: string;
}

interface BackupStatusBannerProps {
  backup: BackupStatusData | null;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export const BackupStatusBanner: React.FC<BackupStatusBannerProps> = ({
  backup,
  onRefresh,
  refreshing = false,
}) => {
  if (!backup) return null;

  const isHealthy = backup.has_backup;

  return (
    <section
      aria-label="Status de backup do banco de dados"
      className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isHealthy
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            <HardDriveDownload className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Proteção Automática do Banco de Dados
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                  isHealthy
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {isHealthy ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{isHealthy ? 'Ativo' : 'Aguardando'}</span>
              </span>
            </div>

            <p className="text-xs text-slate-600 tabular-nums">
              {isHealthy ? (
                <>
                  Último backup salvo em{' '}
                  <strong className="font-semibold text-slate-900">
                    {backup.latest_display}
                  </strong>{' '}
                  ({backup.latest_size_human} &bull; {backup.backup_count}{' '}
                  {backup.backup_count === 1 ? 'cópia retida' : 'cópias retidas'})
                </>
              ) : (
                backup.latest_display
              )}
            </p>

            <p className="text-xs text-slate-600">
              Pasta segura:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800 font-mono text-[11px]">
                {backup.destination_path}
              </code>{' '}
              &bull; {backup.schedule_hint}
            </p>
          </div>
        </div>

        {onRefresh && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={refreshing}
            className="shrink-0 text-slate-700 border-slate-200 hover:bg-slate-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 mr-1.5 ${refreshing ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Verificar agora</span>
          </Button>
        )}
      </div>
    </section>
  );
};

export default BackupStatusBanner;
