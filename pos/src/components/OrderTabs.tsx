import { Plus, X, FilePlus2 as FilePlusCorner, FilePenLine } from 'lucide-react';
import { usePOSStore, generateCartHash } from '../store/pos-store';
import {
  cn,
  Button,
  Kbd,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  isEditableTarget,
  hasOpenModalDialog,
} from '@ury/ui';
import { useRef, useEffect, useState } from 'react';
import { t } from '../i18n';

const OrderTabs = ({ disabled }: { disabled?: boolean }) => {
  const store = usePOSStore();
  const { tabOrder, activeTabId, switchTab, addTab, closeTab, heldTabs, orderId } = store;

  const [confirmCloseTabId, setConfirmCloseTabId] = useState<string | null>(null);
  const [closeActionType, setCloseActionType] = useState<'discard' | 'unsaved'>('discard');

  const [draggedTabIndex, setDraggedTabIndex] = useState<number | null>(null);
  const [dragOverTabIndex, setDragOverTabIndex] = useState<number | null>(null);

  const handleCloseClick = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    if (disabled) return;

    let state = usePOSStore.getState();
    if (state.activeTabId !== tabId) {
      switchTab(tabId);
      state = usePOSStore.getState();
    }

    if (state.activeOrders.length === 0) {
      closeTab(tabId);
    } else if (!state.isUpdatingOrder) {
      setCloseActionType('discard');
      setConfirmCloseTabId(tabId);
    } else {
      const currentHash = generateCartHash(state);
      if (currentHash !== state.originalCartHash) {
        setCloseActionType('unsaved');
        setConfirmCloseTabId(tabId);
      } else {
        closeTab(tabId);
      }
    }
  };

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTabRef.current && scrollContainerRef.current) {
      activeTabRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeTabId, tabOrder.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing) return;
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (disabled || isEditableTarget(e.target) || hasOpenModalDialog()) return;

      const codeMatch = /^Digit([1-9])$/.exec(e.code);
      const keyMatch = /^[1-9]$/.exec(e.key);
      const digitStr = codeMatch ? codeMatch[1] : keyMatch ? keyMatch[0] : null;
      if (!digitStr) return;

      const targetTab = tabOrder[Number(digitStr) - 1];
      if (!targetTab) return;

      e.preventDefault();
      switchTab(targetTab.id);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, tabOrder, switchTab]);

  const handleConfirmDiscardAndClose = () => {
    if (confirmCloseTabId) {
      closeTab(confirmCloseTabId);
      setConfirmCloseTabId(null);
    }
  };

  return (
    <div ref={scrollContainerRef} className="flex overflow-x-auto">
      <div className="flex items-center p-1 bg-gray-100 rounded-lg min-w-max gap-1.5 w-full">
        {tabOrder.map((tab, index) => {
          const isActive = activeTabId === tab.id;
          const isDraft = isActive ? !!orderId : !!heldTabs[tab.id]?.orderId;

          return (
            <div
              key={tab.id}
              ref={isActive ? activeTabRef : null}
              draggable={!disabled}
              onDragStart={(e) => {
                setDraggedTabIndex(index);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', tab.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverTabIndex !== index) {
                  setDragOverTabIndex(index);
                }
              }}
              onDragLeave={() => {
                if (dragOverTabIndex === index) {
                  setDragOverTabIndex(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedTabIndex !== null && draggedTabIndex !== index) {
                  store.reorderTabs(draggedTabIndex, index);
                }
                setDraggedTabIndex(null);
                setDragOverTabIndex(null);
              }}
              onDragEnd={() => {
                setDraggedTabIndex(null);
                setDragOverTabIndex(null);
              }}
              className={cn(
                'group flex items-center min-h-11 ps-2.5 pe-1 text-xs sm:text-sm font-medium whitespace-nowrap transition-all rounded-md flex-shrink-0',
                isActive
                  ? 'text-primary-800 bg-white shadow-sm border border-gray-200'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50',
                disabled && 'opacity-50 cursor-not-allowed',
                !disabled && 'cursor-grab active:cursor-grabbing',
                draggedTabIndex === index && 'opacity-40 scale-95',
                dragOverTabIndex === index &&
                  draggedTabIndex !== index &&
                  (draggedTabIndex !== null && draggedTabIndex > index
                    ? 'shadow-[-2px_0_0_0_#0ea5e9]'
                    : 'shadow-[2px_0_0_0_#0ea5e9]')
              )}
            >
              <Button
                type="button"
                variant="ghost"
                onClick={() => !disabled && switchTab(tab.id)}
                disabled={disabled}
                aria-keyshortcuts={index < 9 ? `Alt+${index + 1}` : undefined}
                title={index < 9 ? `${tab.name} (Alt+${index + 1})` : tab.name}
                className="min-h-10 h-10 px-1.5 py-0 gap-1.5 font-medium text-current hover:bg-transparent focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {isDraft ? (
                  <FilePenLine className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                ) : (
                  <FilePlusCorner className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                )}
                <span>{tab.name}</span>
                {index < 9 && (
                  <Kbd aria-hidden="true" className="hidden lg:inline-flex px-1 py-0.5">
                    Alt+{index + 1}
                  </Kbd>
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={(e) => handleCloseClick(e, tab.id)}
                disabled={disabled}
                className={cn(
                  'ms-0.5 h-10 w-10 min-h-10 min-w-10 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary-500',
                  isActive
                    ? 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200/80'
                )}
                title={`${t('tabs.close_order')}: ${tab.name}`}
                aria-label={`${t('tabs.close_order')}: ${tab.name}`}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          );
        })}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 min-h-11 min-w-11 flex-shrink-0 text-gray-700 hover:text-primary-700 rounded-md hover:bg-white ms-auto focus-visible:ring-2 focus-visible:ring-primary-500"
          onClick={() => !disabled && addTab()}
          disabled={disabled}
          title={t('tabs.new_order')}
          aria-label={t('tabs.new_order')}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>

      <Dialog open={!!confirmCloseTabId} onOpenChange={(open) => !open && setConfirmCloseTabId(null)}>
        <DialogContent size="md" showCloseButton onClose={() => setConfirmCloseTabId(null)}>
          <DialogHeader>
            <DialogTitle>
              {closeActionType === 'discard' ? t('tabs.remove_title') : t('tabs.unsaved_title')}
            </DialogTitle>
            <DialogDescription>
              {closeActionType === 'discard'
                ? t('tabs.remove_description')
                : t('tabs.unsaved_description')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-2">
            {closeActionType === 'discard' ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => setConfirmCloseTabId(null)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  className="min-h-11"
                  onClick={handleConfirmDiscardAndClose}
                >
                  {t('tabs.remove_confirm')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => setConfirmCloseTabId(null)}
                >
                  {t('tabs.back_to_order')}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  className="min-h-11"
                  onClick={handleConfirmDiscardAndClose}
                >
                  {t('tabs.discard_and_close')}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OrderTabs;
