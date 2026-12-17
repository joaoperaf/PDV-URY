import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Trash2,
  Edit,
  FrownIcon,
  Plus,
  Minus,
  Loader2,
  MessageSquare,
  X,
  MapPin,
  Truck,
  ChefHat,
  Wallet,
  RotateCcw,
} from 'lucide-react';
import { OrderItem, resolveDraftOrderDiscount, usePOSStore } from '../store/pos-store';
import {
  cn,
  Button,
  Input,
  Kbd,
  Spinner,
  showToast,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  isEditableTarget,
  hasOpenModalDialog,
} from '@ury/ui';
import { formatCurrency, parseFrappeError, flt } from '@ury/core';
import { CustomerSelect } from './CustomerSelect';
import ProductDialog from './ProductDialog';
import OrderTypeSelect from './OrderTypeSelect';
import CommentDialog from './CommentDialog';
import OrderTabs from './OrderTabs';
import PaymentDialog from './PaymentDialog';
import { syncOrder, type POSInvoice } from '../lib/order-api';
import { useRootStore } from '../store/root-store';
import type { RootState } from '../store/root-store';
import { DINE_IN } from '../data/order-types';
import { t } from '../i18n';

interface OrderPanelProps {
  /** Abre o painel como drawer/sheet em telas < lg. Em lg+ o painel é sempre visível. */
  isOpen?: boolean;
  onClose?: () => void;
}

const DELIVERY_FEE_PRESETS = [0, 5, 8, 10];
const UNDO_CLEAR_TIMEOUT_MS = 6000;

