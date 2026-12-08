import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './dialog';
import { Button } from './button';

export interface ClearCacheDialogLabels {
  title: string;
  description: string;
  cancelAction: string;
  discardAndClearAction: string;
  keepOrdersAndClearAction: string;
}

export interface ClearCacheDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pendingTabCount: number;
  totalItems: number;
  onConfirmPreserve: () => void;
  onConfirmDiscard: () => void;
  labels?: Partial<ClearCacheDialogLabels>;
}

export const ClearCacheDialog: React.FC<ClearCacheDialogProps> = ({
  open,
  onOpenChange,
  pendingTabCount,
  totalItems,
  onConfirmPreserve,
  onConfirmDiscard,
  labels: labelOverrides,
}) => {
  const defaultDescription =
    totalItems > 0
      ? `Encontramos ${pendingTabCount} aba(s) com pedido em espera (${totalItems} item/itens) neste navegador. Você pode limpar o cache mantendo seus pedidos abertos ou descartar todos os rascunhos locais.`
      : `Encontramos ${pendingTabCount} aba(s) com rascunho de pedido aberto neste navegador. Você pode limpar o cache mantendo seus pedidos ou descartar todos os rascunhos locais.`;

  const copy: ClearCacheDialogLabels = {
    title: 'Pedidos em espera no caixa',
    description: defaultDescription,
    cancelAction: 'Cancelar',
    discardAndClearAction: 'Descartar rascunhos e limpar',
    keepOrdersAndClearAction: 'Manter pedidos e limpar cache',
    ...labelOverrides,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="2xl"
        showCloseButton
        onClose={() => onOpenChange(false)}
      >
        <DialogHeader>
          <div className="flex items-start gap-3 text-left">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <DialogTitle>{copy.title}</DialogTitle>
              <DialogDescription className="leading-relaxed">
                {copy.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onOpenChange(false)}
          >
            {copy.cancelAction}
          </Button>
          <Button
            type="button"
            variant="danger"
            className="min-h-11"
            onClick={onConfirmDiscard}
          >
            {copy.discardAndClearAction}
          </Button>
          <Button
            type="button"
            variant="default"
            className="min-h-11 font-semibold"
            onClick={onConfirmPreserve}
          >
            {copy.keepOrdersAndClearAction}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
