import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useBranchContext } from '../../context/BranchContext';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  KeyRound,
  Link2,
  Store,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  ShieldCheck,
  PlugZap,
} from 'lucide-react';
import { Button, Input, Spinner, StateMessage, showToast, cn } from '@ury/ui';
import { call, parseFrappeError } from '@ury/core';

interface IFoodSettingsData {
  enabled: boolean;
  polling_enabled: boolean;
  api_base_url: string;
  client_id: string;
  merchant_id: string;
  has_client_secret: boolean;
}

interface IFoodSummary {
  pending_orders_count: number;
  ready_orders_count: number;
  failed_orders_count: number;
  imported_orders_count: number;
  pending_items_count: number;
  mapped_items_count: number;
}

interface PendingIFoodItem {
  external_code: string;
  external_name: string;
  unit_price: number;
  orders_count: number;
  order_display_ids: string[];
  suggested_item_code: string;
}

interface IFoodMappingRow {
  name: string;
  external_code: string;
  external_name: string;
  item_code: string;
  item_name: string;
  item_rate: number;
  enabled: boolean;
}

interface RecentIFoodOrderItem {
  external_code: string;
  name: string;
  qty: number;
  unit_price: number;
}

interface RecentIFoodOrder {
  name: string;
  order_id: string;
  display_id: string;
  mapping_status: string;
  external_status: string;
  last_sync_status: string;
  pending_action: string;
  unmapped_codes: string;
  last_sync_error: string;
  created_display: string;
  invoice_name: string;
  total_amount: number;
  items_summary: RecentIFoodOrderItem[];
}

interface MenuItemOption {
  item_code: string;
  item_name: string;
  rate: number;
  in_menu: boolean;
}

interface BranchAggregatorRow {
  row_name: string;
  channel_name: string;
  customer: string;
  price_list: string;
  price_list_label: string;
  mode_of_payment: string;
  mode_of_payment_label: string;
}

interface SelectOption {
  value: string;
  label: string;
}

interface IFoodPanelResponse {
  branch: string;
  settings: IFoodSettingsData;
  summary: IFoodSummary;
  pending_items: PendingIFoodItem[];
  mappings: IFoodMappingRow[];
  recent_orders: RecentIFoodOrder[];
  menu_items: MenuItemOption[];
  aggregators: BranchAggregatorRow[];
  price_lists: SelectOption[];
  payment_modes: SelectOption[];
  channel_presets: string[];
}

type ActiveTab = 'mappings' | 'credentials' | 'channels';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

function formatBRL(val: number | undefined | null): string {
  return currencyFormatter.format(Number(val ?? 0));
}

function getOrderStatusBadge(status: string): { label: string; classes: string } {
  switch (status) {
    case 'Imported':
      return {
        label: 'Importado no PDV',
        classes: 'bg-emerald-50 text-emerald-900 border-emerald-200',
      };
    case 'Pending Mapping':
      return {
        label: 'Aguardando Vínculo',
        classes: 'bg-red-50 text-red-900 border-red-200',
      };
    case 'Ready to Import':
      return {
        label: 'Pronto para Importar',
        classes: 'bg-blue-50 text-blue-900 border-blue-200',
      };
    case 'Cancelled':
      return {
        label: 'Cancelado',
        classes: 'bg-slate-100 text-slate-700 border-slate-200',
      };
    case 'Failed':
      return {
        label: 'Falha ao Importar',
        classes: 'bg-amber-50 text-amber-900 border-amber-200',
      };
    default:
      return {
        label: status || 'Recebido',
        classes: 'bg-slate-100 text-slate-800 border-slate-200',
      };
  }
}

function getExternalStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PLACED: 'Recebido',
    CONFIRMED: 'Confirmado',
    PREPARATION_STARTED: 'Em preparo',
    READY_TO_PICKUP: 'Pronto para retirada',
    DISPATCHED: 'Saiu para entrega',
    COLLECTED: 'Retirado pelo entregador',
    CONCLUDED: 'Concluído',
    CANCELLED: 'Cancelado no iFood',
  };
  return labels[status] || status || 'Aguardando status';
}

