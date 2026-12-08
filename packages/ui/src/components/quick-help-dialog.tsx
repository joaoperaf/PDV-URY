import * as React from 'react';
import { Keyboard, Printer, ChefHat, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './dialog';
import { Button } from './button';
import { Kbd } from './kbd';

export interface QuickHelpDialogLabels {
  title: string;
  description: string;
  posSectionTitle: string;
  shortcutChargeLabel: string;
  shortcutSendKitchenLabel: string;
  shortcutSwitchTabsLabel: string;
  shortcutSearchLabel: string;
  shortcutHelpLabel: string;
  typingGuardNote: string;
  kdsSectionTitle: string;
  shortcutKdsServeLabel: string;
  shortcutKdsExitFullscreenLabel: string;
  qzSectionTitle: string;
  qzStep1: string;
  qzStep2: string;
  qzStep3: string;
  openPosProfileAction: string;
  closeAction: string;
}

const DEFAULT_LABELS: QuickHelpDialogLabels = {
  title: 'Ajuda Rápida & Atalhos',
  description:
    'Aceleradores de teclado para horário de pico e guia rápido da impressora térmica.',
  posSectionTitle: 'Caixa (/pos)',
  shortcutChargeLabel: 'Cobrar e Enviar (abre o recebimento e despacha)',
  shortcutSendKitchenLabel: 'Enviar p/ Cozinha ou Atualizar Pedido em aberto',
  shortcutSwitchTabsLabel: 'Alternar entre as abas de pedidos em espera',
  shortcutSearchLabel: 'Focar a busca rápida de itens ou pedidos',
  shortcutHelpLabel: 'Abrir esta janela de ajuda rápida',
  typingGuardNote:
    'Os atalhos de ação ficam pausados automaticamente enquanto o cursor estiver em campos de busca, endereço, valores ou observações.',
  kdsSectionTitle: 'Cozinha KDS (/pos/kitchen)',
  shortcutKdsServeLabel: 'Concluir / despachar a comanda ativa na posição 1 a 9',
  shortcutKdsExitFullscreenLabel: 'Sair do modo Tela Cheia',
  qzSectionTitle: 'Pareamento da Impressora Térmica (QZ Tray)',
  qzStep1:
    'Inicie o aplicativo QZ Tray no computador do caixa (ícone de impressora junto ao relógio) com a impressora térmica definida como padrão no sistema.',
  qzStep2:
    'Em Regras do Caixa (/ury/pos-profile), ative "Impressão Térmica Direta (QZ Tray)", selecione Cupom Térmico 80mm ou 58mm, mantenha o host localhost e salve.',
  qzStep3:
    'No primeiro cupom impresso pelo PDV, marque "Remember this decision" e clique em "Allow" na janela do QZ Tray para autorizar o certificado local.',
  openPosProfileAction: 'Abrir Regras do Caixa (/ury/pos-profile)',
  closeAction: 'Entendi',
};

export interface QuickHelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canManagePosRules?: boolean;
  labels?: Partial<QuickHelpDialogLabels>;
}

export const QuickHelpDialog: React.FC<QuickHelpDialogProps> = ({
  open,
  onOpenChange,
  canManagePosRules = false,
  labels: labelOverrides,
}) => {
  const copy: QuickHelpDialogLabels = { ...DEFAULT_LABELS, ...labelOverrides };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="2xl"
        showCloseButton
        onClose={() => onOpenChange(false)}
        className="flex flex-col max-h-[90vh]"
      >
        <DialogHeader className="border-b border-gray-200 pb-3.5">
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-3.5 space-y-4 text-sm">
          {/* POS Shortcuts */}
          <section aria-labelledby="quick-help-pos-heading" className="space-y-2.5">
            <h3
              id="quick-help-pos-heading"
              className="flex items-center gap-2 text-sm font-semibold text-gray-900"
            >
              <Keyboard className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>{copy.posSectionTitle}</span>
            </h3>

            <dl className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0">
                  <Kbd>F2</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutChargeLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0">
                  <Kbd>F4</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutSendKitchenLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0 inline-flex items-center gap-1">
                  <Kbd>Alt</Kbd>
                  <span className="text-xs text-gray-500">+</span>
                  <Kbd>1..9</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutSwitchTabsLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0 inline-flex items-center gap-1">
                  <Kbd>Ctrl</Kbd>
                  <span className="text-xs text-gray-500">+</span>
                  <Kbd>K</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutSearchLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0">
                  <Kbd>?</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutHelpLabel}</dd>
              </div>
            </dl>

            <p className="text-xs text-gray-600 leading-relaxed">
              {copy.typingGuardNote}
            </p>
          </section>

          {/* KDS Shortcuts */}
          <section aria-labelledby="quick-help-kds-heading" className="space-y-2.5">
            <h3
              id="quick-help-kds-heading"
              className="flex items-center gap-2 text-sm font-semibold text-gray-900"
            >
              <ChefHat className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>{copy.kdsSectionTitle}</span>
            </h3>

            <dl className="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0">
                  <Kbd>1..9</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutKdsServeLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                <dt className="order-2 shrink-0">
                  <Kbd>Esc</Kbd>
                </dt>
                <dd className="order-1 text-gray-700">{copy.shortcutKdsExitFullscreenLabel}</dd>
              </div>
            </dl>
          </section>

          {/* QZ Tray Pairing Steps */}
          <section aria-labelledby="quick-help-qz-heading" className="space-y-2.5">
            <h3
              id="quick-help-qz-heading"
              className="flex items-center gap-2 text-sm font-semibold text-gray-900"
            >
              <Printer className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>{copy.qzSectionTitle}</span>
            </h3>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 space-y-3">
              <ol className="list-decimal ps-5 space-y-2 text-xs sm:text-sm text-gray-700 leading-relaxed">
                <li>{copy.qzStep1}</li>
                <li>{copy.qzStep2}</li>
                <li>{copy.qzStep3}</li>
              </ol>

              {canManagePosRules && (
                <div>
                  <a
                    href="/ury/pos-profile"
                    className="inline-flex items-center gap-1.5 min-h-9 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{copy.openPosProfileAction}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          </section>
        </div>

        <DialogFooter className="border-t border-gray-200 pt-4">
          <Button
            type="button"
            variant="default"
            className="min-h-11 px-5 font-semibold"
            onClick={() => onOpenChange(false)}
          >
            {copy.closeAction}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
