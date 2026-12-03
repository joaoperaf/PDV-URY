import React, { useState, useEffect, ChangeEvent } from 'react';
import { X, Plus, Minus, Flame, Check } from 'lucide-react';
import {
  OrderItem,
  generateOrderItemUniqueId,
  usePOSStore,
} from '../store/pos-store';
import { cn, Button, Dialog, DialogContent, Input } from '@ury/ui';
import { formatCurrency, db, flt } from '@ury/core';
import { t } from '../i18n';

interface Variant {
  id: string;
  name: string;
  price: number;
}

interface Addon {
  id: string;
  name: string;
  price: number;
  category?: 'sides' | 'drinks' | 'desserts';
}

interface FrappeItemLinkEntry {
  item: string;
}

interface FrappeItemDoc {
  image?: string;
  custom_pos_add_on_items?: FrappeItemLinkEntry[];
  custom_pos_item_variants?: FrappeItemLinkEntry[];
}

interface ProductDialogProps {
  onClose: () => void;
  editMode?: boolean;
  initialVariant?: Variant;
  initialAddons?: Array<Omit<Addon, 'category'>>;
  initialAddonQuantities?: Record<string, number>;
  initialQuantity?: number;
  itemToReplace?: OrderItem;
}

const DONENESS_KEYS = ['rare', 'medium', 'well_done'] as const;
const QUICK_NOTE_KEYS = [
  'no_onion',
  'no_pickles',
  'no_sauce',
  'no_salad',
  'toasted_bun',
  'cut_in_half',
] as const;

function isBeverageOrDessert(course?: string, name?: string): boolean {
  const hay = `${course || ''} ${name || ''}`.toLowerCase();
  return (
    hay.includes('beverage') ||
    hay.includes('bebida') ||
    hay.includes('drink') ||
    hay.includes('refrigerante') ||
    hay.includes('suco') ||
    hay.includes('cerveja') ||
    hay.includes('água') ||
    hay.includes('agua') ||
    hay.includes('coffee') ||
    hay.includes('café') ||
    hay.includes('sobremesa') ||
    hay.includes('dessert')
  );
}

