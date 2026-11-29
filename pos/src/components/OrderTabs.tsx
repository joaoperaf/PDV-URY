import { Plus, X, FilePlus2 as FilePlusCorner, FilePenLine } from 'lucide-react';
import { usePOSStore, generateCartHash } from '../store/pos-store';
import {
  cn,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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

  return (
    <div ref={scrollContainerRef} className="flex overflow-x-auto">
      <div className="flex items-center p-1 bg-gray-100/80 rounded-lg min-w-max gap-1 w-full">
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
                'group flex items-center gap-1 px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all rounded-md flex-shrink-0',
                isActive
                  ? 'text-primary-800 bg-white shadow-sm border border-gray-200'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-white/60',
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
              {isDraft ? (
                <FilePenLine className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : (
                <FilePlusCorner className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              )}

              <button
                type="button"
                onClick={() => !disabled && switchTab(tab.id)}
                disabled={disabled}
                className="focus:outline-none"
              >
                {tab.name}
              </button>

              <button
                type="button"
                onClick={(e) => handleCloseClick(e, tab.id)}
                disabled={disabled}
                className={cn(
                  'ml-0.5 rounded-full p-0.5 transition-colors focus:outline-none',
                  isActive
                    ? 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                    : 'text-gray-400 hover:text-gray-700 hover:bg-gray-200'
                )}
                title={t('tabs.close_order')}
                aria-label={t('tabs.close_order')}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 flex-shrink-0 text-gray-600 hover:text-primary-600 rounded-md hover:bg-white ms-auto"
          onClick={() => !disabled && addTab()}
          disabled={disabled}
          title={t('tabs.new_order')}
          aria-label={t('tabs.new_order')}
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>

      <Dialog open={!!confirmCloseTabId} onOpenChange={(open) => !open && setConfirmCloseTabId(null)}>
        <DialogContent size="sm" showCloseButton onClose={() => setConfirmCloseTabId(null)}>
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

          <DialogFooter>
            {closeActionType === 'discard' ? (
              <>
                <Button variant="outline" onClick={() => setConfirmCloseTabId(null)}>
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (confirmCloseTabId) {
                      closeTab(confirmCloseTabId);
                      setConfirmCloseTabId(null);
                    }
                  }}
                >
                  {t('tabs.remove_confirm')}
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setConfirmCloseTabId(null)}>
                {t('common.cancel')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OrderTabs;
