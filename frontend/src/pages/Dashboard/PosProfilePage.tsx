import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useBranchContext } from '../../context/BranchContext';
import {
  SlidersHorizontal,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Printer,
  CreditCard,
  Check,
} from 'lucide-react';
import { Button, Input, Spinner, StateMessage, showToast } from '@ury/ui';
import { Switch } from '../../components/ui/switch';
import { call, parseFrappeError } from '@ury/core';
import {
  BackupStatusBanner,
  BackupStatusData,
} from '../../components/common/BackupStatusBanner';

interface ProfileSummary {
  name: string;
  branch: string;
  disabled: boolean;
}

interface PaymentMethodRow {
  mode_of_payment: string;
  label: string;
  default: boolean;
}

interface PosRulesProfile {
  name: string;
  branch: string;
  company: string;
  disabled: boolean;
  enable_discount: boolean;
  require_daily_close: boolean;
  reset_order_number_daily: boolean;
  kitchen_warning_minutes: number;
  enable_kot_reprint: boolean;
  print_format: string;
  qz_print: boolean;
  qz_host: string;
  payments: PaymentMethodRow[];
}

interface PaymentOption {
  value: string;
  label: string;
}

interface PosRulesResponse {
  profiles: ProfileSummary[];
  profile: PosRulesProfile | null;
  available_payment_modes: PaymentOption[];
  quick_payment_presets: string[];
  available_print_formats: string[];
  backup: BackupStatusData;
}

interface RulesFormState {
  enable_discount: boolean;
  require_daily_close: boolean;
  reset_order_number_daily: boolean;
  kitchen_warning_minutes: string;
  enable_kot_reprint: boolean;
  print_format: string;
  qz_print: boolean;
  qz_host: string;
  payments: PaymentMethodRow[];
}

const KITCHEN_TIME_PRESETS = [10, 15, 20, 25];

function toFormState(profile: PosRulesProfile): RulesFormState {
  return {
    enable_discount: !!profile.enable_discount,
    require_daily_close: !!profile.require_daily_close,
    reset_order_number_daily: !!profile.reset_order_number_daily,
    kitchen_warning_minutes: String(profile.kitchen_warning_minutes || 15),
    enable_kot_reprint: !!profile.enable_kot_reprint,
    print_format: profile.print_format || '',
    qz_print: !!profile.qz_print,
    qz_host: profile.qz_host || '',
    payments: (profile.payments || []).map((p) => ({ ...p })),
  };
}

function serializeForm(state: RulesFormState): string {
  return JSON.stringify({
    enable_discount: state.enable_discount,
    require_daily_close: state.require_daily_close,
    reset_order_number_daily: state.reset_order_number_daily,
    kitchen_warning_minutes: parseInt(state.kitchen_warning_minutes || '15', 10) || 15,
    enable_kot_reprint: state.enable_kot_reprint,
    print_format: state.print_format.trim(),
    qz_print: state.qz_print,
    qz_host: state.qz_host.trim(),
    payments: state.payments.map((p) => ({
      mode: p.mode_of_payment.trim().toLowerCase(),
      default: !!p.default,
    })),
  });
}