export const AggregatorPage: React.FC = () => {
  const { activeBranchId } = useBranchContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [panel, setPanel] = useState<IFoodPanelResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasInitializedTab, setHasInitializedTab] = useState<boolean>(false);

  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (requestedTab === 'mappings' || requestedTab === 'credentials' || requestedTab === 'channels') {
      return requestedTab;
    }
    return 'mappings';
  });

  // Credentials form state
  const [credForm, setCredForm] = useState({
    enabled: false,
    polling_enabled: true,
    client_id: '',
    client_secret: '',
    merchant_id: '',
    api_base_url: 'https://merchant-api.ifood.com.br',
  });
  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [savingCreds, setSavingCreds] = useState<boolean>(false);
  const [testingConn, setTestingConn] = useState<boolean>(false);
  const [connFeedback, setConnFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // Sync action state
  const [syncingNow, setSyncingNow] = useState<boolean>(false);

  // Pending item selections: external_code -> item_code
  const [pendingSelections, setPendingSelections] = useState<Record<string, string>>({});
  const [linkingCode, setLinkingCode] = useState<string | null>(null);
  const [linkingBatch, setLinkingBatch] = useState<boolean>(false);

  // Manual / existing mapping states
  const [mappingSearch, setMappingSearch] = useState<string>('');
  const [showNewMappingForm, setShowNewMappingForm] = useState<boolean>(false);
  const [newMapping, setNewMapping] = useState({
    external_code: '',
    external_name: '',
    item_code: '',
  });
  const [savingNewMapping, setSavingNewMapping] = useState<boolean>(false);
  const [editingMappingCode, setEditingMappingCode] = useState<string | null>(null);
  const [editingMappingItem, setEditingMappingItem] = useState<string>('');
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [mutatingMappingCode, setMutatingMappingCode] = useState<string | null>(null);

  // Channels (Aggregators) states
  const [newChannelForm, setNewChannelForm] = useState({
    channel_name: '',
    price_list: '',
    mode_of_payment: '',
  });
  const [savingChannel, setSavingChannel] = useState<boolean>(false);
  const [editingChannelRow, setEditingChannelRow] = useState<string | null>(null);
  const [editChannelForm, setEditChannelForm] = useState({
    channel_name: '',
    price_list: '',
    mode_of_payment: '',
  });
  const [confirmDeleteChannelRow, setConfirmDeleteChannelRow] = useState<string | null>(null);

  const branchParam =
    activeBranchId && activeBranchId !== 'all' ? activeBranchId : undefined;

  const applyPanelPayload = useCallback(
    (payload: IFoodPanelResponse, syncCredForm = true) => {
      setPanel(payload);
      if (syncCredForm && payload.settings) {
        setCredForm({
          enabled: payload.settings.enabled,
          polling_enabled: payload.settings.polling_enabled,
          client_id: payload.settings.client_id || '',
          client_secret: '',
          merchant_id: payload.settings.merchant_id || '',
          api_base_url: payload.settings.api_base_url || 'https://merchant-api.ifood.com.br',
        });
      }

      setPendingSelections((prev) => {
        const next: Record<string, string> = {};
        for (const item of payload.pending_items || []) {
          next[item.external_code] =
            prev[item.external_code] || item.suggested_item_code || '';
        }
        return next;
      });
    },
    [],
  );

  const fetchPanelData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const res = await call<any>('ury.ury.api.ifood.get_ifood_panel_data', {
          branch: branchParam,
        });
        const payload: IFoodPanelResponse = res?.message ?? res;
        applyPanelPayload(payload, !silent);

        if (!hasInitializedTab) {
          setHasInitializedTab(true);
          if (
            requestedTab === 'mappings' ||
            requestedTab === 'credentials' ||
            requestedTab === 'channels'
          ) {
            setActiveTab(requestedTab);
          } else if ((payload.pending_items || []).length > 0) {
            setActiveTab('mappings');
          } else {
            setActiveTab('credentials');
          }
        }
      } catch (err) {
        setLoadError(
          parseFrappeError(
            err,
            'Não foi possível carregar as configurações do iFood e canais.',
          ),
        );
      } finally {
        setLoading(false);
      }
    },
    [branchParam, applyPanelPayload, hasInitializedTab, requestedTab],
  );

  useEffect(() => {
    fetchPanelData(false);
  }, [fetchPanelData]);

  useEffect(() => {
    if (
      requestedTab === 'mappings' ||
      requestedTab === 'credentials' ||
      requestedTab === 'channels'
    ) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  // Credentials handlers
  const isCredsDirty = useMemo(() => {
    if (!panel) return false;
    const s = panel.settings;
    return (
      credForm.enabled !== s.enabled ||
      credForm.polling_enabled !== s.polling_enabled ||
      credForm.client_id.trim() !== (s.client_id || '').trim() ||
      credForm.client_secret.trim().length > 0 ||
      credForm.merchant_id.trim() !== (s.merchant_id || '').trim() ||
      credForm.api_base_url.trim() !== (s.api_base_url || '').trim()
    );
  }, [credForm, panel]);

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreds(true);
    setConnFeedback(null);
    try {
      const res = await call<any>('ury.ury.api.ifood.save_ifood_settings', {
        enabled: credForm.enabled ? 1 : 0,
        polling_enabled: credForm.polling_enabled ? 1 : 0,
        client_id: credForm.client_id.trim(),
        client_secret: credForm.client_secret.trim(),
        merchant_id: credForm.merchant_id.trim(),
        api_base_url: credForm.api_base_url.trim(),
        branch: branchParam,
      });
      const updated: IFoodPanelResponse = res?.message ?? res;
      applyPanelPayload(updated, true);
      showToast.success('Credenciais do iFood salvas com sucesso.');
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Não foi possível salvar as credenciais do iFood.'),
      );
    } finally {
      setSavingCreds(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnFeedback(null);
    try {
      const res = await call<any>('ury.ury.api.ifood.test_ifood_connection', {
        client_id: credForm.client_id.trim(),
        client_secret: credForm.client_secret.trim(),
        merchant_id: credForm.merchant_id.trim(),
        api_base_url: credForm.api_base_url.trim(),
      });
      const data = res?.message ?? res;
      setConnFeedback({
        ok: Boolean(data?.ok),
        message:
          data?.message ||
          (data?.ok
            ? 'Conexão validada com sucesso.'
            : 'Falha ao validar credenciais.'),
      });
      if (data?.ok) {
        showToast.success('Autenticação iFood validada com sucesso!');
      } else {
        showToast.warning(data?.message || 'Credenciais recusadas pelo iFood.');
      }
    } catch (err) {
      const msg = parseFrappeError(err, 'Erro ao testar a conexão com o iFood.');
      setConnFeedback({ ok: false, message: msg });
      showToast.error(msg);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncingNow(true);
    try {
      const res = await call<any>('ury.ury.api.ifood.sync_ifood_orders_now', {
        branch: branchParam,
      });
      const data = res?.message ?? res;
      if (data?.panel) {
        applyPanelPayload(data.panel, false);
      }
      const imported = Number(data?.imported ?? 0);
      const received = Number(data?.received ?? 0);
      const retried = Number(data?.retried ?? 0);
      if (imported > 0) {
        showToast.success(
          `${imported} pedido(s) iFood importado(s) para o Caixa e Cozinha!` +
            (retried > 0 ? ` ${retried} retorno(s) também foram reenviados.` : ''),
        );
      } else if (retried > 0) {
        showToast.success(`${retried} retorno(s) de status reenviado(s) ao iFood.`);
      } else if (data?.poll_error) {
        showToast.warning(
          'Pedidos locais verificados. A consulta online ao iFood retornou aviso de credenciais.',
        );
      } else if (received > 0) {
        showToast.success(`${received} novo(s) evento(s) recebido(s) do iFood.`);
      } else {
        showToast.success('Fila do iFood verificada e atualizada.');
      }
    } catch (err) {
      showToast.error(
        parseFrappeError(err, 'Falha ao sincronizar pedidos do iFood.'),
      );
    } finally {
      setSyncingNow(false);
    }
  };

  // Pending item link handlers
  const selectedPendingEntries = useMemo(() => {
    if (!panel) return [];
    return panel.pending_items
      .filter((item) => Boolean(pendingSelections[item.external_code]))
      .map((item) => ({
        external_code: item.external_code,
        external_name: item.external_name,
        item_code: pendingSelections[item.external_code],
      }));
  }, [panel, pendingSelections]);

  const handleLinkSinglePending = async (item: PendingIFoodItem) => {
    const targetItem = pendingSelections[item.external_code];
    if (!targetItem) {
      showToast.warning('Escolha um produto do seu cardápio antes de vincular.');
      return;
    }
    setLinkingCode(item.external_code);
    try {
      const res = await call<any>('ury.ury.api.ifood.save_ifood_item_mapping', {
        external_code: item.external_code,
        item_code: targetItem,
        external_name: item.external_name,
        enabled: 1,
        auto_import: 1,
        branch: branchParam,
      });
      const data = res?.message ?? res;
      if (data?.panel) applyPanelPayload(data.panel, false);
      const imported = Number(data?.import_result?.imported ?? 0);
      if (imported > 0) {
        showToast.success(
          `Código ${item.external_code} vinculado e ${imported} pedido(s) liberado(s) para o PDV!`,
        );
      } else {
        showToast.success(
          `Código ${item.external_code} vinculado! Vincule os demais itens do pedido para liberá-lo.`,
        );
      }
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Erro ao vincular item do iFood.'));
    } finally {
      setLinkingCode(null);
    }
  };

  const handleLinkSelectedBatch = async () => {
    if (selectedPendingEntries.length === 0) {
      showToast.warning('Selecione o produto correspondente em pelo menos uma linha.');
      return;
    }
    setLinkingBatch(true);
    try {
      const res = await call<any>(
        'ury.ury.api.ifood.save_ifood_item_mappings_batch',
        {
          mappings: selectedPendingEntries,
          auto_import: 1,
          branch: branchParam,
        },
      );
      const data = res?.message ?? res;
      if (data?.panel) applyPanelPayload(data.panel, false);
      const imported = Number(data?.import_result?.imported ?? 0);
      const savedCount = Number(data?.saved_count ?? selectedPendingEntries.length);
      if (imported > 0) {
        showToast.success(
          `${savedCount} código(s) vinculado(s) e ${imported} pedido(s) enviado(s) ao Caixa/Cozinha!`,
        );
      } else {
        showToast.success(`${savedCount} código(s) vinculado(s) com sucesso.`);
      }
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao salvar vínculos em lote.'));
    } finally {
      setLinkingBatch(false);
    }
  };

  // Manual / Existing mapping handlers
  const handleCreateManualMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMapping.external_code.trim() || !newMapping.item_code) {
      showToast.warning('Preencha o código externo do iFood e o produto do cardápio.');
      return;
    }
    setSavingNewMapping(true);
    try {
      const res = await call<any>('ury.ury.api.ifood.save_ifood_item_mapping', {
        external_code: newMapping.external_code.trim(),
        item_code: newMapping.item_code,
        external_name: newMapping.external_name.trim(),
        enabled: 1,
        auto_import: 1,
        branch: branchParam,
      });
      const data = res?.message ?? res;
      if (data?.panel) applyPanelPayload(data.panel, false);
      setNewMapping({ external_code: '', external_name: '', item_code: '' });
      setShowNewMappingForm(false);
      showToast.success('Vínculo de catálogo salvo com sucesso.');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Erro ao criar vínculo manual.'));
    } finally {
      setSavingNewMapping(false);
    }
  };

  const handleUpdateExistingMapping = async (
    row: IFoodMappingRow,
    nextItemCode: string,
    nextEnabled: boolean,
  ) => {
    setMutatingMappingCode(row.external_code);
    try {
      const res = await call<any>('ury.ury.api.ifood.save_ifood_item_mapping', {
        external_code: row.external_code,
        item_code: nextItemCode,
        external_name: row.external_name,
        enabled: nextEnabled ? 1 : 0,
        auto_import: 1,
        branch: branchParam,
      });
      const data = res?.message ?? res;
      if (data?.panel) applyPanelPayload(data.panel, false);
      setEditingMappingCode(null);
      showToast.success(`Vínculo ${row.external_code} atualizado.`);
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao atualizar vínculo.'));
    } finally {
      setMutatingMappingCode(null);
    }
  };

  const handleDeleteMapping = async (externalCode: string) => {
    setMutatingMappingCode(externalCode);
    try {
      const res = await call<any>('ury.ury.api.ifood.delete_ifood_item_mapping', {
        external_code: externalCode,
        branch: branchParam,
      });
      const updated: IFoodPanelResponse = res?.message ?? res;
      applyPanelPayload(updated, false);
      setConfirmDeleteCode(null);
      showToast.success(`Vínculo ${externalCode} removido.`);
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao remover vínculo.'));
    } finally {
      setMutatingMappingCode(null);
    }
  };

  const filteredMappings = useMemo(() => {
    if (!panel) return [];
    const q = mappingSearch.trim().toLowerCase();
    if (!q) return panel.mappings;
    return panel.mappings.filter(
      (m) =>
        m.external_code.toLowerCase().includes(q) ||
        m.external_name.toLowerCase().includes(q) ||
        m.item_name.toLowerCase().includes(q) ||
        m.item_code.toLowerCase().includes(q),
    );
  }, [panel, mappingSearch]);

  // Channels handlers
  const existingChannelNamesLower = useMemo(() => {
    if (!panel) return new Set<string>();
    return new Set(
      panel.aggregators.map((a) => a.channel_name.trim().toLowerCase()),
    );
  }, [panel]);

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelForm.channel_name.trim()) {
      showToast.warning('Informe o nome do canal de venda.');
      return;
    }
    setSavingChannel(true);
    try {
      const res = await call<any>('ury.ury.api.ifood.save_branch_aggregator', {
        channel_name: newChannelForm.channel_name.trim(),
        price_list: newChannelForm.price_list,
        mode_of_payment: newChannelForm.mode_of_payment,
        branch: branchParam,
      });
      const updated: IFoodPanelResponse = res?.message ?? res;
      applyPanelPayload(updated, false);
      setNewChannelForm({ channel_name: '', price_list: '', mode_of_payment: '' });
      showToast.success('Canal adicionado ao Caixa com sucesso.');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao salvar canal de venda.'));
    } finally {
      setSavingChannel(false);
    }
  };

  const handleSaveChannelEdit = async (rowName: string) => {
    if (!editChannelForm.channel_name.trim()) {
      showToast.warning('Informe o nome do canal.');
      return;
    }
    setSavingChannel(true);
    try {
      const res = await call<any>('ury.ury.api.ifood.save_branch_aggregator', {
        row_name: rowName,
        channel_name: editChannelForm.channel_name.trim(),
        price_list: editChannelForm.price_list,
        mode_of_payment: editChannelForm.mode_of_payment,
        branch: branchParam,
      });
      const updated: IFoodPanelResponse = res?.message ?? res;
      applyPanelPayload(updated, false);
      setEditingChannelRow(null);
      showToast.success('Canal atualizado com sucesso.');
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao atualizar canal.'));
    } finally {
      setSavingChannel(false);
    }
  };

  const handleDeleteChannel = async (row: BranchAggregatorRow) => {
    setSavingChannel(true);
    try {
      const res = await call<any>('ury.ury.api.ifood.delete_branch_aggregator', {
        row_name: row.row_name,
        customer: row.customer,
        branch: branchParam,
      });
      const updated: IFoodPanelResponse = res?.message ?? res;
      applyPanelPayload(updated, false);
      setConfirmDeleteChannelRow(null);
      showToast.success(`Canal ${row.channel_name} removido.`);
    } catch (err) {
      showToast.error(parseFrappeError(err, 'Falha ao remover canal.'));
    } finally {
      setSavingChannel(false);
    }
  };

  if (loading && !panel) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 bg-white rounded-xl border border-slate-200">
        <Spinner className="w-8 h-8 text-blue-600" />
        <p className="text-sm text-slate-600">Carregando integração iFood e canais...</p>
      </div>
    );
  }

  if (loadError && !panel) {
    return (
      <StateMessage
        variant="error"
        title="Não foi possível abrir o painel de delivery"
        description={loadError}
        actionLabel="Tentar novamente"
        onAction={() => fetchPanelData(false)}
      />
    );
  }

  if (!panel) return null;

  const isAutoReceivingActive =
    panel.settings.enabled &&
    panel.settings.polling_enabled &&
    Boolean(panel.settings.client_id) &&
    panel.settings.has_client_secret;

  const pendingOrdersCount = panel.summary.pending_orders_count;
  const pendingItemsCount = panel.pending_items.length;

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              iFood e Canais de Delivery
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border',
                isAutoReceivingActive
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200',
              )}
            >
              <span
                className={cn(
                  'w-2 h-2 rounded-full',
                  isAutoReceivingActive ? 'bg-emerald-600' : 'bg-amber-600',
                )}
                aria-hidden="true"
              />
              {isAutoReceivingActive
                ? 'API iFood Ativa'
                : 'API Aguardando Ativação'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-[70ch]">
            Conecte suas chaves do Portal iFood Developer, associe os códigos do catálogo aos lanches do cardápio e gerencie os canais externos exibidos no Caixa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => fetchPanelData(true)}
            disabled={syncingNow || loading}
            className="min-h-10 px-3.5 text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw
              className={cn('w-3.5 h-3.5', loading && 'motion-safe:animate-spin')}
              aria-hidden="true"
            />
            <span>Atualizar</span>
          </Button>
          <Button
            type="button"
            onClick={handleSyncNow}
            disabled={syncingNow}
            className="min-h-10 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <PlugZap
              className={cn('w-4 h-4', syncingNow && 'motion-safe:animate-pulse')}
              aria-hidden="true"
            />
            <span>{syncingNow ? 'Sincronizando...' : 'Sincronizar Pedidos Agora'}</span>
          </Button>
        </div>
      </div>

      {/* Cross-tab Alert when orders are blocked by unmapped items */}
      {pendingOrdersCount > 0 && activeTab !== 'mappings' && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-red-950 shadow-xs"
        >
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold tabular-nums">
                {pendingOrdersCount} pedido(s) iFood aguardando vínculo de produto ({pendingItemsCount} código(s) pendente(s))
              </p>
              <p className="text-xs text-red-900 mt-0.5">
                Associe cada código externo a um item do seu cardápio para liberar a importação imediata no Caixa e na Cozinha.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => handleSelectTab('mappings')}
            className="bg-red-700 hover:bg-red-800 text-white text-xs font-semibold px-3.5 min-h-9"
          >
            Resolver Vínculos Agora
          </Button>
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Seções de integração e delivery"
        className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          id="tab-mappings"
          aria-selected={activeTab === 'mappings'}
          aria-controls="panel-mappings"
          onClick={() => handleSelectTab('mappings')}
          className={cn(
            'min-h-10 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
            activeTab === 'mappings'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900',
          )}
        >
          <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Vínculo de Produtos iFood</span>
          {pendingItemsCount > 0 ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-red-700 text-white">
              {pendingItemsCount} pendente{pendingItemsCount > 1 ? 's' : ''}
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-slate-200/80 text-slate-800">
              {panel.mappings.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          id="tab-credentials"
          aria-selected={activeTab === 'credentials'}
          aria-controls="panel-credentials"
          onClick={() => handleSelectTab('credentials')}
          className={cn(
            'min-h-10 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
            activeTab === 'credentials'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900',
          )}
        >
          <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Credenciais API iFood</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-channels"
          aria-selected={activeTab === 'channels'}
          aria-controls="panel-channels"
          onClick={() => handleSelectTab('channels')}
          className={cn(
            'min-h-10 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
            activeTab === 'channels'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900',
          )}
        >
          <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Canais no PDV</span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-slate-200/80 text-slate-800">
            {panel.aggregators.length}
          </span>
        </button>
      </div>

      {/* TAB 1: VÍNCULO DE PRODUTOS IFOOD */}
      {activeTab === 'mappings' && (
        <div
          id="panel-mappings"
          role="tabpanel"
          aria-labelledby="tab-mappings"
          className="space-y-8"
        >
          {/* Pending Items Blocking Orders */}
          {pendingItemsCount > 0 ? (
            <section
              aria-labelledby="pending-mappings-heading"
              className="rounded-xl border border-red-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="px-5 py-4 bg-red-50/70 border-b border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2
                    id="pending-mappings-heading"
                    className="text-base font-bold text-red-950 flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      Itens Aguardando Vínculo ({pendingItemsCount} código{pendingItemsCount > 1 ? 's' : ''} em {pendingOrdersCount} pedido{pendingOrdersCount > 1 ? 's' : ''})
                    </span>
                  </h2>
                  <p className="text-xs text-red-900 mt-0.5">
                    Escolha o lanche correspondente do seu cardápio. Assim que todos os itens de um pedido forem vinculados, ele entra direto no Caixa e na Cozinha.
                  </p>
                </div>

                <Button
                  type="button"
                  onClick={handleLinkSelectedBatch}
                  disabled={selectedPendingEntries.length === 0 || linkingBatch}
                  className="bg-red-700 hover:bg-red-800 text-white text-xs font-semibold min-h-10 px-4 shrink-0 disabled:opacity-50"
                >
                  {linkingBatch
                    ? 'Vinculando e importando...'
                    : selectedPendingEntries.length > 0
                      ? `Vincular Selecionados (${selectedPendingEntries.length}) e Liberar Pedidos`
                      : 'Selecione os produtos abaixo'}
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <tr>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Código iFood</th>
                      <th scope="col" className="px-5 py-3">Item Recebido no Pedido</th>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Pedidos Retidos</th>
                      <th scope="col" className="px-5 py-3 min-w-[240px]">Produto no Cardápio PDV</th>
                      <th scope="col" className="px-5 py-3 text-right whitespace-nowrap">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {panel.pending_items.map((item) => {
                      const selectedVal = pendingSelections[item.external_code] || '';
                      const isRowLinking = linkingCode === item.external_code;
                      const selectId = `pending-select-${item.external_code}`;
                      return (
                        <tr key={item.external_code} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md font-mono text-xs font-bold tabular-nums bg-slate-100 text-slate-900 border border-slate-200">
                              {item.external_code}
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{item.external_name}</p>
                            <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                              Preço no pedido: {formatBRL(item.unit_price)}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <div className="flex flex-wrap gap-1">
                              {item.order_display_ids.map((dispId) => (
                                <span
                                  key={dispId}
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold tabular-nums bg-red-50 text-red-900 border border-red-200"
                                >
                                  #{dispId}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <label htmlFor={selectId} className="sr-only">
                              Selecionar produto do cardápio para o código {item.external_code}
                            </label>
                            <select
                              id={selectId}
                              value={selectedVal}
                              onChange={(e) =>
                                setPendingSelections((prev) => ({
                                  ...prev,
                                  [item.external_code]: e.target.value,
                                }))
                              }
                              className="w-full min-h-10 rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            >
                              <option value="">Selecionar no cardápio...</option>
                              {panel.menu_items.map((mi) => (
                                <option key={mi.item_code} value={mi.item_code}>
                                  {mi.item_name} ({formatBRL(mi.rate)})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <Button
                              type="button"
                              size="sm"
                              disabled={!selectedVal || isRowLinking || linkingBatch}
                              onClick={() => handleLinkSinglePending(item)}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold min-h-9 px-3.5 disabled:opacity-50"
                            >
                              {isRowLinking ? 'Vinculando...' : 'Vincular'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-3 text-emerald-950">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-medium">
                <strong>Nenhum pedido retido por falta de vínculo.</strong> Todos os códigos recebidos do iFood já estão associados ao seu cardápio.
              </p>
            </div>
          )}

          {/* Mapped Catalog Table + Inline New Mapping */}
          <section
            aria-labelledby="mapped-catalog-heading"
            className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 id="mapped-catalog-heading" className="text-base font-bold text-slate-900">
                  Catálogo iFood Vinculado ({panel.mappings.length})
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Códigos externos salvos que convertem automaticamente cada item do pedido iFood no produto certo do PDV.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="search-ifood-mappings" className="sr-only">
                    Buscar vínculos por código ou nome
                  </label>
                  <input
                    id="search-ifood-mappings"
                    type="search"
                    value={mappingSearch}
                    onChange={(e) => setMappingSearch(e.target.value)}
                    placeholder="Buscar código ou produto..."
                    className="min-h-9 pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <Button
                  type="button"
                  variant={showNewMappingForm ? 'outline' : 'default'}
                  size="sm"
                  onClick={() => setShowNewMappingForm((v) => !v)}
                  className={cn(
                    'min-h-9 px-3.5 text-xs font-semibold flex items-center gap-1.5',
                    !showNewMappingForm && 'bg-slate-900 hover:bg-slate-800 text-white',
                  )}
                >
                  {showNewMappingForm ? (
                    <>
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Fechar</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Novo Vínculo Manual</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {showNewMappingForm && (
              <form
                onSubmit={handleCreateManualMapping}
                className="px-5 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
              >
                <div className="md:col-span-3">
                  <label
                    htmlFor="new-map-ext-code"
                    className="block text-xs font-semibold text-slate-800 mb-1"
                  >
                    Código Externo no iFood *
                  </label>
                  <Input
                    id="new-map-ext-code"
                    value={newMapping.external_code}
                    onChange={(e) =>
                      setNewMapping((p) => ({ ...p, external_code: e.target.value }))
                    }
                    placeholder="Ex: 1334 ou SKU-XBURGER"
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <div className="md:col-span-4">
                  <label
                    htmlFor="new-map-ext-name"
                    className="block text-xs font-semibold text-slate-800 mb-1"
                  >
                    Nome no Catálogo iFood (opcional)
                  </label>
                  <Input
                    id="new-map-ext-name"
                    value={newMapping.external_name}
                    onChange={(e) =>
                      setNewMapping((p) => ({ ...p, external_name: e.target.value }))
                    }
                    placeholder="Ex: Combo Smash Duplo"
                    className="text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <label
                    htmlFor="new-map-item-code"
                    className="block text-xs font-semibold text-slate-800 mb-1"
                  >
                    Produto do Cardápio *
                  </label>
                  <select
                    id="new-map-item-code"
                    value={newMapping.item_code}
                    onChange={(e) =>
                      setNewMapping((p) => ({ ...p, item_code: e.target.value }))
                    }
                    required
                    className="w-full min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">Selecionar produto...</option>
                    {panel.menu_items.map((mi) => (
                      <option key={mi.item_code} value={mi.item_code}>
                        {mi.item_name} ({formatBRL(mi.rate)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button
                    type="submit"
                    disabled={savingNewMapping}
                    className="w-full md:w-auto min-h-10 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    {savingNewMapping ? 'Salvando...' : 'Salvar Vínculo'}
                  </Button>
                </div>
              </form>
            )}

            {filteredMappings.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-600">
                {mappingSearch
                  ? 'Nenhum vínculo encontrado para esta busca.'
                  : 'Nenhum código externo cadastrado ainda. Use "Novo Vínculo Manual" ou resolva um pedido pendente acima.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <tr>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Código iFood</th>
                      <th scope="col" className="px-5 py-3">Nome no iFood</th>
                      <th scope="col" className="px-5 py-3">Produto no Cardápio PDV</th>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Status</th>
                      <th scope="col" className="px-5 py-3 text-right whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredMappings.map((row) => {
                      const isEditing = editingMappingCode === row.external_code;
                      const isConfirmingDel = confirmDeleteCode === row.external_code;
                      const isBusy = mutatingMappingCode === row.external_code;
                      return (
                        <tr key={row.external_code} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-xs font-semibold tabular-nums bg-slate-100 text-slate-900 border border-slate-200">
                              {row.external_code}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-slate-800">
                            {row.external_name || '—'}
                          </td>
                          <td className="px-5 py-3">
                            {isEditing ? (
                              <select
                                aria-label={`Alterar produto vinculado ao código ${row.external_code}`}
                                value={editingMappingItem}
                                onChange={(e) => setEditingMappingItem(e.target.value)}
                                className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              >
                                {panel.menu_items.map((mi) => (
                                  <option key={mi.item_code} value={mi.item_code}>
                                    {mi.item_name} ({formatBRL(mi.rate)})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div>
                                <span className="font-semibold text-slate-900">
                                  {row.item_name}
                                </span>
                                {row.item_rate > 0 && (
                                  <span className="ml-2 text-xs text-slate-600 tabular-nums">
                                    ({formatBRL(row.item_rate)})
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleUpdateExistingMapping(
                                  row,
                                  row.item_code,
                                  !row.enabled,
                                )
                              }
                              className={cn(
                                'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                                row.enabled
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
                              )}
                              title="Clique para ativar ou pausar este vínculo"
                            >
                              {row.enabled ? 'Ativo' : 'Pausado'}
                            </button>
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateExistingMapping(
                                      row,
                                      editingMappingItem,
                                      row.enabled,
                                    )
                                  }
                                  className="h-8 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                                >
                                  <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                                  Salvar
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setEditingMappingCode(null)}
                                  className="h-8 px-2 text-xs"
                                >
                                  Cancelar
                                </Button>
                              </div>
                            ) : isConfirmingDel ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteMapping(row.external_code)}
                                  className="h-8 px-2.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
                                >
                                  Confirmar exclusão
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setConfirmDeleteCode(null)}
                                  className="h-8 px-2 text-xs"
                                >
                                  Não
                                </Button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingMappingCode(row.external_code);
                                    setEditingMappingItem(row.item_code);
                                    setConfirmDeleteCode(null);
                                  }}
                                  className="h-8 w-8 p-0 text-slate-600 hover:text-blue-700"
                                  aria-label={`Editar vínculo ${row.external_code}`}
                                  title="Trocar produto vinculado"
                                >
                                  <Edit2 className="w-4 h-4" aria-hidden="true" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setConfirmDeleteCode(row.external_code);
                                    setEditingMappingCode(null);
                                  }}
                                  className="h-8 w-8 p-0 text-slate-600 hover:text-red-700"
                                  aria-label={`Remover vínculo ${row.external_code}`}
                                  title="Remover vínculo"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Recent iFood Orders Log */}
          {panel.recent_orders.length > 0 && (
            <section
              aria-labelledby="recent-ifood-orders-heading"
              className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200">
                <h2
                  id="recent-ifood-orders-heading"
                  className="text-base font-bold text-slate-900"
                >
                  Últimos Pedidos iFood Recebidos
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Histórico recente da fila automática do iFood e respectivas faturas geradas no Caixa.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <tr>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Pedido</th>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Horário</th>
                      <th scope="col" className="px-5 py-3">Itens</th>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Total</th>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Fatura PDV</th>
                      <th scope="col" className="px-5 py-3 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {panel.recent_orders.map((ord) => {
                      const badge = getOrderStatusBadge(ord.mapping_status);
                      return (
                        <tr key={ord.name} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            #{ord.display_id}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {ord.created_display || '—'}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-800">
                            {ord.items_summary.length > 0
                              ? ord.items_summary
                                  .map((it) => `${it.qty}x ${it.name}`)
                                  .join(', ')
                              : '—'}
                            {ord.unmapped_codes && ord.mapping_status === 'Pending Mapping' && (
                              <span className="block text-[11px] font-medium text-red-800 mt-0.5 tabular-nums">
                                Códigos pendentes: {ord.unmapped_codes}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatBRL(ord.total_amount)}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {ord.invoice_name || '—'}
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <span
                              className={cn(
                                'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border',
                                badge.classes,
                              )}
                            >
                              {badge.label}
                            </span>
                            <span className="block mt-1 text-[11px] text-slate-600">
                              iFood: {getExternalStatusLabel(ord.external_status)}
                            </span>
                            {ord.last_sync_status === 'Failed' && (
                              <span
                                className="block mt-1 max-w-xs truncate text-[11px] font-semibold text-red-800"
                                title={ord.last_sync_error || ord.pending_action}
                              >
                                Retorno pendente
                                {ord.pending_action ? `: ${ord.pending_action}` : ''}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: CREDENCIAIS API IFOOD */}
      {activeTab === 'credentials' && (
        <section
          id="panel-credentials"
          role="tabpanel"
          aria-labelledby="tab-credentials"
          className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
        >
          <form onSubmit={handleSaveCredentials}>
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Credenciais Oficiais do Portal iFood Developer
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 max-w-[68ch]">
                  Cole as chaves do seu aplicativo iFood para que novos pedidos entrem sozinhos no Caixa e na Cozinha, confirmem preparo e avisem quando estiverem prontos para retirada.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  id="toggle-ifood-auto"
                  aria-checked={credForm.enabled && credForm.polling_enabled}
                  onClick={() =>
                    setCredForm((prev) => {
                      const nextActive = !(prev.enabled && prev.polling_enabled);
                      return {
                        ...prev,
                        enabled: nextActive,
                        polling_enabled: nextActive,
                      };
                    })
                  }
                  className={cn(
                    'relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2',
                    credForm.enabled && credForm.polling_enabled
                      ? 'bg-emerald-600'
                      : 'bg-slate-300',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform',
                      credForm.enabled && credForm.polling_enabled
                        ? 'translate-x-5'
                        : 'translate-x-0',
                    )}
                  />
                </button>
                <label
                  htmlFor="toggle-ifood-auto"
                  className="text-xs sm:text-sm font-semibold text-slate-900 cursor-pointer select-none"
                >
                  Recebimento automático ativo
                </label>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {connFeedback && (
                <div
                  role="status"
                  className={cn(
                    'rounded-xl border px-4 py-3 flex items-start gap-3 text-xs sm:text-sm',
                    connFeedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-red-50 border-red-200 text-red-950',
                  )}
                >
                  {connFeedback.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <p className="font-medium">{connFeedback.message}</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="ifood-client-id"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Client ID *
                  </label>
                  <Input
                    id="ifood-client-id"
                    value={credForm.client_id}
                    onChange={(e) =>
                      setCredForm((p) => ({ ...p, client_id: e.target.value }))
                    }
                    placeholder="Ex: 43e81f04-46af-4b26-8e3b-7e01b802ab32"
                    className="font-mono text-xs sm:text-sm"
                    autoComplete="off"
                  />
                  <p className="text-xs text-slate-600 mt-1">
                    Identificador público do aplicativo gerado no Portal iFood Developer.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="ifood-client-secret"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Client Secret *
                    </label>
                    {panel.settings.has_client_secret && !credForm.client_secret && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Chave secreta salva e criptografada
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      id="ifood-client-secret"
                      type={showSecret ? 'text' : 'password'}
                      value={credForm.client_secret}
                      onChange={(e) =>
                        setCredForm((p) => ({ ...p, client_secret: e.target.value }))
                      }
                      placeholder={
                        panel.settings.has_client_secret
                          ? '•••••••••••• (em branco mantém a chave atual)'
                          : 'Cole aqui o Client Secret do aplicativo'
                      }
                      className="font-mono text-xs sm:text-sm pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((s) => !s)}
                      aria-label={
                        showSecret ? 'Ocultar Client Secret' : 'Mostrar Client Secret'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-900 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      {showSecret ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Armazenado de forma protegida. Preencha apenas quando for cadastrar ou substituir a chave.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="ifood-merchant-id"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Merchant ID (ID da Loja no iFood)
                  </label>
                  <Input
                    id="ifood-merchant-id"
                    value={credForm.merchant_id}
                    onChange={(e) =>
                      setCredForm((p) => ({ ...p, merchant_id: e.target.value }))
                    }
                    placeholder="Ex: e078d2e1-0af0-49c3-ba0d-ea4effffbd54"
                    className="font-mono text-xs sm:text-sm"
                    autoComplete="off"
                  />
                  <p className="text-xs text-slate-600 mt-1">
                    Recomendado para filtrar o recebimento apenas para o UUID desta unidade.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="ifood-api-url"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Endereço da API iFood
                  </label>
                  <Input
                    id="ifood-api-url"
                    value={credForm.api_base_url}
                    onChange={(e) =>
                      setCredForm((p) => ({ ...p, api_base_url: e.target.value }))
                    }
                    placeholder="https://merchant-api.ifood.com.br"
                    className="font-mono text-xs sm:text-sm"
                  />
                  <p className="text-xs text-slate-600 mt-1">
                    Mantenha o endereço oficial da API Merchant do iFood em produção.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleTestConnection}
                disabled={testingConn || savingCreds}
                className="min-h-10 px-4 text-xs font-semibold flex items-center gap-2 bg-white"
              >
                <PlugZap className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>{testingConn ? 'Validando OAuth...' : 'Testar Conexão'}</span>
              </Button>

              <div className="flex flex-wrap items-center gap-2.5">
                {isCredsDirty && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingCreds}
                    onClick={() => {
                      setCredForm({
                        enabled: panel.settings.enabled,
                        polling_enabled: panel.settings.polling_enabled,
                        client_id: panel.settings.client_id || '',
                        client_secret: '',
                        merchant_id: panel.settings.merchant_id || '',
                        api_base_url:
                          panel.settings.api_base_url ||
                          'https://merchant-api.ifood.com.br',
                      });
                      setConnFeedback(null);
                    }}
                    className="min-h-10 px-3.5 text-xs font-semibold"
                  >
                    Descartar alterações
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={savingCreds || !isCredsDirty}
                  className="min-h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {savingCreds ? 'Salvando...' : 'Salvar Credenciais'}
                </Button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* TAB 3: CANAIS NO PDV (AGREGADORES) */}
      {activeTab === 'channels' && (
        <div
          id="panel-channels"
          role="tabpanel"
          aria-labelledby="tab-channels"
          className="space-y-6"
        >
          {/* Streamlined Quick Add Channel */}
          <section
            aria-labelledby="add-channel-heading"
            className="rounded-xl border border-slate-200 bg-white shadow-xs p-5"
          >
            <h2 id="add-channel-heading" className="text-base font-bold text-slate-900">
              Adicionar Canal Externo no Caixa
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 mb-4 max-w-[68ch]">
              Ative apenas os canais que a loja realmente utiliza para lançar vendas externas no PDV com tabela de preços e pagamento dedicados.
            </p>

            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="text-xs font-semibold text-slate-700">Atalhos rápidos:</span>
              {panel.channel_presets.map((preset) => {
                const alreadyAdded = existingChannelNamesLower.has(preset.toLowerCase());
                const isSelected =
                  newChannelForm.channel_name.trim().toLowerCase() ===
                  preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() =>
                      setNewChannelForm((p) => ({ ...p, channel_name: preset }))
                    }
                    className={cn(
                      'min-h-8 px-3 py-1 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                      alreadyAdded
                        ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                        : isSelected
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50',
                    )}
                  >
                    {alreadyAdded ? `${preset} (Ativo)` : `+ ${preset}`}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleCreateChannel}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-4">
                <label
                  htmlFor="new-channel-name"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  Nome do Canal *
                </label>
                <Input
                  id="new-channel-name"
                  value={newChannelForm.channel_name}
                  onChange={(e) =>
                    setNewChannelForm((p) => ({ ...p, channel_name: e.target.value }))
                  }
                  placeholder="Ex: iFood, WhatsApp, 99Food"
                  className="text-xs sm:text-sm"
                  required
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="new-channel-pl"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  Tabela de Preços
                </label>
                <select
                  id="new-channel-pl"
                  value={newChannelForm.price_list}
                  onChange={(e) =>
                    setNewChannelForm((p) => ({ ...p, price_list: e.target.value }))
                  }
                  className="w-full min-h-10 rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">Padrão do próprio canal</option>
                  {panel.price_lists.map((pl) => (
                    <option key={pl.value} value={pl.value}>
                      {pl.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="new-channel-mop"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  Forma de Pagamento Padrão
                </label>
                <select
                  id="new-channel-mop"
                  value={newChannelForm.mode_of_payment}
                  onChange={(e) =>
                    setNewChannelForm((p) => ({
                      ...p,
                      mode_of_payment: e.target.value,
                    }))
                  }
                  className="w-full min-h-10 rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">Pagamento do próprio canal</option>
                  {panel.payment_modes.map((mop) => (
                    <option key={mop.value} value={mop.value}>
                      {mop.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex justify-end">
                <Button
                  type="submit"
                  disabled={savingChannel}
                  className="w-full md:w-auto min-h-10 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{savingChannel ? 'Salvando...' : 'Adicionar'}</span>
                </Button>
              </div>
            </form>
          </section>

          {/* Active Channels Table */}
          <section
            aria-labelledby="active-channels-heading"
            className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 id="active-channels-heading" className="text-base font-bold text-slate-900">
                Canais Ativos nesta Loja ({panel.aggregators.length})
              </h2>
            </div>

            {panel.aggregators.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-600">
                Nenhum canal externo configurado. Use os atalhos acima para ativar iFood ou WhatsApp.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <tr>
                      <th scope="col" className="px-5 py-3">Canal</th>
                      <th scope="col" className="px-5 py-3">Tabela de Preços</th>
                      <th scope="col" className="px-5 py-3">Forma de Pagamento</th>
                      <th scope="col" className="px-5 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {panel.aggregators.map((row) => {
                      const isEditing = editingChannelRow === row.row_name;
                      const isConfirmDel = confirmDeleteChannelRow === row.row_name;
                      return (
                        <tr key={row.row_name} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 font-semibold text-slate-900">
                            {row.channel_name}
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {isEditing ? (
                              <select
                                aria-label={`Tabela de preços de ${row.channel_name}`}
                                value={editChannelForm.price_list}
                                onChange={(e) =>
                                  setEditChannelForm((p) => ({
                                    ...p,
                                    price_list: e.target.value,
                                  }))
                                }
                                className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              >
                                {panel.price_lists.map((pl) => (
                                  <option key={pl.value} value={pl.value}>
                                    {pl.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              row.price_list_label
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {isEditing ? (
                              <select
                                aria-label={`Forma de pagamento de ${row.channel_name}`}
                                value={editChannelForm.mode_of_payment}
                                onChange={(e) =>
                                  setEditChannelForm((p) => ({
                                    ...p,
                                    mode_of_payment: e.target.value,
                                  }))
                                }
                                className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              >
                                {panel.payment_modes.map((mop) => (
                                  <option key={mop.value} value={mop.value}>
                                    {mop.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              row.mode_of_payment_label
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={savingChannel}
                                  onClick={() => handleSaveChannelEdit(row.row_name)}
                                  className="h-8 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                                >
                                  Salvar
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setEditingChannelRow(null)}
                                  className="h-8 px-2 text-xs"
                                >
                                  Cancelar
                                </Button>
                              </div>
                            ) : isConfirmDel ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={savingChannel}
                                  onClick={() => handleDeleteChannel(row)}
                                  className="h-8 px-2.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
                                >
                                  Confirmar remoção
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setConfirmDeleteChannelRow(null)}
                                  className="h-8 px-2 text-xs"
                                >
                                  Não
                                </Button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingChannelRow(row.row_name);
                                    setEditChannelForm({
                                      channel_name: row.channel_name,
                                      price_list: row.price_list,
                                      mode_of_payment: row.mode_of_payment,
                                    });
                                    setConfirmDeleteChannelRow(null);
                                  }}
                                  className="h-8 w-8 p-0 text-slate-600 hover:text-blue-700"
                                  aria-label={`Editar canal ${row.channel_name}`}
                                  title="Editar canal"
                                >
                                  <Edit2 className="w-4 h-4" aria-hidden="true" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setConfirmDeleteChannelRow(row.row_name);
                                    setEditingChannelRow(null);
                                  }}
                                  className="h-8 w-8 p-0 text-slate-600 hover:text-red-700"
                                  aria-label={`Remover canal ${row.channel_name}`}
                                  title="Remover canal"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default AggregatorPage;