const ProductDialog: React.FC<ProductDialogProps> = ({
  onClose,
  editMode = false,
  initialAddons = [],
  initialAddonQuantities,
  initialQuantity,
  itemToReplace,
}) => {
  const {
    selectedItem,
    addToOrder,
    removeFromOrder,
    setSelectedItem,
    menuItems,
  } = usePOSStore();

  const [itemDoc, setItemDoc] = useState<FrappeItemDoc | null>(null);
  const [isItemLoading, setIsItemLoading] = useState(false);

  const donenessOptions = DONENESS_KEYS.map((key) => ({
    key,
    label: t(`product_dialog.doneness_${key}`),
  }));

  const quickNoteOptions = QUICK_NOTE_KEYS.map((key) => ({
    key,
    label: t(`product_dialog.quick_${key}`),
  }));

  const [selectedDoneness, setSelectedDoneness] = useState<string>('');
  const [selectedQuickNotes, setSelectedQuickNotes] = useState<string[]>([]);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>(() => {
    if (initialAddonQuantities && Object.keys(initialAddonQuantities).length > 0) {
      return { ...initialAddonQuantities };
    }
    const map: Record<string, number> = {};
    for (const addon of initialAddons) {
      map[addon.id] = (map[addon.id] || 0) + 1;
    }
    return map;
  });
  const [quantity, setQuantity] = useState<string>(
    editMode ? initialQuantity?.toString() || '1' : '1'
  );
  const [comments, setComments] = useState<string>('');

  // Parse existing comment tokens when opening in editMode
  useEffect(() => {
    if (!selectedItem) return;

    if (editMode) {
      if (initialAddonQuantities) {
        setAddonQuantities({ ...initialAddonQuantities });
      }
      if (itemToReplace?.comment) {
        const donenessLabels = donenessOptions.map((d) => d.label);
        const quickLabels = quickNoteOptions.map((q) => q.label);
        const parts = itemToReplace.comment
          .split('|')
          .map((p) => p.trim())
          .filter(Boolean);

        let foundDoneness = '';
        const foundQuick: string[] = [];
        const freeParts: string[] = [];

        for (const part of parts) {
          if (!foundDoneness && donenessLabels.includes(part)) {
            foundDoneness = part;
          } else if (quickLabels.includes(part)) {
            foundQuick.push(part);
          } else if (!part.startsWith('+')) {
            freeParts.push(part);
          }
        }

        setSelectedDoneness(foundDoneness);
        setSelectedQuickNotes(foundQuick);
        setComments(freeParts.join(' | '));
      } else {
        setSelectedDoneness('');
        setSelectedQuickNotes([]);
        setComments('');
      }
    } else if (!editMode) {
      setQuantity('1');
      setSelectedDoneness('');
      setSelectedQuickNotes([]);
      setAddonQuantities({});
      setComments('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItem?.item, editMode, itemToReplace?.uniqueId]);

  // Single fetch for Item doc (variants & add-ons)
  useEffect(() => {
    if (!selectedItem) {
      setItemDoc(null);
      setIsItemLoading(false);
      return;
    }
    setIsItemLoading(true);
    db.getDoc('Item', selectedItem.item)
      .then((doc: FrappeItemDoc) => {
        setItemDoc(doc);
      })
      .catch(() => {
        setItemDoc(null);
      })
      .finally(() => {
        setIsItemLoading(false);
      });
  }, [selectedItem]);

  if (!selectedItem) return null;

  const addonDetails: Array<{ id: string; name: string; price: number }> = Array.isArray(
    selectedItem.addons
  )
    ? selectedItem.addons.map((addon) => ({
        id: addon.id,
        name: addon.name,
        price: Number(addon.price || 0),
      }))
    : Array.isArray(itemDoc?.custom_pos_add_on_items)
      ? itemDoc.custom_pos_add_on_items
          .map((entry: FrappeItemLinkEntry) => {
            const menuAddon = menuItems.find((menuItem) => menuItem.item === entry.item);
            return menuAddon
              ? {
                  id: menuAddon.item,
                  name: menuAddon.item_name,
                  price: Number(menuAddon.price),
                }
              : {
                  id: entry.item,
                  name: entry.item,
                  price: 0,
                };
          })
          .filter(Boolean)
      : [];

  const variantDetails: Array<{ id: string; name: string; price: number }> = Array.isArray(
    itemDoc?.custom_pos_item_variants
  )
    ? itemDoc.custom_pos_item_variants
        .map((entry: FrappeItemLinkEntry) => {
          const menuVariant = menuItems.find((menuItem) => menuItem.item === entry.item);
          return menuVariant
            ? {
                id: menuVariant.item,
                name: menuVariant.item_name,
                price: Number(menuVariant.price),
              }
            : {
                id: entry.item,
                name: entry.item,
                price: 0,
              };
        })
        .filter(Boolean)
    : [];

  const showMeatPointOptions =
    typeof selectedItem.accepts_meat_point === 'boolean'
      ? selectedItem.accepts_meat_point
      : !isBeverageOrDessert(
          selectedItem.course_label || selectedItem.course,
          selectedItem.item_name || selectedItem.name
        );

  const showQuickNoteChips = !isBeverageOrDessert(
    selectedItem.course_label || selectedItem.course,
    selectedItem.item_name || selectedItem.name
  );

  const basePrice = selectedItem.price ? Number(selectedItem.price) : 0;
  const numericQuantity = quantity === '' ? 0 : parseFloat(quantity);
  const addonsUnitTotal = addonDetails.reduce(
    (sum, addon) => sum + addon.price * (addonQuantities[addon.id] || 0),
    0
  );
  const total = flt((basePrice + addonsUnitTotal) * (numericQuantity || 0), 2);

  const handleQuantityChange = (value: string) => {
    if (!/^\d*\.?\d*$/.test(value)) return;
    setQuantity(value);
  };

  const handleIncrement = () => {
    const currentNum = quantity === '' ? 0 : parseFloat(quantity);
    if (currentNum < 99) {
      setQuantity(String(Math.round((currentNum + 1) * 1000) / 1000));
    }
  };

  const handleDecrement = () => {
    const currentNum = quantity === '' ? 0 : parseFloat(quantity);
    if (currentNum > 1) {
      setQuantity(String(Math.round((currentNum - 1) * 1000) / 1000));
    }
  };

  const toggleQuickNote = (label: string) => {
    setSelectedQuickNotes((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const updateAddonQty = (addonId: string, delta: number) => {
    setAddonQuantities((prev) => {
      const next = Math.max(0, Math.min(10, (prev[addonId] || 0) + delta));
      const updated = { ...prev };
      if (next === 0) {
        delete updated[addonId];
      } else {
        updated[addonId] = next;
      }
      return updated;
    });
  };

  const handleVariantClick = (variantId: string) => {
    const menuVariant = menuItems.find((m) => m.item === variantId);
    if (menuVariant) {
      setSelectedItem(menuVariant);
    }
  };

  const handleClose = () => {
    setSelectedItem(null);
    onClose();
  };

  const handleAddToOrder = () => {
    const parsedQty = typeof quantity === 'string' ? parseFloat(quantity) : quantity;
    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      return;
    }

    if (editMode && itemToReplace?.uniqueId) {
      removeFromOrder(itemToReplace.uniqueId);
    }

    const chosenAddons = addonDetails
      .map((addon) => ({ ...addon, qty: addonQuantities[addon.id] || 0 }))
      .filter((addon) => addon.qty > 0);

    const addonSummary = chosenAddons.map((a) => `+${a.qty}x ${a.name}`);
    const noteParts = [
      selectedDoneness,
      ...selectedQuickNotes,
      comments.trim(),
      ...addonSummary,
    ].filter(Boolean);

    const mainOrderItem: OrderItem = {
      ...selectedItem,
      parentUniqueId: undefined,
      addonPerUnitQty: undefined,
      quantity: parsedQty,
      price: basePrice,
      comment: noteParts.length > 0 ? noteParts.join(' | ') : undefined,
    };
    const resolvedParentUniqueId = generateOrderItemUniqueId(mainOrderItem);
    addToOrder(mainOrderItem);

    // Add paid add-on items linked via parentUniqueId so editing/removing stays synchronized
    const parentLabel = selectedItem.item_name || selectedItem.name;
    chosenAddons.forEach((addon) => {
      const menuAddon = menuItems.find((item) => item.item === addon.id);
      const totalAddonQty = Math.round(addon.qty * parsedQty * 1000) / 1000;
      const addonComment = `${t('product_dialog.addon_for_prefix')} ${parentLabel}`;
      const addonOrderItem: OrderItem = menuAddon
        ? {
            ...menuAddon,
            quantity: totalAddonQty,
            price: addon.price,
            comment: addonComment,
            parentUniqueId: resolvedParentUniqueId,
            addonPerUnitQty: addon.qty,
          }
        : ({
            id: addon.id,
            name: addon.name,
            price: addon.price,
            quantity: totalAddonQty,
            image: null,
            item: addon.id,
            item_name: addon.name,
            course: '',
            description: '',
            special_dish: 0 as 0 | 1,
            tax_rate: 0,
            comment: addonComment,
            parentUniqueId: resolvedParentUniqueId,
            addonPerUnitQty: addon.qty,
          } as OrderItem);
      addToOrder(addonOrderItem);
    });

    handleClose();
  };

  const imageUrl = selectedItem.image || itemDoc?.image;

  return (
    <Dialog open={true} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="bg-white w-full max-w-xl max-h-[88vh] overflow-hidden flex flex-col p-0 rounded-xl"
        showCloseButton={false}
      >
        {/* Header compacto */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={selectedItem.item_name || selectedItem.name}
                className="h-12 w-12 rounded-lg object-cover shrink-0 border border-gray-100"
              />
            ) : (
              <div className="h-12 w-12 rounded-lg bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-500 shrink-0">
                {(selectedItem.item_name || selectedItem.name).slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-gray-900 truncate">
                {selectedItem.item_name || selectedItem.name}
              </h2>
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-primary-700 tabular-nums">
                  {formatCurrency(basePrice)}
                </span>
                {(selectedItem.course_label || selectedItem.course) && (
                  <>
                    <span className="text-gray-300">•</span>
                    <span className="text-xs text-gray-500 truncate">
                      {selectedItem.course_label || selectedItem.course}
                    </span>
                  </>
                )}
              </div>
              {selectedItem.description ? (
                <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">
                  {selectedItem.description}
                </p>
              ) : null}
            </div>
          </div>

          <Button
            type="button"
            onClick={handleClose}
            variant="ghost"
            size="icon"
            aria-label={t('common.close')}
            className="h-11 w-11 min-h-11 min-w-11 shrink-0"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Corpo rolável enxuto */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Variações (se cadastradas) */}
          {variantDetails.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                {t('product_dialog.variants')}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {variantDetails.map((variant) => {
                  const active = variant.id === selectedItem.item;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleVariantClick(variant.id)}
                      className={cn(
                        'px-3 py-2 rounded-lg border text-left text-sm flex justify-between items-center transition-colors',
                        active
                          ? 'border-primary-600 bg-primary-50 text-primary-800 font-medium'
                          : 'border-gray-200 hover:border-gray-300 text-gray-700'
                      )}
                    >
                      <span className="truncate">{variant.name}</span>
                      <span className="text-xs font-semibold tabular-nums ms-2">
                        {formatCurrency(variant.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ponto da Carne (para categorias configuradas no cardápio) */}
          {showMeatPointOptions && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                {t('product_dialog.doneness_title')}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {donenessOptions.map((opt) => {
                  const active = selectedDoneness === opt.label;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSelectedDoneness(active ? '' : opt.label)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium transition-colors',
                        active
                          ? 'border-orange-500 bg-orange-50 text-orange-800'
                          : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      )}
                    >
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Adicionais com quantidade */}
          {isItemLoading && !Array.isArray(selectedItem.addons) ? (
            <div className="text-xs text-gray-400 py-1">{t('product_dialog.loading_addons')}</div>
          ) : addonDetails.length > 0 ? (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                {t('product_dialog.addons')}
              </h3>
              <div className="space-y-2">
                {addonDetails.map((addon) => {
                  const qty = addonQuantities[addon.id] || 0;
                  return (
                    <div
                      key={addon.id}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg border px-3 py-2 transition-colors',
                        qty > 0 ? 'border-primary-500 bg-primary-50/50' : 'border-gray-200'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">
                          {addon.name}
                        </div>
                        <div className="text-xs text-gray-500 tabular-nums">
                          +{formatCurrency(addon.price)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => updateAddonQty(addon.id, -1)}
                          disabled={qty === 0}
                          aria-label={`${t('cart.decrease_qty')}: ${addon.name}`}
                          className="h-10 w-10 min-h-10 min-w-10 rounded-full"
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-6 text-center text-sm font-semibold tabular-nums">
                          {qty}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => updateAddonQty(addon.id, 1)}
                          aria-label={`${t('cart.increase_qty')}: ${addon.name}`}
                          className="h-10 w-10 min-h-10 min-w-10 rounded-full"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Observações rápidas + campo livre */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
              {t('product_dialog.special_instructions')}
            </h3>
            {showQuickNoteChips && (
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {quickNoteOptions.map((opt) => {
                  const active = selectedQuickNotes.includes(opt.label);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleQuickNote(opt.label)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary-600 bg-primary-50 text-primary-700'
                          : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
            <Input
              placeholder={t('product_dialog.special_instructions_placeholder')}
              value={comments}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setComments(e.target.value)}
            />
          </div>
        </div>

        {/* Rodapé com Quantidade + Total + Botão */}
        <div className="flex items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={handleDecrement}
              variant="outline"
              size="icon"
              aria-label={t('cart.decrease_qty')}
              className="h-11 w-11 min-h-11 min-w-11 rounded-full bg-white"
              disabled={numericQuantity <= 1}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Input
              type="number"
              min="1"
              max="99"
              value={quantity}
              onChange={(e) => handleQuantityChange(e.target.value)}
              onBlur={() => {
                if (!quantity || parseFloat(quantity) <= 0) {
                  setQuantity('1');
                }
              }}
              aria-label={t('product_dialog.quantity')}
              className="w-14 h-11 bg-white text-center font-semibold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <Button
              type="button"
              onClick={handleIncrement}
              variant="outline"
              size="icon"
              aria-label={t('cart.increase_qty')}
              className="h-11 w-11 min-h-11 min-w-11 rounded-full bg-white"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <Button
            type="button"
            onClick={handleAddToOrder}
            className="flex-1 font-semibold justify-between px-4"
            size="lg"
            disabled={numericQuantity <= 0}
          >
            <span>
              {editMode ? t('product_dialog.update_order') : t('product_dialog.add_to_order')}
            </span>
            <span className="tabular-nums font-bold">{formatCurrency(total)}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProductDialog;
