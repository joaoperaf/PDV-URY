import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { flt, storage } from '@ury/core';
import {
  getRestaurantMenuWithMeta,
  getAggregatorMenu,
  MenuItem as APIMenuItem,
  type ComboOfferConfig,
  type MultiBurgerCombosConfig,
} from '../lib/menu-api';
import { getCurrencyInfo, PosProfileCombined, getCombinedPosProfile } from '../lib/pos-profile-api';
import { getMenuCourses } from '../lib/menu-course-api';
import { getCustomerGroups, getCustomerTerritories } from '../lib/customer-api';
import { DEFAULT_ORDER_TYPE, OrderType } from '../data/order-types';
import { getTableOrder, TableOrder } from '../lib/order-api';
import { getPaymentModes } from '../lib/payment-api';
import { t } from '../i18n';

// Constants
const MAX_QUANTITY = 99;
const MIN_QUANTITY = 0;

// Custom error class for cart operations
class CartError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CartError';
  }
}

// Extend the API MenuItem to include UI-specific properties
export interface MenuItem extends Omit<APIMenuItem, 'rate' | 'item_image'> {
  id: string;
  name: string;
  image: string | null;
  price: number;
  quantity?: number;
  description?: string;
  special_dish?: 1 | 0;
  category?: string;
  accepts_meat_point?: boolean;
  variants?: Array<{ id: string; name: string; price: number }>;
  addons?: Array<{ id: string; name: string; price: number; category?: 'sides' | 'drinks' | 'desserts' }>;
  selectedVariant?: { id: string; name: string; price: number };
  selectedAddons?: Array<{ id: string; name: string; price: number }>;
  uniqueId?: string;
  tax_rate?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
}

export interface OrderItem extends MenuItem {
  quantity: number;
  selectedVariant?: { id: string; name: string; price: number };
  selectedAddons?: { id: string; name: string; price: number }[];
  uniqueId?: string;
  comment?: string;
  parentUniqueId?: string;
  addonPerUnitQty?: number;
}

export interface PaymentMode {
  id: string;
  name: string;
  enabled: boolean;
}

export interface Category {
  name: string;
  label: string;
  icon?: string;
}

export interface Order {
  id: string;
  cartId: string;
  customerId?: string;
  paymentModeId: string;
  paymentMode: string;
  orderType: OrderType;
  status: 'pending' | 'paid' | 'preparing' | 'ready' | 'completed' | 'cancelled';
  totalAmount: number;
  paidAmount: number;
  createdAt: string;
  updatedAt: string;
}

interface CartTotals {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  itemCount: number;
}

interface Aggregator {
  customer: string;
}

interface OrderTabState {
  activeOrders: OrderItem[];
  selectedCustomer: Customer | null;
  selectedOrderType: OrderType;
  selectedTable: string | null;
  selectedRoom: string | null;
  selectedAggregator: Aggregator | null;
  orderId: string | null;
  isUpdatingOrder: boolean;
  orderComment: string;
  deliveryAddress: string;
  deliveryFee: string;
  draftDiscountAmount?: number;
  isComboDraft?: boolean;
  originalCartHash: string;
}

interface POSState {
  menuItems: MenuItem[];
  comboOffer: ComboOfferConfig | null;
  multiBurgerCombos: MultiBurgerCombosConfig | null;
  categories: Category[];
  activeOrders: OrderItem[];
  selectedCategory: string;
  selectedTable: string | null;
  selectedRoom: string | null;
  searchQuery: string;
  selectedCustomer: Customer | null;
  selectedOrderType: OrderType;
  quickFilter: 'all' | 'special';
  selectedItem: MenuItem | null;
  cartId: string | null;
  loading: boolean;
  menuLoading: boolean;
  orderLoading: boolean;
  profileLoading: boolean;
  error: string | null;
  paymentModes: string[];
  orders: Order[];
  selectedAggregator: Aggregator | null;
  currency: string;
  currencySymbol: string | null;
  isUpdatingOrder: boolean;
  orderId: string | null;
  posProfile: PosProfileCombined | null;
  customerGroups: string[];
  territories: string[];
  tableOrder: TableOrder | null;
  isInitializing: boolean;
  orderComment: string;
  deliveryAddress: string;
  deliveryFee: string;
  draftDiscountAmount: number;
  isComboDraft: boolean;
  originalCartHash: string;
  tabOrder: { id: string, name: string }[];
  activeTabId: string;
  nextTabNumber: number;
  heldTabs: Record<string, OrderTabState>;
  noOfPax: number;
  lastModifiedTime: string | null;
  /**
   * Voluntarily-triggered POS Closing dialog (Header menu "Close Shift"),
   * distinct from POSOpeningProvider's own forced-closure blocking states.
   * Read by POSOpeningProvider's normal-render branch so the dialog can be
   * shown as an overlay without unmounting the app underneath it.
   */
  showVoluntaryClosing: boolean;
}

interface POSStore extends POSState {
  fetchMenuItems: () => Promise<void>;
  fetchAggregatorMenu: (aggregator: string) => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchPaymentModes: () => Promise<void>;
  addToOrder: (item: OrderItem) => Promise<void>;
  removeFromOrder: (uniqueId: string) => Promise<void>;
  updateQuantity: (uniqueId: string, quantity: number) => Promise<void>;
  clearOrder: () => Promise<void>;
  restoreOrders: (items: OrderItem[]) => void;
  setSelectedCategory: (category: string) => void;
  setSearchQuery: (query: string) => void;
  setSelectedCustomer: (customer: Customer | null) => void;
  setSelectedTable: (table: string | null, room: string | null, doNotLoadOrder?: boolean) => void;
  setSelectedOrderType: (type: OrderType) => void;
  setQuickFilter: (filter: 'all' | 'special') => void;
  setSelectedItem: (item: MenuItem | null) => void;
  initializeCart: () => Promise<void>;
  processPayment: (paymentMode: string, amount: number) => Promise<void>;
  updateOrderStatus: (orderId: string, status: Order['status']) => Promise<void>;
  fetchPosProfile: () => Promise<void>;
  fetchCustomerGroups: () => Promise<void>;
  fetchTerritories: () => Promise<void>;
  fetchCurrencySymbol: () => Promise<void>;
  getCartTotals: () => CartTotals;
  itemExistsInCart: (uniqueId: string) => boolean;
  validateQuantity: (quantity: number) => boolean;
  getItemPrice: (item: OrderItem) => number;
  getItemQuantityFromCart: (item: MenuItem) => number;
  loadTableOrder: (table: string) => Promise<void>;
  clearTableOrder: () => void;
  isMenuInteractionDisabled: () => boolean;
  isOrderInteractionDisabled: () => boolean;
  initializeApp: () => Promise<void>;
  setOrderForUpdate: (orderId: string | null) => void;
  resetOrderState: () => void;
  setSelectedAggregator: (aggregator: Aggregator | null) => void;
  setOrderComment: (comment: string) => void;
  setDeliveryAddress: (address: string) => void;
  setDeliveryFee: (fee: string) => void;
  addTab: () => void;
  switchTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  openDraftOrderInNewTab: (draft: {
    orderId: string;
    orderType: OrderType;
    customer: Customer | null;
    table: string | null;
    room: string | null;
    items: OrderItem[];
    comments?: string;
    deliveryAddress?: string;
    deliveryFee?: string;
    discountAmount?: number;
    isComboDraft?: boolean;
    lastModifiedTime?: string | null;
  }) => void;
  reorderTabs: (sourceIndex: number, destinationIndex: number) => void;
  setNoOfPax: (pax: number) => void;
  /**
   * Updates only the comment/note on an existing cart line, leaving quantity
   * and everything else untouched. Additive — used by the Captain order
   * screen (`pos/src/captain`) to support note-only edits on already-sent
   * items without going through the full `ProductDialog` edit flow (which
   * removes+re-adds the line and would also expose variant/addon controls
   * that don't apply to a sent item). Does not affect existing Cashier
   * `OrderPanel`/`ProductDialog` behavior, which never calls this.
   */
  updateItemComment: (uniqueId: string, comment: string) => void;
  setShowVoluntaryClosing: (show: boolean) => void;
}