const OrderPanel = ({ isOpen = false, onClose }: OrderPanelProps) => {
  const {
    activeOrders,
    menuItems,
    removeFromOrder,
    updateQuantity,
    clearOrder,
    restoreOrders,
    setSelectedItem,
    orderLoading,
    isOrderInteractionDisabled,
    isUpdatingOrder,
    posProfile,
    selectedOrderType,
    selectedTable,
    selectedRoom,
    selectedCustomer,
    selectedAggregator,
    resetOrderState,
    paymentModes,
    orderId,
    orderComment,
    setOrderComment,
    deliveryAddress,
    setDeliveryAddress,
    deliveryFee,
    setDeliveryFee,
    draftDiscountAmount,
    isComboDraft,
    comboOffer,
    multiBurgerCombos,
    noOfPax,
    lastModifiedTime,
    activeTabId,
  } = usePOSStore();
  const user = useRootStore((state: RootState) => state.user);
  const fetchOrders = useRootStore((state: RootState) => state.fetchOrders);
  const [editingItem, setEditingItem] = useState<OrderItem | null>(null);
  const [submittingMode, setSubmittingMode] = useState<'send' | 'pay' | null>(null);
  const [showCommentDialog, setShowCommentDialog] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<OrderItem[] | null>(null);
  const [checkoutInvoice, setCheckoutInvoice] = useState<POSInvoice | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const undoTimerRef = useRef<number | null>(null);

  const isSubmitting = submittingMode !== null;

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  // Limpa o snapshot de Desfazer ao trocar de aba ou quando novos itens entram na sacola
  useEffect(() => {
    setUndoSnapshot(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, [activeTabId]);

  useEffect(() => {
    if (activeOrders.length > 0 && undoSnapshot) {
      setUndoSnapshot(null);
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
    }
  }, [activeOrders.length, undoSnapshot]);

  // Foco ao abrir e fechamento por Escape (apenas quando exibido como drawer/sheet)
  useEffect(() => {
    if (!isOpen) return;
    panelRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !showCommentDialog &&
        !showClearConfirm &&
        !editingItem &&
        !checkoutInvoice
      ) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, showCommentDialog, showClearConfirm, editingItem, checkoutInvoice]);

  const calculateItemTotal = (item: OrderItem) => {
    const basePrice = item.selectedVariant?.price || item.price;
    const addonsTotal = item.selectedAddons?.reduce((sum, addon) => sum + addon.price, 0) || 0;
    return flt((basePrice + addonsTotal) * item.quantity, 2);
  };

  const subtotal = flt(
    activeOrders.reduce((sum, item) => sum + calculateItemTotal(item), 0),
    2
  );

  const effectiveDiscount = resolveDraftOrderDiscount(
    activeOrders,
    draftDiscountAmount,
    isComboDraft,
    comboOffer,
    multiBurgerCombos
  );

  const parsedDeliveryFee =
    selectedOrderType === 'Delivery'
      ? Math.max(0, flt(parseFloat((deliveryFee || '').replace(',', '.')) || 0, 2))
      : 0;

  const total = flt(Math.max(0, subtotal - effectiveDiscount) + parsedDeliveryFee, 2);

  const handleEdit = (rawItem: OrderItem) => {
    const targetItem = rawItem.parentUniqueId
      ? activeOrders.find((o) => o.uniqueId === rawItem.parentUniqueId) || rawItem
      : rawItem;

    const catalogMatch = menuItems.find(
      (m) => m.item === targetItem.item || m.id === targetItem.id
    );

    const menuItem = {
      ...(catalogMatch || {}),
      ...targetItem,
      price: catalogMatch?.price ?? targetItem.price,
      variants: targetItem.variants ?? catalogMatch?.variants,
      addons: targetItem.addons ?? catalogMatch?.addons,
      accepts_meat_point:
        typeof targetItem.accepts_meat_point === 'boolean'
          ? targetItem.accepts_meat_point
          : catalogMatch?.accepts_meat_point,
    };
    setSelectedItem(menuItem);
    setEditingItem(targetItem);
  };

  const editingItemAddonQuantities = useMemo(() => {
    if (!editingItem?.uniqueId) return undefined;
    const parentQty = editingItem.quantity > 0 ? editingItem.quantity : 1;
    const linkedChildren = activeOrders.filter(
      (child) => child.parentUniqueId === editingItem.uniqueId
    );
    const map: Record<string, number> = {};
    for (const child of linkedChildren) {
      const addonId = child.item || child.id;
      const perUnit =
        child.addonPerUnitQty && child.addonPerUnitQty > 0
          ? child.addonPerUnitQty
          : Math.max(1, Math.round(child.quantity / parentQty));
      map[addonId] = (map[addonId] || 0) + perUnit;
    }
    return map;
  }, [editingItem, activeOrders]);

  const handleConfirmClearCart = async () => {
    const snapshot = [...activeOrders];
    setShowClearConfirm(false);
    await clearOrder();
    if (snapshot.length > 0) {
      setUndoSnapshot(snapshot);
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      undoTimerRef.current = window.setTimeout(() => {
        setUndoSnapshot(null);
        undoTimerRef.current = null;
      }, UNDO_CLEAR_TIMEOUT_MS);
    }
  };

  const handleUndoClearCart = () => {
    if (!undoSnapshot) return;
    restoreOrders(undoSnapshot);
    setUndoSnapshot(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  };

  const handleCommentSave = (comment: string) => {
    setOrderComment(comment);
  };

  const handleSubmit = async (payNow = false) => {
    try {
      if (!posProfile) {
        throw new Error(t('errors.pos_profile_not_found'));
      }

      if (!user?.name) {
        throw new Error(t('errors.user_not_logged_in'));
      }

      // Validate channel-specific customer & delivery info
      if (selectedOrderType === 'Aggregators') {
        if (!selectedAggregator?.customer) {
          showToast.error(t('errors.select_aggregator'));
          return;
        }
      } else if (selectedOrderType === 'Delivery') {
        if (!selectedCustomer?.id && !selectedCustomer?.name) {
          showToast.error(t('errors.select_customer'));
          return;
        }
        if (!deliveryAddress.trim()) {
          showToast.error(t('errors.enter_delivery_address'));
          return;
        }
      } else if (
        selectedOrderType !== 'Take Away' &&
        !selectedCustomer?.id &&
        !selectedCustomer?.name
      ) {
        showToast.error(t('errors.select_customer'));
        return;
      }

      if (selectedOrderType === DINE_IN && !selectedTable) {
        showToast.error(t('errors.select_table', { order_type: DINE_IN }));
        return;
      }

      setSubmittingMode(payNow ? 'pay' : 'send');

      const resolvedCustomer =
        selectedOrderType === 'Aggregators'
          ? selectedAggregator?.customer
          : selectedCustomer?.id || selectedCustomer?.name || undefined;

      const orderData = {
        items: activeOrders.map((item) => ({
          item: item.id,
          item_name: item.name,
          rate: item.selectedVariant?.price || item.price,
          qty: item.quantity,
          comment: item.comment || undefined,
        })),
        no_of_pax: noOfPax,
        pos_profile: posProfile.name,
        order_type: selectedOrderType,
        table: selectedTable || undefined,
        room: selectedRoom || undefined,
        customer: resolvedCustomer,
        aggregator_id:
          selectedOrderType === 'Aggregators' ? selectedAggregator?.customer : undefined,
        cashier: posProfile.cashier,
        owner: posProfile.owner,
        mode_of_payment: paymentModes[0],
        last_invoice: isUpdatingOrder ? orderId : null,
        last_modified_time: isUpdatingOrder ? lastModifiedTime || undefined : undefined,
        invoice: isUpdatingOrder ? orderId : null,
        waiter: user.name,
        comments: orderComment || undefined,
        delivery_address:
          selectedOrderType === 'Delivery' ? deliveryAddress.trim() : undefined,
        delivery_fee: selectedOrderType === 'Delivery' ? parsedDeliveryFee : undefined,
      };

      const result = await syncOrder(orderData);

      if (
        result?.message &&
        typeof result.message === 'object' &&
        'status' in result.message &&
        result.message.status === 'Failure'
      ) {
        showToast.error(
          isUpdatingOrder ? t('errors.order_modified') : t('errors.order_sync_failed')
        );
        return;
      }

      const syncedInvoice = result?.message as POSInvoice | undefined;
      const wasUpdating = isUpdatingOrder;

      resetOrderState();

      if (payNow && syncedInvoice?.name) {
        onClose?.();
        setCheckoutInvoice(syncedInvoice);
      } else {
        showToast.success(
          wasUpdating ? t('success.order_updated') : t('success.order_created')
        );
      }
    } catch (error) {
      console.error('Failed to sync order:', error);
      showToast.error(parseFrappeError(error, t('errors.failed_process_order')));
    } finally {
      setSubmittingMode(null);
    }
  };

  const EmptyCartUI = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
      {undoSnapshot && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 w-full rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
        >
          <span className="text-xs sm:text-sm font-medium text-amber-950">
            {t('cart.cleared_undo_toast')}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleUndoClearCart}
            className="min-h-10 bg-white border-amber-300 text-amber-950 hover:bg-amber-100 font-semibold gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('cart.undo_action')}</span>
          </Button>
        </div>
      )}

      <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-5">
        <FrownIcon className="w-10 h-10 text-gray-400" aria-hidden="true" />
      </div>

      <h3 className="text-base font-semibold text-gray-900 mb-1.5">
        {t('cart.empty_title')}
      </h3>

      <p className="text-gray-500 text-sm mb-5 max-w-xs leading-relaxed">
        {t('cart.empty_subtitle')}
      </p>

      <div className="flex items-center gap-2 text-blue-700 bg-blue-50 px-3.5 py-2 rounded-lg">
        <Plus className="w-4 h-4" aria-hidden="true" />
        <span className="text-sm font-medium">{t('cart.click_to_add')}</span>
      </div>
      <div className="mt-3 text-xs text-gray-500">{t('cart.options_hint')}</div>
    </div>
  );

  const LoadingOrderUI = () => (
    <div className="h-96">
      <Spinner message={t('cart.loading_order')} />
    </div>
  );

  const isInteractionDisabled = isOrderInteractionDisabled() || isSubmitting;

  const handleSubmitRef = useRef(handleSubmit);
  handleSubmitRef.current = handleSubmit;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.key !== 'F2' && e.key !== 'F4') return;
      if (isEditableTarget(e.target) || hasOpenModalDialog()) return;
      if (isInteractionDisabled || orderLoading || activeOrders.length === 0) return;

      e.preventDefault();
      if (e.key === 'F2') {
        void handleSubmitRef.current(true);
      } else {
        void handleSubmitRef.current(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isInteractionDisabled, orderLoading, activeOrders.length]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <div
        ref={panelRef}
        tabIndex={-1}
        role="complementary"
        aria-label={t('cart.order_summary')}
        className={cn(
          'bg-white border-gray-200 flex-col outline-none z-[45]',
          'fixed inset-x-0 bottom-0 max-h-[88vh] rounded-t-2xl border-t shadow-2xl',
          'md:inset-x-auto md:end-0 md:top-16 md:bottom-0 md:max-h-none md:w-96 md:rounded-none md:border-t-0 md:border-s',
          'lg:bottom-16 lg:z-10 lg:shadow-none lg:flex',
          isOpen ? 'flex' : 'hidden'
        )}
      >
        <div className="p-3.5 border-b border-gray-200 flex-shrink-0 space-y-2.5">
          {onClose && (
            <div className="flex justify-end -mt-1 -mb-1 lg:hidden">
              <Button
                type="button"
                onClick={onClose}
                variant="ghost"
                size="icon"
                className="h-11 w-11 min-h-11 min-w-11"
                aria-label={t('common.close')}
                title={t('common.close')}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </Button>
            </div>
          )}
          <OrderTabs disabled={isInteractionDisabled} />
          <OrderTypeSelect disabled={isInteractionDisabled} />
          <CustomerSelect disabled={isInteractionDisabled} />

          {selectedOrderType === 'Delivery' && (
            <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-2.5 top-3 h-4 w-4 text-gray-400" />
                <Input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  disabled={isInteractionDisabled}
                  placeholder={t('cart.delivery_address_placeholder')}
                  aria-label={t('cart.delivery_address')}
                  className="h-10 bg-white pl-8 text-xs sm:text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-32 shrink-0">
                  <Truck className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-gray-400" />
                  <Input
                    type="number"
                    min="0"
                    step="0.50"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    disabled={isInteractionDisabled}
                    placeholder={t('cart.delivery_fee_placeholder')}
                    aria-label={t('cart.delivery_fee')}
                    className="h-10 bg-white pl-8 pr-2 text-right text-xs tabular-nums"
                  />
                </div>
                <div className="flex flex-1 items-center gap-1.5 overflow-x-auto">
                  {DELIVERY_FEE_PRESETS.map((feeVal) => {
                    const active =
                      deliveryFee !== '' && Math.abs(parsedDeliveryFee - feeVal) < 0.005;
                    return (
                      <Button
                        key={feeVal}
                        type="button"
                        variant={active ? 'default' : 'outline'}
                        size="sm"
                        disabled={isInteractionDisabled}
                        onClick={() => setDeliveryFee(feeVal === 0 ? '0' : String(feeVal))}
                        className={cn(
                          'shrink-0 min-h-10 h-10 px-2.5 text-xs font-medium tabular-nums',
                          !active && 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                        )}
                      >
                        {feeVal === 0 ? t('cart.free_delivery') : `R$ ${feeVal}`}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {orderLoading ? (
          <LoadingOrderUI />
        ) : activeOrders.length === 0 ? (
          <EmptyCartUI />
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-3.5">
              {activeOrders.map((item) => {
                const isLinkedAddon = Boolean(item.parentUniqueId);

                return (
                  <div
                    key={item.uniqueId}
                    className={cn(
                      'flex flex-col py-3 border-b border-gray-100 gap-2',
                      isLinkedAddon && 'ps-3 bg-gray-50/60 rounded-lg my-1 px-2.5 py-2.5',
                      isInteractionDisabled && 'opacity-50'
                    )}
                  >
                    {/* Top row: item info on the left, Edit & Remove safely separated from +/- stepper */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <h3
                          className={cn(
                            'font-medium text-gray-900 leading-snug',
                            isLinkedAddon ? 'text-xs sm:text-sm text-gray-700' : 'text-sm font-semibold'
                          )}
                        >
                          {isLinkedAddon ? `+ ${item.name}` : item.name}
                        </h3>
                        {item.selectedVariant && (
                          <p className="text-xs text-gray-600">{item.selectedVariant.name}</p>
                        )}
                        {item.selectedAddons && item.selectedAddons.length > 0 && (
                          <p className="text-xs text-gray-500">
                            {item.selectedAddons.map((addon) => addon.name).join(', ')}
                          </p>
                        )}
                        {item.comment && item.comment.trim() && (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200/70 rounded px-1.5 py-0.5 mt-1 inline-block max-w-full truncate">
                            {item.comment.trim()}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          onClick={() => handleEdit(item)}
                          variant="ghost"
                          size="icon"
                          className="text-blue-700 hover:text-blue-800 hover:bg-blue-50 h-11 w-11 min-h-11 min-w-11 rounded-lg"
                          title={t('cart.edit_item')}
                          aria-label={`${t('cart.edit_item')}: ${item.name}`}
                          disabled={isInteractionDisabled}
                        >
                          <Edit className="w-4 h-4" aria-hidden="true" />
                        </Button>

                        <Button
                          type="button"
                          onClick={() => removeFromOrder(item.uniqueId!)}
                          variant="ghost"
                          size="icon"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 h-11 w-11 min-h-11 min-w-11 rounded-lg"
                          title={t('cart.remove_item')}
                          aria-label={`${t('cart.remove_item')}: ${item.name}`}
                          disabled={isInteractionDisabled}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {/* Bottom row: line subtotal on the left, 44px +/- stepper isolated on the right */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-900 font-semibold text-sm tabular-nums">
                        {formatCurrency(calculateItemTotal(item))}
                      </span>

                      {isLinkedAddon ? (
                        <span className="inline-flex items-center rounded-full bg-white border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600 tabular-nums">
                          {t('order.qty_label', { qty: item.quantity })}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            onClick={() => {
                              const newQuantity = Math.max(
                                0,
                                Math.round((item.quantity - 1) * 1000) / 1000
                              );
                              if (newQuantity <= 0) {
                                removeFromOrder(item.uniqueId!);
                              } else {
                                updateQuantity(item.uniqueId!, newQuantity);
                              }
                            }}
                            variant="outline"
                            size="icon"
                            aria-label={`${t('cart.decrease_qty')}: ${item.name}`}
                            className="w-11 h-11 min-w-11 min-h-11 rounded-full"
                            disabled={isInteractionDisabled}
                          >
                            <Minus className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <span className="min-w-7 text-center text-sm font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <Button
                            type="button"
                            onClick={() =>
                              updateQuantity(
                                item.uniqueId!,
                                Math.round((item.quantity + 1) * 1000) / 1000
                              )
                            }
                            variant="outline"
                            size="icon"
                            aria-label={`${t('cart.increase_qty')}: ${item.name}`}
                            className="w-11 h-11 min-w-11 min-h-11 rounded-full"
                            disabled={isInteractionDisabled}
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {activeOrders.length > 0 && (
                <Button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  variant="ghost"
                  size="sm"
                  className="w-full min-h-11 text-red-700 hover:text-red-800 hover:bg-red-50 mt-2 mb-2 font-medium gap-1.5"
                  disabled={isInteractionDisabled}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>{t('cart.clear_cart')}</span>
                </Button>
              )}
            </div>

            <div className="p-3.5 border-t border-gray-200 flex-shrink-0 bg-white">
              <div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-gray-500">
                <span>{t('cart.order_summary')}</span>
                <span className="tabular-nums">
                  {activeOrders
                    .filter((item) => !item.parentUniqueId)
                    .reduce((sum, item) => sum + item.quantity, 0)}{' '}
                  {t('cart.items')}
                </span>
              </div>

              {effectiveDiscount > 0 && (
                <div className="mb-1.5 flex items-center justify-between text-xs text-emerald-700">
                  <span className="font-medium">{t('payment.discount')}</span>
                  <span className="font-semibold tabular-nums">
                    -{formatCurrency(effectiveDiscount)}
                  </span>
                </div>
              )}

              {parsedDeliveryFee > 0 && (
                <div className="mb-1.5 flex items-center justify-between text-xs text-gray-600">
                  <span>{t('cart.delivery_fee')}</span>
                  <span className="font-medium tabular-nums">
                    +{formatCurrency(parsedDeliveryFee)}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center border-t border-gray-100 pt-2.5 mb-3">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    onClick={() => setShowCommentDialog(true)}
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'min-h-11 h-11 px-3 gap-1.5 text-xs font-medium',
                      orderComment
                        ? 'text-blue-700 bg-blue-50 hover:bg-blue-100'
                        : 'text-gray-600 hover:text-gray-900'
                    )}
                    disabled={isInteractionDisabled}
                    title={orderComment ? t('cart.edit_comment') : t('cart.add_comment')}
                    aria-label={orderComment ? t('cart.edit_comment') : t('cart.add_comment')}
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    <span>{t('cart.notes_short')}</span>
                  </Button>
                  <span className="text-base font-semibold text-gray-700">
                    {t('cart.total')}
                  </span>
                </div>
                <span className="text-2xl font-bold tabular-nums text-gray-900">
                  {formatCurrency(total)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  onClick={() => void handleSubmit(false)}
                  variant="outline"
                  size="lg"
                  aria-keyshortcuts="F4"
                  title={`${isUpdatingOrder ? t('cart.update_order') : t('cart.send_to_kitchen')} (F4)`}
                  className="w-full min-h-11 px-2 text-xs font-semibold gap-1"
                  disabled={isInteractionDisabled}
                >
                  {submittingMode === 'send' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {isUpdatingOrder ? t('cart.updating_order') : t('cart.processing_order')}
                      </span>
                    </>
                  ) : (
                    <>
                      <ChefHat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {isUpdatingOrder ? t('cart.update_order') : t('cart.send_to_kitchen')}
                      </span>
                      <Kbd aria-hidden="true" className="hidden lg:inline-flex px-1 py-0.5">
                        F4
                      </Kbd>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  onClick={() => void handleSubmit(true)}
                  variant="default"
                  size="lg"
                  aria-keyshortcuts="F2"
                  title={`${t('cart.charge_and_send')} (F2)`}
                  className="w-full min-h-11 px-2 text-xs font-semibold gap-1"
                  disabled={isInteractionDisabled}
                >
                  {submittingMode === 'pay' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('cart.processing_order')}</span>
                    </>
                  ) : (
                    <>
                      <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('cart.charge_and_send')}</span>
                      <Kbd
                        variant="onPrimary"
                        aria-hidden="true"
                        className="hidden lg:inline-flex px-1 py-0.5"
                      >
                        F2
                      </Kbd>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </>
        )}

        {editingItem && (
          <ProductDialog
            onClose={() => {
              setEditingItem(null);
              setSelectedItem(null);
            }}
            editMode
            initialVariant={editingItem.selectedVariant}
            initialAddons={editingItem.selectedAddons}
            initialAddonQuantities={editingItemAddonQuantities}
            initialQuantity={editingItem.quantity}
            itemToReplace={editingItem}
          />
        )}

        <CommentDialog
          isOpen={showCommentDialog}
          onClose={() => setShowCommentDialog(false)}
          onSave={handleCommentSave}
          initialComment={orderComment}
        />

        <Dialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
          <DialogContent size="sm" showCloseButton onClose={() => setShowClearConfirm(false)}>
            <DialogHeader>
              <DialogTitle>{t('cart.clear_confirm_title')}</DialogTitle>
              <DialogDescription>{t('cart.clear_confirm_description')}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setShowClearConfirm(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="danger"
                className="min-h-11"
                onClick={() => void handleConfirmClearCart()}
              >
                {t('cart.clear_confirm_action')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {checkoutInvoice && (
        <PaymentDialog
          onClose={() => setCheckoutInvoice(null)}
          grandTotal={flt(checkoutInvoice.grand_total, 2)}
          roundedTotal={flt(checkoutInvoice.rounded_total ?? checkoutInvoice.grand_total, 2)}
          invoice={checkoutInvoice.name}
          customer={checkoutInvoice.customer}
          posProfile={checkoutInvoice.pos_profile || posProfile?.name || ''}
          table={checkoutInvoice.restaurant_table || null}
          cashier={checkoutInvoice.cashier || posProfile?.cashier || ''}
          owner={checkoutInvoice.owner || posProfile?.owner || posProfile?.cashier || ''}
          fetchOrders={fetchOrders}
          clearSelectedOrder={() => setCheckoutInvoice(null)}
          discountPercentage={checkoutInvoice.additional_discount_percentage}
          discountAmount={checkoutInvoice.discount_amount}
        />
      )}
    </>
  );
};

export default OrderPanel;
