import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useBranchContext } from '../../context/BranchContext';
import { Save, RotateCcw, ExternalLink, Store } from 'lucide-react';
import { Button, Input, Spinner, StateMessage, showToast } from '@ury/ui';
import { call, parseFrappeError } from '@ury/core';
import {
  BackupStatusBanner,
  BackupStatusData,
} from '../../components/common/BackupStatusBanner';

interface BranchSummary {
  branch_id: string;
  store_name: string;
  whatsapp_phone: string;
  default_delivery_fee: number;
  store_address: string;
}

interface StoreDetails {
  branch_id: string;
  restaurant_id: string;
  company: string;
  store_name: string;
  whatsapp_phone: string;
  contact_phone: string;
  default_delivery_fee: number;
  store_address: string;
  tax_id: string;
  active_menu: string;
}

interface StoreSettingsResponse {
  branches: BranchSummary[];
  store: StoreDetails | null;
  backup: BackupStatusData;
}

interface StoreFormState {
  store_name: string;
  whatsapp_phone: string;
  contact_phone: string;
  default_delivery_fee: string;
  store_address: string;
  tax_id: string;
}

const DELIVERY_FEE_PRESETS = [
  { label: 'Grátis', value: '0,00' },
  { label: 'R$ 5,00', value: '5,00' },
  { label: 'R$ 7,00', value: '7,00' },
  { label: 'R$ 10,00', value: '10,00' },
];

function formatFeeInput(val: number | undefined | null): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num) || num <= 0) return '0,00';
  return num.toFixed(2).replace('.', ',');
}

function parseFeeValue(raw: string): number {
  const normalized = String(raw || '0')
    .replace(/[^\d.,-]/g, '')
    .replace(',', '.');
  const parsed = parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100) / 100;
}

function toFormState(store: StoreDetails): StoreFormState {
  return {
    store_name: store.store_name || '',
    whatsapp_phone: store.whatsapp_phone || '',
    contact_phone: store.contact_phone || '',
    default_delivery_fee: formatFeeInput(store.default_delivery_fee),
    store_address: store.store_address || '',
    tax_id: store.tax_id || '',
  };
}