const ADDON_COMMENT_PREFIXES = [
  'Adicional p/',
  'Add-on for',
  'Supplément pour',
  'إضافة لـ',
];

export function isLinkedAddonComment(comment?: string): boolean {
  if (!comment) return false;
  const trimmed = comment.trim();
  return ADDON_COMMENT_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export function linkDraftAddonLines(items: OrderItem[]): OrderItem[] {
  let currentParent: OrderItem | null = null;
  return items.map((item) => {
    if (item.parentUniqueId) {
      return item;
    }
    if (isLinkedAddonComment(item.comment) && currentParent?.uniqueId) {
      const parentQty = currentParent.quantity > 0 ? currentParent.quantity : 1;
      const perUnit = Math.max(
        0.001,
        Math.round((item.quantity / parentQty) * 1000) / 1000
      );
      return {
        ...item,
        parentUniqueId: currentParent.uniqueId,
        addonPerUnitQty: perUnit,
      };
    }
    currentParent = item;
    return item;
  });
}

function stripAddonTokenFromParentComment(
  parentComment: string | undefined,
  addonName: string
): string | undefined {
  if (!parentComment) return parentComment;
  const escaped = addonName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenRegex = new RegExp(`^\\+\\d+(?:\\.\\d+)?x\\s+${escaped}$`, 'i');
  const remaining = parentComment
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part && !tokenRegex.test(part));
  return remaining.length > 0 ? remaining.join(' | ') : undefined;
}

export const generateOrderItemUniqueId = (item: OrderItem): string => {
  const variantId = item.selectedVariant?.id || 'default';
  const addonIds = item.selectedAddons?.map(addon => addon.id).sort().join('-') || 'no-addons';
  const commentStr = item.comment ? item.comment.trim() : '';
  const parentRef = item.parentUniqueId ? `-p:${item.parentUniqueId}` : '';
  return `${item.id}-${variantId}-${addonIds}-${commentStr}${parentRef}`;
};

const generateUniqueId = generateOrderItemUniqueId;

const calculateItemPrice = (item: OrderItem): number => {
  const basePrice = item.selectedVariant?.price || item.price;
  const addonsTotal = item.selectedAddons?.reduce((sum, addon) => sum + addon.price, 0) || 0;
  return basePrice + addonsTotal;
};

const MULTI_BURGER_MARKER_RE = /(?:^|\|)\s*[^|]*?\((\d+)x\)\s*#(\d+)\s*(?=\||$)/;

export function hasComboOrderMarkers(items: OrderItem[]): boolean {
  return items.some((item) => {
    const comment = item.comment || '';
    return (
      comment.includes('Combo:') ||
      comment.includes('Combo c/') ||
      MULTI_BURGER_MARKER_RE.test(comment)
    );
  });
}

export function computeComboDiscount(
  items: OrderItem[],
  comboOffer: ComboOfferConfig | null,
  multiBurgerCombos: MultiBurgerCombosConfig | null = null
): number {
  const sidePriceByCode = new Map<string, number>();
  if (comboOffer?.enabled) {
    for (const entry of comboOffer.sides || []) {
      const code = String(entry?.item || '').trim();
      const comboPrice = flt(Number(entry?.comboPrice) || 0, 2);
      if (code && comboPrice > 0) {
        sidePriceByCode.set(code, comboPrice);
      }
    }
  }
  const drinkCodes = new Set(
    comboOffer?.enabled
      ? (comboOffer.drinks || []).map((d) => String(d || '').trim()).filter(Boolean)
      : []
  );

  const tierDiscountByCount = new Map<number, number>();
  if (multiBurgerCombos?.enabled) {
    for (const tier of multiBurgerCombos.tiers || []) {
      const bCount = Math.round(Number(tier?.burgerCount) || 0);
      const disc = flt(Number(tier?.discountAmount) || 0, 2);
      if (bCount >= 2 && disc > 0) {
        tierDiscountByCount.set(bCount, disc);
      }
    }
  }

  let comboBurgerUnits = 0;
  const sideUnits: Array<{ priority: number; rate: number; comboPrice: number }> = [];
  const drinkUnits: Array<{ priority: number; rate: number }> = [];
  const bundleGroupUnits = new Map<string, { burgerCount: number; units: number; subtotal: number }>();

  for (const row of items) {
    const code = String(row.item || row.id || '').trim();
    const unitCount = Math.max(0, Math.round(Number(row.quantity) || 0));
    if (!code || unitCount <= 0) continue;

    const comment = row.comment || '';
    const rateVal = flt(calculateItemPrice(row), 2);
    const isAddonLine = Boolean(row.parentUniqueId) || isLinkedAddonComment(comment);
    const isMarkedChild = comment.includes('Combo c/');
    const priority = isMarkedChild ? 0 : 1;

    if (!isAddonLine && !isMarkedChild && tierDiscountByCount.size > 0) {
      if (!sidePriceByCode.has(code) && !drinkCodes.has(code)) {
        const match = MULTI_BURGER_MARKER_RE.exec(comment);
        if (match) {
          const bCount = Number(match[1]);
          const gId = match[2];
          if (tierDiscountByCount.has(bCount)) {
            const gKey = `${bCount}:${gId}`;
            const cur = bundleGroupUnits.get(gKey) || {
              burgerCount: bCount,
              units: 0,
              subtotal: 0,
            };
            cur.units += unitCount;
            cur.subtotal = flt(cur.subtotal + flt(rateVal * unitCount, 2), 2);
            bundleGroupUnits.set(gKey, cur);
          }
        }
      }
    }

    if (
      comment.includes('Combo:') &&
      !isAddonLine &&
      !sidePriceByCode.has(code) &&
      !drinkCodes.has(code)
    ) {
      comboBurgerUnits += unitCount;
    } else if (sidePriceByCode.has(code)) {
      const comboPrice = sidePriceByCode.get(code)!;
      for (let i = 0; i < unitCount; i += 1) {
        sideUnits.push({ priority, rate: rateVal, comboPrice });
      }
    } else if (drinkCodes.has(code)) {
      for (let i = 0; i < unitCount; i += 1) {
        drinkUnits.push({ priority, rate: rateVal });
      }
    }
  }

  let kitDiscount = 0;
  if (comboBurgerUnits > 0 && sideUnits.length > 0 && drinkUnits.length > 0) {
    sideUnits.sort((a, b) => a.priority - b.priority);
    drinkUnits.sort((a, b) => a.priority - b.priority);
    const pairCount = Math.min(comboBurgerUnits, sideUnits.length, drinkUnits.length);
    for (let i = 0; i < pairCount; i += 1) {
      const side = sideUnits[i];
      const drink = drinkUnits[i];
      const unitDisc = Math.max(0, flt(side.rate + drink.rate - side.comboPrice, 2));
      kitDiscount = flt(kitDiscount + unitDisc, 2);
    }
  }

  let multiBurgerDiscount = 0;
  for (const group of bundleGroupUnits.values()) {
    const completeBundles = Math.floor(group.units / group.burgerCount);
    if (completeBundles > 0) {
      const tierDisc = tierDiscountByCount.get(group.burgerCount) || 0;
      const rawDisc = flt(completeBundles * tierDisc, 2);
      multiBurgerDiscount = flt(multiBurgerDiscount + Math.min(group.subtotal, rawDisc), 2);
    }
  }

  return flt(kitDiscount + multiBurgerDiscount, 2);
}

