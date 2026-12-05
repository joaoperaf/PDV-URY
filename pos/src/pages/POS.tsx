import { useRef, useState } from 'react';
import { t } from '../i18n';
import { Sparkles, ShoppingCart } from 'lucide-react';
import { formatCurrency, flt } from '@ury/core';
import Sidebar, { getCategoryLabel } from '../components/Sidebar';
import OrderPanel from '../components/OrderPanel';
import ProductDialog from '../components/ProductDialog';
import MenuList from '../components/MenuList';
import { MenuItem, usePOSStore } from '../store/pos-store';
import { cn, Button, Spinner, StateMessage } from '@ury/ui';
import InitialLoader from '../components/InitialLoader';

export default function POS() {
  const {
    quickFilter,
    setQuickFilter,
    setSelectedItem,
    addToOrder,
    loading,
    error,
    isMenuInteractionDisabled,
    isInitializing,
    activeOrders,
    menuItems,
    categories,
    selectedCategory,
    setSelectedCategory,
    selectedOrderType,
    deliveryFee,
  } = usePOSStore();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cartTriggerRef = useRef<HTMLButtonElement>(null);

  const closeCart = () => {
    setIsCartOpen(false);
    requestAnimationFrame(() => cartTriggerRef.current?.focus());
  };

  const handleAddItem = (item: MenuItem) => {
    if (isMenuInteractionDisabled()) return;
    addToOrder({ ...item, quantity: 1 });
  };

  const handleOpenItemOptions = (item: MenuItem) => {
    if (isMenuInteractionDisabled()) return;
    setSelectedItem(item);
    setIsDialogOpen(true);
  };

  const specialCount = menuItems.filter((item) => item.special_dish === 1).length;
  const cartCount = activeOrders.reduce((sum, item) => sum + item.quantity, 0);
  const parsedDeliveryFee =
    selectedOrderType === 'Delivery'
      ? Math.max(0, flt(parseFloat((deliveryFee || '').replace(',', '.')) || 0, 2))
      : 0;
  const itemsSubtotal = flt(
    activeOrders.reduce((sum, item) => {
      const base = item.selectedVariant?.price || item.price;
      const addons = item.selectedAddons?.reduce((a, ad) => a + ad.price, 0) || 0;
      return sum + (base + addons) * item.quantity;
    }, 0),
    2
  );
  const cartTotal = cartCount > 0 ? flt(itemsSubtotal + parsedDeliveryFee, 2) : 0;

  if (isInitializing) {
    return <InitialLoader />;
  }

  if (error) {
    return (
      <StateMessage
        variant="error"
        title={t('common.error_loading_pos')}
        description={error}
        actionLabel={t('common.retry')}
        onAction={() => window.location.reload()}
        className="h-screen"
      />
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Spinner message={t('common.loading_menu_items')} />
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar disabled={isMenuInteractionDisabled()} />
      <div className="flex-1 flex flex-col h-full overflow-hidden lg:pe-96">
        {/* Categorias (mobile): faixa horizontal integrada com Destaques, substitui a sidebar < md */}
        <div
          className="md:hidden flex shrink-0 gap-2 overflow-x-auto border-b border-gray-200 bg-white px-4 py-2"
          role="tablist"
          aria-label={t('pos_sidebar.categories')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === '' && quickFilter === 'all'}
            disabled={isMenuInteractionDisabled()}
            onClick={() => {
              setQuickFilter('all');
              setSelectedCategory('');
            }}
            className={cn(
              'shrink-0 min-h-10 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50',
              selectedCategory === '' && quickFilter === 'all'
                ? 'bg-primary text-primary-foreground'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            )}
          >
            {t('common.all')}
          </button>

          {specialCount > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={quickFilter === 'special'}
              disabled={isMenuInteractionDisabled()}
              onClick={() => {
                setSelectedCategory('');
                setQuickFilter(quickFilter === 'special' ? 'all' : 'special');
              }}
              className={cn(
                'shrink-0 min-h-10 inline-flex items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50',
                quickFilter === 'special'
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('menu.special_items')}
            </button>
          )}

          {categories.map((c) => {
            const active = selectedCategory === c.name && quickFilter === 'all';
            return (
              <button
                key={c.name}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={isMenuInteractionDisabled()}
                onClick={() => {
                  setQuickFilter('all');
                  setSelectedCategory(c.name);
                }}
                className={cn(
                  'shrink-0 min-h-10 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                )}
              >
                {getCategoryLabel(c.label, c.name)}
              </button>
            );
          })}
        </div>

        <MenuList onAddItem={handleAddItem} onOpenItemOptions={handleOpenItemOptions} />

        {/* Barra de resumo (tablet/mobile): mantém total e acesso ao pedido sempre alcançáveis */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 bg-white p-3 lg:hidden">
          <div className="min-w-0">
            <div className="text-xs text-gray-500">
              {cartCount} {t('cart.items')}
            </div>
            <div className="text-lg font-bold tabular-nums text-gray-950">
              {formatCurrency(cartTotal)}
            </div>
          </div>
          <Button
            ref={cartTriggerRef}
            type="button"
            size="lg"
            onClick={() => setIsCartOpen(true)}
            aria-expanded={isCartOpen}
            className="gap-2 font-semibold"
          >
            <ShoppingCart className="h-4 w-4" />
            {t('cart.order_summary')}
          </Button>
        </div>
      </div>
      <OrderPanel isOpen={isCartOpen} onClose={closeCart} />
      {isDialogOpen && <ProductDialog onClose={() => setIsDialogOpen(false)} />}
    </div>
  );
}