export const BranchPage: React.FC = () => {
  const { activeBranchId } = useBranchContext();

  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [store, setStore] = useState<StoreDetails | null>(null);
  const [backup, setBackup] = useState<BackupStatusData | null>(null);

  const [form, setForm] = useState<StoreFormState>({
    store_name: '',
    whatsapp_phone: '',
    contact_phone: '',
    default_delivery_fee: '0,00',
    store_address: '',
    tax_id: '',
  });
  const [initialForm, setInitialForm] = useState<StoreFormState | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshingBackup, setRefreshingBackup] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadStoreSettings = useCallback(
    async (targetBranch?: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const branchParam =
          targetBranch ||
          (activeBranchId && activeBranchId !== 'all' ? activeBranchId : undefined);
        const res = await call<any>('ury.ury.api.store_settings.get_store_settings', {
          branch: branchParam,
        });
        const payload: StoreSettingsResponse = res?.message ?? res;
        setBranches(payload.branches || []);
        setBackup(payload.backup || null);

        if (payload.store) {
          setStore(payload.store);
          setSelectedBranchId(payload.store.branch_id);
          const mapped = toFormState(payload.store);
          setForm(mapped);
          setInitialForm(mapped);
        } else {
          setStore(null);
          setInitialForm(null);
        }
      } catch (err) {
        setLoadError(
          parseFrappeError(err, 'Não foi possível carregar os dados da loja.')
        );
      } finally {
        setLoading(false);
      }
    },
    [activeBranchId]
  );

  useEffect(() => {
    loadStoreSettings();
  }, [loadStoreSettings]);

  const handleRefreshBackup = async () => {
    setRefreshingBackup(true);
    try {
      const res = await call<any>('ury.ury.api.store_settings.get_backup_status');
      const payload: BackupStatusData = res?.message ?? res;
      setBackup(payload);
      showToast.success('Status de backup atualizado');
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Não foi possível verificar o último backup.')
      );
    } finally {
      setRefreshingBackup(false);
    }
  };

  const isDirty = useMemo(() => {
    if (!initialForm) return false;
    return (
      form.store_name.trim() !== initialForm.store_name.trim() ||
      form.whatsapp_phone.trim() !== initialForm.whatsapp_phone.trim() ||
      form.contact_phone.trim() !== initialForm.contact_phone.trim() ||
      parseFeeValue(form.default_delivery_fee) !==
        parseFeeValue(initialForm.default_delivery_fee) ||
      form.store_address.trim() !== initialForm.store_address.trim() ||
      form.tax_id.trim() !== initialForm.tax_id.trim()
    );
  }, [form, initialForm]);

  const handleReset = () => {
    if (initialForm) {
      setForm(initialForm);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;

    if (!form.store_name.trim()) {
      showToast.error('Informe o nome da loja.');
      return;
    }

    setSaving(true);
    try {
      const feeNumber = parseFeeValue(form.default_delivery_fee);
      const res = await call<any>('ury.ury.api.store_settings.save_store_settings', {
        branch_id: store.branch_id,
        store_name: form.store_name.trim(),
        whatsapp_phone: form.whatsapp_phone.trim(),
        contact_phone: form.contact_phone.trim(),
        default_delivery_fee: feeNumber,
        store_address: form.store_address.trim(),
        tax_id: form.tax_id.trim(),
      });
      const payload: StoreSettingsResponse = res?.message ?? res;
      setBranches(payload.branches || []);
      if (payload.backup) setBackup(payload.backup);
      if (payload.store) {
        setStore(payload.store);
        const mapped = toFormState(payload.store);
        setForm(mapped);
        setInitialForm(mapped);
      }
      showToast.success('Dados da loja salvos e sincronizados com o Cardápio Digital');
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Não foi possível salvar os dados da loja.')
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="py-20 flex items-center justify-center rounded-xl border border-slate-200 bg-white"
      >
        <Spinner message="Carregando dados da loja..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <StateMessage
        variant="error"
        title="Falha ao carregar os dados da loja"
        description={loadError}
        actionLabel="Tentar novamente"
        onAction={() => loadStoreSettings(selectedBranchId || undefined)}
        className="rounded-xl border border-slate-200 bg-white"
      />
    );
  }

  if (!store) {
    return (
      <StateMessage
        variant="empty"
        title="Nenhuma unidade cadastrada"
        description="Não encontramos uma unidade configurada para exibir os dados da loja."
        actionLabel="Recarregar"
        onAction={() => loadStoreSettings()}
        className="rounded-xl border border-slate-200 bg-white"
      />
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Dados da Loja</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Informações usadas no atendimento, cupons de entrega e Cardápio Digital do WhatsApp.
            </p>
          </div>
        </div>

        <a
          href="/menu"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-primary px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors shrink-0 self-start sm:self-auto"
        >
          <span>Abrir Cardápio Digital</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Multi-branch selector only when more than 1 unit exists */}
      {branches.length > 1 && (
        <div
          role="group"
          aria-label="Selecionar unidade"
          className="flex flex-wrap items-center gap-2"
        >
          {branches.map((b) => {
            const active = b.branch_id === selectedBranchId;
            return (
              <button
                key={b.branch_id}
                type="button"
                aria-pressed={active}
                onClick={() => loadStoreSettings(b.branch_id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {b.store_name}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Clean Form */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white shadow-xs divide-y divide-slate-200"
      >
        {/* Section 1: Store Identity & Contacts */}
        <section className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Identificação e Contato
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Como sua hamburgueria aparece para os clientes e qual número recebe os pedidos online.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="store-name"
                className="block text-sm font-medium text-slate-800"
              >
                Nome da Loja <span className="text-red-600">*</span>
              </label>
              <Input
                id="store-name"
                required
                value={form.store_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, store_name: e.target.value }))
                }
                placeholder="Ex: Péricles Burger"
                className="rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="store-tax-id"
                className="block text-sm font-medium text-slate-800"
              >
                CNPJ ou CPF <span className="text-xs font-normal text-slate-600">(opcional)</span>
              </label>
              <Input
                id="store-tax-id"
                value={form.tax_id}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, tax_id: e.target.value }))
                }
                placeholder="00.000.000/0001-00"
                className="rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="store-whatsapp"
                className="block text-sm font-medium text-slate-800"
              >
                WhatsApp Oficial de Pedidos
              </label>
              <Input
                id="store-whatsapp"
                type="tel"
                value={form.whatsapp_phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, whatsapp_phone: e.target.value }))
                }
                placeholder="Ex: (11) 99999-9999"
                aria-describedby="store-whatsapp-hint"
                className="rounded-lg tabular-nums"
              />
              <p id="store-whatsapp-hint" className="text-xs text-slate-600">
                Recebe os pedidos enviados pelo Cardápio Digital (<code className="font-mono text-[11px]">/menu</code>).
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="store-phone"
                className="block text-sm font-medium text-slate-800"
              >
                Telefone Secundário / Fixo{' '}
                <span className="text-xs font-normal text-slate-600">(opcional)</span>
              </label>
              <Input
                id="store-phone"
                type="tel"
                value={form.contact_phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, contact_phone: e.target.value }))
                }
                placeholder="Ex: (11) 3333-4444"
                className="rounded-lg tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Delivery & Store Address */}
        <section className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Entrega e Endereço para Retirada
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Valor sugerido automaticamente nos pedidos de entrega no Caixa e no Cardápio Digital.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label
                htmlFor="store-delivery-fee"
                className="block text-sm font-medium text-slate-800"
              >
                Taxa de Entrega Padrão (R$)
              </label>
              <Input
                id="store-delivery-fee"
                inputMode="decimal"
                value={form.default_delivery_fee}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    default_delivery_fee: e.target.value,
                  }))
                }
                placeholder="0,00"
                className="rounded-lg tabular-nums"
              />
              <div
                role="group"
                aria-label="Atalhos de taxa de entrega"
                className="flex flex-wrap items-center gap-1.5 pt-0.5"
              >
                {DELIVERY_FEE_PRESETS.map((preset) => {
                  const isSelected =
                    parseFeeValue(form.default_delivery_fee) ===
                    parseFeeValue(preset.value);
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          default_delivery_fee: preset.value,
                        }))
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors ${
                        isSelected
                          ? 'bg-primary text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="store-address"
                className="block text-sm font-medium text-slate-800"
              >
                Endereço Completo da Loja
              </label>
              <textarea
                id="store-address"
                rows={3}
                value={form.store_address}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, store_address: e.target.value }))
                }
                placeholder="Rua, número, bairro e ponto de referência para retirada no balcão"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
              />
            </div>
          </div>
        </section>

        {/* Action Footer */}
        <div className="px-6 py-4 bg-slate-50/70 rounded-b-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            {isDirty
              ? 'Há alterações pendentes para salvar.'
              : 'Todas as informações da loja estão salvas.'}
          </p>

          <div className="flex items-center justify-end gap-2.5">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                disabled={saving}
                className="text-slate-700 border-slate-200"
              >
                <RotateCcw className="w-4 h-4 mr-1.5" aria-hidden="true" />
                <span>Desfazer</span>
              </Button>
            )}
            <Button
              type="submit"
              disabled={saving || !isDirty}
              className="bg-primary hover:bg-primary/90 text-white font-semibold px-5"
            >
              <Save className="w-4 h-4 mr-1.5" aria-hidden="true" />
              <span>{saving ? 'Salvando...' : 'Salvar Alterações'}</span>
            </Button>
          </div>
        </div>
      </form>

      {/* Local Backup Indicator */}
      <BackupStatusBanner
        backup={backup}
        onRefresh={handleRefreshBackup}
        refreshing={refreshingBackup}
      />
    </div>
  );
};

export default BranchPage;