export function resolveDraftOrderDiscount(
  items: OrderItem[],
  draftDiscountAmount: number,
  isComboDraft: boolean,
  comboOffer: ComboOfferConfig | null,
  multiBurgerCombos: MultiBurgerCombosConfig | null = null
): number {
  const subtotal = flt(
    items.reduce((sum, item) => sum + flt(calculateItemPrice(item) * item.quantity, 2), 0),
    2
  );
  if (subtotal <= 0) return 0;

  const hasComboNow = hasComboOrderMarkers(items);
  if (isComboDraft || hasComboNow) {
    if (comboOffer || multiBurgerCombos) {
      return flt(
        Math.min(subtotal, computeComboDiscount(items, comboOffer, multiBurgerCombos)),
        2
      );
    }
    return flt(Math.min(subtotal, Math.max(0, flt(draftDiscountAmount || 0, 2))), 2);
  }

  return flt(Math.min(subtotal, Math.max(0, flt(draftDiscountAmount || 0, 2))), 2);
}



export const generateCartHash = (state: Partial<POSState>) => {
  // Use stable semantic fields instead of uniqueId, which differs between
  // server-assigned IDs (from handleEditOrder) and client-generated IDs (addToOrder).
  const items = state.activeOrders
    ?.map(i => ({
      itemId: i.id,
      qty: i.quantity,
      variantId: i.selectedVariant?.id ?? null,
      addonIds: i.selectedAddons?.map(a => a.id).sort() ?? [],
      comment: i.comment ?? '',
    }))
    // Sort by itemId so order in array doesn't produce false positives.
    .sort((a, b) => (a.itemId > b.itemId ? 1 : a.itemId < b.itemId ? -1 : 0));
  return JSON.stringify({
    items,
    customer: state.selectedCustomer?.id ?? null,
    comment: state.orderComment ?? '',
    deliveryAddress: state.deliveryAddress ?? '',
    deliveryFee: state.deliveryFee ?? '',
  });
};

const getInitialTabsState = () => {
  try {
    const saved = localStorage.getItem('posOrderTabsData');
    if (saved) {
      const data = JSON.parse(saved);
      if (data && data.tabOrder && data.tabOrder.length > 0) {
        const correctedTabOrder = data.tabOrder.map((tab: any) => ({
          ...tab,
          name: typeof tab.name === 'string' ? tab.name.replace(/^(Order|Tab) /, 'Pedido ') : tab.name
        }));
        const activeState = data.activeTabState || {};
        if (Array.isArray(activeState.activeOrders)) {
          activeState.activeOrders = linkDraftAddonLines(activeState.activeOrders);
        }
        const rawHeldTabs = data.heldTabs || {};
        const hydratedHeldTabs: Record<string, OrderTabState> = {};
        for (const [tabId, tabData] of Object.entries(rawHeldTabs)) {
          const typedTab = tabData as OrderTabState;
          hydratedHeldTabs[tabId] = {
            ...typedTab,
            activeOrders: Array.isArray(typedTab.activeOrders)
              ? linkDraftAddonLines(typedTab.activeOrders)
              : [],
          };
        }
        if (activeState.selectedOrderType === 'Dine In' || activeState.selectedOrderType === 'Phone In') {
          activeState.selectedOrderType = DEFAULT_ORDER_TYPE;
          activeState.selectedTable = null;
        }
        return {
          tabOrder: correctedTabOrder,
          activeTabId: data.activeTabId,
          nextTabNumber: data.nextTabNumber,
          heldTabs: hydratedHeldTabs,
          deliveryAddress: '',
          deliveryFee: '',
          draftDiscountAmount: 0,
          isComboDraft: false,
          ...activeState
        };
      }
    }
  } catch(e) {
    console.error('Failed to parse order tabs from localStorage', e);
  }
  
  const initialId = uuidv4();
  return {
    tabOrder: [{ id: initialId, name: 'Pedido 1' }],
    activeTabId: initialId,
    nextTabNumber: 2,
    heldTabs: {},
    activeOrders: [],
    selectedCustomer: null,
    selectedOrderType: DEFAULT_ORDER_TYPE as OrderType,
    selectedTable: null,
    selectedRoom: null,
    selectedAggregator: null,
    orderId: null,
    isUpdatingOrder: false,
    orderComment: '',
    deliveryAddress: '',
    deliveryFee: '',
    draftDiscountAmount: 0,
    isComboDraft: false,
    originalCartHash: '',
  };
};