export const PosProfilePage: React.FC = () => {
  const { activeBranchId } = useBranchContext();

  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [selectedProfileName, setSelectedProfileName] = useState<string>('');
  const [profile, setProfile] = useState<PosRulesProfile | null>(null);
  const [availableModes, setAvailableModes] = useState<PaymentOption[]>([]);
  const [quickPresets, setQuickPresets] = useState<string[]>([
    'PIX',
    'Dinheiro',
    'Cartão de Crédito',
    'Cartão de Débito',
  ]);
  const [printFormats, setPrintFormats] = useState<string[]>([]);
  const [backup, setBackup] = useState<BackupStatusData | null>(null);

  const [form, setForm] = useState<RulesFormState | null>(null);
  const [initialForm, setInitialForm] = useState<RulesFormState | null>(null);
  const [customPaymentName, setCustomPaymentName] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshingBackup, setRefreshingBackup] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadRules = useCallback(
    async (targetProfileName?: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await call<any>('ury.ury.api.store_settings.get_pos_rules', {
          branch: activeBranchId !== 'all' ? activeBranchId : undefined,
          profile_name: targetProfileName || undefined,
        });
        const payload: PosRulesResponse = res?.message ?? res;
        setProfiles(payload.profiles || []);
        setAvailableModes(payload.available_payment_modes || []);
        if (payload.quick_payment_presets?.length) {
          setQuickPresets(payload.quick_payment_presets);
        }
        setPrintFormats(payload.available_print_formats || []);
        setBackup(payload.backup || null);

        if (payload.profile) {
          setProfile(payload.profile);
          setSelectedProfileName(payload.profile.name);
          const mapped = toFormState(payload.profile);
          setForm(mapped);
          setInitialForm(mapped);
        } else {
          setProfile(null);
          setForm(null);
          setInitialForm(null);
        }
      } catch (err) {
        setLoadError(
          parseFrappeError(err, 'Não foi possível carregar as regras do caixa.')
        );
      } finally {
        setLoading(false);
      }
    },
    [activeBranchId]
  );

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleRefreshBackup = async () => {
    setRefreshingBackup(true);
    try {
      const res = await call<any>('ury.ury.api.store_settings.get_backup_status');
      const payload: BackupStatusData = res?.message ?? res;
      setBackup(payload);
      showToast.success('Status de backup atualizado');
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Não foi possível atualizar o status do backup.')
      );
    } finally {
      setRefreshingBackup(false);
    }
  };

  const isDirty = useMemo(() => {
    if (!form || !initialForm) return false;
    return serializeForm(form) !== serializeForm(initialForm);
  }, [form, initialForm]);

  const resolveModeEntry = useCallback(
    (nameOrLabel: string): PaymentMethodRow => {
      const cleaned = nameOrLabel.trim();
      const match = availableModes.find(
        (m) =>
          m.value.toLowerCase() === cleaned.toLowerCase() ||
          m.label.toLowerCase() === cleaned.toLowerCase()
      );
      if (match) {
        return {
          mode_of_payment: match.value,
          label: match.label,
          default: false,
        };
      }
      return {
        mode_of_payment: cleaned,
        label: cleaned,
        default: false,
      };
    },
    [availableModes]
  );

  const hasPaymentMode = useCallback(
    (candidate: string): boolean => {
      if (!form) return false;
      const target = candidate.trim().toLowerCase();
      return form.payments.some(
        (p) =>
          p.mode_of_payment.toLowerCase() === target ||
          p.label.toLowerCase() === target
      );
    },
    [form]
  );

  const handleAddPaymentMode = (rawName: string) => {
    const cleaned = rawName.trim();
    if (!cleaned || !form) return;

    if (hasPaymentMode(cleaned)) {
      showToast.warning('Esta forma de pagamento já está habilitada no caixa.');
      return;
    }

    const nextRow = resolveModeEntry(cleaned);
    setForm((prev) => {
      if (!prev) return prev;
      const isFirst = prev.payments.length === 0;
      return {
        ...prev,
        payments: [
          ...prev.payments,
          { ...nextRow, default: isFirst ? true : false },
        ],
      };
    });
    setCustomPaymentName('');
  };

  const handleSetDefaultPayment = (index: number) => {
    setForm((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        payments: prev.payments.map((row, idx) => ({
          ...row,
          default: idx === index,
        })),
      };
    });
  };

  const handleRemovePayment = (index: number) => {
    setForm((prev) => {
      if (!prev) return prev;
      if (prev.payments.length <= 1) {
        showToast.warning('Mantenha pelo menos uma forma de pagamento ativa no caixa.');
        return prev;
      }
      const next = prev.payments.filter((_, idx) => idx !== index);
      if (!next.some((p) => p.default) && next.length > 0) {
        next[0] = { ...next[0], default: true };
      }
      return { ...prev, payments: next };
    });
  };

  const handleReset = () => {
    if (initialForm) {
      setForm({
        ...initialForm,
        payments: initialForm.payments.map((p) => ({ ...p })),
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !form) return;

    const warningMinutes = parseInt(form.kitchen_warning_minutes, 10);
    if (!Number.isFinite(warningMinutes) || warningMinutes < 1 || warningMinutes > 180) {
      showToast.error('Informe um tempo de alerta da cozinha entre 1 e 180 minutos.');
      return;
    }

    if (form.payments.length === 0) {
      showToast.error('Adicione pelo menos uma forma de pagamento.');
      return;
    }

    setSaving(true);
    try {
      const res = await call<any>('ury.ury.api.store_settings.save_pos_rules', {
        profile_name: profile.name,
        enable_discount: form.enable_discount ? 1 : 0,
        require_daily_close: form.require_daily_close ? 1 : 0,
        reset_order_number_daily: form.reset_order_number_daily ? 1 : 0,
        kitchen_warning_minutes: warningMinutes,
        enable_kot_reprint: form.enable_kot_reprint ? 1 : 0,
        print_format: form.print_format.trim(),
        qz_print: form.qz_print ? 1 : 0,
        qz_host: form.qz_host.trim(),
        payments: form.payments.map((p) => ({
          mode_of_payment: p.mode_of_payment,
          default: p.default ? 1 : 0,
        })),
      });
      const payload: PosRulesResponse = res?.message ?? res;
      setAvailableModes(payload.available_payment_modes || []);
      if (payload.backup) setBackup(payload.backup);
      if (payload.profile) {
        setProfile(payload.profile);
        const mapped = toFormState(payload.profile);
        setForm(mapped);
        setInitialForm(mapped);
      }
      showToast.success('Regras do caixa salvas com sucesso');
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Não foi possível salvar as regras do caixa.')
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
        <Spinner message="Carregando regras do caixa..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <StateMessage
        variant="error"
        title="Falha ao carregar as regras do caixa"
        description={loadError}
        actionLabel="Tentar novamente"
        onAction={() => loadRules(selectedProfileName || undefined)}
        className="rounded-xl border border-slate-200 bg-white"
      />
    );
  }

  if (!profile || !form) {
    return (
      <StateMessage
        variant="empty"
        title="Nenhum caixa configurado"
        description="Não encontramos um perfil de caixa ativo para esta unidade."
        actionLabel="Recarregar"
        onAction={() => loadRules()}
        className="rounded-xl border border-slate-200 bg-white"
      />
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Regras do Caixa</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Comportamento do PDV, tempo limite da cozinha, meios de pagamento e impressão.
            </p>
          </div>
        </div>
      </div>

      {/* Multi-profile selector only if > 1 POS Profile exists */}
      {profiles.length > 1 && (
        <div
          role="group"
          aria-label="Selecionar terminal de caixa"
          className="flex flex-wrap items-center gap-2"
        >
          {profiles.map((p) => {
            const active = p.name === selectedProfileName;
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={active}
                onClick={() => loadRules(p.name)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white shadow-xs divide-y divide-slate-200"
      >
        {/* Section 1: Operational Rules */}
        <section className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Funcionamento Diário e Cozinha
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Defina o que o operador pode fazer no caixa e quando uma comanda entra em alerta de atraso.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border-y border-slate-100">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="rule-enable-discount"
                  className="text-sm font-medium text-slate-900 cursor-pointer"
                >
                  Habilitar Descontos no Pagamento
                </label>
                <p className="text-xs text-slate-600 mt-0.5">
                  Permite conceder desconto em R$ ou % ao cobrar um pedido no caixa.
                </p>
              </div>
              <Switch
                id="rule-enable-discount"
                checked={form.enable_discount}
                onCheckedChange={(checked) =>
                  setForm((prev) =>
                    prev ? { ...prev, enable_discount: checked } : prev
                  )
                }
              />
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="rule-daily-close"
                  className="text-sm font-medium text-slate-900 cursor-pointer"
                >
                  Exigir Fechamento Diário de Caixa
                </label>
                <p className="text-xs text-slate-600 mt-0.5">
                  Solicita encerrar o turno de dia anterior antes de iniciar um novo expediente.
                </p>
              </div>
              <Switch
                id="rule-daily-close"
                checked={form.require_daily_close}
                onCheckedChange={(checked) =>
                  setForm((prev) =>
                    prev ? { ...prev, require_daily_close: checked } : prev
                  )
                }
              />
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="rule-reset-daily"
                  className="text-sm font-medium text-slate-900 cursor-pointer"
                >
                  Reiniciar Nº do Pedido Diariamente
                </label>
                <p className="text-xs text-slate-600 mt-0.5">
                  Recomeça a senha/comanda do dia em #1 a cada abertura diária.
                </p>
              </div>
              <Switch
                id="rule-reset-daily"
                checked={form.reset_order_number_daily}
                onCheckedChange={(checked) =>
                  setForm((prev) =>
                    prev ? { ...prev, reset_order_number_daily: checked } : prev
                  )
                }
              />
            </div>
          </div>

          <div className="max-w-sm space-y-2 pt-1">
            <label
              htmlFor="rule-kitchen-warning"
              className="block text-sm font-medium text-slate-800"
            >
              Tempo de Alerta da Cozinha (minutos)
            </label>
            <div className="flex items-center gap-3">
              <Input
                id="rule-kitchen-warning"
                type="number"
                min={1}
                max={180}
                value={form.kitchen_warning_minutes}
                onChange={(e) =>
                  setForm((prev) =>
                    prev
                      ? { ...prev, kitchen_warning_minutes: e.target.value }
                      : prev
                  )
                }
                className="w-28 rounded-lg tabular-nums"
              />
              <div
                role="group"
                aria-label="Atalhos de tempo da cozinha"
                className="flex flex-wrap items-center gap-1.5"
              >
                {KITCHEN_TIME_PRESETS.map((mins) => {
                  const isSelected =
                    parseInt(form.kitchen_warning_minutes, 10) === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setForm((prev) =>
                          prev
                            ? { ...prev, kitchen_warning_minutes: String(mins) }
                            : prev
                        )
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors ${
                        isSelected
                          ? 'bg-primary text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {mins} min
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Acima desse tempo, o pedido fica destacado como atrasado no KDS e nos alertas do painel.
            </p>
          </div>
        </section>

        {/* Section 2: Accepted Payment Methods */}
        <section className="p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <CreditCard className="w-4 h-4 text-slate-700 mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Formas de Pagamento Aceitas
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Escolha quais meios aparecem na cobrança do PDV e qual vem selecionado por padrão.
              </p>
            </div>
          </div>

          {/* Quick-add presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">
              Atalhos rápidos:
            </span>
            {quickPresets.map((preset) => {
              const alreadyAdded = hasPaymentMode(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={alreadyAdded}
                  onClick={() => handleAddPaymentMode(preset)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    alreadyAdded
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  {alreadyAdded ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Plus className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{preset}</span>
                </button>
              );
            })}
          </div>

          {/* Active Payment Rows */}
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {form.payments.map((row, idx) => (
              <div
                key={`${row.mode_of_payment}-${idx}`}
                className="px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="text-sm font-medium text-slate-900">
                    {row.label || row.mode_of_payment}
                  </span>
                  {row.label &&
                    row.label.toLowerCase() !==
                      row.mode_of_payment.toLowerCase() && (
                      <span className="ml-2 text-xs text-slate-600">
                        ({row.mode_of_payment})
                      </span>
                    )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-pressed={row.default}
                    onClick={() => handleSetDefaultPayment(idx)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      row.default
                        ? 'bg-primary text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {row.default ? 'Padrão no caixa' : 'Definir padrão'}
                  </button>

                  <button
                    type="button"
                    aria-label={`Remover ${row.label || row.mode_of_payment}`}
                    onClick={() => handleRemovePayment(idx)}
                    className="p-1.5 rounded-md text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add Custom Mode */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-2.5 max-w-md">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="custom-payment-input"
                className="block text-xs font-medium text-slate-700"
              >
                Outra forma de pagamento
              </label>
              <Input
                id="custom-payment-input"
                value={customPaymentName}
                onChange={(e) => setCustomPaymentName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPaymentMode(customPaymentName);
                  }
                }}
                placeholder="Ex: Vale-Refeição"
                className="rounded-lg"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={!customPaymentName.trim()}
              onClick={() => handleAddPaymentMode(customPaymentName)}
              className="border-slate-200 text-slate-800 shrink-0"
            >
              <Plus className="w-4 h-4 mr-1" aria-hidden="true" />
              <span>Incluir</span>
            </Button>
          </div>
        </section>

        {/* Section 3: Printing */}
        <section className="p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <Printer className="w-4 h-4 text-slate-700 mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Impressão de Cupons e Comandas
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Configure reimpressão e conexão direta com impressora térmica USB/Rede (QZ Tray).
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border-y border-slate-100">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="rule-kot-reprint"
                  className="text-sm font-medium text-slate-900 cursor-pointer"
                >
                  Permitir Reimpressão de Comanda
                </label>
                <p className="text-xs text-slate-600 mt-0.5">
                  Libera reimprimir a via da cozinha/entrega em pedidos já lançados.
                </p>
              </div>
              <Switch
                id="rule-kot-reprint"
                checked={form.enable_kot_reprint}
                onCheckedChange={(checked) =>
                  setForm((prev) =>
                    prev ? { ...prev, enable_kot_reprint: checked } : prev
                  )
                }
              />
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="rule-qz-print"
                  className="text-sm font-medium text-slate-900 cursor-pointer"
                >
                  Impressão Térmica Direta (QZ Tray)
                </label>
                <p className="text-xs text-slate-600 mt-0.5">
                  Quando desativado, utiliza a janela de impressão rápida do navegador.
                </p>
              </div>
              <Switch
                id="rule-qz-print"
                checked={form.qz_print}
                onCheckedChange={(checked) =>
                  setForm((prev) =>
                    prev ? { ...prev, qz_print: checked } : prev
                  )
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="rule-print-format"
                className="block text-sm font-medium text-slate-800"
              >
                Modelo de Cupom
              </label>
              <select
                id="rule-print-format"
                value={form.print_format}
                onChange={(e) =>
                  setForm((prev) =>
                    prev ? { ...prev, print_format: e.target.value } : prev
                  )
                }
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Cupom Térmico 80mm (Padrão Delivery)</option>
                {printFormats.map((pf) => {
                  const friendlyLabels: Record<string, string> = {
                    'Cupom Térmico 80mm': 'Cupom Térmico 80mm — Sacola / Motoboy (Recomendado)',
                    'Cupom Térmico 58mm': 'Cupom Térmico 58mm — Bobina Estreita',
                    'POS Invoice': 'Fatura A4 Padrão (ERP)',
                    'Merged POS Invoice Format': 'Fatura Agrupada A4',
                    'Return POS Invoice': 'Comprovante de Devolução',
                  };
                  return (
                    <option key={pf} value={pf}>
                      {friendlyLabels[pf] || pf}
                    </option>
                  );
                })}
              </select>
            </div>

            {form.qz_print && (
              <div className="space-y-1.5">
                <label
                  htmlFor="rule-qz-host"
                  className="block text-sm font-medium text-slate-800"
                >
                  Endereço do QZ Tray (Host)
                </label>
                <Input
                  id="rule-qz-host"
                  value={form.qz_host}
                  onChange={(e) =>
                    setForm((prev) =>
                      prev ? { ...prev, qz_host: e.target.value } : prev
                    )
                  }
                  placeholder="localhost"
                  className="rounded-lg font-mono text-xs"
                />
              </div>
            )}
          </div>
        </section>

        {/* Action Footer */}
        <div className="px-6 py-4 bg-slate-50/70 rounded-b-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            {isDirty
              ? 'Há alterações pendentes para salvar nas regras do caixa.'
              : 'As regras do caixa estão sincronizadas com o PDV.'}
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
              <span>{saving ? 'Salvando...' : 'Salvar Regras'}</span>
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

export default PosProfilePage;