const initialTabsState = getInitialTabsState();

export const usePOSStore = create<POSStore>((set, get) => ({
  ...initialTabsState,

  menuItems: [],
  comboOffer: null,
  multiBurgerCombos: null,
  categories: [],
  selectedCategory: '',
  searchQuery: '',
  quickFilter: "all",
  selectedItem: null,
  cartId: null,
  loading: false,
  menuLoading: false,
  orderLoading: false,
  profileLoading: false,
  error: null,
  paymentModes: ['Cash'],
  orders: [],
  posProfile: null,
  customerGroups: [],
  territories: [],
  currency: storage.getItem('currency') || 'BRL',
  currencySymbol: storage.getItem('currencySymbol') || 'R$',
  tableOrder: null,
  isInitializing: true,
  showVoluntaryClosing: false,
  noOfPax: 1,
  lastModifiedTime: null,

  initializeApp: async () => {
    try {
      set({ isInitializing: true, error: null });
      
      const [profileResult, menuResult, categoriesResult, paymentModesResult] = await Promise.allSettled([
        get().fetchPosProfile(),
        get().fetchMenuItems(),
        get().fetchCategories(),
        get().fetchPaymentModes()
      ]);

      if (profileResult.status === 'rejected' || 
          menuResult.status === 'rejected' || 
          categoriesResult.status === 'rejected' ||
          paymentModesResult.status === 'rejected') {
        set({ 
          error: t('common.error_loading_pos'),
          isInitializing: false 
        });
        return;
      }

      set({ isInitializing: false });
    } catch (error) {
      set({ 
        error: t('common.error_loading_pos'),
        isInitializing: false 
      });
    }
  },

  fetchPosProfile: async () => {
    try {
      const cached = sessionStorage.getItem('posProfile');
      if (cached) {
        const profile = JSON.parse(cached);
        set({
          posProfile: profile,
          profileLoading: false,
          currency: profile.currency || 'BRL',
          ...(get().deliveryFee === '' && profile.default_delivery_fee > 0
            ? { deliveryFee: String(profile.default_delivery_fee) }
            : {}),
        });
      } else {
        set({ profileLoading: true, error: null });
      }

      const combinedProfile = await getCombinedPosProfile();

      sessionStorage.setItem('posProfile', JSON.stringify(combinedProfile));
      set({
        posProfile: combinedProfile,
        profileLoading: false,
        currency: combinedProfile.currency || 'BRL',
        ...(get().deliveryFee === '' && (combinedProfile.default_delivery_fee ?? 0) > 0
          ? { deliveryFee: String(combinedProfile.default_delivery_fee) }
          : {}),
      });

      if (!storage.getItem('currencySymbol')) {
        await get().fetchCurrencySymbol();
      }
    } catch (error) {
      console.error('Error fetching POS profile:', error);
      if (!get().posProfile) {
        set({
          error: t('errors.pos_profile_not_found'),
          profileLoading: false,
        });
      }
    }
  },

  fetchCurrencySymbol: async () => {
    try {
      const currency = get().currency;
      const response = await getCurrencyInfo(currency);
      const { symbol } = response;
      
      set({ currencySymbol: symbol });
      storage.setItem('currencySymbol', symbol);
    } catch (error) {
      console.error('Error fetching currency symbol:', error);
      set({ currencySymbol: get().currency });
      storage.setItem('currencySymbol', get().currency);
    }
  },

  fetchMenuItems: async () => {
    const { posProfile, selectedRoom, selectedOrderType } = get();
    if (!posProfile?.restaurant) return;

    try {
      set({ menuLoading: true, error: null });
      const { items, comboOffer, multiBurgerCombos } = await getRestaurantMenuWithMeta(
        posProfile.name,
        selectedRoom,
        selectedOrderType
      );
      
      const menuItems: MenuItem[] = items.map((item: any) => ({
        id: item.item,
        name: item.item_name,
        image: item.item_image || null,
        price: typeof item.rate === 'string' ? parseFloat(item.rate) : item.rate || 0,
        item: item.item,
        item_name: item.item_name,
        item_image: item.item_image,
        course: item.course,
        course_label: item.course_label || item.course,
        accepts_meat_point:
          typeof item.accepts_meat_point === 'boolean' ? item.accepts_meat_point : undefined,
        addons: Array.isArray(item.addons) ? item.addons : undefined,
        description: item.description || '',
        special_dish: item.special_dish || 0,
        tax_rate: 0,
      }));

      set({ menuItems, comboOffer, multiBurgerCombos });
    } catch (error) {
      set({ error: t('common.error_loading_menu_items') });
      console.error('Error loading menu items:', error);
    } finally {
      set({ menuLoading: false });
    }
  },

  fetchAggregatorMenu: async (aggregator: string) => {
    try {
      set({ menuLoading: true, error: null });
      const items = await getAggregatorMenu(aggregator);
      
      const menuItems: MenuItem[] = items.map((item: any) => ({
        ...item,
        id: item.item,
        name: item.item_name,
        image: item.item_image || null,
        price: typeof item.rate === 'string' ? parseFloat(item.rate) : item.rate || 0,
        category: item.course
      }));

      set({ menuItems, menuLoading: false });
    } catch (error) {
      set({ error: t('common.error_loading_menu_items'), menuLoading: false });
      console.error('Error loading aggregator menu:', error);
    }
  },

  fetchCategories: async () => {
    try {
      const courses = await getMenuCourses();
      sessionStorage.setItem('menuCategories', JSON.stringify(courses));
      set({ categories: courses });
    } catch (error) {
      const cached = sessionStorage.getItem('menuCategories');
      if (cached) {
        set({ categories: JSON.parse(cached) });
        return;
      }
      set({ error: t('common.error_loading_menu_items') });
      throw error;
    }
  },

  fetchPaymentModes: async () => {
    try {
      const modes = await getPaymentModes();
      set({ paymentModes: modes });
    } catch (error) {
      console.error('Failed to fetch payment modes:', error);
    }
  },

  initializeCart: async () => {
    set({ cartId: uuidv4() });
  },

  addToOrder: async (item: OrderItem) => {
    try {
      if (!get().validateQuantity(item.quantity)) {
        throw new CartError(`Quantity must be between ${MIN_QUANTITY} and ${MAX_QUANTITY}`);
      }

      const uniqueId = generateUniqueId(item);
      const existingItemIndex = get().activeOrders.findIndex(orderItem => orderItem.uniqueId === uniqueId);

      if (existingItemIndex !== -1) {
        const existingItem = get().activeOrders[existingItemIndex];
        const newQuantity = existingItem.quantity + item.quantity;
        const newComment = item.comment !== undefined ? item.comment : existingItem?.comment || "";

        if (!get().validateQuantity(newQuantity)) {
          throw new CartError(`Cannot add item. Total quantity would exceed ${MAX_QUANTITY}`);
        }

        const newOrders = [...get().activeOrders];
        newOrders[existingItemIndex] = {
          ...existingItem,
          quantity: newQuantity,
          comment: newComment
        };
        
        set({ activeOrders: newOrders });
      } else {
        const newOrders = [...get().activeOrders, { ...item, uniqueId }];
        set({ activeOrders: newOrders });
      }
    } catch (error) {
      if (error instanceof CartError) {
        set({ error: error.message });
      } else {
        set({ error: 'Failed to add item to cart' });
      }
    }
  },

  removeFromOrder: async (uniqueId: string) => {
    try {
      const currentOrders = get().activeOrders;
      const target = currentOrders.find(item => item.uniqueId === uniqueId);
      let newOrders = currentOrders.filter(
        item => item.uniqueId !== uniqueId && item.parentUniqueId !== uniqueId
      );

      if (target?.parentUniqueId) {
        newOrders = newOrders.map((item) => {
          if (item.uniqueId !== target.parentUniqueId) return item;
          return {
            ...item,
            comment: stripAddonTokenFromParentComment(item.comment, target.item_name || target.name),
          };
        });
      }

      set({ activeOrders: newOrders });
    } catch (error) {
      set({ error: 'Failed to remove item from cart' });
    }
  },

  updateQuantity: async (uniqueId: string, quantity: number) => {
    try {
      if (!get().validateQuantity(quantity)) {
        throw new CartError(`Quantity must be between ${MIN_QUANTITY} and ${MAX_QUANTITY}`);
      }

      const currentOrders = get().activeOrders;
      const target = currentOrders.find(item => item.uniqueId === uniqueId);
      const oldParentQty = target?.quantity && target.quantity > 0 ? target.quantity : 1;

      const newOrders = currentOrders.map(item => {
        if (item.uniqueId === uniqueId) {
          return { ...item, quantity };
        }
        if (item.parentUniqueId === uniqueId) {
          const perUnit =
            item.addonPerUnitQty && item.addonPerUnitQty > 0
              ? item.addonPerUnitQty
              : item.quantity / oldParentQty;
          const nextChildQty = Math.min(
            MAX_QUANTITY,
            Math.max(0.001, Math.round(perUnit * quantity * 1000) / 1000)
          );
          return { ...item, quantity: nextChildQty, addonPerUnitQty: perUnit };
        }
        return item;
      });
      set({ activeOrders: newOrders });
    } catch (error) {
      if (error instanceof CartError) {
        set({ error: error.message });
      } else {
        set({ error: 'Failed to update quantity' });
      }
    }
  },

  updateItemComment: (uniqueId: string, comment: string) => {
    const newOrders = get().activeOrders.map(item =>
      item.uniqueId === uniqueId ? { ...item, comment } : item
    );
    set({ activeOrders: newOrders });
  },

  clearOrder: async () => {
    try {
      set({ activeOrders: [] });
    } catch (error) {
      set({ error: 'Failed to clear cart' });
    }
  },

  restoreOrders: (items: OrderItem[]) => {
    set({ activeOrders: items });
  },

  setSelectedCategory: (category) => set({ selectedCategory: category }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSelectedCustomer: (customer) =>
    set({
      selectedCustomer: customer,
      deliveryAddress: customer?.address ?? '',
    }),
  setSelectedTable: (table: string | null, room: string | null, doNotLoadOrder: boolean = false) => {
    set({ selectedTable: table, selectedRoom: room });
    if (table ) {
      if (!doNotLoadOrder) 
        get().loadTableOrder(table);
    } else {
      get().clearTableOrder();
    }
    if (room) {
      get().fetchMenuItems();
    }
  },
  setSelectedOrderType: (type) => {
    const { fetchMenuItems, isUpdatingOrder, posProfile, selectedOrderType } = get();
    const isCurrentDirect = selectedOrderType === 'Take Away' || selectedOrderType === 'Delivery';
    const isNewDirect = type === 'Take Away' || type === 'Delivery';

    if (!isUpdatingOrder && isCurrentDirect && isNewDirect) {
      // Preserve cart items when toggling between Entrega and Retirada/Balcão on a new order
      set({ selectedOrderType: type });
    } else if (isUpdatingOrder && posProfile?.edit_order_type && isCurrentDirect && isNewDirect) {
      set({ selectedOrderType: type });
    } else {
      set({
        activeOrders: [],
        selectedOrderType: type,
        isUpdatingOrder: false,
        orderId: null,
        draftDiscountAmount: 0,
        isComboDraft: false,
      });
    }

    if (type !== 'Aggregators') {
      fetchMenuItems();
    }
  },
  setQuickFilter: (filter) => set({ quickFilter: filter }),
  setSelectedItem: (item) => set({ selectedItem: item }),
  setSelectedAggregator: (aggregator) => set({ selectedAggregator: aggregator }),
  setOrderComment: (comment: string) => set({ orderComment: comment }),
  setDeliveryAddress: (address: string) => set({ deliveryAddress: address }),
  setDeliveryFee: (fee: string) => set({ deliveryFee: fee }),
  setNoOfPax: (pax: number) => set({ noOfPax: pax }),
  setShowVoluntaryClosing: (show: boolean) => set({ showVoluntaryClosing: show }),

  processPayment: async (paymentMode: string, amount: number) => {
    try {
      const { cartId, selectedCustomer, selectedOrderType } = get();
      
      const order: Order = {
        id: uuidv4(),
        cartId: cartId!,
        customerId: selectedCustomer?.id,
        paymentModeId: paymentMode,
        paymentMode,
        orderType: selectedOrderType,
        status: 'paid',
        totalAmount: amount,
        paidAmount: amount,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const newOrders = [...get().orders, order];
      set({ orders: newOrders });
      
      await get().clearOrder();
    } catch (error) {
      set({ error: (error as Error).message });
    }
  },

  updateOrderStatus: async (orderId: string, status: Order['status']) => {
    try {
      const newOrders = get().orders.map(order => 
        order.id === orderId 
          ? { ...order, status, updatedAt: new Date().toISOString() }
          : order
      );
      set({ orders: newOrders });
    } catch (error) {
      set({ error: (error as Error).message });
    }
  },

  fetchCustomerGroups: async () => {
    const cached = sessionStorage.getItem('customerGroups');
    if (cached) {
      set({ customerGroups: JSON.parse(cached) });
      return;
    }
    const groups = await getCustomerGroups();
    const names = groups.map((g: any) => g.name);
    set({ customerGroups: names });
    sessionStorage.setItem('customerGroups', JSON.stringify(names));
  },

  fetchTerritories: async () => {
    const cached = sessionStorage.getItem('territories');
    if (cached) {
      set({ territories: JSON.parse(cached) });
      return;
    }
    const terrs = await getCustomerTerritories();
    const names = terrs.map((t: any) => t.name);
    set({ territories: names });
    sessionStorage.setItem('territories', JSON.stringify(names));
  },

  getCartTotals: (): CartTotals => {
    const state = get();
    const items = state.activeOrders;
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    
    const subtotal = items.reduce((sum, item) => {
      const itemPrice = calculateItemPrice(item);
      return sum + (itemPrice * item.quantity);
    }, 0);

    const discount = resolveDraftOrderDiscount(
      items,
      state.draftDiscountAmount,
      state.isComboDraft,
      state.comboOffer,
      state.multiBurgerCombos
    );

    const tax = items.reduce((sum, item) => {
      const itemPrice = calculateItemPrice(item);
      const taxRate = item.tax_rate || 0;
      return sum + (itemPrice * item.quantity * (taxRate / 100));
    }, 0);

    return {
      subtotal,
      discount,
      tax,
      total: Math.max(0, subtotal - discount) + tax,
      itemCount
    };
  },

  itemExistsInCart: (uniqueId: string): boolean => {
    return get().activeOrders.some(item => item.uniqueId === uniqueId);
  },

  validateQuantity: (quantity: number): boolean => {
    return !isNaN(quantity) && quantity >= MIN_QUANTITY && quantity <= MAX_QUANTITY;
  },

  getItemPrice: (item: OrderItem): number => {
    return calculateItemPrice(item);
  },

  getItemQuantityFromCart: (item: MenuItem): number => {
    return get()
      .activeOrders.filter(
        (orderItem) => orderItem.id === item.id && !orderItem.parentUniqueId
      )
      .reduce((sum, orderItem) => sum + orderItem.quantity, 0);
  },

  loadTableOrder: async (table: string) => {
    try {
      set({ orderLoading: true, error: null });
      const response = await getTableOrder(table);
      const order = response.message;
      if (order && order.name && order.items && order.items.length > 0) {
        const orderItems: OrderItem[] = order.items.map(item => {
          const orderItem = {
            id: item.item_code,
            name: item.item_name,
            price: item.rate,
            quantity: item.qty,
            amount: item.amount,
            image: item.image || null,
            item: item.item_code,
            item_name: item.item_name,
            item_image: null,
            course: '',
            description: item.description || '',
            special_dish: 0 as 0 | 1,
            tax_rate: 0,
            comment: item.comment || '',
          };
          return {
            ...orderItem,
            uniqueId: generateUniqueId(orderItem as OrderItem)
          } as OrderItem;
        });

        const linkedItems = linkDraftAddonLines(orderItems);

        set({
          tableOrder: response,
          activeOrders: linkedItems,
          selectedCustomer: order.customer ? {
            id: order.customer,
            name: order.customer_name,
            phone: order.mobile_number,
          } : null,
          isUpdatingOrder: true,
          orderId: order.name,
          originalCartHash: generateCartHash({ activeOrders: linkedItems, selectedCustomer: order.customer ? { id: order.customer } as any : null, orderComment: '' }),
          noOfPax: order.no_of_pax || 1,
          lastModifiedTime: order.modified || null,
          orderComment: order.custom_comments || '',
          draftDiscountAmount: flt(Number(order.discount_amount) || 0, 2),
          isComboDraft: hasComboOrderMarkers(linkedItems),
        });
      } else {
        set({
          tableOrder: null,
          activeOrders: [],
          selectedCustomer: null,
          isUpdatingOrder: false,
          orderId: null,
          noOfPax: 1,
          lastModifiedTime: null,
          orderComment: '',
          draftDiscountAmount: 0,
          isComboDraft: false,
        });
      }
    } catch (error) {
      set({
        error: 'Failed to load table order',
        tableOrder: null,
        activeOrders: [],
        selectedCustomer: null,
        isUpdatingOrder: false,
        orderId: null,
        noOfPax: 1,
        lastModifiedTime: null,
        orderComment: '',
        draftDiscountAmount: 0,
        isComboDraft: false,
      });
    } finally {
      set({ orderLoading: false });
    }
  },

  clearTableOrder: () => {
    set({
      tableOrder: null,
      activeOrders: [],
      selectedCustomer: null,
      isUpdatingOrder: false,
      orderId: null,
      noOfPax: 1,
      lastModifiedTime: null,
      orderComment: '',
      draftDiscountAmount: 0,
      isComboDraft: false,
    });
  },

  setOrderForUpdate: (orderId: string | null) => {
    set({ 
      isUpdatingOrder: orderId !== null,
      orderId,
    });
  },

  resetOrderState: () => {
    const state = get();
    const { fetchMenuItems } = state;
    
    const newTabOrder = state.tabOrder.filter(t => t.id !== state.activeTabId);
    const newHeldTabs = { ...state.heldTabs };
    delete newHeldTabs[state.activeTabId];

    if (newTabOrder.length > 0) {
      const targetTab = newTabOrder[newTabOrder.length - 1];
      const targetTabState = newHeldTabs[targetTab.id];
      
      set({
        tabOrder: newTabOrder,
        activeTabId: targetTab.id,
        heldTabs: newHeldTabs,
        activeOrders: targetTabState.activeOrders,
        selectedCustomer: targetTabState.selectedCustomer,
        selectedOrderType: targetTabState.selectedOrderType,
        selectedTable: targetTabState.selectedTable,
        selectedRoom: targetTabState.selectedRoom,
        selectedAggregator: targetTabState.selectedAggregator,
        orderId: targetTabState.orderId,
        isUpdatingOrder: targetTabState.isUpdatingOrder,
        orderComment: targetTabState.orderComment,
        deliveryAddress: targetTabState.deliveryAddress ?? '',
        deliveryFee: targetTabState.deliveryFee ?? '',
        draftDiscountAmount: targetTabState.draftDiscountAmount ?? 0,
        isComboDraft: Boolean(targetTabState.isComboDraft),
        originalCartHash: targetTabState.originalCartHash,
        selectedItem: null,
        orderLoading: false,
        error: null,
      });
    } else {
      const newTabId = uuidv4();
      
      set({
        tabOrder: [{ id: newTabId, name: 'Pedido 1' }],
        activeTabId: newTabId,
        heldTabs: {},
        nextTabNumber: 2,
        activeOrders: [],
        selectedCustomer: null,
        selectedOrderType: DEFAULT_ORDER_TYPE,
        selectedTable: null,
        selectedRoom: null,
        selectedAggregator: null,
        orderId: null,
        isUpdatingOrder: false,
        orderComment: '',
        deliveryAddress: '',
        deliveryFee: '',
        draftDiscountAmount: 0,
        isComboDraft: false,
        originalCartHash: '',
        selectedItem: null,
        orderLoading: false,
        error: null,
      });
    }

    fetchMenuItems();
  },

  addTab: () => {
    const state = get();
    const currentTabState: OrderTabState = {
      activeOrders: state.activeOrders,
      selectedCustomer: state.selectedCustomer,
      selectedOrderType: state.selectedOrderType,
      selectedTable: state.selectedTable,
      selectedRoom: state.selectedRoom,
      selectedAggregator: state.selectedAggregator,
      orderId: state.orderId,
      isUpdatingOrder: state.isUpdatingOrder,
      orderComment: state.orderComment,
      deliveryAddress: state.deliveryAddress,
      deliveryFee: state.deliveryFee,
      draftDiscountAmount: state.draftDiscountAmount,
      isComboDraft: state.isComboDraft,
      originalCartHash: state.originalCartHash,
    };
    
    const newTabId = uuidv4();
    const newTabName = `Pedido ${state.nextTabNumber}`;
    
    set({
      activeTabId: newTabId,
      tabOrder: [...state.tabOrder, { id: newTabId, name: newTabName }],
      nextTabNumber: state.nextTabNumber + 1,
      heldTabs: { ...state.heldTabs, [state.activeTabId]: currentTabState },
      activeOrders: [],
      selectedCustomer: null,
      selectedOrderType: DEFAULT_ORDER_TYPE,
      selectedTable: null,
      selectedRoom: null,
      selectedAggregator: null,
      orderId: null,
      isUpdatingOrder: false,
      orderComment: '',
      deliveryAddress: '',
      deliveryFee: '',
      draftDiscountAmount: 0,
      isComboDraft: false,
      originalCartHash: '',
      noOfPax: 1,
      lastModifiedTime: null,
    });
  },

  reorderTabs: (sourceIndex: number, destinationIndex: number) => {
    const state = get();
    if (
      sourceIndex < 0 ||
      sourceIndex >= state.tabOrder.length ||
      destinationIndex < 0 ||
      destinationIndex >= state.tabOrder.length
    ) {
      return;
    }
    const newTabOrder = [...state.tabOrder];
    const [movedTab] = newTabOrder.splice(sourceIndex, 1);
    newTabOrder.splice(destinationIndex, 0, movedTab);
    
    set({ tabOrder: newTabOrder });
  },

  switchTab: (tabId: string) => {
    const state = get();
    if (state.activeTabId === tabId) return;

    const currentTabState: OrderTabState = {
      activeOrders: state.activeOrders,
      selectedCustomer: state.selectedCustomer,
      selectedOrderType: state.selectedOrderType,
      selectedTable: state.selectedTable,
      selectedRoom: state.selectedRoom,
      selectedAggregator: state.selectedAggregator,
      orderId: state.orderId,
      isUpdatingOrder: state.isUpdatingOrder,
      orderComment: state.orderComment,
      deliveryAddress: state.deliveryAddress,
      deliveryFee: state.deliveryFee,
      draftDiscountAmount: state.draftDiscountAmount,
      isComboDraft: state.isComboDraft,
      originalCartHash: state.originalCartHash,
    };

    const newHeldTabs = { ...state.heldTabs, [state.activeTabId]: currentTabState };
    const targetTabState = newHeldTabs[tabId];

    set({
      activeTabId: tabId,
      heldTabs: newHeldTabs,
      activeOrders: targetTabState.activeOrders,
      selectedCustomer: targetTabState.selectedCustomer,
      selectedOrderType: targetTabState.selectedOrderType,
      selectedTable: targetTabState.selectedTable,
      selectedRoom: targetTabState.selectedRoom,
      selectedAggregator: targetTabState.selectedAggregator,
      orderId: targetTabState.orderId,
      isUpdatingOrder: targetTabState.isUpdatingOrder,
      orderComment: targetTabState.orderComment,
      deliveryAddress: targetTabState.deliveryAddress ?? '',
      deliveryFee: targetTabState.deliveryFee ?? '',
      draftDiscountAmount: targetTabState.draftDiscountAmount ?? 0,
      isComboDraft: Boolean(targetTabState.isComboDraft),
      originalCartHash: targetTabState.originalCartHash,
    });
  },

  closeTab: (tabId: string) => {
    const state = get();
    const { fetchMenuItems } = state;
    const newTabOrder = state.tabOrder.filter(t => t.id !== tabId);
    const newHeldTabs = { ...state.heldTabs };
    delete newHeldTabs[tabId];

    if (newTabOrder.length === 0) {
      // No tabs remain — create a fresh Pedido 1
      const newTabId = uuidv4();
      set({
        tabOrder: [{ id: newTabId, name: 'Pedido 1' }],
        activeTabId: newTabId,
        heldTabs: {},
        nextTabNumber: 2,
        activeOrders: [],
        selectedCustomer: null,
        selectedOrderType: DEFAULT_ORDER_TYPE,
        selectedTable: null,
        selectedRoom: null,
        selectedAggregator: null,
        orderId: null,
        isUpdatingOrder: false,
        orderComment: '',
        deliveryAddress: '',
        deliveryFee: '',
        draftDiscountAmount: 0,
        isComboDraft: false,
        originalCartHash: '',
        selectedItem: null,
        orderLoading: false,
        error: null,
      });
      fetchMenuItems();
      return;
    }

    if (state.activeTabId === tabId) {
      // Closing the active tab — switch to the nearest remaining tab
      const closedIndex = state.tabOrder.findIndex(t => t.id === tabId);
      const targetIndex = Math.min(closedIndex, newTabOrder.length - 1);
      const targetTab = newTabOrder[targetIndex];
      const targetTabState = newHeldTabs[targetTab.id];

      set({
        tabOrder: newTabOrder,
        activeTabId: targetTab.id,
        heldTabs: newHeldTabs,
        activeOrders: targetTabState.activeOrders,
        selectedCustomer: targetTabState.selectedCustomer,
        selectedOrderType: targetTabState.selectedOrderType,
        selectedTable: targetTabState.selectedTable,
        selectedRoom: targetTabState.selectedRoom,
        selectedAggregator: targetTabState.selectedAggregator,
        orderId: targetTabState.orderId,
        isUpdatingOrder: targetTabState.isUpdatingOrder,
        orderComment: targetTabState.orderComment,
        deliveryAddress: targetTabState.deliveryAddress ?? '',
        deliveryFee: targetTabState.deliveryFee ?? '',
        draftDiscountAmount: targetTabState.draftDiscountAmount ?? 0,
        isComboDraft: Boolean(targetTabState.isComboDraft),
        originalCartHash: targetTabState.originalCartHash,
        selectedItem: null,
        orderLoading: false,
        error: null,
      });
    } else {
      // Closing an inactive tab — just remove it
      set({ tabOrder: newTabOrder, heldTabs: newHeldTabs });
    }
  },

  openDraftOrderInNewTab: (draft) => {
    const state = get();

    // Check if this draft order is already open in any tab
    // Check active tab first
    if (state.orderId === draft.orderId) {
      // Already the active tab — nothing to do
      return;
    }
    // Check held tabs
    const existingTabEntry = Object.entries(state.heldTabs).find(
      ([, tabState]) => tabState.orderId === draft.orderId
    );
    if (existingTabEntry) {
      // Switch to the existing tab that already has this draft order
      const [existingTabId] = existingTabEntry;
      const currentTabState: OrderTabState = {
        activeOrders: state.activeOrders,
        selectedCustomer: state.selectedCustomer,
        selectedOrderType: state.selectedOrderType,
        selectedTable: state.selectedTable,
        selectedRoom: state.selectedRoom,
        selectedAggregator: state.selectedAggregator,
        orderId: state.orderId,
        isUpdatingOrder: state.isUpdatingOrder,
        orderComment: state.orderComment,
        deliveryAddress: state.deliveryAddress,
        deliveryFee: state.deliveryFee,
        draftDiscountAmount: state.draftDiscountAmount,
        isComboDraft: state.isComboDraft,
        originalCartHash: state.originalCartHash,
      };
      const newHeldTabs = { ...state.heldTabs, [state.activeTabId]: currentTabState };
      const targetTabState = newHeldTabs[existingTabId];
      set({
        activeTabId: existingTabId,
        heldTabs: newHeldTabs,
        activeOrders: targetTabState.activeOrders,
        selectedCustomer: targetTabState.selectedCustomer,
        selectedOrderType: targetTabState.selectedOrderType,
        selectedTable: targetTabState.selectedTable,
        selectedRoom: targetTabState.selectedRoom,
        selectedAggregator: targetTabState.selectedAggregator,
        orderId: targetTabState.orderId,
        isUpdatingOrder: targetTabState.isUpdatingOrder,
        orderComment: targetTabState.orderComment,
        deliveryAddress: targetTabState.deliveryAddress ?? '',
        deliveryFee: targetTabState.deliveryFee ?? '',
        draftDiscountAmount: targetTabState.draftDiscountAmount ?? 0,
        isComboDraft: Boolean(targetTabState.isComboDraft),
        originalCartHash: targetTabState.originalCartHash,
      });
      return;
    }

    // Save the current active tab into heldTabs
    const currentTabState: OrderTabState = {
      activeOrders: state.activeOrders,
      selectedCustomer: state.selectedCustomer,
      selectedOrderType: state.selectedOrderType,
      selectedTable: state.selectedTable,
      selectedRoom: state.selectedRoom,
      selectedAggregator: state.selectedAggregator,
      orderId: state.orderId,
      isUpdatingOrder: state.isUpdatingOrder,
      orderComment: state.orderComment,
      deliveryAddress: state.deliveryAddress,
      deliveryFee: state.deliveryFee,
      draftDiscountAmount: state.draftDiscountAmount,
      isComboDraft: state.isComboDraft,
      originalCartHash: state.originalCartHash,
    };

    // Create a new tab for the draft order
    const newTabId = uuidv4();
    const newTabName = `Pedido ${state.nextTabNumber}`;
    const draftComments = draft.comments ?? '';
    const draftAddress = draft.deliveryAddress ?? draft.customer?.address ?? '';
    const draftFee = draft.deliveryFee ?? '';
    const linkedDraftItems = linkDraftAddonLines(draft.items);
    const draftDiscountAmount = Math.max(0, flt(Number(draft.discountAmount) || 0, 2));
    const isComboDraft = Boolean(draft.isComboDraft) || hasComboOrderMarkers(linkedDraftItems);

    set({
      activeTabId: newTabId,
      tabOrder: [...state.tabOrder, { id: newTabId, name: newTabName }],
      nextTabNumber: state.nextTabNumber + 1,
      heldTabs: { ...state.heldTabs, [state.activeTabId]: currentTabState },
      // Populate the new tab with the draft order's data
      activeOrders: linkedDraftItems,
      selectedCustomer: draft.customer,
      selectedOrderType: draft.orderType,
      selectedTable: draft.table,
      selectedRoom: draft.room,
      selectedAggregator: null,
      orderId: draft.orderId,
      isUpdatingOrder: true,
      orderComment: draftComments,
      deliveryAddress: draftAddress,
      deliveryFee: draftFee,
      draftDiscountAmount,
      isComboDraft,
      lastModifiedTime: draft.lastModifiedTime ?? null,
      originalCartHash: generateCartHash({
        activeOrders: linkedDraftItems,
        selectedCustomer: draft.customer,
        orderComment: draftComments,
        deliveryAddress: draftAddress,
        deliveryFee: draftFee,
      }),
      selectedItem: null,
      error: null,
    });
  },

  isMenuInteractionDisabled: () => {

    const state = get();
    return state.menuLoading || state.profileLoading;
  },

  isOrderInteractionDisabled: () => {
    const state = get();
    return state.orderLoading;
  }
})); 
usePOSStore.subscribe((state) => {
  if (state.isInitializing) return;

  const dataToSave = {
    tabOrder: state.tabOrder,
    activeTabId: state.activeTabId,
    nextTabNumber: state.nextTabNumber,
    heldTabs: state.heldTabs,
    activeTabState: {
      activeOrders: state.activeOrders,
      selectedCustomer: state.selectedCustomer,
      selectedOrderType: state.selectedOrderType,
      selectedTable: state.selectedTable,
      selectedRoom: state.selectedRoom,
      selectedAggregator: state.selectedAggregator,
      orderId: state.orderId,
      isUpdatingOrder: state.isUpdatingOrder,
      orderComment: state.orderComment,
      deliveryAddress: state.deliveryAddress,
      deliveryFee: state.deliveryFee,
      draftDiscountAmount: state.draftDiscountAmount,
      isComboDraft: state.isComboDraft,
      originalCartHash: state.originalCartHash,
    }
  };
  localStorage.setItem('posOrderTabsData', JSON.stringify(dataToSave));
});
