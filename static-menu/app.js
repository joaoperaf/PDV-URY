const CART_STORAGE_KEY = 'ury_public_menu_cart_v1';
const CUSTOMER_STORAGE_KEY = 'ury_public_menu_customer_v1';

// Operação inicial sem motoboy próprio: Dinheiro liberado apenas em Retirada no balcão
// e campo "Troco para" desativado (altere para true quando ativar entrega própria).
const ALLOW_CASH_ON_DELIVERY = false;
const ENABLE_CASH_CHANGE_PROMPT = false;
const MEAT_POINT_OPTIONS = ['Ao ponto', 'Bem passado'];
const DEFAULT_COMBO_OFFER = {
  enabled: true,
  title: 'Quer transformar em Combo?',
  subtitle: 'Leve acompanhamento + bebida gelada com desconto:',
  sides: [
    {
      item: 'Batata Frita',
      comboPrice: 14.9,
      comboImage: '/assets/ury/static-menu/assets/products/combo-batata.jpg?v=1',
    },
    {
      item: 'Onion Rings 100g',
      comboPrice: 17.9,
      comboImage: '/assets/ury/static-menu/assets/products/combo-onion.jpg?v=1',
    },
  ],
  drinks: ['Coca-Cola', 'Guaraná', 'Sprite'],
};
const DEFAULT_MULTI_BURGER_COMBOS = {
  enabled: true,
  categoryLabel: 'Pra Galera',
  tiers: [
    {
      id: 'combo-2',
      title: 'Combo Duplo · 2 Hambúrgueres',
      shortLabel: 'Combo Duplo',
      description:
        'Escolha quaisquer 2 hambúrgueres da casa (iguais ou diferentes), com ponto e adicionais individuais.',
      image: '/assets/ury/static-menu/assets/products/combo-2.jpg?v=1',
      burgerCount: 2,
      discountAmount: 4.0,
    },
    {
      id: 'combo-3',
      title: 'Combo Triplo · 3 Hambúrgueres',
      shortLabel: 'Combo Triplo',
      description:
        'Perfeito para 3 pessoas! Escolha quaisquer 3 hambúrgueres do cardápio com R$ 8,00 de desconto na hora.',
      image: '/assets/ury/static-menu/assets/products/combo-3.jpg?v=1',
      burgerCount: 3,
      discountAmount: 8.0,
    },
  ],
};

function normalizeMeatPoint(value) {
  return MEAT_POINT_OPTIONS.includes(value) ? value : 'Ao ponto';
}

const state = {
  menu: null,
  category: 'Todos',
  search: '',
  cart: {},
  clientOrderId: '',
  checkoutStep: 'cart',
  selectedItem: null,
  customization: null,
  detailsStep: 'customize',
  comboDraft: null,
  soloComboDraft: null,
  bundleDraft: null,
  editingCartKey: null,
  orderSent: null,
  lastUpdatedCartKey: null,
  lastTrigger: null,
  submittingOrder: false,
  hasSavedCustomer: false,
};

const $ = (id) => document.getElementById(id);
const money = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
const staticBaseUrl = new URL('.', document.currentScript?.src || window.location.href);
const menuUrl = new URL('menu.json', staticBaseUrl);
const FEATURED_CATEGORY = 'featured';
const COMBOS_CATEGORY = 'Combos';
const PRA_GALERA_CATEGORY = 'PraGalera';

const categoryAliases = {
  Combos: COMBOS_CATEGORY,
  'Pra Galera': PRA_GALERA_CATEGORY,
  PraGalera: PRA_GALERA_CATEGORY,
  Hamburgers: 'Hamburgers',
  'Hambúrgueres': 'Hamburgers',
  'Main Course': 'Hamburgers',
  Starters: 'Entradas',
  Entradas: 'Entradas',
  'Porções & Entradas': 'Entradas',
  Beverages: 'Bebidas',
  Bebidas: 'Bebidas',
};
const categoryLabels = {
  Todos: 'Todos',
  [FEATURED_CATEGORY]: 'Mais pedidos',
  [COMBOS_CATEGORY]: 'Combos',
  [PRA_GALERA_CATEGORY]: 'Pra Galera',
  Hamburgers: 'Hambúrgueres',
  Entradas: 'Porções & Entradas',
  Bebidas: 'Bebidas',
};
const categoryDescriptions = {
  [FEATURED_CATEGORY]: 'Favoritos da casa escolhidos pelos clientes.',
  [COMBOS_CATEGORY]:
    'Escolha seu hambúrguer + porção + refrigerante lata com desconto — o preço varia de acordo com o hambúrguer escolhido!',
  [PRA_GALERA_CATEGORY]:
    'Monte 2 ou 3 hambúrgueres da casa com desconto exclusivo — o preço varia de acordo com os hambúrgueres escolhidos!',
  Hamburgers:
    'Blends artesanais grelhados no seu ponto — escolha seu lanche e complete com porção + bebida com desconto!',
  Entradas: 'Porções crocantes para abrir o apetite ou compartilhar.',
  Bebidas: 'Opções geladas para acompanhar o seu pedido.',
};
const categoryIcons = {
  Todos: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/></svg>',
  [FEATURED_CATEGORY]: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.8l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8l5-.7L10 2.8z"/></svg>',
  [COMBOS_CATEGORY]: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 10a4.8 3.6 0 0 1 9.6 0H2.5z"/><path d="M2.2 12.3h10.2"/><path d="M3.2 14.4h8.2a1.3 1.3 0 0 1-1.3 1.3H4.5a1.3 1.3 0 0 1-1.3-1.3z"/><path d="M13.5 6.5h4l-.7 9.2h-2.6l-.7-9.2z"/><path d="M15.6 6.5l.9-2.5h1.5"/></svg>',
  [PRA_GALERA_CATEGORY]: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 8.2a4.6 3.6 0 0 1 9.2 0H2.6z"/><path d="M2.2 10.6h10"/><path d="M3.2 12.8h8a1.4 1.4 0 0 1-1.4 1.4H4.6a1.4 1.4 0 0 1-1.4-1.4z"/><path d="M13.5 6.8a3.8 3 0 0 1 4.2 3H13.5"/><path d="M13.5 11.8h4.2"/><path d="M13.5 14h2.8a1.2 1.2 0 0 0 1.2-1.2"/></svg>',
  Hamburgers: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5a6.5 5 0 0 1 13 0H3.5z"/><path d="M2.8 11.2h14.4"/><path d="M4 13.8h12a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 13.8z"/></svg>',
  Entradas: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 9.5l1.3 7h6.4l1.3-7H5.5z"/><path d="M7.4 9.5V4.8"/><path d="M10 9.5V3.5"/><path d="M12.6 9.5V5.2"/></svg>',
  Bebidas: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 6.5h9l-1 10H6.5l-1-10z"/><path d="M4.5 6.5h11"/><path d="M10.5 6.5l1.3-3h2.2"/></svg>',
};

const uiIcons = {
  plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M8 3.2v9.6"/><path d="M3.2 8h9.6"/></svg>',
  minus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M3.2 8h9.6"/></svg>',
  check: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3 3 6.6-6.8"/></svg>',
  close: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10"/><path d="M15 5L5 15"/></svg>',
  edit: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.3 2.5l2.2 2.2-8.2 8.2-2.8.6.6-2.8 8.2-8.2z"/></svg>',
  plate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5a7.5 5.5 0 0 1 15 0H4.5z"/><path d="M3.5 13.5h17"/><path d="M5 16.5h14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/></svg>',
};

const stateIcons = {
  error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/></svg>',
  emptySearch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/><path d="M8.5 11h5"/></svg>',
  emptyCart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
  success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.8-5"/></svg>',
};

function generateClientOrderId() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `pm_${Date.now().toString(36)}_${rand}`;
}

function getOrCreateClientOrderId() {
  if (!state.clientOrderId) {
    state.clientOrderId = generateClientOrderId();
    persistCartToStorage();
  }
  return state.clientOrderId;
}

function rotateClientOrderId() {
  state.clientOrderId = generateClientOrderId();
}

function persistCartToStorage() {
  try {
    const entries = Object.entries(state.cart);
    if (!entries.length) {
      localStorage.removeItem(CART_STORAGE_KEY);
      return;
    }
    const compact = entries.map(([key, row]) => {
      if (row.kind === 'bundle') {
        return {
          key,
          kind: 'bundle',
          tierId: row.tierId,
          quantity: row.quantity,
          details: {
            burgers: (row.details?.burgers || []).map((b) => ({
              itemId: b.itemId,
              meatPoint: b.meatPoint || '',
              notes: b.notes || '',
              extras: (b.extras || []).map((ex) => ({
                id: ex.id,
                quantity: ex.quantity,
              })),
            })),
            kits: (row.details?.kits || []).map((k) => ({
              sideId: k.sideId,
              drinkId: k.drinkId,
            })),
          },
        };
      }
      return {
        key,
        itemId: row.item?.id || row.item?.item,
        quantity: row.quantity,
        details: {
          meatPoint: row.details?.meatPoint || '',
          notes: row.details?.notes || '',
          extras: (row.details?.extras || []).map((ex) => ({
            id: ex.id,
            quantity: ex.quantity,
          })),
          combo: row.details?.combo
            ? {
                sideId: row.details.combo.sideId,
                drinkId: row.details.combo.drinkId,
              }
            : null,
        },
      };
    });
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        clientOrderId: state.clientOrderId || generateClientOrderId(),
        items: compact,
      })
    );
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

function normalizeLegacyItemId(id) {
  return id === 'Onion Rings 150g' ? 'Onion Rings 100g' : id;
}

function rehydrateAndValidateCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw || !state.menu) return;
    const parsed = JSON.parse(raw);
    const savedRows = Array.isArray(parsed?.items) ? parsed.items : [];
    const nextCart = {};
    const unavailableRows = [];
    const findMenuItem = (itemId) =>
      (state.menu.items || []).find((item) => item.id === itemId || item.item === itemId);
    const itemLabel = (itemId) => {
      const item = findMenuItem(itemId);
      return item?.name || item?.item || itemId || 'Item não identificado';
    };
    const addOnLabel = (addOnId) =>
      menuAddOns().find((addOn) => addOn.id === addOnId)?.name || addOnId || 'Adicional';

    const multiCfg = resolveActiveMultiBurgerCombos(state.menu);
    for (const saved of savedRows) {
      if (saved.kind === 'bundle') {
        const quantity = Math.max(1, Math.min(99, Number(saved.quantity) || 1));
        const savedTier = state.menu.multiBurgerCombos?.tiers?.find(
          (tier) => tier.id === saved.tierId
        );
        if (!multiCfg) {
          unavailableRows.push(
            `${savedTier?.title || saved.tierId || 'Combo Pra Galera'} (${quantity}x)`
          );
          continue;
        }
        const tier = multiCfg.tiers.find((t) => t.id === saved.tierId);
        const savedBurgers = Array.isArray(saved.details?.burgers) ? saved.details.burgers : [];
        if (!tier || savedBurgers.length !== tier.burgerCount) {
          unavailableRows.push(
            `${tier?.title || savedTier?.title || 'Combo Pra Galera'} (${quantity}x)`
          );
          continue;
        }

        const validBurgers = [];
        let allBurgersValid = true;
        const unavailableBurgers = [];
        for (const rawB of savedBurgers) {
          const liveBurger = multiCfg.burgers.find(
            (m) => (m.id === rawB.itemId || m.item === rawB.itemId) && m.available
          );
          if (!liveBurger) {
            allBurgersValid = false;
            unavailableBurgers.push(itemLabel(rawB.itemId));
            continue;
          }
          const allowedAddOns = itemAddOns(liveBurger);
          const validExtras = [];
          for (const rawEx of rawB.extras || []) {
            const liveAddOn = allowedAddOns.find((a) => a.id === rawEx.id);
            const exQty = Math.max(0, Math.min(20, Number(rawEx.quantity) || 0));
            if (liveAddOn && exQty > 0) {
              validExtras.push({
                id: liveAddOn.id,
                name: liveAddOn.name,
                price: liveAddOn.price,
                quantity: exQty,
              });
            } else if (exQty > 0) {
              unavailableRows.push(`${tier.title}: ${addOnLabel(rawEx.id)} indisponível`);
            }
          }
          validBurgers.push({
            itemId: liveBurger.id,
            name: liveBurger.name,
            price: liveBurger.price,
            image: liveBurger.image,
            category: liveBurger.category,
            meatPoint: normalizeMeatPoint(rawB.meatPoint),
            notes: String(rawB.notes || ''),
            extras: validExtras,
          });
        }
        if (!allBurgersValid) {
          unavailableRows.push(
            `${tier.title} (${quantity}x): ${unavailableBurgers.join(', ')} indisponível(is)`
          );
          continue;
        }

        const validKits = [];
        for (const kit of (saved.details?.kits || []).slice(0, tier.burgerCount)) {
          const sideId = normalizeLegacyItemId(kit?.sideId);
          const combo = buildComboDetails(sideId, kit?.drinkId);
          if (combo) {
            validKits.push(combo);
          } else {
            unavailableRows.push(
              `${tier.title}: ${itemLabel(sideId)} + ${itemLabel(kit?.drinkId)} indisponíveis`
            );
          }
        }

        const key = saved.key || `bundle-${tier.id}-${Date.now()}`;
        nextCart[key] = {
          id: key,
          kind: 'bundle',
          tierId: tier.id,
          title: tier.title,
          shortLabel: tier.shortLabel,
          image: tier.image || '',
          burgerCount: tier.burgerCount,
          discountAmount: tier.discountAmount,
          quantity,
          details: {
            burgers: validBurgers,
            kits: validKits,
          },
        };
        continue;
      }

      const savedItemId = normalizeLegacyItemId(saved.itemId);
      const qty = Math.max(1, Math.min(99, Number(saved.quantity) || 1));
      const liveItem = findMenuItem(savedItemId);
      if (!liveItem?.available) {
        unavailableRows.push(`${itemLabel(savedItemId)} (${qty}x)`);
        continue;
      }
      const allowedAddOns = itemAddOns(liveItem);
      const validExtras = [];
      for (const rawEx of saved.details?.extras || []) {
        const liveAddOn = allowedAddOns.find((a) => a.id === rawEx.id);
        const exQty = Math.max(0, Math.min(20, Number(rawEx.quantity) || 0));
        if (liveAddOn && exQty > 0) {
          validExtras.push({
            id: liveAddOn.id,
            name: liveAddOn.name,
            price: liveAddOn.price,
            quantity: exQty,
          });
        } else if (exQty > 0) {
          unavailableRows.push(`${liveItem.name}: ${addOnLabel(rawEx.id)} indisponível`);
        }
      }
      const savedCombo = saved.details?.combo;
      const validCombo = itemAcceptsMeatPoint(liveItem)
        ? buildComboDetails(
            normalizeLegacyItemId(savedCombo?.sideId),
            savedCombo?.drinkId
          )
        : null;
      if (savedCombo && !validCombo) {
        unavailableRows.push(
          `${liveItem.name}: combo com ${itemLabel(
            normalizeLegacyItemId(savedCombo.sideId)
          )} + ${itemLabel(savedCombo.drinkId)} indisponível`
        );
      }
      const key = saved.key || `${liveItem.id}-${Date.now()}`;
      nextCart[key] = {
        id: key,
        item: { ...liveItem },
        quantity: qty,
        details: {
          meatPoint: itemAcceptsMeatPoint(liveItem)
            ? normalizeMeatPoint(saved.details?.meatPoint)
            : '',
          notes: String(saved.details?.notes || ''),
          extras: validExtras,
          combo: validCombo,
        },
      };
    }

    if (unavailableRows.length) {
      window.alert(
        `Alguns itens ou opções da sua sacola salva não estão mais disponíveis e não serão restaurados:\n\n${unavailableRows
          .map((row) => `- ${row}`)
          .join('\n')}\n\nOs demais itens disponíveis serão restaurados.`
      );
    }

    state.cart = nextCart;
    state.clientOrderId =
      Object.keys(nextCart).length > 0 && parsed?.clientOrderId
        ? String(parsed.clientOrderId)
        : generateClientOrderId();
    persistCartToStorage();
  } catch {
    state.cart = {};
  }
}

function formatBrazilPhoneMask(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function isValidBrazilPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length === 10 || digits.length === 11;
}

function persistCustomerProfile() {
  try {
    const profile = {
      name: $('checkout-name')?.value?.trim() || '',
      phone: $('checkout-phone')?.value?.trim() || '',
      type: currentOrderType(),
      street: $('checkout-street')?.value?.trim() || '',
      neighborhood: $('checkout-neighborhood')?.value?.trim() || '',
      complement: $('checkout-complement')?.value?.trim() || '',
      payment: $('checkout-payment')?.value || 'PIX',
    };
    const hasAnyData = Boolean(
      profile.name || profile.phone || profile.street || profile.neighborhood
    );
    state.hasSavedCustomer = hasAnyData;
    if ($('clear-saved-customer')) {
      $('clear-saved-customer').hidden = !hasAnyData;
    }
    if (!hasAnyData) {
      localStorage.removeItem(CUSTOMER_STORAGE_KEY);
      return;
    }
    localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

function restoreCustomerProfile() {
  try {
    const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return;

    if (saved.name && $('checkout-name')) $('checkout-name').value = saved.name;
    if (saved.phone && $('checkout-phone')) {
      $('checkout-phone').value = formatBrazilPhoneMask(saved.phone);
    }
    if (saved.street && $('checkout-street')) {
      $('checkout-street').value = saved.street;
    } else if (saved.address && $('checkout-street')) {
      $('checkout-street').value = saved.address;
    }
    if (saved.neighborhood && $('checkout-neighborhood')) {
      $('checkout-neighborhood').value = saved.neighborhood;
    }
    if (saved.complement && $('checkout-complement')) {
      $('checkout-complement').value = saved.complement;
    }
    if (saved.type === 'pickup' || saved.type === 'delivery') {
      const radio = $('checkout-form')?.querySelector(
        `[name="type"][value="${saved.type}"]`
      );
      if (radio) radio.checked = true;
    }
    syncPaymentOptionsForOrderType();
    if (saved.payment && $('checkout-payment')) {
      const normalizedSavedPayment = String(saved.payment).startsWith('Cartão')
        ? $('card-payment-option')?.value || saved.payment
        : saved.payment;
      const hasOption = [...$('checkout-payment').options].some(
        (opt) => opt.value === normalizedSavedPayment
      );
      if (hasOption) $('checkout-payment').value = normalizedSavedPayment;
    }

    state.hasSavedCustomer = Boolean(
      saved.name || saved.phone || saved.street || saved.address || saved.neighborhood
    );
    if ($('clear-saved-customer')) {
      $('clear-saved-customer').hidden = !state.hasSavedCustomer;
    }
  } catch {
    // Ignore corrupted storage
  }
}

function clearSavedCustomerProfile() {
  try {
    localStorage.removeItem(CUSTOMER_STORAGE_KEY);
  } catch {
    // Ignore
  }
  state.hasSavedCustomer = false;
  if ($('checkout-name')) $('checkout-name').value = '';
  if ($('checkout-phone')) $('checkout-phone').value = '';
  if ($('checkout-street')) $('checkout-street').value = '';
  if ($('checkout-neighborhood')) $('checkout-neighborhood').value = '';
  if ($('checkout-complement')) $('checkout-complement').value = '';
  if ($('clear-saved-customer')) $('clear-saved-customer').hidden = true;
  updateCheckoutSummary();
  announceFeedback('Dados salvos limpos deste aparelho.');
}

function menuAddOns() {
  return Array.isArray(state.menu?.addOns) ? state.menu.addOns : [];
}

function itemAcceptsMeatPoint(item) {
  if (typeof item?.acceptsMeatPoint === 'boolean') return item.acceptsMeatPoint;
  const metadata = categoryMetadata(item?.category);
  if (typeof metadata?.acceptsMeatPoint === 'boolean') return metadata.acceptsMeatPoint;
  return canonicalCategory(item?.category) === 'Hamburgers';
}

function itemAddOns(item) {
  const all = menuAddOns();
  if (!all.length || !item) return [];
  if (Array.isArray(item.addOnIds)) {
    const allowed = new Set(item.addOnIds);
    return all.filter((option) => allowed.has(option.id));
  }
  return itemAcceptsMeatPoint(item) ? all : [];
}

function isQuickAddItem(item) {
  return !itemAcceptsMeatPoint(item) && itemAddOns(item).length === 0;
}

function parseHHMM(raw) {
  const match = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(raw || ''));
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function resolveLiveStoreStatus() {
  const raw = state.menu?.storeStatus || state.menu?.store_status || {};
  const mode = String(raw.mode || 'open').toLowerCase();
  const openingTime = String(raw.openingTime || '').trim();
  const closingTime = String(raw.closingTime || '').trim();
  const hoursLabel =
    String(raw.hoursLabel || '').trim() ||
    (openingTime && closingTime ? `${openingTime} às ${closingTime}` : '');

  let isOpen = raw.isOpen !== undefined ? Boolean(raw.isOpen) : true;
  if (mode === 'closed') {
    isOpen = false;
  } else if (mode === 'open') {
    isOpen = true;
  } else if (mode === 'auto') {
    const openMin = parseHHMM(openingTime);
    const closeMin = parseHHMM(closingTime);
    if (openMin !== null && closeMin !== null && openMin !== closeMin) {
      let nowMinutes;
      try {
        const parts = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'America/Sao_Paulo',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
          .format(new Date())
          .split(':');
        nowMinutes = Number(parts[0]) * 60 + Number(parts[1]);
      } catch {
        const now = new Date();
        nowMinutes = now.getHours() * 60 + now.getMinutes();
      }
      isOpen =
        openMin < closeMin
          ? nowMinutes >= openMin && nowMinutes < closeMin
          : nowMinutes >= openMin || nowMinutes < closeMin;
    }
  }

  const label = isOpen
    ? hoursLabel
      ? `Aberto agora · ${hoursLabel}`
      : 'Aberto para pedidos'
    : hoursLabel
      ? `Fechado no momento · Horário: ${hoursLabel}`
      : 'Fechado no momento';

  return { isOpen, mode, hoursLabel, label };
}

function formatBrazilPhoneDisplay(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return String(raw || '').trim();
}

function renderStoreChannelsUI() {
  if (!state.menu) return;
  const storeName = state.menu.restaurantName || 'Péricles Burger';
  const rawPhone = String(state.menu.whatsappPhone || '').trim();
  const phoneDigits = rawPhone.replace(/\D/g, '');
  const waDestination = phoneDigits
    ? `https://wa.me/${phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`}`
    : '';
  const handle = String(state.menu.instagramHandle || '').trim().replace(/^@+/, '');
  const instaUrl = handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : '';

  const heroInsta = $('hero-instagram-link');
  const heroInstaText = $('hero-instagram-text');
  if (heroInsta) {
    if (handle) {
      heroInsta.href = instaUrl;
      heroInsta.setAttribute('aria-label', `Instagram @${handle}`);
      if (heroInstaText) heroInstaText.textContent = `@${handle}`;
      heroInsta.hidden = false;
    } else {
      heroInsta.hidden = true;
    }
  }

  const footer = $('store-footer');
  const footerName = $('footer-store-name');
  const footerMeta = $('footer-store-meta');
  const footerWa = $('footer-whatsapp-link');
  const footerWaText = $('footer-whatsapp-text');
  const footerInsta = $('footer-instagram-link');
  const footerInstaText = $('footer-instagram-text');

  if (footerName) footerName.textContent = storeName;
  if (footerMeta) {
    footerMeta.textContent =
      state.menu.storeAddress || 'Atendimento oficial e novidades da casa';
  }
  if (footerWa) {
    if (waDestination) {
      footerWa.href = waDestination;
      if (footerWaText) footerWaText.textContent = formatBrazilPhoneDisplay(rawPhone);
      footerWa.hidden = false;
    } else {
      footerWa.hidden = true;
    }
  }
  if (footerInsta) {
    if (handle) {
      footerInsta.href = instaUrl;
      if (footerInstaText) footerInstaText.textContent = `@${handle}`;
      footerInsta.hidden = false;
    } else {
      footerInsta.hidden = true;
    }
  }
  if (footer) {
    footer.hidden = !waDestination && !handle && !state.menu.storeAddress;
  }
}

function renderStoreStatusUI() {
  const pill = $('store-status-pill');
  const pillText = $('store-status-text');
  const closedBanner = $('store-closed-banner');
  if (!state.menu) return;

  renderStoreChannelsUI();

  const status = resolveLiveStoreStatus();
  if (pill && pillText) {
    pill.classList.toggle('is-closed', !status.isOpen);
    pillText.textContent = status.label;
  }

  if (closedBanner) {
    if (!status.isOpen) {
      closedBanner.hidden = false;
      closedBanner.innerHTML = `
        <div class="store-closed-inner">
          <div>
            <strong>Loja fechada no momento.</strong>
            <span>${status.hoursLabel ? ` Nosso horário de atendimento: ${escapeHtml(status.hoursLabel)}.` : ' Ainda não estamos recebendo pedidos agora.'} Você já pode montar sua sacola para adiantar!</span>
          </div>
        </div>
      `;
    } else {
      closedBanner.hidden = true;
      closedBanner.innerHTML = '';
    }
  }
}

function normalizeMenuPayload(raw) {
  const payload = raw?.message && typeof raw.message === 'object' ? raw.message : raw;
  const items = Array.isArray(payload?.items)
    ? payload.items.map((item) => ({
        ...item,
        id: item.id || item.item,
        item: item.item || item.id,
        name: item.name || item.item_name || item.id,
        category: item.category || item.course_label || item.course || 'Geral',
        price: Number(item.price ?? item.rate ?? 0),
        image: item.image || item.item_image || '',
        available: item.available !== undefined ? Boolean(item.available) : !item.disabled,
        featured: Boolean(item.featured ?? item.special_dish),
      }))
    : [];

  const fee = Number(payload?.deliveryFee ?? payload?.delivery_fee ?? 0) || 0;
  const rawFeeMode = String(
    payload?.deliveryFeeMode ?? payload?.delivery_fee_mode ?? ''
  )
    .trim()
    .toLowerCase();
  const deliveryFeeMode = ['fixed', 'free', 'to_combine'].includes(rawFeeMode)
    ? rawFeeMode === 'fixed' && fee <= 0
      ? 'to_combine'
      : rawFeeMode
    : fee > 0
      ? 'fixed'
      : 'to_combine';

  const rawInstagram = String(
    payload?.instagramHandle ?? payload?.instagram_handle ?? 'periclesburger'
  )
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/^@+/, '');

  const rawCombo = payload?.comboOffer ?? payload?.combo_offer ?? DEFAULT_COMBO_OFFER;
  const comboOffer =
    rawCombo && typeof rawCombo === 'object'
      ? {
          enabled: rawCombo.enabled !== false,
          title: String(rawCombo.title || DEFAULT_COMBO_OFFER.title).trim(),
          subtitle: String(rawCombo.subtitle || DEFAULT_COMBO_OFFER.subtitle).trim(),
          sides: Array.isArray(rawCombo.sides)
            ? rawCombo.sides
                .map((entry) => {
                  const itemCode = String(entry?.item || entry?.id || '').trim();
                  const defaultComboImg = /onion/i.test(itemCode)
                    ? '/assets/ury/static-menu/assets/products/combo-onion.jpg?v=1'
                    : /batata/i.test(itemCode)
                      ? '/assets/ury/static-menu/assets/products/combo-batata.jpg?v=1'
                      : '';
                  return {
                    item: itemCode,
                    comboPrice: Number(entry?.comboPrice ?? entry?.combo_price ?? 0),
                    comboImage: String(
                      entry?.comboImage || entry?.combo_image || entry?.image || defaultComboImg
                    ).trim(),
                  };
                })
                .filter((entry) => entry.item && entry.comboPrice > 0)
            : DEFAULT_COMBO_OFFER.sides,
          drinks: Array.isArray(rawCombo.drinks)
            ? rawCombo.drinks.map((d) => String(d || '').trim()).filter(Boolean)
            : DEFAULT_COMBO_OFFER.drinks,
        }
      : DEFAULT_COMBO_OFFER;

  const rawMulti =
    payload?.multiBurgerCombos ?? payload?.multi_burger_combos ?? DEFAULT_MULTI_BURGER_COMBOS;
  const multiBurgerCombos =
    rawMulti && typeof rawMulti === 'object'
      ? {
          enabled: rawMulti.enabled !== false,
          categoryLabel:
            String(rawMulti.categoryLabel ?? rawMulti.category_label ?? 'Pra Galera').trim() ||
            'Pra Galera',
          tiers: Array.isArray(rawMulti.tiers)
            ? rawMulti.tiers
                .map((entry, idx) => {
                  const burgerCount = Number(entry?.burgerCount ?? entry?.burger_count ?? 0);
                  const discountAmount = Math.max(
                    0,
                    Number(entry?.discountAmount ?? entry?.discount_amount ?? 0)
                  );
                  if (burgerCount < 2) return null;
                  const defaultShort =
                    burgerCount === 2
                      ? 'Combo Duplo'
                      : burgerCount === 3
                        ? 'Combo Triplo'
                        : `Combo ${burgerCount}x`;
                  const shortLabel = String(
                    entry?.shortLabel || entry?.short_label || defaultShort
                  ).trim();
                  const defaultImage =
                    burgerCount === 2
                      ? '/assets/ury/static-menu/assets/products/combo-2.jpg?v=1'
                      : burgerCount === 3
                        ? '/assets/ury/static-menu/assets/products/combo-3.jpg?v=1'
                        : '';
                  return {
                    id: String(entry?.id || `combo-${burgerCount}-${idx + 1}`).trim(),
                    title: String(
                      entry?.title || `${shortLabel} · ${burgerCount} Hambúrgueres`
                    ).trim(),
                    shortLabel,
                    description: String(entry?.description || '').trim(),
                    image: String(entry?.image || defaultImage).trim(),
                    burgerCount,
                    discountAmount,
                  };
                })
                .filter(Boolean)
            : DEFAULT_MULTI_BURGER_COMBOS.tiers,
        }
      : DEFAULT_MULTI_BURGER_COMBOS;

  return {
    restaurantName: payload?.restaurantName || payload?.restaurant_name || 'Péricles Burger',
    whatsappPhone: payload?.whatsappPhone ?? payload?.whatsapp_phone ?? '',
    instagramHandle: rawInstagram,
    deliveryFee: deliveryFeeMode === 'fixed' ? fee : 0,
    deliveryFeeMode,
    pixKey: String(payload?.pixKey ?? payload?.pix_key ?? '').trim(),
    storeAddress: String(payload?.storeAddress ?? payload?.store_address ?? '').trim(),
    storeStatus: payload?.storeStatus ?? payload?.store_status ?? { isOpen: true, mode: 'open' },
    currency: payload?.currency || 'BRL',
    comboOffer,
    multiBurgerCombos,
    categories: Array.isArray(payload?.categories) ? payload.categories : [],
    addOns: Array.isArray(payload?.addOns) ? payload.addOns : [],
    items,
  };
}

function resolveMediaUrl(imageUrl) {
  const cleanUrl = String(imageUrl || '').trim();
  if (!cleanUrl) return '';
  if (cleanUrl.startsWith('/assets/ury/static-menu/')) {
    return new URL(cleanUrl.slice('/assets/ury/static-menu/'.length), staticBaseUrl).href;
  }
  if (cleanUrl.startsWith('assets/')) {
    return new URL(cleanUrl, staticBaseUrl).href;
  }
  return cleanUrl;
}

function renderMediaThumb(imageUrl, altText, className, category) {
  const resolvedUrl = resolveMediaUrl(imageUrl);
  if (resolvedUrl) {
    return `<img class="${className} media-image" src="${escapeHtml(resolvedUrl)}" alt="${escapeHtml(altText)}" data-media-category="${escapeHtml(category || '')}" loading="lazy" decoding="async">`;
  }
  return `<div class="${className} media-placeholder" aria-hidden="true">${categoryIconFor(category)}</div>`;
}

function announceFeedback(message) {
  const region = $('live-feedback');
  if (!region) return;
  region.textContent = '';
  setTimeout(() => {
    region.textContent = message;
  }, 20);
}

function pulseFloatingCart() {
  const btn = $('open-cart');
  if (!btn) return;
  btn.classList.remove('pulse');
  // Force reflow to restart animation on rapid consecutive clicks
  void btn.offsetWidth;
  btn.classList.add('pulse');
}

function syncBodyOverlayLock() {
  const details = $('item-details');
  const panel = $('cart-panel');
  const detailsOpen = details?.classList.contains('visible');
  const cartOpen = panel?.classList.contains('open');
  const overlayOpen = Boolean(detailsOpen || cartOpen);

  document.body.classList.toggle('modal-open', overlayOpen);
  if (details) details.inert = !detailsOpen;
  if (panel) panel.inert = !cartOpen;
  [
    document.querySelector('.hero'),
    $('store-closed-banner'),
    $('menu-page-shell'),
    $('store-footer'),
    $('open-cart'),
    $('live-feedback'),
  ].forEach((element) => {
    if (element) element.inert = overlayOpen;
  });
  scheduleHistorySync();
}

// --- Histórico do navegador (botão Voltar) -------------------------------
// Cada camada aberta (sacola, etapa "Dados & Pagamento", diálogo do produto)
// ocupa uma entrada no histórico. Voltar fecha a camada de cima, como o X/Esc;
// fechar pelo X/Esc remove a entrada correspondente, sem deixar duplicatas.
const HISTORY_STATE_KEY = 'uryMenuDepth';
const historySync = { depth: 0, silentPops: 0, scheduled: false };

function openOverlayLayers() {
  const cartOpen = Boolean($('cart-panel')?.classList.contains('open'));
  const detailsOpen = Boolean($('item-details')?.classList.contains('visible'));
  const layers = [];
  if (cartOpen) layers.push('cart');
  if (cartOpen && state.checkoutStep === 'details') layers.push('checkout');
  if (detailsOpen) layers.push('details');
  return layers;
}

function historyDepthFromState(historyState) {
  const depth = Number(historyState?.[HISTORY_STATE_KEY]);
  return Number.isInteger(depth) && depth > 0 ? depth : 0;
}

function goBackSilently(steps) {
  if (steps <= 0) return;
  historySync.silentPops += 1;
  history.go(-steps);
}

function syncHistoryWithOverlays() {
  // Uma volta silenciosa ainda está em andamento: o popstate dela reconcilia.
  if (historySync.silentPops > 0) return;
  const targetDepth = openOverlayLayers().length;
  if (targetDepth > historySync.depth) {
    for (let depth = historySync.depth + 1; depth <= targetDepth; depth += 1) {
      history.pushState({ ...(history.state || {}), [HISTORY_STATE_KEY]: depth }, '');
    }
    historySync.depth = targetDepth;
  } else if (targetDepth < historySync.depth) {
    const steps = historySync.depth - targetDepth;
    historySync.depth = targetDepth;
    goBackSilently(steps);
  }
}

function scheduleHistorySync() {
  // Agrupa mudanças encadeadas (ex.: fechar o produto e reabrir a sacola).
  if (historySync.scheduled) return;
  historySync.scheduled = true;
  queueMicrotask(() => {
    historySync.scheduled = false;
    syncHistoryWithOverlays();
  });
}

function closeTopOverlayLayer() {
  const top = openOverlayLayers().at(-1);
  if (top === 'details') closeItemDetails();
  else if (top === 'checkout') setCheckoutStep('cart');
  else if (top === 'cart') setCartOpen(false);
}

function handleMenuPopState(event) {
  const targetDepth = historyDepthFromState(event.state);
  if (historySync.silentPops > 0) {
    historySync.silentPops -= 1;
    historySync.depth = targetDepth;
    scheduleHistorySync();
    return;
  }

  historySync.depth = targetDepth;
  // Voltar: fecha as camadas acima da entrada atual (no máximo 3).
  for (let guard = 0; guard < 3 && openOverlayLayers().length > targetDepth; guard += 1) {
    closeTopOverlayLayer();
  }
  // Avançar para uma camada que já foi fechada: volta sem reabrir nada.
  const openDepth = openOverlayLayers().length;
  if (targetDepth > openDepth) {
    historySync.depth = openDepth;
    goBackSilently(targetDepth - openDepth);
  }
}

function initMenuHistory() {
  window.addEventListener('popstate', handleMenuPopState);
  // Recarregar com uma camada no histórico: a página abre sem camadas, então
  // a entrada atual passa a valer como base (sem navegar sozinha).
  if (historyDepthFromState(history.state) > 0) {
    history.replaceState({ ...history.state, [HISTORY_STATE_KEY]: 0 }, '');
  }
}

function preferredScrollBehavior() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth';
}

function captureDialogFocus(dialog) {
  const active = document.activeElement;
  if (!active || !dialog?.contains(active)) return null;
  const dataAttributes = [...active.attributes].filter((attribute) =>
    attribute.name.startsWith('data-')
  );
  if (!dataAttributes.length) return null;
  return {
    selector: `${active.tagName.toLowerCase()}${dataAttributes
      .map((attribute) => `[${attribute.name}="${CSS.escape(attribute.value)}"]`)
      .join('')}`,
    scrollTop: dialog.querySelector('.details-inner')?.scrollTop || 0,
  };
}

function restoreDialogFocus(dialog, snapshot) {
  if (!snapshot) return;
  const scroller = dialog.querySelector('.details-inner');
  if (scroller) scroller.scrollTop = snapshot.scrollTop;
  dialog.querySelector(snapshot.selector)?.focus?.({ preventScroll: true });
}

function focusDialogWhenVisible(dialog, selector, openClass) {
  let attempts = 0;
  const focus = () => {
    if (!dialog?.classList.contains(openClass)) return;
    if (getComputedStyle(dialog).visibility !== 'visible' && attempts < 30) {
      attempts += 1;
      requestAnimationFrame(focus);
      return;
    }
    dialog.querySelector(selector)?.focus?.({ preventScroll: true });
  };
  requestAnimationFrame(focus);
}

function trapDialogKeydown(event, dialog, closeDialog) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeDialog();
    return;
  }
  if (event.key !== 'Tab') return;

  const focusable = [...dialog.querySelectorAll(
    'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]):not([type="radio"]), input[type="radio"]:checked:not(:disabled), input[type="checkbox"]:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
  )].filter(
    (element) =>
      element.getClientRects().length > 0 &&
      !element.closest('[inert], [hidden], [aria-hidden="true"]')
  );
  if (!focusable.length) {
    event.preventDefault();
    dialog.focus({ preventScroll: true });
    return;
  }

  const activeIndex = focusable.indexOf(document.activeElement);
  if (event.shiftKey && activeIndex <= 0) {
    event.preventDefault();
    focusable[focusable.length - 1].focus({ preventScroll: true });
  } else if (!event.shiftKey && (activeIndex === -1 || activeIndex === focusable.length - 1)) {
    event.preventDefault();
    focusable[0].focus({ preventScroll: true });
  }
}

function renderLoadingState() {
  const categoryElement = $('categories');
  const menuElement = $('menu');
  const statusElement = $('menu-status');
  categoryElement?.setAttribute('aria-busy', 'true');
  menuElement?.setAttribute('aria-busy', 'true');
  if (categoryElement) {
    categoryElement.innerHTML = Array.from(
      { length: 4 },
      () => '<span class="skeleton-pill" aria-hidden="true"></span>'
    ).join('');
  }
  if ($('menu-count')) $('menu-count').textContent = 'Carregando itens...';
  if (statusElement) {
    statusElement.setAttribute('role', 'status');
    statusElement.className = 'status status-loading';
    statusElement.innerHTML =
      '<span class="spinner" aria-hidden="true"></span><span>Carregando o cardápio...</span>';
  }
  if (menuElement) {
    menuElement.innerHTML = `
      <div class="skeleton-section" aria-hidden="true">
        <div class="skeleton-heading"></div>
        <div class="menu-grid">
          ${Array.from(
            { length: 3 },
            () =>
              '<div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-line lg"></div><div class="skeleton-line"></div><div class="skeleton-line sm"></div></div>'
          ).join('')}
        </div>
      </div>
    `;
  }
}

async function fetchMenuData() {
  const initialMenuElement = $('initial-menu-data');
  if (initialMenuElement) {
    const initialMenuJSON = initialMenuElement.textContent || '';
    initialMenuElement.remove();
    if (initialMenuJSON.trim()) {
      const initialMenu = JSON.parse(initialMenuJSON);
      if (initialMenu && (initialMenu.message || initialMenu.items)) {
        return normalizeMenuPayload(initialMenu);
      }
    }
  }

  try {
    const apiRes = await fetch('/api/method/ury.ury_pos.api.get_public_menu', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (apiRes.ok) {
      const json = await apiRes.json();
      if (json && (json.message || json.items)) {
        return normalizeMenuPayload(json);
      }
    }
  } catch {
    // Fallback to static menu.json when hosted outside Frappe
  }

  const staticTarget = new URL(menuUrl.href);
  staticTarget.searchParams.set('v', String(Date.now()));
  const fallbackRes = await fetch(staticTarget, { cache: 'no-store' });
  if (!fallbackRes.ok) throw new Error('Não foi possível carregar o cardápio.');
  return normalizeMenuPayload(await fallbackRes.json());
}

async function loadMenu() {
  renderLoadingState();
  try {
    state.menu = await fetchMenuData();
    rehydrateAndValidateCart();
    restoreCustomerProfile();
    renderStoreStatusUI();
    syncOrderTypeUI();
    syncPaymentUI();
    $('categories')?.setAttribute('aria-busy', 'false');
    $('menu')?.setAttribute('aria-busy', 'false');
    render();
  } catch (error) {
    $('categories')?.setAttribute('aria-busy', 'false');
    $('menu')?.setAttribute('aria-busy', 'false');
    if ($('categories')) $('categories').innerHTML = '';
    if ($('menu')) $('menu').innerHTML = '';
    if ($('menu-count')) $('menu-count').textContent = 'Cardápio indisponível';
    const statusElement = $('menu-status');
    statusElement.setAttribute('role', 'alert');
    statusElement.className = 'status state-card state-error';
    statusElement.innerHTML = `
      <span class="state-icon">${stateIcons.error}</span>
      <span class="state-badge">Falha no carregamento</span>
      <strong>${escapeHtml(error.message || 'Não foi possível carregar o cardápio.')}</strong>
      <p>Verifique sua conexão com a internet e tente carregar os itens novamente.</p>
      <button type="button" class="state-action" id="retry-menu">Tentar novamente</button>
    `;
    $('retry-menu')?.addEventListener('click', loadMenu);
  }
}

function canonicalCategory(raw) {
  const value = String(raw || '').trim();
  const category = state.menu?.categories?.find(
    (entry) => String(entry.id || '').trim() === value || String(entry.label || '').trim() === value
  );
  return String(category?.id || category?.label || categoryAliases[value] || value || 'Outros');
}

function categoryMetadata(category) {
  const value = String(category || '').trim();
  return state.menu?.categories?.find(
    (entry) =>
      String(entry.id || '').trim() === value || String(entry.label || '').trim() === value
  );
}

function categoryLabel(category) {
  if (category === COMBOS_CATEGORY) {
    return 'Combos';
  }
  if (category === PRA_GALERA_CATEGORY) {
    return state.menu?.multiBurgerCombos?.categoryLabel || 'Pra Galera';
  }
  const normalized = canonicalCategory(category);
  const metadata = categoryMetadata(normalized);
  return metadata?.label || categoryLabels[normalized] || categoryLabels[category] || category;
}

function categoryDescriptionFor(category) {
  if (categoryDescriptions[category]) return categoryDescriptions[category];
  const normalized = canonicalCategory(category);
  if (categoryDescriptions[normalized]) return categoryDescriptions[normalized];
  const metadata = categoryMetadata(normalized);
  const aliasKey =
    metadata?.acceptsMeatPoint === true
      ? 'Hamburgers'
      : categoryAliases[metadata?.id] || categoryAliases[metadata?.label] || normalized;
  return categoryDescriptions[aliasKey] || '';
}

function categoryIconFor(category) {
  const normalized = canonicalCategory(category);
  if (categoryIcons[normalized]) return categoryIcons[normalized];
  const metadata = categoryMetadata(normalized);
  const legacyCategory =
    metadata?.acceptsMeatPoint === true
      ? 'Hamburgers'
      : categoryAliases[metadata?.id] || categoryAliases[metadata?.label] || normalized;
  if (categoryIcons[legacyCategory]) return categoryIcons[legacyCategory];

  const descriptor = `${normalized} ${metadata?.id || ''} ${metadata?.label || ''} ${metadata?.icon || ''}`.toLocaleLowerCase();
  if (/(burger|hamburg|sandwich|main course)/.test(descriptor)) {
    return categoryIcons.Hamburgers;
  }
  if (/(bebida|beverage|drink|suco|refrigerante)/.test(descriptor)) {
    return categoryIcons.Bebidas;
  }
  if (/(entrada|starter|side|por[cç][aã]o|fritas)/.test(descriptor)) {
    return categoryIcons.Entradas;
  }
  return uiIcons.plate;
}

function availableItems() {
  return (state.menu?.items || []).filter((item) => item.available);
}

function matchesSearch(item) {
  const query = state.search.toLowerCase().trim();
  if (!query) return true;
  return `${item.name} ${item.description || ''} ${categoryLabel(item.category)}`
    .toLowerCase()
    .includes(query);
}

function orderedProductCategories() {
  const present = [...new Set(availableItems().map((item) => canonicalCategory(item.category)))];
  const configured = (state.menu?.categories || [])
    .map((category) => canonicalCategory(category.id || category.label))
    .filter((category, index, list) => list.indexOf(category) === index);
  return [
    ...configured.filter((category) => present.includes(category)),
    ...present.filter((category) => !configured.includes(category)),
  ];
}

function resolveActiveMultiBurgerCombos(menu = state.menu) {
  const cfg = menu?.multiBurgerCombos;
  if (!cfg || cfg.enabled === false) return null;
  const burgers = (menu?.items || []).filter((item) => item.available && itemAcceptsMeatPoint(item));
  if (!burgers.length) return null;

  const minBurgerPrice = Math.min(...burgers.map((b) => Number(b.price || 0)));
  const withImages = burgers.filter((b) => Boolean(b.image));
  const thumbSource = withImages.length ? withImages : burgers;

  const tiers = (cfg.tiers || [])
    .filter((t) => Number(t.burgerCount) >= 2 && Number(t.discountAmount) > 0)
    .map((t) => {
      const countVal = Number(t.burgerCount);
      const discVal = Math.round(Number(t.discountAmount) * 100) / 100;
      const regularMinPrice = Math.round(minBurgerPrice * countVal * 100) / 100;
      const startingPrice = Math.max(0, Math.round((regularMinPrice - discVal) * 100) / 100);
      const previewBurgers = Array.from(
        { length: Math.min(countVal, 3) },
        (_, idx) => thumbSource[idx % thumbSource.length]
      );
      return {
        ...t,
        burgerCount: countVal,
        discountAmount: discVal,
        regularMinPrice,
        startingPrice,
        previewBurgers,
      };
    });

  if (!tiers.length) return null;
  return {
    categoryLabel: cfg.categoryLabel || 'Pra Galera',
    tiers,
    burgers,
  };
}

function hasMultiBurgerCombos() {
  return Boolean(resolveActiveMultiBurgerCombos());
}

function matchesBundleSearch(tier) {
  const query = state.search.toLowerCase().trim();
  if (!query) return true;
  const haystack = `${tier.title} ${tier.shortLabel || ''} ${tier.description || ''} pra galera combo combos duplo triplo ${tier.burgerCount} hambúrgueres lanches`.toLowerCase();
  return haystack.includes(query);
}

function visibleBundleTiers() {
  const active = resolveActiveMultiBurgerCombos();
  if (!active) return [];
  return active.tiers.filter(matchesBundleSearch);
}

function resolveActiveSoloCombos(menu = state.menu) {
  const offer = resolveActiveComboOffer(menu);
  if (!offer) return null;
  const burgers = (menu?.items || []).filter((item) => item.available && itemAcceptsMeatPoint(item));
  if (!burgers.length) return null;

  const minBurgerPrice = Math.min(...burgers.map((b) => Number(b.price || 0)));
  const maxDrinkPrice = Math.max(...offer.drinks.map((d) => Number(d.regularPrice || 0)));
  const previewDrink = offer.drinks[0];
  const burgersWithImg = burgers.filter((b) => Boolean(b.image));

  const cards = offer.sides.map((side, idx) => {
    const cleanSideTitle = side.name.replace(/\s+\d+\s*g$/i, '').trim();
    const isOnion = /onion/i.test(side.name);
    const matchingBurger = isOnion
      ? burgersWithImg.find((b) => /onion/i.test(b.name))
      : burgersWithImg.find((b) => /original/i.test(b.name));
    const previewBurger =
      matchingBurger || burgersWithImg[idx % Math.max(1, burgersWithImg.length)] || burgers[0];

    const startingPrice = Math.round((minBurgerPrice + side.comboPrice) * 100) / 100;
    const regularMinPrice =
      Math.round((minBurgerPrice + side.regularPrice + maxDrinkPrice) * 100) / 100;
    const maxSavings = Math.max(0, Math.round((regularMinPrice - startingPrice) * 100) / 100);

      return {
        id: `solo-${side.id}`,
        sideId: side.id,
        sideName: side.name,
        shortSideName: cleanSideTitle,
        title: `Combo Hambúrguer + ${cleanSideTitle} + Refri`,
        tagLabel: `1 lanche à escolha + ${cleanSideTitle.toLowerCase()} + lata`,
        description: `Escolha qualquer hambúrguer do cardápio já acompanhado de ${side.name} e 1 refrigerante lata gelado à escolha.`,
        image: side.comboImage || '',
        comboPrice: side.comboPrice,
        startingPrice,
        regularMinPrice,
        maxSavings,
        previewBurger,
        previewSide: side,
        previewDrink,
      };
  });

  if (!cards.length) return null;
  return { cards, burgers, offer };
}

function hasSoloCombos() {
  return Boolean(resolveActiveSoloCombos());
}

function matchesSoloComboSearch(card) {
  const query = state.search.toLowerCase().trim();
  if (!query) return true;
  const haystack = `${card.title} ${card.sideName} ${card.description} combo combos batata onion refri refrigerante bebida`.toLowerCase();
  return haystack.includes(query);
}

function visibleSoloCombos() {
  const active = resolveActiveSoloCombos();
  if (!active) return [];
  return active.cards.filter(matchesSoloComboSearch);
}

function isBurgerProductCategory(category) {
  const normalized = canonicalCategory(category);
  const metadata = categoryMetadata(normalized);
  if (metadata?.acceptsMeatPoint === true) return true;
  return /(burger|hamburg|main course)/i.test(`${category} ${normalized} ${metadata?.label || ''}`);
}

function orderedCategoriesWithPraGalera() {
  const prodCats = orderedProductCategories();
  if (!hasMultiBurgerCombos()) return prodCats;
  let insertAfterIdx = -1;
  prodCats.forEach((cat, idx) => {
    if (isBurgerProductCategory(cat)) insertAfterIdx = idx;
  });
  if (insertAfterIdx === -1) {
    return [PRA_GALERA_CATEGORY, ...prodCats];
  }
  return [
    ...prodCats.slice(0, insertAfterIdx + 1),
    PRA_GALERA_CATEGORY,
    ...prodCats.slice(insertAfterIdx + 1),
  ];
}

function hasFeaturedItems() {
  return availableItems().some((item) => Boolean(item.featured));
}

function categories() {
  return [
    'Todos',
    ...(hasFeaturedItems() ? [FEATURED_CATEGORY] : []),
    ...(hasSoloCombos() ? [COMBOS_CATEGORY] : []),
    ...orderedCategoriesWithPraGalera(),
  ];
}

function itemsInCategory(category) {
  if (category === COMBOS_CATEGORY) return visibleSoloCombos();
  if (category === PRA_GALERA_CATEGORY) return visibleBundleTiers();
  const matching = availableItems().filter(matchesSearch);
  if (category === 'Todos') return matching;
  if (category === FEATURED_CATEGORY) return matching.filter((item) => Boolean(item.featured));
  return matching.filter((item) => canonicalCategory(item.category) === category);
}

function categoryOptionCount(category) {
  if (category === 'Todos') {
    return (
      itemsInCategory('Todos').length +
      visibleSoloCombos().length +
      visibleBundleTiers().length
    );
  }
  return itemsInCategory(category).length;
}

function visibleItems() {
  if (state.category === 'Todos') {
    return [...visibleSoloCombos(), ...itemsInCategory('Todos'), ...visibleBundleTiers()];
  }
  return itemsInCategory(state.category);
}

function menuSections() {
  const hasQuery = Boolean(state.search.trim());
  if (state.category === COMBOS_CATEGORY) {
    const soloCards = visibleSoloCombos();
    if (!soloCards.length) return [];
    return [
      {
        id: COMBOS_CATEGORY,
        isSoloCombos: true,
        title: categoryLabel(COMBOS_CATEGORY),
        description: hasQuery ? '' : categoryDescriptionFor(COMBOS_CATEGORY),
        items: soloCards,
      },
    ];
  }
  if (state.category === PRA_GALERA_CATEGORY) {
    const bundles = visibleBundleTiers();
    if (!bundles.length) return [];
    return [
      {
        id: PRA_GALERA_CATEGORY,
        isBundles: true,
        title: categoryLabel(PRA_GALERA_CATEGORY),
        description: hasQuery ? '' : categoryDescriptionFor(PRA_GALERA_CATEGORY),
        items: bundles,
      },
    ];
  }
  if (state.category === 'Todos') {
    const sections = [];
    if (!hasQuery && hasFeaturedItems()) {
      const featured = itemsInCategory(FEATURED_CATEGORY);
      if (featured.length) {
        sections.push({
          id: FEATURED_CATEGORY,
          title: categoryLabel(FEATURED_CATEGORY),
          description: categoryDescriptionFor(FEATURED_CATEGORY),
          items: featured,
        });
      }
    }
    const soloCards = visibleSoloCombos();
    if (soloCards.length) {
      sections.push({
        id: COMBOS_CATEGORY,
        isSoloCombos: true,
        title: categoryLabel(COMBOS_CATEGORY),
        description: hasQuery ? '' : categoryDescriptionFor(COMBOS_CATEGORY),
        items: soloCards,
      });
    }
    orderedCategoriesWithPraGalera().forEach((category) => {
      if (category === PRA_GALERA_CATEGORY) {
        const bundles = visibleBundleTiers();
        if (bundles.length) {
          sections.push({
            id: PRA_GALERA_CATEGORY,
            isBundles: true,
            title: categoryLabel(PRA_GALERA_CATEGORY),
            description: hasQuery ? '' : categoryDescriptionFor(PRA_GALERA_CATEGORY),
            items: bundles,
          });
        }
        return;
      }
      const items = itemsInCategory(category);
      if (items.length) {
        sections.push({
          id: category,
          title: categoryLabel(category),
          description: hasQuery ? '' : categoryDescriptionFor(category),
          items,
        });
      }
    });
    return sections;
  }
  const items = visibleItems();
  if (!items.length) return [];
  return [
    {
      id: state.category,
      title: categoryLabel(state.category),
      description: hasQuery ? '' : categoryDescriptionFor(state.category),
      items,
    },
  ];
}

function soloComboCartQuantity(sideId) {
  return cartRows()
    .filter((row) => row.kind !== 'bundle' && row.details?.combo?.sideId === sideId)
    .reduce((sum, row) => sum + row.quantity, 0);
}

function itemCartQuantity(itemId) {
  return cartRows()
    .filter((row) => row.kind !== 'bundle' && row.item?.id === itemId)
    .reduce((sum, row) => sum + row.quantity, 0);
}

function quickAddCartRow(itemId) {
  return cartRows().find(
    (row) =>
      row.kind !== 'bundle' &&
      row.item?.id === itemId &&
      !row.details?.meatPoint &&
      !row.details?.combo &&
      !(row.details?.extras && row.details.extras.length) &&
      !String(row.details?.notes || '').trim()
  );
}

function bundleCartQuantity(tierId) {
  return cartRows()
    .filter((row) => row.kind === 'bundle' && row.tierId === tierId)
    .reduce((sum, row) => sum + row.quantity, 0);
}

function cartRows() {
  return Object.values(state.cart);
}

function resolveActiveComboOffer(menu = state.menu) {
  const offer = menu?.comboOffer;
  if (!offer || offer.enabled === false) return null;
  const liveItems = Array.isArray(menu?.items) ? menu.items : [];

  const sides = (offer.sides || [])
    .map((spec) => {
      const found = liveItems.find(
        (m) => (m.id === spec.item || m.item === spec.item || m.name === spec.item) && m.available
      );
      if (!found || !(Number(spec.comboPrice) > 0)) return null;
      return {
        id: found.id,
        name: found.name,
        image: found.image,
        comboImage: spec.comboImage || '',
        category: found.category,
        regularPrice: Number(found.price || 0),
        comboPrice: Number(spec.comboPrice),
      };
    })
    .filter(Boolean);

  const drinks = (offer.drinks || [])
    .map((drinkCode) => {
      const found = liveItems.find(
        (m) => (m.id === drinkCode || m.item === drinkCode || m.name === drinkCode) && m.available
      );
      if (!found) return null;
      return {
        id: found.id,
        name: found.name,
        image: found.image,
        category: found.category,
        regularPrice: Number(found.price || 0),
      };
    })
    .filter(Boolean);

  if (!sides.length || !drinks.length) return null;

  let maxSavings = 0;
  for (const side of sides) {
    for (const drink of drinks) {
      const diff = side.regularPrice + drink.regularPrice - side.comboPrice;
      if (diff > maxSavings) maxSavings = diff;
    }
  }

  return {
    title: offer.title || DEFAULT_COMBO_OFFER.title,
    subtitle: offer.subtitle || DEFAULT_COMBO_OFFER.subtitle,
    sides,
    drinks,
    maxSavings: Math.round(maxSavings * 100) / 100,
  };
}

function buildComboDetails(sideId, drinkId, menu = state.menu) {
  if (!sideId || !drinkId) return null;
  const offer = resolveActiveComboOffer(menu);
  if (!offer) return null;
  const side = offer.sides.find((s) => s.id === sideId);
  const drink = offer.drinks.find((d) => d.id === drinkId);
  if (!side || !drink) return null;
  return {
    sideId: side.id,
    sideName: side.name,
    drinkId: drink.id,
    drinkName: drink.name,
    price: side.comboPrice,
    regularPrice: Math.round((side.regularPrice + drink.regularPrice) * 100) / 100,
  };
}

function rowComboUnitPrice(row) {
  const combo = row?.details?.combo;
  if (!combo) return 0;
  const live = buildComboDetails(combo.sideId, combo.drinkId);
  return live ? live.price : Number(combo.price || 0);
}

function rowExtrasUnitTotal(row) {
  const catalog = menuAddOns();
  return (row.details?.extras || []).reduce((sum, extra) => {
    const option = catalog.find((addOn) => addOn.id === extra.id);
    const unitPrice = extra.price ?? option?.price ?? 0;
    return sum + unitPrice * (extra.quantity || 0);
  }, 0);
}

function bundleRowPricing(row) {
  const multiCfg = resolveActiveMultiBurgerCombos();
  const liveTier = multiCfg?.tiers?.find((t) => t.id === row.tierId);
  const tierDiscount = liveTier ? liveTier.discountAmount : Number(row.discountAmount || 0);
  const catalog = menuAddOns();

  let burgersBaseSum = 0;
  let extrasSum = 0;
  for (const b of row.details?.burgers || []) {
    const liveBurger = (state.menu?.items || []).find((m) => m.id === b.itemId);
    const bPrice = liveBurger ? Number(liveBurger.price || 0) : Number(b.price || 0);
    burgersBaseSum += bPrice;
    for (const ex of b.extras || []) {
      const opt = catalog.find((a) => a.id === ex.id);
      extrasSum += Number(ex.price ?? opt?.price ?? 0) * Number(ex.quantity || 0);
    }
  }

  let kitsUpgradeSum = 0;
  let kitsRegularSum = 0;
  for (const k of row.details?.kits || []) {
    const liveKit = buildComboDetails(k.sideId, k.drinkId);
    kitsUpgradeSum += liveKit ? liveKit.price : Number(k.price || 0);
    kitsRegularSum += liveKit ? liveKit.regularPrice : Number(k.regularPrice || k.price || 0);
  }

  const effectiveTierDiscount = Math.min(burgersBaseSum, Math.max(0, tierDiscount));
  const kitSavings = Math.max(0, Math.round((kitsRegularSum - kitsUpgradeSum) * 100) / 100);
  const unitPrice =
    Math.round((burgersBaseSum + extrasSum - effectiveTierDiscount + kitsUpgradeSum) * 100) / 100;
  return {
    unitPrice: Math.max(0, unitPrice),
    tierDiscount: Math.round(effectiveTierDiscount * 100) / 100,
    totalUnitSavings: Math.round((effectiveTierDiscount + kitSavings) * 100) / 100,
  };
}

function rowUnitPrice(row) {
  if (row.kind === 'bundle') {
    return bundleRowPricing(row).unitPrice;
  }
  return row.item.price + rowExtrasUnitTotal(row) + rowComboUnitPrice(row);
}

function rowTotal(row) {
  return rowUnitPrice(row) * row.quantity;
}

function subtotal() {
  return cartRows().reduce((sum, row) => sum + rowTotal(row), 0);
}

function deliveryFeeMode() {
  return state.menu?.deliveryFeeMode || (Number(state.menu?.deliveryFee) > 0 ? 'fixed' : 'to_combine');
}

function deliveryFee() {
  if (!count() || currentOrderType() !== 'delivery') return 0;
  if (deliveryFeeMode() !== 'fixed') return 0;
  return Math.max(0, Number(state.menu?.deliveryFee || 0));
}

function deliveryFeeSummaryText({ html = false } = {}) {
  const mode = deliveryFeeMode();
  const fee = deliveryFee();
  if (mode === 'fixed' && fee > 0) return money(fee);
  if (mode === 'free') {
    return html ? '<span class="summary-free">Entrega grátis</span>' : 'Entrega grátis';
  }
  return 'A combinar conforme bairro';
}

function total() {
  return count() ? subtotal() + deliveryFee() : 0;
}

function formattedTotalWithFeeHint() {
  if (!count()) return money(0);
  if (currentOrderType() === 'delivery' && deliveryFeeMode() === 'to_combine') {
    return `${money(total())} + entrega`;
  }
  return money(total());
}

function count() {
  return cartRows().reduce((sum, row) => sum + row.quantity, 0);
}

function quickAddToCart(item, buttonEl = null) {
  if (!item) return;
  getOrCreateClientOrderId();

  const existingEntry = Object.entries(state.cart).find(
    ([, row]) =>
      row.kind !== 'bundle' &&
      row.item?.id === item.id &&
      !row.details?.meatPoint &&
      !row.details?.combo &&
      !(row.details?.extras && row.details.extras.length) &&
      !String(row.details?.notes || '').trim()
  );

  let updatedKey;
  if (existingEntry) {
    const [existingKey, existingRow] = existingEntry;
    existingRow.quantity = Math.min(99, existingRow.quantity + 1);
    updatedKey = existingKey;
  } else {
    updatedKey = `${item.id}-std`;
    state.cart[updatedKey] = {
      id: updatedKey,
      item: { ...item },
      quantity: 1,
      details: { meatPoint: '', notes: '', extras: [], combo: null },
    };
  }

  state.orderSent = null;
  state.lastUpdatedCartKey = updatedKey;
  persistCartToStorage();
  render();
  pulseFloatingCart();
  announceFeedback(`${item.name} adicionado ao pedido. Total na sacola: ${money(total())}.`);

  if (buttonEl) {
    const restoredId = item.id;
    setTimeout(() => {
      const freshBtn = $('menu')?.querySelector(`[data-add="${CSS.escape(restoredId)}"]`);
      if (freshBtn) {
        freshBtn.classList.add('just-added-btn');
        setTimeout(() => freshBtn.classList.remove('just-added-btn'), 650);
      }
    }, 10);
  }
}

function changeQuantity(id, amount) {
  const row = state.cart[id];
  if (!row) return;
  if (
    amount < 0 &&
    row.quantity === 1 &&
    !window.confirm(`Remover ${row.title || row.item?.name || 'este item'} da sacola?`)
  ) {
    return;
  }
  row.quantity += amount;
  if (row.quantity <= 0) delete state.cart[id];
  if (count() === 0) {
    rotateClientOrderId();
    state.checkoutStep = 'cart';
  }
  state.orderSent = null;
  persistCartToStorage();
  render();
}

function clearEntireCart() {
  if (!count() || !window.confirm('Esvaziar toda a sacola?')) return;
  state.cart = {};
  state.orderSent = null;
  state.checkoutStep = 'cart';
  rotateClientOrderId();
  persistCartToStorage();
  render();
  announceFeedback('Sacola esvaziada.');
}

function openItemDetails(item, existing = null, cartKey = null) {
  if (!item) return;
  const baseItem = state.menu?.items?.find((menuItem) => menuItem.id === item.id) || item;
  const availableAddOns = itemAddOns(baseItem);
  const existingCombo = existing?.details?.combo
    ? buildComboDetails(existing.details.combo.sideId, existing.details.combo.drinkId)
    : null;
  state.lastTrigger = document.activeElement || null;
  state.selectedItem = baseItem;
  state.detailsStep = 'customize';
  state.comboDraft = null;
  state.soloComboDraft = null;
  state.bundleDraft = null;
  state.editingCartKey = cartKey;
  state.customization = {
    meatPoint: normalizeMeatPoint(existing?.details?.meatPoint),
    notes: existing?.details?.notes || '',
    addOns: Object.fromEntries(
      availableAddOns.map((option) => [
        option.id,
        existing?.details?.extras?.find((extra) => extra.id === option.id)?.quantity ||
          (existing?.details?.extras?.includes(option.name) ? 1 : 0),
      ])
    ),
    combo: existingCombo ? { sideId: existingCombo.sideId, drinkId: existingCombo.drinkId } : null,
    quantity: existing?.quantity || 1,
  };
  renderDetails();
  syncBodyOverlayLock();
  focusDialogWhenVisible($('item-details'), '[data-close-details]', 'visible');
}

function closeItemDetails({ restoreFocus = true } = {}) {
  if (state.detailsStep === 'combo' && !state.editingCartKey && state.selectedItem) {
    state.detailsStep = 'customize';
    commitCurrentItemToCart(null);
    return;
  }
  if (
    state.bundleDraft?.step === 'kits' &&
    !state.editingCartKey &&
    state.bundleDraft.slots.every((slot) => slot.itemId)
  ) {
    state.bundleDraft.step = 'burgers';
    commitCurrentBundleToCart(0);
    return;
  }
  const trigger = state.lastTrigger;
  state.selectedItem = null;
  state.customization = null;
  state.detailsStep = 'customize';
  state.comboDraft = null;
  state.soloComboDraft = null;
  state.bundleDraft = null;
  state.editingCartKey = null;
  state.lastTrigger = null;
  const details = $('item-details');
  if (details) {
    details.classList.remove('visible');
    details.setAttribute('aria-hidden', 'true');
    details.innerHTML = '';
  }
  syncBodyOverlayLock();
  if (restoreFocus) trigger?.focus?.({ preventScroll: true });
}

function customizationBurgerOnlyTotal() {
  if (!state.selectedItem || !state.customization) return 0;
  const availableAddOns = itemAddOns(state.selectedItem);
  const extras = availableAddOns.reduce(
    (sum, option) => sum + option.price * (state.customization.addOns[option.id] || 0),
    0
  );
  return (state.selectedItem.price + extras) * state.customization.quantity;
}

function customizationTotal() {
  if (!state.selectedItem || !state.customization) return 0;
  const activeEditCombo = state.customization.combo
    ? buildComboDetails(state.customization.combo.sideId, state.customization.combo.drinkId)
    : null;
  const comboUnit = activeEditCombo ? activeEditCombo.price : 0;
  return customizationBurgerOnlyTotal() + comboUnit * state.customization.quantity;
}

function customizationSummary() {
  const customization = state.customization;
  const availableAddOns = itemAddOns(state.selectedItem);
  const extras = availableAddOns
    .filter((option) => customization.addOns[option.id] > 0)
    .map((option) => `${customization.addOns[option.id]}x ${option.name}`);
  const choices = [];
  if (itemAcceptsMeatPoint(state.selectedItem)) {
    choices.push(`Carne: ${customization.meatPoint}`);
  }
  const activeEditCombo = customization.combo
    ? buildComboDetails(customization.combo.sideId, customization.combo.drinkId)
    : null;
  if (activeEditCombo) {
    choices.push(`Combo: ${activeEditCombo.sideName} + ${activeEditCombo.drinkName}`);
  }
  if (extras.length) choices.push(extras.join(', '));
  if (customization.notes.trim()) choices.push('Com observações');
  return choices.length ? choices.join(' · ') : 'Item padrão sem alterações';
}

function commitCurrentItemToCart(comboChoice = null) {
  const item = state.selectedItem;
  const customization = state.customization;
  if (!item || !customization) return;

  getOrCreateClientOrderId();
  const asksMeatPoint = itemAcceptsMeatPoint(item);
  const availableAddOns = itemAddOns(item);
  const extras = availableAddOns
    .filter((option) => customization.addOns[option.id] > 0)
    .map((option) => ({
      id: option.id,
      name: option.name,
      price: option.price,
      quantity: customization.addOns[option.id],
    }));

  const validCombo =
    comboChoice && asksMeatPoint
      ? buildComboDetails(comboChoice.sideId, comboChoice.drinkId)
      : null;

  const key = state.editingCartKey || `${item.id}-${Date.now()}`;
  state.cart[key] = {
    id: key,
    item: { ...item },
    quantity: customization.quantity,
    details: {
      meatPoint: asksMeatPoint ? customization.meatPoint : '',
      notes: customization.notes,
      extras,
      combo: validCombo,
    },
  };
  const wasEditing = Boolean(state.editingCartKey);
  if (state.editingCartKey && state.editingCartKey !== key) delete state.cart[state.editingCartKey];
  state.orderSent = null;
  state.lastUpdatedCartKey = key;
  persistCartToStorage();
  closeItemDetails({ restoreFocus: !wasEditing });
  render();
  if (wasEditing) {
    setCheckoutStep('cart');
    setCartOpen(true);
    announceFeedback(`${item.name} atualizado na sacola.`);
  } else {
    pulseFloatingCart();
    const addedLabel = validCombo
      ? `${item.name} com Combo (${validCombo.sideName} + ${validCombo.drinkName})`
      : item.name;
    announceFeedback(`${addedLabel} adicionado ao pedido. Total na sacola: ${money(total())}.`);
  }
}

function renderComboOfferStep() {
  const item = state.selectedItem;
  const customization = state.customization;
  const offer = resolveActiveComboOffer();
  const details = $('item-details');
  if (!item || !customization || !offer || !details) return;

  if (
    !state.comboDraft ||
    !offer.sides.some((s) => s.id === state.comboDraft.sideId) ||
    !offer.drinks.some((d) => d.id === state.comboDraft.drinkId)
  ) {
    state.comboDraft = {
      sideId: offer.sides[0].id,
      drinkId: offer.drinks[0].id,
    };
  }

  const selectedSide =
    offer.sides.find((s) => s.id === state.comboDraft.sideId) || offer.sides[0];
  const selectedDrink =
    offer.drinks.find((d) => d.id === state.comboDraft.drinkId) || offer.drinks[0];
  const qty = customization.quantity || 1;
  const burgerOnlyTotal = customizationBurgerOnlyTotal();
  const comboUpgradeTotal = selectedSide.comboPrice * qty;
  const comboGrandTotal = burgerOnlyTotal + comboUpgradeTotal;
  const asksMeatPoint = itemAcceptsMeatPoint(item);
  const qtyPrefix = qty > 1 ? `${qty}x ` : '';
  const burgerPillLabel = `${qtyPrefix}${item.name}${asksMeatPoint ? ` (${customization.meatPoint})` : ''} · ${money(burgerOnlyTotal)}`;

  details.innerHTML = `
    <div class="details-inner combo-offer-inner">
      <button class="details-close" type="button" data-close-details aria-label="Fechar oferta de combo">${uiIcons.close}</button>
      <div class="combo-offer-top">
        <div class="combo-offer-top-nav">
          <button type="button" class="combo-back-btn" data-combo-back aria-label="Voltar para opções do hambúrguer">← Voltar</button>
          <span class="combo-burger-pill">
            ${renderMediaThumb(item.image, '', 'combo-burger-pill-img', item.category)}
            <span>✓ ${escapeHtml(burgerPillLabel)}</span>
          </span>
        </div>
        <div class="combo-title-row">
          <h2 id="item-details-title">${escapeHtml(offer.title)}</h2>
          ${offer.maxSavings > 0 ? `<span class="combo-save-pill">Economize até ${money(offer.maxSavings)}</span>` : ''}
        </div>
        <p class="combo-subtitle">${escapeHtml(offer.subtitle)}</p>
      </div>

      <div class="combo-offer-body">
        <fieldset class="combo-fieldset">
          <legend>1. Escolha o acompanhamento (já inclui bebida)</legend>
          <div class="combo-sides-grid">
            ${offer.sides
              .map((side) => {
                const isSelected = side.id === selectedSide.id;
                const regularPairPrice = side.regularPrice + selectedDrink.regularPrice;
                const showOldPrice = regularPairPrice > side.comboPrice + 0.009;
                return `
                  <button
                    type="button"
                    class="combo-side-card ${isSelected ? 'selected' : ''}"
                    data-combo-side="${escapeHtml(side.id)}"
                    aria-pressed="${isSelected ? 'true' : 'false'}"
                  >
                    ${isSelected ? '<span class="combo-check-dot" aria-hidden="true">✓</span>' : ''}
                    ${renderMediaThumb(side.image, side.name, 'combo-side-img', side.category)}
                    <strong class="combo-side-name">${escapeHtml(side.name)}</strong>
                    <small class="combo-side-inc">+ 1 bebida lata</small>
                    <span class="combo-price-line">
                      ${showOldPrice ? `<s class="combo-old-price">${money(regularPairPrice)}</s>` : ''}
                      <strong class="combo-new-price">+${money(side.comboPrice)}</strong>
                    </span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </fieldset>

        <fieldset class="combo-fieldset">
          <legend>2. Escolha a bebida do combo</legend>
          <div class="combo-drinks-grid">
            ${offer.drinks
              .map((drink) => {
                const isSelected = drink.id === selectedDrink.id;
                return `
                  <button
                    type="button"
                    class="combo-drink-card ${isSelected ? 'selected' : ''}"
                    data-combo-drink="${escapeHtml(drink.id)}"
                    aria-pressed="${isSelected ? 'true' : 'false'}"
                  >
                    ${renderMediaThumb(drink.image, drink.name, 'combo-drink-img', drink.category)}
                    <span class="combo-drink-name">${escapeHtml(drink.name)}</span>
                    <small class="combo-drink-inc">Inclusa</small>
                  </button>
                `;
              })
              .join('')}
          </div>
        </fieldset>
      </div>

      <div class="combo-offer-footer">
        <button type="button" class="combo-accept-btn" data-accept-combo>
          <span>Quero o Combo (+${money(comboUpgradeTotal)})</span>
          <strong>${money(comboGrandTotal)}</strong>
        </button>
        <button type="button" class="combo-decline-btn" data-decline-combo>
          Não, adicionar só o hambúrguer (${money(burgerOnlyTotal)})
        </button>
      </div>
    </div>
  `;

  details.querySelector('[data-close-details]')?.addEventListener('click', () => closeItemDetails());
  details.querySelector('[data-combo-back]')?.addEventListener('click', () => {
    state.detailsStep = 'customize';
    renderDetails();
    focusDialogWhenVisible(details, '[data-confirm-item]', 'visible');
  });
  details.querySelectorAll('[data-combo-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSideId = btn.dataset.comboSide;
      state.comboDraft.sideId = nextSideId;
      renderComboOfferStep();
      const refreshed = [...details.querySelectorAll('[data-combo-side]')].find(
        (el) => el.dataset.comboSide === nextSideId
      );
      refreshed?.focus({ preventScroll: true });
    });
  });
  details.querySelectorAll('[data-combo-drink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDrinkId = btn.dataset.comboDrink;
      state.comboDraft.drinkId = nextDrinkId;
      renderComboOfferStep();
      const refreshed = [...details.querySelectorAll('[data-combo-drink]')].find(
        (el) => el.dataset.comboDrink === nextDrinkId
      );
      refreshed?.focus({ preventScroll: true });
    });
  });
  details.querySelector('[data-accept-combo]')?.addEventListener('click', () => {
    commitCurrentItemToCart({
      sideId: state.comboDraft.sideId,
      drinkId: state.comboDraft.drinkId,
    });
  });
  details.querySelector('[data-decline-combo]')?.addEventListener('click', () => {
    commitCurrentItemToCart(null);
  });
}

function renderDetails() {
  const item = state.selectedItem;
  const customization = state.customization;
  if (!item || !customization) return;
  const details = $('item-details');
  const asksMeatPoint = itemAcceptsMeatPoint(item);
  const availableAddOns = itemAddOns(item);
  const editComboOffer = state.editingCartKey && asksMeatPoint ? resolveActiveComboOffer() : null;
  details.classList.add('visible');
  details.setAttribute('aria-hidden', 'false');
  details.inert = false;
  details.setAttribute('role', 'dialog');
  details.setAttribute('aria-modal', 'true');
  details.setAttribute('aria-labelledby', 'item-details-title');

  if (state.detailsStep === 'combo' && !state.editingCartKey && asksMeatPoint && resolveActiveComboOffer()) {
    renderComboOfferStep();
    return;
  }
  details.innerHTML = `
    <div class="details-inner">
      <button class="details-close" type="button" data-close-details aria-label="Fechar detalhes de ${escapeHtml(item.name)}">${uiIcons.close}</button>
      <div class="details-product">
        ${renderMediaThumb(item.image, item.name, 'details-image', item.category)}
        <div class="details-copy">
          <h2 id="item-details-title">${escapeHtml(item.name)}</h2>
          <p>${escapeHtml(item.description || 'Personalize seu pedido antes de adicionar à sacola.')}</p>
          <strong class="details-base-price">${money(item.price)} <small>unidade</small></strong>
        </div>
      </div>
      <div class="details-options">
        ${
          asksMeatPoint
            ? `
          <fieldset>
            <legend>Ponto da carne</legend>
            <div class="option-grid">
              ${MEAT_POINT_OPTIONS
                .map(
                  (point) => `
                <label class="choice ${customization.meatPoint === point ? 'selected' : ''}">
                  <input type="radio" name="meat-point" value="${point}" ${customization.meatPoint === point ? 'checked' : ''}>
                  <span>${point}</span>
                </label>
              `
                )
                .join('')}
            </div>
          </fieldset>
        `
            : ''
        }
        ${
          availableAddOns.length
            ? `
          <fieldset>
            <legend>Adicionais</legend>
            <div class="add-on-list">
              ${availableAddOns
                .map(
                  (option) => `
                <div class="add-on ${(customization.addOns[option.id] || 0) > 0 ? 'has-count' : ''}" data-addon-row="${escapeHtml(option.id)}">
                  <span><strong>${escapeHtml(option.name)}</strong><small>+ ${money(option.price)} cada</small></span>
                  <div class="add-on-quantity">
                    <button type="button" data-extra-quantity="${escapeHtml(option.id)}" data-change="-1" aria-label="Diminuir ${escapeHtml(option.name)}">${uiIcons.minus}</button>
                    <strong data-extra-count="${escapeHtml(option.id)}">${customization.addOns[option.id] || 0}</strong>
                    <button type="button" data-extra-quantity="${escapeHtml(option.id)}" data-change="1" aria-label="Aumentar ${escapeHtml(option.name)}">${uiIcons.plus}</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </fieldset>
        `
            : ''
        }
        <label class="notes-label" for="item-notes">Observações do item</label>
        ${
          asksMeatPoint
            ? `<div class="quick-note-list" role="group" aria-label="Observações rápidas">
                ${['Sem cebola', 'Sem picles', 'Sem molho', 'Pão selado', 'Cortar ao meio']
                  .map((note) => {
                    const selected = String(customization.notes || '')
                      .split(/[;,]\s*/)
                      .some((part) => part.trim().toLocaleLowerCase('pt-BR') === note.toLocaleLowerCase('pt-BR'));
                    return `<button class="quick-note-chip" type="button" data-quick-note="${escapeHtml(note)}" aria-pressed="${selected}">${escapeHtml(note)}</button>`;
                  })
                  .join('')}
              </div>`
            : ''
        }
        <textarea id="item-notes" rows="2" placeholder="Ex.: sem cebola, cortar ao meio...">${escapeHtml(customization.notes)}</textarea>
        ${
          editComboOffer
            ? `
          <fieldset class="edit-combo-box">
            <legend>Combo (Acompanhamento + Bebida)</legend>
            ${
              customization.combo
                ? `
              <div class="edit-combo-controls">
                <div class="combo-sides-grid compact">
                  ${editComboOffer.sides
                    .map((side) => {
                      const isSel = customization.combo.sideId === side.id;
                      return `<button type="button" class="combo-side-card compact ${isSel ? 'selected' : ''}" data-edit-combo-side="${escapeHtml(side.id)}" aria-pressed="${isSel ? 'true' : 'false'}"><strong>${escapeHtml(side.name)}</strong><span class="combo-new-price">+${money(side.comboPrice)}</span></button>`;
                    })
                    .join('')}
                </div>
                <div class="combo-drinks-grid compact">
                  ${editComboOffer.drinks
                    .map((drink) => {
                      const isSel = customization.combo.drinkId === drink.id;
                      return `<button type="button" class="combo-drink-card compact ${isSel ? 'selected' : ''}" data-edit-combo-drink="${escapeHtml(drink.id)}" aria-pressed="${isSel ? 'true' : 'false'}"><span class="combo-drink-name">${escapeHtml(drink.name)}</span></button>`;
                    })
                    .join('')}
                </div>
                <button type="button" class="edit-combo-toggle remove" data-edit-combo-remove>Remover combo (levar só o hambúrguer)</button>
              </div>
            `
                : `
              <button type="button" class="edit-combo-toggle add" data-edit-combo-add>
                + Transformar em Combo (a partir de +${money(Math.min(...editComboOffer.sides.map((s) => s.comboPrice)))})
              </button>
            `
            }
          </fieldset>
        `
            : ''
        }
        <div class="selection-summary" aria-live="polite">
          <span>Resumo do item</span>
          <strong data-customization-summary>${escapeHtml(customizationSummary())}</strong>
        </div>
      </div>
      <div class="details-footer">
        <div class="detail-quantity">
          <button type="button" data-detail-quantity="-1" aria-label="Diminuir quantidade">${uiIcons.minus}</button>
          <strong>${customization.quantity}</strong>
          <button type="button" data-detail-quantity="1" aria-label="Aumentar quantidade">${uiIcons.plus}</button>
        </div>
        <button class="confirm-item" type="button" data-confirm-item>
          <span>${state.editingCartKey ? 'Salvar alterações' : 'Adicionar ao pedido'}</span>
          <strong data-customization-total>${money(customizationTotal())}</strong>
        </button>
      </div>
    </div>
  `;
  details.querySelector('[data-close-details]').addEventListener('click', () => closeItemDetails());
  details.querySelectorAll('[name="meat-point"]').forEach((input) =>
    input.addEventListener('change', (event) => {
      state.customization.meatPoint = event.target.value;
      details.querySelectorAll('.choice').forEach((choice) => {
        choice.classList.toggle('selected', choice.querySelector('input').checked);
      });
      updateCustomizationSummary();
    })
  );
  details.querySelectorAll('[data-extra-quantity]').forEach((button) =>
    button.addEventListener('click', (event) => {
      const id = event.currentTarget.dataset.extraQuantity;
      const countValue = Math.max(
        0,
        (state.customization.addOns[id] || 0) + Number(event.currentTarget.dataset.change)
      );
      state.customization.addOns[id] = countValue;
      const countEl = [...details.querySelectorAll('[data-extra-count]')].find(
        (el) => el.dataset.extraCount === id
      );
      if (countEl) countEl.textContent = countValue;
      const rowEl = [...details.querySelectorAll('[data-addon-row]')].find(
        (el) => el.dataset.addonRow === id
      );
      rowEl?.classList.toggle('has-count', countValue > 0);
      updateCustomizationTotal();
    })
  );
  details.querySelector('#item-notes').addEventListener('input', (event) => {
    state.customization.notes = event.target.value;
    updateCustomizationSummary();
  });
  details.querySelectorAll('[data-quick-note]').forEach((button) =>
    button.addEventListener('click', () => {
      const notesInput = details.querySelector('#item-notes');
      const note = button.dataset.quickNote;
      const currentNotes = notesInput.value.trim();
      const existingNotes = currentNotes
        .split(/[;,]\s*/)
        .map((part) => part.trim())
        .filter(Boolean);
      const existingIndex = existingNotes.findIndex(
        (part) => part.toLocaleLowerCase('pt-BR') === note.toLocaleLowerCase('pt-BR')
      );
      if (existingIndex >= 0) existingNotes.splice(existingIndex, 1);
      else existingNotes.push(note);
      notesInput.value = existingNotes.join('; ');
      state.customization.notes = notesInput.value;
      button.setAttribute('aria-pressed', String(existingIndex < 0));
      updateCustomizationSummary();
    })
  );
  details.querySelectorAll('[data-detail-quantity]').forEach((button) =>
    button.addEventListener('click', () => {
      state.customization.quantity = Math.max(
        1,
        state.customization.quantity + Number(button.dataset.detailQuantity)
      );
      details.querySelector('.detail-quantity strong').textContent = state.customization.quantity;
      updateCustomizationTotal();
    })
  );
  details.querySelector('[data-edit-combo-add]')?.addEventListener('click', () => {
    const offer = resolveActiveComboOffer();
    if (!offer) return;
    state.customization.combo = {
      sideId: offer.sides[0].id,
      drinkId: offer.drinks[0].id,
    };
    renderDetails();
  });
  details.querySelector('[data-edit-combo-remove]')?.addEventListener('click', () => {
    state.customization.combo = null;
    renderDetails();
  });
  details.querySelectorAll('[data-edit-combo-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.customization.combo) return;
      state.customization.combo.sideId = btn.dataset.editComboSide;
      renderDetails();
    });
  });
  details.querySelectorAll('[data-edit-combo-drink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.customization.combo) return;
      state.customization.combo.drinkId = btn.dataset.editComboDrink;
      renderDetails();
    });
  });
  details.querySelector('[data-confirm-item]').addEventListener('click', () => {
    if (!state.editingCartKey && asksMeatPoint && resolveActiveComboOffer()) {
      state.detailsStep = 'combo';
      renderComboOfferStep();
      focusDialogWhenVisible(details, '[data-accept-combo]', 'visible');
      return;
    }
    commitCurrentItemToCart(state.customization.combo);
  });
}

function updateCustomizationTotal() {
  const totalElement = $('item-details').querySelector('[data-customization-total]');
  if (totalElement) totalElement.textContent = money(customizationTotal());
  updateCustomizationSummary();
}

function updateCustomizationSummary() {
  const summaryElement = $('item-details').querySelector('[data-customization-summary]');
  if (summaryElement) summaryElement.textContent = customizationSummary();
}

function openBundleDetails(tierId, existingRow = null, cartKey = null) {
  const multiCfg = resolveActiveMultiBurgerCombos();
  if (!multiCfg) return;
  const tier = multiCfg.tiers.find((t) => t.id === tierId);
  if (!tier) return;

  const offer = resolveActiveComboOffer();
  const defaultSideId = offer?.sides?.[0]?.id || '';
  const defaultDrinkId = offer?.drinks?.[0]?.id || '';

  const slots = Array.from({ length: tier.burgerCount }, (_, idx) => {
    const savedBurger = existingRow?.details?.burgers?.[idx];
    const liveBurger = savedBurger
      ? multiCfg.burgers.find((b) => b.id === savedBurger.itemId)
      : null;
    if (!liveBurger) {
      return {
        itemId: '',
        meatPoint: 'Ao ponto',
        notes: '',
        addOns: {},
      };
    }
    const allowed = itemAddOns(liveBurger);
    return {
      itemId: liveBurger.id,
      meatPoint: normalizeMeatPoint(savedBurger.meatPoint),
      notes: String(savedBurger.notes || ''),
      addOns: Object.fromEntries(
        allowed.map((opt) => [
          opt.id,
          savedBurger.extras?.find((ex) => ex.id === opt.id)?.quantity || 0,
        ])
      ),
    };
  });

  const existingKits = (existingRow?.details?.kits || [])
    .slice(0, tier.burgerCount)
    .map((k) => buildComboDetails(k.sideId, k.drinkId))
    .filter(Boolean)
    .map((k) => ({ sideId: k.sideId, drinkId: k.drinkId }));

  const defaultKitsPool = Array.from({ length: tier.burgerCount }, (_, idx) => {
    if (existingKits[idx]) return { ...existingKits[idx] };
    return { sideId: defaultSideId, drinkId: defaultDrinkId };
  });

  state.lastTrigger = document.activeElement || null;
  state.selectedItem = null;
  state.customization = null;
  state.comboDraft = null;
  state.soloComboDraft = null;
  state.detailsStep = 'customize';
  state.editingCartKey = cartKey;
  state.bundleDraft = {
    tierId: tier.id,
    step: 'burgers',
    activeSlot: existingRow ? -1 : 0,
    openExtrasSlots: {},
    quantity: existingRow?.quantity || 1,
    slots,
    kitsCount: existingRow ? existingKits.length : offer ? 1 : 0,
    kits: defaultKitsPool,
  };

  renderBundleDetails();
  syncBodyOverlayLock();
  focusDialogWhenVisible($('item-details'), '[data-close-details]', 'visible');
}

function bundleDraftPricing(draft, tier, multiCfg) {
  const qty = Math.max(1, Number(draft.quantity) || 1);
  let burgersBaseUnit = 0;
  let extrasUnit = 0;

  for (const slot of draft.slots) {
    if (!slot.itemId) continue;
    const burger = multiCfg.burgers.find((b) => b.id === slot.itemId);
    if (!burger) continue;
    burgersBaseUnit += Number(burger.price || 0);
    const allowed = itemAddOns(burger);
    for (const opt of allowed) {
      const exQty = Number(slot.addOns?.[opt.id] || 0);
      if (exQty > 0) extrasUnit += Number(opt.price || 0) * exQty;
    }
  }

  const allSlotsFilled = draft.slots.every(
    (s) => s.itemId && multiCfg.burgers.some((b) => b.id === s.itemId)
  );
  const tierDiscountUnit = allSlotsFilled
    ? Math.min(burgersBaseUnit, Number(tier.discountAmount || 0))
    : 0;
  const burgersRegularUnit = Math.round((burgersBaseUnit + extrasUnit) * 100) / 100;
  const burgersDiscountedUnit = Math.max(
    0,
    Math.round((burgersRegularUnit - tierDiscountUnit) * 100) / 100
  );

  let kitsUpgradeUnit = 0;
  let kitsRegularUnit = 0;
  const activeKitsCount = Math.max(0, Math.min(tier.burgerCount, Number(draft.kitsCount) || 0));
  for (let i = 0; i < activeKitsCount; i += 1) {
    const rawKit = draft.kits[i];
    const resolved = rawKit ? buildComboDetails(rawKit.sideId, rawKit.drinkId) : null;
    if (resolved) {
      kitsUpgradeUnit += resolved.price;
      kitsRegularUnit += resolved.regularPrice;
    }
  }

  return {
    allSlotsFilled,
    burgersRegularTotal: Math.round(burgersRegularUnit * qty * 100) / 100,
    burgersDiscountedTotal: Math.round(burgersDiscountedUnit * qty * 100) / 100,
    kitsUpgradeTotal: Math.round(kitsUpgradeUnit * qty * 100) / 100,
    kitsRegularTotal: Math.round(kitsRegularUnit * qty * 100) / 100,
    totalWithKits: Math.round((burgersDiscountedUnit + kitsUpgradeUnit) * qty * 100) / 100,
    regularWithKits: Math.round((burgersRegularUnit + kitsRegularUnit) * qty * 100) / 100,
  };
}

function commitCurrentBundleToCart(finalKitsCount) {
  const draft = state.bundleDraft;
  const multiCfg = resolveActiveMultiBurgerCombos();
  if (!draft || !multiCfg) return;
  const tier = multiCfg.tiers.find((t) => t.id === draft.tierId);
  if (!tier) return;

  const builtBurgers = [];
  for (const slot of draft.slots) {
    const burger = multiCfg.burgers.find((b) => b.id === slot.itemId);
    if (!burger) return;
    const allowed = itemAddOns(burger);
    const extras = allowed
      .filter((opt) => (slot.addOns?.[opt.id] || 0) > 0)
      .map((opt) => ({
        id: opt.id,
        name: opt.name,
        price: opt.price,
        quantity: slot.addOns[opt.id],
      }));
    builtBurgers.push({
      itemId: burger.id,
      name: burger.name,
      price: burger.price,
      image: burger.image,
      category: burger.category,
      meatPoint: normalizeMeatPoint(slot.meatPoint),
      notes: String(slot.notes || '').trim(),
      extras,
    });
  }

  const safeKitsCount = Math.max(0, Math.min(tier.burgerCount, Number(finalKitsCount) || 0));
  const builtKits = [];
  for (let i = 0; i < safeKitsCount; i += 1) {
    const rawKit = draft.kits[i];
    const validKit = rawKit ? buildComboDetails(rawKit.sideId, rawKit.drinkId) : null;
    if (validKit) builtKits.push(validKit);
  }

  getOrCreateClientOrderId();
  const key = state.editingCartKey || `bundle-${tier.id}-${Date.now()}`;
  state.cart[key] = {
    id: key,
    kind: 'bundle',
    tierId: tier.id,
    title: tier.title,
    shortLabel: tier.shortLabel,
    image: tier.image || '',
    burgerCount: tier.burgerCount,
    discountAmount: tier.discountAmount,
    quantity: Math.max(1, Math.min(99, Number(draft.quantity) || 1)),
    details: {
      burgers: builtBurgers,
      kits: builtKits,
    },
  };

  const wasEditing = Boolean(state.editingCartKey);
  state.orderSent = null;
  state.lastUpdatedCartKey = key;
  persistCartToStorage();
  closeItemDetails({ restoreFocus: !wasEditing });
  render();
  if (wasEditing) {
    setCheckoutStep('cart');
    setCartOpen(true);
    announceFeedback(`${tier.title} atualizado na sacola.`);
  } else {
    pulseFloatingCart();
    announceFeedback(`${tier.title} adicionado ao pedido. Total na sacola: ${money(total())}.`);
  }
}

function renderBundleKitsPickersHtml(offer, kits, countToRender, prefixAttr) {
  return Array.from({ length: countToRender }, (_, kitIdx) => {
    const cur = kits[kitIdx] || { sideId: offer.sides[0].id, drinkId: offer.drinks[0].id };
    const selSide = offer.sides.find((s) => s.id === cur.sideId) || offer.sides[0];
    const selDrink = offer.drinks.find((d) => d.id === cur.drinkId) || offer.drinks[0];
    return `
      <div class="bundle-kit-card">
        <div class="bundle-kit-head">
          <strong>${countToRender > 1 ? `Kit ${kitIdx + 1} · Acompanhamento + Bebida` : 'Escolha o acompanhamento e a bebida'}</strong>
          <span class="combo-new-price">+${money(selSide.comboPrice)}</span>
        </div>
        <div class="combo-sides-grid ${countToRender > 1 ? 'compact' : ''}">
          ${offer.sides
            .map((side) => {
              const isSel = side.id === selSide.id;
              const regPair = side.regularPrice + selDrink.regularPrice;
              const showOld = regPair > side.comboPrice + 0.009;
              if (countToRender > 1) {
                return `<button type="button" class="combo-side-card compact ${isSel ? 'selected' : ''}" data-${prefixAttr}-side="${escapeHtml(side.id)}" data-kit-index="${kitIdx}" aria-pressed="${isSel ? 'true' : 'false'}"><span><strong>${escapeHtml(side.name)}</strong>${showOld ? ` <s class="combo-old-price">${money(regPair)}</s>` : ''}</span><span class="combo-new-price">+${money(side.comboPrice)}</span></button>`;
              }
              return `
                <button type="button" class="combo-side-card ${isSel ? 'selected' : ''}" data-${prefixAttr}-side="${escapeHtml(side.id)}" data-kit-index="${kitIdx}" aria-pressed="${isSel ? 'true' : 'false'}">
                  ${isSel ? '<span class="combo-check-dot" aria-hidden="true">✓</span>' : ''}
                  ${renderMediaThumb(side.image, side.name, 'combo-side-img', side.category)}
                  <strong class="combo-side-name">${escapeHtml(side.name)}</strong>
                  <small class="combo-side-inc">+ 1 bebida lata</small>
                  <span class="combo-price-line">
                    ${showOld ? `<s class="combo-old-price">${money(regPair)}</s>` : ''}
                    <strong class="combo-new-price">+${money(side.comboPrice)}</strong>
                  </span>
                </button>
              `;
            })
            .join('')}
        </div>
        <div class="combo-drinks-grid ${countToRender > 1 ? 'compact' : ''}">
          ${offer.drinks
            .map((drink) => {
              const isSel = drink.id === selDrink.id;
              if (countToRender > 1) {
                return `<button type="button" class="combo-drink-card compact ${isSel ? 'selected' : ''}" data-${prefixAttr}-drink="${escapeHtml(drink.id)}" data-kit-index="${kitIdx}" aria-pressed="${isSel ? 'true' : 'false'}"><span class="combo-drink-name">${escapeHtml(drink.name)}</span></button>`;
              }
              return `
                <button type="button" class="combo-drink-card ${isSel ? 'selected' : ''}" data-${prefixAttr}-drink="${escapeHtml(drink.id)}" data-kit-index="${kitIdx}" aria-pressed="${isSel ? 'true' : 'false'}">
                  ${renderMediaThumb(drink.image, drink.name, 'combo-drink-img', drink.category)}
                  <span class="combo-drink-name">${escapeHtml(drink.name)}</span>
                  <small class="combo-drink-inc">Inclusa</small>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }).join('');
}

function renderBundleDetails() {
  const draft = state.bundleDraft;
  const multiCfg = resolveActiveMultiBurgerCombos();
  const details = $('item-details');
  if (!draft || !multiCfg || !details) return;
  const focusSnapshot = captureDialogFocus(details);
  const tier = multiCfg.tiers.find((t) => t.id === draft.tierId);
  if (!tier) return;

  const offer = resolveActiveComboOffer();
  details.classList.add('visible');
  details.setAttribute('aria-hidden', 'false');
  details.inert = false;
  details.setAttribute('role', 'dialog');
  details.setAttribute('aria-modal', 'true');
  details.setAttribute('aria-labelledby', 'item-details-title');

  // Ensure every kit slot has valid side/drink defaults when offer is active
  if (offer) {
    while (draft.kits.length < tier.burgerCount) {
      draft.kits.push({ sideId: offer.sides[0].id, drinkId: offer.drinks[0].id });
    }
    draft.kits = draft.kits.map((k) => ({
      sideId: offer.sides.some((s) => s.id === k?.sideId) ? k.sideId : offer.sides[0].id,
      drinkId: offer.drinks.some((d) => d.id === k?.drinkId) ? k.drinkId : offer.drinks[0].id,
    }));
  }

  const pricing = bundleDraftPricing(draft, tier, multiCfg);

  if (draft.step === 'kits' && !state.editingCartKey && offer && pricing.allSlotsFilled) {
    if (draft.kitsCount < 1) draft.kitsCount = 1;
    if (draft.kitsCount > tier.burgerCount) draft.kitsCount = tier.burgerCount;
    const kitsPricing = bundleDraftPricing(draft, tier, multiCfg);
    const chosenSummary = draft.slots
      .map((s) => multiCfg.burgers.find((b) => b.id === s.itemId)?.name)
      .filter(Boolean)
      .join(' + ');
    const maxExtraSavings = Math.round(offer.maxSavings * tier.burgerCount * 100) / 100;

    details.innerHTML = `
      <div class="details-inner combo-offer-inner">
        <button class="details-close" type="button" data-close-details aria-label="Fechar montagem do combo">${uiIcons.close}</button>
        <div class="combo-offer-top">
          <div class="combo-offer-top-nav">
            <button type="button" class="combo-back-btn" data-bundle-back-burgers>← Voltar aos lanches</button>
            <span class="combo-burger-pill">
              <span>✓ ${escapeHtml(chosenSummary)} · ${money(kitsPricing.burgersDiscountedTotal)}</span>
            </span>
          </div>
          <div class="combo-title-row">
            <h2 id="item-details-title">Quer completar com Porção + Bebida?</h2>
            ${maxExtraSavings > 0 ? `<span class="combo-save-pill">Economize até +${money(maxExtraSavings)}</span>` : ''}
          </div>
          <p class="combo-subtitle">Escolha quantos kits de acompanhamento + lata quer incluir neste combo:</p>
          <div class="bundle-kits-tabs" role="group" aria-label="Quantidade de kits de porção e bebida">
            ${Array.from({ length: tier.burgerCount }, (_, i) => i + 1)
              .map((cnt) => {
                const isSel = draft.kitsCount === cnt;
                return `<button type="button" class="bundle-kit-count-btn ${isSel ? 'selected' : ''}" data-bundle-kits-count="${cnt}" aria-pressed="${isSel ? 'true' : 'false'}">+${cnt} ${cnt === 1 ? 'Kit' : 'Kits'}</button>`;
              })
              .join('')}
          </div>
        </div>

        <div class="combo-offer-body">
          ${renderBundleKitsPickersHtml(offer, draft.kits, draft.kitsCount, 'bundle-kit')}
        </div>

        <div class="combo-offer-footer">
          <button type="button" class="combo-accept-btn" data-bundle-accept-kits>
            <span>Quero com ${draft.kitsCount} ${draft.kitsCount === 1 ? 'Kit' : 'Kits'} (+${money(kitsPricing.kitsUpgradeTotal)})</span>
            <strong>${money(kitsPricing.totalWithKits)}</strong>
          </button>
          <button type="button" class="combo-decline-btn" data-bundle-decline-kits>
            Não, levar só os ${tier.burgerCount} hambúrgueres (${money(kitsPricing.burgersDiscountedTotal)})
          </button>
        </div>
      </div>
    `;

    restoreDialogFocus(details, focusSnapshot);
    details.querySelector('[data-close-details]')?.addEventListener('click', () => closeItemDetails());
    details.querySelector('[data-bundle-back-burgers]')?.addEventListener('click', () => {
      draft.step = 'burgers';
      renderBundleDetails();
    });
    details.querySelectorAll('[data-bundle-kits-count]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.kitsCount = Number(btn.dataset.bundleKitsCount) || 1;
        renderBundleDetails();
      });
    });
    details.querySelectorAll('[data-bundle-kit-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.kitIndex) || 0;
        if (draft.kits[idx]) draft.kits[idx].sideId = btn.dataset.bundleKitSide;
        renderBundleDetails();
      });
    });
    details.querySelectorAll('[data-bundle-kit-drink]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.kitIndex) || 0;
        if (draft.kits[idx]) draft.kits[idx].drinkId = btn.dataset.bundleKitDrink;
        renderBundleDetails();
      });
    });
    details.querySelector('[data-bundle-accept-kits]')?.addEventListener('click', () => {
      commitCurrentBundleToCart(draft.kitsCount);
    });
    details.querySelector('[data-bundle-decline-kits]')?.addEventListener('click', () => {
      commitCurrentBundleToCart(0);
    });
    return;
  }

  // Step 'burgers' (Modelo A — Expandable Slots + inline kit editor when editing cart)
  const firstEmptyIdx = draft.slots.findIndex(
    (s) => !s.itemId || !multiCfg.burgers.some((b) => b.id === s.itemId)
  );
  const isEditMode = Boolean(state.editingCartKey);
  const footerTotal = isEditMode ? pricing.totalWithKits : pricing.burgersDiscountedTotal;
  const footerOldTotal = isEditMode ? pricing.regularWithKits : pricing.burgersRegularTotal;

  details.innerHTML = `
    <div class="details-inner bundle-details-inner">
      <button class="details-close" type="button" data-close-details aria-label="Fechar ${escapeHtml(tier.title)}">${uiIcons.close}</button>
      <div class="bundle-modal-top">
        <div class="bundle-modal-badges">
          <span class="combo-save-pill">Economize ${money(tier.discountAmount)}</span>
        </div>
        <h2 id="item-details-title">${escapeHtml(tier.title)}</h2>
        ${tier.description ? `<p class="bundle-modal-desc">${escapeHtml(tier.description)}</p>` : ''}
      </div>

      <div class="details-options bundle-slots-wrap">
        ${draft.slots
          .map((slot, idx) => {
            const selectedBurger = slot.itemId
              ? multiCfg.burgers.find((b) => b.id === slot.itemId)
              : null;
            const isExpanded = draft.activeSlot === idx;
            const allowedAddOns = selectedBurger ? itemAddOns(selectedBurger) : [];
            const activeExtras = allowedAddOns.filter((opt) => (slot.addOns?.[opt.id] || 0) > 0);
            const slotUnitPrice = selectedBurger
              ? selectedBurger.price +
                activeExtras.reduce((sum, opt) => sum + opt.price * (slot.addOns[opt.id] || 0), 0)
              : 0;
            const hasCustomExtrasOrNotes =
              activeExtras.length > 0 || Boolean(String(slot.notes || '').trim());
            const showExtrasBox = Boolean(draft.openExtrasSlots[idx]) || hasCustomExtrasOrNotes;
            const nextEmptyAfterThis = draft.slots.findIndex(
              (s, sIdx) => sIdx !== idx && (!s.itemId || !multiCfg.burgers.some((b) => b.id === s.itemId))
            );

            if (!isExpanded) {
              if (selectedBurger) {
                const subParts = [slot.meatPoint];
                if (activeExtras.length) {
                  subParts.push(
                    activeExtras.map((opt) => `+${slot.addOns[opt.id]}x ${opt.name}`).join(', ')
                  );
                }
                if (String(slot.notes || '').trim()) {
                  subParts.push(`Obs.: ${slot.notes.trim()}`);
                }
                return `
                  <button type="button" class="bundle-slot-summary filled" data-bundle-open-slot="${idx}">
                    ${renderMediaThumb(selectedBurger.image, '', 'bundle-slot-thumb', selectedBurger.category)}
                    <div class="bundle-slot-summary-copy">
                      <strong>✓ ${idx + 1}º Hambúrguer: ${escapeHtml(selectedBurger.name)}</strong>
                      <small>${escapeHtml(subParts.join(' · '))} · ${money(slotUnitPrice)}</small>
                    </div>
                    <span class="bundle-slot-edit-tag">Trocar</span>
                  </button>
                `;
              }
              return `
                <button type="button" class="bundle-slot-summary empty" data-bundle-open-slot="${idx}">
                  <span class="bundle-slot-num">${idx + 1}º</span>
                  <div class="bundle-slot-summary-copy">
                    <strong>${idx + 1}º Hambúrguer</strong>
                    <small>Toque para escolher o lanche</small>
                  </div>
                  <span class="bundle-slot-edit-tag">Escolher</span>
                </button>
              `;
            }

            return `
              <div class="bundle-slot-expanded">
                <div class="bundle-slot-exp-head">
                  <strong>${idx + 1}º Hambúrguer · Escolha o lanche</strong>
                  ${selectedBurger && draft.slots.length > 1 ? `<button type="button" class="bundle-slot-collapse-btn" data-bundle-collapse-slot="${idx}">Recolher</button>` : ''}
                </div>
                <div class="bundle-burger-grid">
                  ${multiCfg.burgers
                    .map((burger) => {
                      const isSel = selectedBurger?.id === burger.id;
                      return `
                        <button
                          type="button"
                          class="bundle-burger-pick ${isSel ? 'selected' : ''}"
                          data-bundle-pick-burger="${escapeHtml(burger.id)}"
                          data-slot="${idx}"
                          aria-pressed="${isSel ? 'true' : 'false'}"
                        >
                          ${renderMediaThumb(burger.image, '', 'bundle-burger-pick-img', burger.category)}
                          <span class="bundle-burger-pick-copy">
                            <strong>${escapeHtml(burger.name)}</strong>
                            ${burger.description ? `<span class="bundle-burger-description">${escapeHtml(burger.description)}</span>` : ''}
                            <small>${money(burger.price)}</small>
                          </span>
                          ${isSel ? '<span class="bundle-pick-check" aria-hidden="true">✓</span>' : ''}
                        </button>
                      `;
                    })
                    .join('')}
                </div>

                ${
                  selectedBurger
                    ? `
                  <div class="bundle-slot-custom">
                    <div class="bundle-point-row">
                      <span class="bundle-point-label">Ponto do ${idx + 1}º lanche:</span>
                      <div class="bundle-point-pills" role="group" aria-label="Ponto da carne do ${idx + 1}º hambúrguer">
                        ${MEAT_POINT_OPTIONS.map(
                          (pt) =>
                            `<button type="button" class="bundle-point-pill ${slot.meatPoint === pt ? 'selected' : ''}" data-bundle-point="${escapeHtml(pt)}" data-slot="${idx}" aria-pressed="${slot.meatPoint === pt ? 'true' : 'false'}">${escapeHtml(pt)}</button>`
                        ).join('')}
                      </div>
                    </div>

                    ${
                      !showExtrasBox
                        ? `<button type="button" class="bundle-extras-toggle" data-bundle-toggle-extras="${idx}">+ Adicionais ou observação neste lanche</button>`
                        : `
                        <div class="bundle-slot-extras-box">
                          ${
                            allowedAddOns.length
                              ? `
                            <div class="add-on-list compact">
                              ${allowedAddOns
                                .map(
                                  (opt) => `
                                <div class="add-on ${(slot.addOns?.[opt.id] || 0) > 0 ? 'has-count' : ''}">
                                  <span><strong>${escapeHtml(opt.name)}</strong><small>+ ${money(opt.price)}</small></span>
                                  <div class="add-on-quantity">
                                    <button type="button" data-bundle-addon="${escapeHtml(opt.id)}" data-slot="${idx}" data-change="-1" aria-label="Diminuir ${escapeHtml(opt.name)}">${uiIcons.minus}</button>
                                    <strong>${slot.addOns?.[opt.id] || 0}</strong>
                                    <button type="button" data-bundle-addon="${escapeHtml(opt.id)}" data-slot="${idx}" data-change="1" aria-label="Aumentar ${escapeHtml(opt.name)}">${uiIcons.plus}</button>
                                  </div>
                                </div>
                              `
                                )
                                .join('')}
                            </div>
                          `
                              : ''
                          }
                          <div class="quick-note-list" role="group" aria-label="Observações rápidas">
                            ${['Sem cebola', 'Sem picles', 'Sem molho', 'Pão selado', 'Cortar ao meio']
                              .map((note) => {
                                const selected = String(slot.notes || '')
                                  .split(/[;,]\s*/)
                                  .some((part) => part.trim().toLocaleLowerCase('pt-BR') === note.toLocaleLowerCase('pt-BR'));
                                return `<button class="quick-note-chip" type="button" data-bundle-quick-note="${escapeHtml(note)}" data-slot="${idx}" aria-pressed="${selected}">${escapeHtml(note)}</button>`;
                              })
                              .join('')}
                          </div>
                          <input type="text" class="bundle-slot-notes-input" data-bundle-notes-slot="${idx}" value="${escapeHtml(slot.notes || '')}" placeholder="Obs. do ${idx + 1}º lanche (ex.: sem cebola)">
                        </div>
                      `
                    }

                    ${
                      nextEmptyAfterThis !== -1
                        ? `<button type="button" class="bundle-next-slot-btn" data-bundle-open-slot="${nextEmptyAfterThis}">Confirmar ${idx + 1}º e escolher o ${nextEmptyAfterThis + 1}º hambúrguer ↓</button>`
                        : ''
                    }
                  </div>
                `
                    : ''
                }
              </div>
            `;
          })
          .join('')}

        ${
          isEditMode && offer
            ? `
          <fieldset class="edit-combo-box">
            <legend>Kits de Porção + Bebida (opcional)</legend>
            <div class="bundle-kits-tabs">
              ${Array.from({ length: tier.burgerCount + 1 }, (_, cnt) => {
                const isSel = draft.kitsCount === cnt;
                const lbl = cnt === 0 ? 'Sem kit' : `${cnt} ${cnt === 1 ? 'Kit' : 'Kits'}`;
                return `<button type="button" class="bundle-kit-count-btn ${isSel ? 'selected' : ''}" data-bundle-edit-kits-count="${cnt}" aria-pressed="${isSel ? 'true' : 'false'}">${lbl}</button>`;
              }).join('')}
            </div>
            ${draft.kitsCount > 0 ? renderBundleKitsPickersHtml(offer, draft.kits, draft.kitsCount, 'bundle-edit-kit') : ''}
          </fieldset>
        `
            : ''
        }
      </div>

      <div class="details-footer">
        <div class="detail-quantity">
          <button type="button" data-bundle-qty="-1" aria-label="Diminuir quantidade do combo">${uiIcons.minus}</button>
          <strong>${draft.quantity}</strong>
          <button type="button" data-bundle-qty="1" aria-label="Aumentar quantidade do combo">${uiIcons.plus}</button>
        </div>
        <button class="confirm-item" type="button" data-bundle-continue ${!pricing.allSlotsFilled ? 'disabled' : ''}>
          ${
            !pricing.allSlotsFilled
              ? `<span>Escolha o ${firstEmptyIdx + 1}º hambúrguer</span>`
              : `
                <span>${isEditMode ? 'Salvar alterações' : offer ? 'Continuar' : 'Adicionar ao pedido'}</span>
                <strong class="bundle-cta-prices">
                  ${footerOldTotal > footerTotal + 0.009 ? `<s class="bundle-cta-old">${money(footerOldTotal)}</s>` : ''}
                  <span>${money(footerTotal)}</span>
                </strong>
              `
          }
        </button>
      </div>
    </div>
  `;

  restoreDialogFocus(details, focusSnapshot);
  details.querySelector('[data-close-details]')?.addEventListener('click', () => closeItemDetails());
  details.querySelectorAll('[data-bundle-open-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.activeSlot = Number(btn.dataset.bundleOpenSlot);
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-collapse-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.activeSlot = -1;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-pick-burger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sIdx = Number(btn.dataset.slot);
      const burgerId = btn.dataset.bundlePickBurger;
      const slot = draft.slots[sIdx];
      if (!slot) return;
      if (slot.itemId !== burgerId) {
        slot.itemId = burgerId;
        slot.addOns = {};
      }
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-point]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sIdx = Number(btn.dataset.slot);
      if (draft.slots[sIdx]) {
        draft.slots[sIdx].meatPoint = normalizeMeatPoint(btn.dataset.bundlePoint);
        renderBundleDetails();
      }
    });
  });
  details.querySelectorAll('[data-bundle-toggle-extras]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sIdx = Number(btn.dataset.bundleToggleExtras);
      draft.openExtrasSlots[sIdx] = true;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-addon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sIdx = Number(btn.dataset.slot);
      const addonId = btn.dataset.bundleAddon;
      const delta = Number(btn.dataset.change) || 0;
      const slot = draft.slots[sIdx];
      if (!slot) return;
      slot.addOns[addonId] = Math.max(0, Math.min(20, (slot.addOns[addonId] || 0) + delta));
      draft.openExtrasSlots[sIdx] = true;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-quick-note]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sIdx = Number(btn.dataset.slot);
      const note = btn.dataset.bundleQuickNote;
      const slot = draft.slots[sIdx];
      if (!slot) return;
      const cur = String(slot.notes || '').trim();
      const parts = cur
        .split(/[;,]\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      const existingIndex = parts.findIndex(
        (part) => part.toLocaleLowerCase('pt-BR') === note.toLocaleLowerCase('pt-BR')
      );
      if (existingIndex >= 0) parts.splice(existingIndex, 1);
      else parts.push(note);
      slot.notes = parts.join('; ');
      draft.openExtrasSlots[sIdx] = true;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-notes-slot]').forEach((input) => {
    input.addEventListener('input', () => {
      const sIdx = Number(input.dataset.bundleNotesSlot);
      if (draft.slots[sIdx]) {
        draft.slots[sIdx].notes = input.value;
      }
    });
  });
  details.querySelectorAll('[data-bundle-edit-kits-count]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.kitsCount = Number(btn.dataset.bundleEditKitsCount) || 0;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-edit-kit-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.kitIndex) || 0;
      if (draft.kits[idx]) draft.kits[idx].sideId = btn.dataset.bundleEditKitSide;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-edit-kit-drink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.kitIndex) || 0;
      if (draft.kits[idx]) draft.kits[idx].drinkId = btn.dataset.bundleEditKitDrink;
      renderBundleDetails();
    });
  });
  details.querySelectorAll('[data-bundle-qty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.quantity = Math.max(1, Math.min(99, draft.quantity + Number(btn.dataset.bundleQty)));
      renderBundleDetails();
    });
  });
  details.querySelector('[data-bundle-continue]')?.addEventListener('click', () => {
    if (!pricing.allSlotsFilled) return;
    if (!isEditMode && offer) {
      draft.step = 'kits';
      if (draft.kitsCount < 1) draft.kitsCount = 1;
      renderBundleDetails();
      focusDialogWhenVisible(details, '[data-bundle-accept-kits]', 'visible');
      return;
    }
    commitCurrentBundleToCart(isEditMode ? draft.kitsCount : 0);
  });
}

function renderSoloComboCard(card) {
  const inCart = soloComboCartQuantity(card.sideId);
  const hasDedicatedImage = Boolean(String(card.image || '').trim());
  return `
    <article class="card bundle-vitrine-card solo-combo-vitrine-card">
      <button class="card-open-btn" type="button" data-open-solo-combo="${escapeHtml(card.sideId)}" aria-label="Montar ${escapeHtml(card.title)}">
        ${
          hasDedicatedImage
            ? `
          <div class="card-image-wrap bundle-card-hero-wrap">
            ${renderMediaThumb(card.image, card.title, 'card-image solo-combo-hero', 'Combos')}
            ${card.maxSavings > 0 ? `<span class="bundle-save-badge floating">Economize até ${money(card.maxSavings)}</span>` : ''}
            ${inCart > 0 ? `<span class="card-in-cart" aria-label="${inCart} no pedido">${inCart} no pedido</span>` : ''}
          </div>
        `
            : `
          <div class="card-image-wrap solo-combo-stage">
            ${card.maxSavings > 0 ? `<span class="bundle-save-badge floating">Economize até ${money(card.maxSavings)}</span>` : ''}
            ${inCart > 0 ? `<span class="card-in-cart" aria-label="${inCart} no pedido">${inCart} no pedido</span>` : ''}
            <div class="solo-combo-trio">
              <div class="solo-trio-item main">
                ${renderMediaThumb(card.previewBurger?.image, '', 'solo-trio-img', 'Hambúrgueres')}
              </div>
              <span class="solo-trio-plus" aria-hidden="true">+</span>
              <div class="solo-trio-item">
                ${renderMediaThumb(card.previewSide?.image, '', 'solo-trio-img', card.previewSide?.category)}
              </div>
              <span class="solo-trio-plus" aria-hidden="true">+</span>
              <div class="solo-trio-item">
                ${renderMediaThumb(card.previewDrink?.image, '', 'solo-trio-img', card.previewDrink?.category)}
              </div>
            </div>
          </div>
        `
        }
        <div class="card-copy">
          <span class="bundle-count-tag inline">${escapeHtml(card.tagLabel)}</span>
          <h3>${escapeHtml(card.title)}</h3>
          <p>${escapeHtml(card.description)}</p>
          <span class="combo-price-varies-note">O valor varia de acordo com o hambúrguer escolhido</span>
        </div>
      </button>
      <div class="card-bottom bundle-card-bottom">
        <div class="bundle-price-stack">
          <small class="bundle-from-label">A partir de</small>
          <span class="bundle-price-row">
            <span class="price">${money(card.startingPrice)}</span>
            ${card.regularMinPrice > card.startingPrice + 0.009 ? `<s class="bundle-old-price">${money(card.regularMinPrice)}</s>` : ''}
          </span>
        </div>
        <button class="add-button" data-open-solo-combo="${escapeHtml(card.sideId)}" type="button" aria-label="Montar ${escapeHtml(card.title)}">${uiIcons.plus}<span>Montar</span></button>
      </div>
    </article>
  `;
}

function openSoloComboDetails(initialSideId) {
  const active = resolveActiveSoloCombos();
  if (!active) return;
  const side =
    active.offer.sides.find((s) => s.id === initialSideId) || active.offer.sides[0];
  const drink = active.offer.drinks[0];

  state.lastTrigger = document.activeElement || null;
  state.selectedItem = null;
  state.customization = null;
  state.comboDraft = null;
  state.bundleDraft = null;
  state.editingCartKey = null;
  state.detailsStep = 'customize';
  state.soloComboDraft = {
    step: 1,
    burgerId: '',
    meatPoint: 'Ao ponto',
    notes: '',
    addOns: {},
    sideId: side.id,
    drinkId: drink.id,
    quantity: 1,
  };

  renderSoloComboDetails();
  syncBodyOverlayLock();
  focusDialogWhenVisible($('item-details'), '[data-close-details]', 'visible');
}

function renderSoloComboDetails() {
  const draft = state.soloComboDraft;
  const active = resolveActiveSoloCombos();
  const details = $('item-details');
  if (!draft || !active || !details) return;
  const focusSnapshot = captureDialogFocus(details);

  const { offer, burgers } = active;
  const selectedBurger = draft.burgerId ? burgers.find((b) => b.id === draft.burgerId) : null;
  const selectedSide = offer.sides.find((s) => s.id === draft.sideId) || offer.sides[0];
  const selectedDrink = offer.drinks.find((d) => d.id === draft.drinkId) || offer.drinks[0];
  draft.sideId = selectedSide.id;
  draft.drinkId = selectedDrink.id;
  if (!selectedBurger && draft.step > 1) draft.step = 1;
  const currentStep = Math.max(1, Math.min(3, Number(draft.step) || 1));

  const allowedAddOns = selectedBurger ? itemAddOns(selectedBurger) : [];
  const activeExtras = allowedAddOns.filter((opt) => (draft.addOns?.[opt.id] || 0) > 0);
  const extrasUnit = activeExtras.reduce(
    (sum, opt) => sum + opt.price * (draft.addOns[opt.id] || 0),
    0
  );
  const qty = Math.max(1, Number(draft.quantity) || 1);
  const unitComboTotal = selectedBurger
    ? Math.round((selectedBurger.price + extrasUnit + selectedSide.comboPrice) * 100) / 100
    : 0;
  const unitRegularTotal = selectedBurger
    ? Math.round(
        (selectedBurger.price +
          extrasUnit +
          selectedSide.regularPrice +
          selectedDrink.regularPrice) *
          100
      ) / 100
    : 0;
  const grandTotal = Math.round(unitComboTotal * qty * 100) / 100;
  const regularTotal = Math.round(unitRegularTotal * qty * 100) / 100;

  const stepMeta = [
    { num: 1, short: '1. Hambúrguer', title: 'Escolha o seu hambúrguer' },
    { num: 2, short: '2. Ponto & Extras', title: 'Ponto da carne e adicionais' },
    { num: 3, short: '3. Porção & Refri', title: 'Acompanhamento e bebida lata' },
  ];

  let stepBodyHtml = '';
  if (currentStep === 1) {
    stepBodyHtml = `
      <div class="solo-wizard-step-body">
        <p class="solo-wizard-hint">Toque no hambúrguer que você quer com <strong>${escapeHtml(selectedSide.name)} + Refri lata</strong> — o valor do combo varia conforme o lanche escolhido:</p>
        <div class="solo-wizard-burger-list">
          ${(selectedBurger
            ? [selectedBurger, ...burgers.filter((b) => b.id !== selectedBurger.id)]
            : burgers)
            .map((burger) => {
              const isSel = selectedBurger?.id === burger.id;
              const comboWithThisBurger =
                Math.round((burger.price + selectedSide.comboPrice) * 100) / 100;
              const regWithThisBurger =
                Math.round(
                  (burger.price + selectedSide.regularPrice + selectedDrink.regularPrice) * 100
                ) / 100;
              return `
                <button
                  type="button"
                  class="solo-wizard-burger-card ${isSel ? 'selected' : ''}"
                  data-solo-pick-burger="${escapeHtml(burger.id)}"
                  aria-pressed="${isSel ? 'true' : 'false'}"
                >
                  ${renderMediaThumb(burger.image, '', 'solo-wizard-burger-img', burger.category)}
                  <div class="solo-wizard-burger-copy">
                    <div class="solo-wizard-burger-head">
                      <strong>${escapeHtml(burger.name)}</strong>
                      ${isSel ? '<span class="bundle-pick-check" aria-hidden="true">✓</span>' : ''}
                    </div>
                    ${burger.description ? `<p>${escapeHtml(burger.description)}</p>` : ''}
                    <span class="solo-wizard-burger-prices">
                      <strong class="combo-new-price">No combo: ${money(comboWithThisBurger)}</strong>
                      ${regWithThisBurger > comboWithThisBurger + 0.009 ? `<s class="combo-old-price">${money(regWithThisBurger)}</s>` : ''}
                    </span>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  } else if (currentStep === 2 && selectedBurger) {
    stepBodyHtml = `
      <div class="solo-wizard-step-body">
        <div class="solo-wizard-chosen-bar">
          ${renderMediaThumb(selectedBurger.image, '', 'bundle-slot-thumb', selectedBurger.category)}
          <div class="bundle-slot-summary-copy">
            <strong>✓ Hambúrguer: ${escapeHtml(selectedBurger.name)}</strong>
            <small>Personalize ponto, adicionais e observações abaixo</small>
          </div>
          <button type="button" class="bundle-slot-edit-tag" data-solo-goto-step="1">Trocar</button>
        </div>

        <fieldset class="combo-fieldset">
          <legend>Ponto da carne</legend>
          <div class="solo-wizard-points">
            ${MEAT_POINT_OPTIONS.map(
              (pt) =>
                `<button type="button" class="solo-wizard-point-btn ${draft.meatPoint === pt ? 'selected' : ''}" data-solo-point="${escapeHtml(pt)}" aria-pressed="${draft.meatPoint === pt ? 'true' : 'false'}">${escapeHtml(pt)}</button>`
            ).join('')}
          </div>
        </fieldset>

        ${
          allowedAddOns.length
            ? `
          <fieldset class="combo-fieldset">
            <legend>Adicionais (opcional)</legend>
            <div class="add-on-list">
              ${allowedAddOns
                .map(
                  (opt) => `
                <div class="add-on ${(draft.addOns?.[opt.id] || 0) > 0 ? 'has-count' : ''}">
                  <span><strong>${escapeHtml(opt.name)}</strong><small>+ ${money(opt.price)} cada</small></span>
                  <div class="add-on-quantity">
                    <button type="button" data-solo-addon="${escapeHtml(opt.id)}" data-change="-1" aria-label="Diminuir ${escapeHtml(opt.name)}">${uiIcons.minus}</button>
                    <strong>${draft.addOns?.[opt.id] || 0}</strong>
                    <button type="button" data-solo-addon="${escapeHtml(opt.id)}" data-change="1" aria-label="Aumentar ${escapeHtml(opt.name)}">${uiIcons.plus}</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </fieldset>
        `
            : ''
        }

        <fieldset class="combo-fieldset">
          <legend>Observações do lanche (opcional)</legend>
          <div class="quick-note-list" role="group" aria-label="Observações rápidas">
            ${['Sem cebola', 'Sem picles', 'Sem molho', 'Pão selado', 'Cortar ao meio']
              .map((note) => {
                const selected = String(draft.notes || '')
                  .split(/[;,]\s*/)
                  .some((part) => part.trim().toLocaleLowerCase('pt-BR') === note.toLocaleLowerCase('pt-BR'));
                return `<button class="quick-note-chip" type="button" data-solo-quick-note="${escapeHtml(note)}" aria-pressed="${selected}">${escapeHtml(note)}</button>`;
              })
              .join('')}
          </div>
          <input type="text" class="bundle-slot-notes-input" data-solo-notes value="${escapeHtml(draft.notes || '')}" placeholder="Ex.: sem cebola, cortar ao meio...">
        </fieldset>
      </div>
    `;
  } else if (currentStep === 3 && selectedBurger) {
    const extrasSummary = activeExtras.length
      ? ` · ${activeExtras.map((opt) => `+${draft.addOns[opt.id]}x ${opt.name}`).join(', ')}`
      : '';
    stepBodyHtml = `
      <div class="solo-wizard-step-body">
        <div class="solo-wizard-chosen-bar">
          ${renderMediaThumb(selectedBurger.image, '', 'bundle-slot-thumb', selectedBurger.category)}
          <div class="bundle-slot-summary-copy">
            <strong>✓ ${escapeHtml(selectedBurger.name)} (${escapeHtml(draft.meatPoint)})</strong>
            <small>${escapeHtml(
              (extrasSummary ? extrasSummary.slice(3) : 'Sem adicionais') +
                (String(draft.notes || '').trim() ? ` · Obs.: ${draft.notes.trim()}` : '')
            )}</small>
          </div>
          <button type="button" class="bundle-slot-edit-tag" data-solo-goto-step="2">Ajustar</button>
        </div>

        <fieldset class="combo-fieldset">
          <legend>Confirme o acompanhamento do combo</legend>
          <div class="combo-sides-grid">
            ${offer.sides
              .map((side) => {
                const isSel = side.id === selectedSide.id;
                // Valor do acompanhamento já está no preço do combo: mostramos
                // "Incluso" na porção escolhida; nas outras, só sinaliza quando a
                // troca custa mais (ex.: "+ R$ 3,00"). Porção mais barata: nada.
                const diff = Math.round((side.comboPrice - selectedSide.comboPrice) * 100) / 100;
                const priceLabel = isSel
                  ? 'Incluso no combo'
                  : diff > 0.009
                    ? `+ ${money(diff)}`
                    : '';
                return `
                  <button
                    type="button"
                    class="combo-side-card ${isSel ? 'selected' : ''}"
                    data-solo-side="${escapeHtml(side.id)}"
                    aria-pressed="${isSel ? 'true' : 'false'}"
                  >
                    ${isSel ? '<span class="combo-check-dot" aria-hidden="true">✓</span>' : ''}
                    ${renderMediaThumb(side.image, side.name, 'combo-side-img', side.category)}
                    <strong class="combo-side-name">${escapeHtml(side.name)}</strong>
                    <small class="combo-side-inc">+ 1 bebida lata</small>
                    ${priceLabel ? `<span class="combo-price-line">
                      <strong class="combo-new-price">${priceLabel}</strong>
                    </span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
        </fieldset>

        <fieldset class="combo-fieldset">
          <legend>Escolha o refrigerante lata (incluso)</legend>
          <div class="combo-drinks-grid">
            ${offer.drinks
              .map((drink) => {
                const isSel = drink.id === selectedDrink.id;
                return `
                  <button
                    type="button"
                    class="combo-drink-card ${isSel ? 'selected' : ''}"
                    data-solo-drink="${escapeHtml(drink.id)}"
                    aria-pressed="${isSel ? 'true' : 'false'}"
                  >
                    ${renderMediaThumb(drink.image, drink.name, 'combo-drink-img', drink.category)}
                    <span class="combo-drink-name">${escapeHtml(drink.name)}</span>
                    <small class="combo-drink-inc">Inclusa</small>
                  </button>
                `;
              })
              .join('')}
          </div>
        </fieldset>
      </div>
    `;
  }

  let footerHtml = '';
  if (currentStep === 1) {
    footerHtml = `
      <div class="details-footer solo-wizard-footer-single">
        <button class="confirm-item solo-wizard-next-btn" type="button" data-solo-next-step="2" ${!selectedBurger ? 'disabled' : ''}>
          ${
            !selectedBurger
              ? '<span>Escolha um hambúrguer para avançar</span>'
              : `<span>Ir para Passo 2 (Ponto e Adicionais) →</span><strong>${money(grandTotal)}</strong>`
          }
        </button>
      </div>
    `;
  } else if (currentStep === 2) {
    footerHtml = `
      <div class="details-footer solo-wizard-footer-single">
        <button class="confirm-item solo-wizard-next-btn" type="button" data-solo-next-step="3">
          <span>Ir para Passo 3 (Porção e Bebida) →</span>
          <strong>${money(grandTotal)}</strong>
        </button>
      </div>
    `;
  } else {
    footerHtml = `
      <div class="details-footer">
        <div class="detail-quantity">
          <button type="button" data-solo-qty="-1" aria-label="Diminuir quantidade">${uiIcons.minus}</button>
          <strong>${qty}</strong>
          <button type="button" data-solo-qty="1" aria-label="Aumentar quantidade">${uiIcons.plus}</button>
        </div>
        <button class="confirm-item solo-wizard-finish-btn" type="button" data-solo-confirm>
          <span>Adicionar Combo</span>
          <strong class="bundle-cta-prices">
            ${regularTotal > grandTotal + 0.009 ? `<s class="bundle-cta-old">${money(regularTotal)}</s>` : ''}
            <span>${money(grandTotal)}</span>
          </strong>
        </button>
      </div>
    `;
  }

  details.classList.add('visible');
  details.setAttribute('aria-hidden', 'false');
  details.inert = false;
  details.setAttribute('role', 'dialog');
  details.setAttribute('aria-modal', 'true');
  details.setAttribute('aria-labelledby', 'item-details-title');

  details.innerHTML = `
    <div class="details-inner bundle-details-inner solo-wizard-inner">
      <button class="details-close" type="button" data-close-details aria-label="Fechar montagem do combo">${uiIcons.close}</button>
      <div class="solo-wizard-top">
        <div class="solo-stepper-bars" aria-hidden="true">
          ${stepMeta
            .map((st) => {
              const cls =
                st.num < currentStep ? 'done' : st.num === currentStep ? 'curr' : 'pending';
              return `<span class="solo-stepper-seg ${cls}"></span>`;
            })
            .join('')}
        </div>
        <div class="solo-stepper-pills" role="group" aria-label="Etapas do combo">
          ${stepMeta
            .map((st) => {
              const cls =
                st.num < currentStep ? 'done' : st.num === currentStep ? 'curr' : 'pending';
              const canJump = st.num === 1 || Boolean(selectedBurger);
              return `<button type="button" class="solo-step-pill ${cls}" data-solo-goto-step="${st.num}" ${st.num === currentStep ? 'aria-current="step"' : ''} ${!canJump ? 'disabled' : ''}>${st.num < currentStep ? '✓ ' : ''}${escapeHtml(st.short)}</button>`;
            })
            .join('')}
        </div>
        <div class="solo-wizard-nav-row">
          ${
            currentStep > 1
              ? `<button type="button" class="combo-back-btn" data-solo-goto-step="${currentStep - 1}">← Voltar ao ${currentStep - 1}º passo</button>`
              : '<span aria-hidden="true"></span>'
          }
          <span class="solo-step-counter">Passo ${currentStep} de 3</span>
        </div>
        <div class="combo-title-row">
          <h2 id="item-details-title">${escapeHtml(stepMeta[currentStep - 1].title)}</h2>
          ${offer.maxSavings > 0 ? `<span class="combo-save-pill">Economize até ${money(offer.maxSavings)}</span>` : ''}
        </div>
      </div>

      ${stepBodyHtml}
      ${footerHtml}
    </div>
  `;

  restoreDialogFocus(details, focusSnapshot);
  details.querySelector('[data-close-details]')?.addEventListener('click', () => closeItemDetails());
  details.querySelectorAll('[data-solo-goto-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.soloGotoStep) || 1;
      if (target > 1 && !draft.burgerId) return;
      draft.step = target;
      renderSoloComboDetails();
      details.querySelector('.details-inner')?.scrollTo?.({ top: 0, behavior: 'auto' });
    });
  });
  details.querySelectorAll('[data-solo-next-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.soloNextStep) || 2;
      if (target > 1 && !draft.burgerId) return;
      draft.step = target;
      renderSoloComboDetails();
      details.querySelector('.details-inner')?.scrollTo?.({ top: 0, behavior: 'auto' });
    });
  });
  details.querySelectorAll('[data-solo-pick-burger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBurgerId = btn.dataset.soloPickBurger;
      if (draft.burgerId !== nextBurgerId) {
        draft.burgerId = nextBurgerId;
        draft.addOns = {};
      }
      renderSoloComboDetails();
      // O escolhido sobe para o topo da lista: leva a rolagem junto e
      // devolve o foco ao cartão (acessibilidade por teclado).
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      details
        .querySelector('.details-inner')
        ?.scrollTo?.({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      details
        .querySelector(`[data-solo-pick-burger="${CSS.escape(nextBurgerId)}"]`)
        ?.focus({ preventScroll: true });
    });
  });
  details.querySelectorAll('[data-solo-point]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.meatPoint = normalizeMeatPoint(btn.dataset.soloPoint);
      renderSoloComboDetails();
    });
  });
  details.querySelectorAll('[data-solo-addon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const addonId = btn.dataset.soloAddon;
      const delta = Number(btn.dataset.change) || 0;
      draft.addOns[addonId] = Math.max(0, Math.min(20, (draft.addOns[addonId] || 0) + delta));
      renderSoloComboDetails();
    });
  });
  details.querySelectorAll('[data-solo-quick-note]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const note = btn.dataset.soloQuickNote;
      const cur = String(draft.notes || '').trim();
      const parts = cur
        .split(/[;,]\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      const existingIndex = parts.findIndex(
        (part) => part.toLocaleLowerCase('pt-BR') === note.toLocaleLowerCase('pt-BR')
      );
      if (existingIndex >= 0) parts.splice(existingIndex, 1);
      else parts.push(note);
      draft.notes = parts.join('; ');
      renderSoloComboDetails();
    });
  });
  details.querySelector('[data-solo-notes]')?.addEventListener('input', (e) => {
    draft.notes = e.target.value;
  });
  details.querySelectorAll('[data-solo-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.sideId = btn.dataset.soloSide;
      renderSoloComboDetails();
    });
  });
  details.querySelectorAll('[data-solo-drink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.drinkId = btn.dataset.soloDrink;
      renderSoloComboDetails();
    });
  });
  details.querySelectorAll('[data-solo-qty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.quantity = Math.max(1, Math.min(99, draft.quantity + Number(btn.dataset.soloQty)));
      renderSoloComboDetails();
    });
  });
  details.querySelector('[data-solo-confirm]')?.addEventListener('click', () => {
    if (!selectedBurger) return;
    state.selectedItem = selectedBurger;
    state.customization = {
      meatPoint: normalizeMeatPoint(draft.meatPoint),
      notes: String(draft.notes || '').trim(),
      addOns: { ...draft.addOns },
      combo: { sideId: selectedSide.id, drinkId: selectedDrink.id },
      quantity: qty,
    };
    commitCurrentItemToCart({ sideId: selectedSide.id, drinkId: selectedDrink.id });
  });
}

function renderBundleCard(tier) {
  const inCart = bundleCartQuantity(tier.id);
  const hasDedicatedImage = Boolean(String(tier.image || '').trim());
  const thumbsHtml = !hasDedicatedImage
    ? (tier.previewBurgers || [])
        .map((burger, idx) => {
          const plus = idx > 0 ? '<span class="bundle-card-plus" aria-hidden="true">+</span>' : '';
          return `${plus}${renderMediaThumb(burger?.image, '', 'bundle-card-thumb', 'Hambúrgueres')}`;
        })
        .join('')
    : '';

  return `
    <article class="card bundle-vitrine-card">
      <button class="card-open-btn" type="button" data-open-bundle="${escapeHtml(tier.id)}" aria-label="Montar ${escapeHtml(tier.title)}">
        ${
          hasDedicatedImage
            ? `
          <div class="card-image-wrap bundle-card-hero-wrap">
            ${renderMediaThumb(tier.image, tier.title, 'card-image bundle-card-hero', 'Combos')}
            ${tier.discountAmount > 0 ? `<span class="bundle-save-badge floating">Economize ${money(tier.discountAmount)}</span>` : ''}
            ${inCart > 0 ? `<span class="card-in-cart" aria-label="${inCart} no pedido">${inCart} no pedido</span>` : ''}
          </div>
        `
            : `
          <div class="bundle-card-visual">
            <div class="bundle-card-top-tags">
              ${tier.discountAmount > 0 ? `<span class="bundle-save-badge">Economize ${money(tier.discountAmount)}</span>` : ''}
              <span class="bundle-count-tag">${tier.burgerCount} lanches à escolha</span>
            </div>
            <div class="bundle-card-thumbs">${thumbsHtml}</div>
            ${inCart > 0 ? `<span class="card-in-cart" aria-label="${inCart} no pedido">${inCart} no pedido</span>` : ''}
          </div>
        `
        }
        <div class="card-copy">
          ${hasDedicatedImage ? `<span class="bundle-count-tag inline">${tier.burgerCount} lanches à escolha</span>` : ''}
          <h3>${escapeHtml(tier.title)}</h3>
          ${tier.description ? `<p>${escapeHtml(tier.description)}</p>` : ''}
          <span class="combo-price-varies-note">O valor varia de acordo com os hambúrgueres escolhidos</span>
        </div>
      </button>
      <div class="card-bottom bundle-card-bottom">
        <div class="bundle-price-stack">
          <small class="bundle-from-label">A partir de</small>
          <span class="bundle-price-row">
            <span class="price">${money(tier.startingPrice)}</span>
            ${tier.regularMinPrice > tier.startingPrice + 0.009 ? `<s class="bundle-old-price">${money(tier.regularMinPrice)}</s>` : ''}
          </span>
        </div>
        <button class="add-button" data-open-bundle="${escapeHtml(tier.id)}" type="button" aria-label="Montar ${escapeHtml(tier.title)}">${uiIcons.plus}<span>Montar</span></button>
      </div>
    </article>
  `;
}

function renderCard(item) {
  const inCart = itemCartQuantity(item.id);
  const quickAdd = isQuickAddItem(item);
  const quickRow = quickAdd ? quickAddCartRow(item.id) : null;
  const addAria = quickAdd
    ? `Adicionar 1x ${item.name} direto à sacola`
    : `Escolher opções de ${item.name}`;

  return `
    <article class="card">
      <button class="card-open-btn" type="button" data-open-item="${escapeHtml(item.id)}" aria-label="Ver detalhes e observações de ${escapeHtml(item.name)}">
        <div class="card-image-wrap">
          ${renderMediaThumb(item.image, '', 'card-image', item.category)}
          ${inCart > 0 ? `<span class="card-in-cart" aria-label="${inCart} no pedido">${inCart} no pedido</span>` : ''}
        </div>
        <div class="card-copy">
          <h3>${escapeHtml(item.name)}</h3>
          ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
        </div>
      </button>
      <div class="card-bottom">
        <span class="price">${money(item.price)}</span>
        ${
          quickRow
            ? `<div class="card-quick-quantity" role="group" aria-label="Quantidade de ${escapeHtml(item.name)} na sacola">
                <button type="button" data-card-quantity="${escapeHtml(quickRow.id)}" data-change="-1" aria-label="Diminuir ${escapeHtml(item.name)}">${uiIcons.minus}</button>
                <span aria-live="polite">${quickRow.quantity}</span>
                <button type="button" data-card-add="${escapeHtml(item.id)}" aria-label="Aumentar ${escapeHtml(item.name)}">${uiIcons.plus}</button>
              </div>`
            : `<button class="add-button" data-add="${escapeHtml(item.id)}" type="button" aria-label="${escapeHtml(addAria)}">${uiIcons.plus}<span>Adicionar</span></button>`
        }
      </div>
    </article>
  `;
}

function selectCategory(nextCategory, { focusCategory = false } = {}) {
  state.category = nextCategory;
  render({ focusCategory, revealActiveCategory: true });
  const mainEl = document.querySelector('main');
  if (mainEl && mainEl.getBoundingClientRect?.().top < 0) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    mainEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }
}

function syncCategoryOverflow() {
  const nav = $('categories');
  if (!nav) return;
  const isMobile = window.matchMedia?.('(max-width: 860px)')?.matches;
  nav.classList.toggle(
    'has-more',
    Boolean(isMobile && nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2)
  );
  nav.classList.toggle('has-before', Boolean(isMobile && nav.scrollLeft > 2));
}

function setCheckoutStep(step) {
  const isEmpty = count() === 0;
  const resolvedStep = isEmpty ? 'cart' : step === 'details' ? 'details' : 'cart';
  state.checkoutStep = resolvedStep;
  scheduleHistorySync();

  const isDetails = resolvedStep === 'details';
  const stepCartBtn = $('step-btn-cart');
  const stepDetailsBtn = $('step-btn-details');
  const cartView = $('cart-step-view');
  const formView = $('checkout-form');
  const continueBtn = $('continue-to-checkout');
  const whatsappBtn = $('submit-whatsapp');
  const panelTitle = $('cart-panel-title');
  const footerHint = $('cart-footer-hint');

  if (stepCartBtn) {
    stepCartBtn.classList.toggle('active', !isDetails);
    if (!isDetails) stepCartBtn.setAttribute('aria-current', 'step');
    else stepCartBtn.removeAttribute('aria-current');
  }
  if (stepDetailsBtn) {
    stepDetailsBtn.disabled = isEmpty;
    stepDetailsBtn.classList.toggle('active', isDetails);
    if (isDetails) stepDetailsBtn.setAttribute('aria-current', 'step');
    else stepDetailsBtn.removeAttribute('aria-current');
  }

  if (cartView) cartView.hidden = isDetails;
  if (formView) formView.hidden = !isDetails || isEmpty;
  if (continueBtn) {
    continueBtn.hidden = isDetails;
    continueBtn.disabled = isEmpty;
  }
  if (whatsappBtn) {
    whatsappBtn.hidden = !isDetails;
  }
  if (panelTitle) {
    panelTitle.textContent = isDetails ? 'Dados & Pagamento' : 'Sua sacola';
  }
  if (footerHint) {
    const status = resolveLiveStoreStatus();
    if (!status.isOpen) {
      footerHint.textContent = status.hoursLabel
        ? `Loja fechada no momento (${status.hoursLabel}).`
        : 'Loja fechada no momento para novos pedidos.';
    } else if (isDetails) {
      footerHint.textContent = 'Abre o WhatsApp com o pedido montado para confirmar.';
    } else {
      footerHint.textContent = isEmpty
        ? 'Adicione itens do cardápio para montar sua sacola.'
        : 'Revise seus itens e avance para informar entrega e pagamento.';
    }
  }

  syncSubmitButtonAvailability();
  if (isDetails && !isEmpty) {
    syncPaymentUI();
    updateCheckoutSummary();
  }
}

function syncSubmitButtonAvailability() {
  const whatsappBtn = $('submit-whatsapp');
  const whatsappLabel = $('submit-whatsapp-label');
  if (!whatsappBtn) return;
  const status = resolveLiveStoreStatus();
  const isEmpty = count() === 0;
  whatsappBtn.disabled = isEmpty || state.submittingOrder || !status.isOpen || Boolean(state.orderSent);
  if (whatsappLabel) {
    if (state.submittingOrder) {
      whatsappLabel.textContent = 'Registrando e abrindo WhatsApp...';
    } else if (state.orderSent) {
      whatsappLabel.textContent = 'Pedido encaminhado';
    } else if (!status.isOpen) {
      whatsappLabel.textContent = 'Loja fechada no momento';
    } else {
      whatsappLabel.textContent = 'Abrir WhatsApp e enviar pedido';
    }
  }
}

function render({ focusCategory = false, revealActiveCategory = false } = {}) {
  renderStoreStatusUI();
  const availableCategories = categories();
  if (!availableCategories.includes(state.category)) state.category = 'Todos';

  const categoryElement = $('categories');
  const categoryHadFocus = Boolean(
    document.activeElement && categoryElement.contains?.(document.activeElement)
  );
  categoryElement.innerHTML = availableCategories
    .map((category) => {
      const isActive = category === state.category;
      const itemCount = categoryOptionCount(category);
      const icon = categoryIconFor(category);
      const label = categoryLabel(category);
      return `<button class="category ${isActive ? 'active' : ''}" type="button" data-category="${escapeHtml(category)}" aria-pressed="${isActive}"><span class="category-icon" aria-hidden="true">${icon}</span><span class="category-label">${escapeHtml(label)}</span><span class="category-count" aria-label="${itemCount} ${itemCount === 1 ? 'item' : 'itens'}">${itemCount}</span></button>`;
    })
    .join('');
  syncCategoryOverflow();
  categoryElement.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => selectCategory(button.dataset.category));
  });
  const activeCategoryButton = categoryElement.querySelector('.category.active');
  if (focusCategory || categoryHadFocus) activeCategoryButton?.focus?.({ preventScroll: true });
  if (revealActiveCategory) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    activeCategoryButton?.scrollIntoView?.({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }

  const items = visibleItems();
  const sections = menuSections();
  const totalAvailable = availableItems().length;
  const query = state.search.trim();
  const hasFilters = Boolean(query) || state.category !== 'Todos';
  $('categories')?.setAttribute('aria-busy', 'false');
  $('menu')?.setAttribute('aria-busy', 'false');
  $('menu-count').textContent = `${items.length} ${items.length === 1 ? 'item disponível' : 'itens disponíveis'}`;
  const statusElement = $('menu-status');
  statusElement.setAttribute('role', 'status');
  if (items.length) {
    statusElement.className = 'status status-hidden';
    statusElement.innerHTML = '';
  } else if (!totalAvailable) {
    statusElement.className = 'status state-card state-empty';
    statusElement.innerHTML = `
      <span class="state-icon">${stateIcons.emptySearch}</span>
      <span class="state-badge">Cardápio em atualização</span>
      <strong>Nenhum item disponível no momento</strong>
      <p>Estamos atualizando os produtos disponíveis. Tente atualizar em alguns instantes.</p>
      <button type="button" class="state-action" id="refresh-empty-menu">Atualizar cardápio</button>
    `;
    $('refresh-empty-menu')?.addEventListener('click', loadMenu);
  } else {
    const emptyTitle =
      query && state.category !== 'Todos'
        ? `Nenhum resultado para “${escapeHtml(query)}” em ${escapeHtml(categoryLabel(state.category))}`
        : query
          ? `Nenhum item encontrado para “${escapeHtml(query)}”`
          : 'Nenhum item disponível nesta categoria';
    const emptyHint =
      query && state.category !== 'Todos'
        ? 'Limpe os filtros para procurar em todas as seções do cardápio.'
        : query
          ? 'Confira a grafia ou experimente buscar por outro nome ou ingrediente.'
          : 'Volte para todas as categorias para ver o restante do cardápio.';
    statusElement.className = 'status state-card state-empty';
    statusElement.innerHTML = `
      <span class="state-icon">${stateIcons.emptySearch}</span>
      <strong>${emptyTitle}</strong>
      <p>${emptyHint}</p>
      ${hasFilters ? '<button type="button" class="state-action" id="reset-filters">Limpar busca e filtros</button>' : ''}
    `;
    $('reset-filters')?.addEventListener('click', () => {
      state.search = '';
      $('search').value = '';
      $('clear-search').hidden = true;
      selectCategory('Todos', { focusCategory: true });
    });
  }

  $('menu').innerHTML = sections
    .map((section) => {
      const slug = String(section.id).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const icon = categoryIconFor(section.id);
      return `
      <section class="menu-section ${section.isBundles ? 'bundle-menu-section' : ''}" id="section-${escapeHtml(slug)}" aria-labelledby="heading-${escapeHtml(slug)}">
        <header class="section-header">
          <div class="section-title-row">
            <div class="section-heading">
              <span class="section-icon" aria-hidden="true">${icon}</span>
              <h2 id="heading-${escapeHtml(slug)}">${escapeHtml(section.title)}</h2>
            </div>
            <span class="section-count">${section.items.length} ${section.items.length === 1 ? 'opção' : 'opções'}</span>
          </div>
          ${section.description ? `<p class="section-description">${escapeHtml(section.description)}</p>` : ''}
        </header>
        <div class="menu-grid ${section.isBundles || section.isSoloCombos ? 'bundle-menu-grid' : ''}">
          ${
            section.isSoloCombos
              ? section.items.map(renderSoloComboCard).join('')
              : section.isBundles
                ? section.items.map(renderBundleCard).join('')
                : section.items.map(renderCard).join('')
          }
        </div>
      </section>
    `;
    })
    .join('');

  $('menu').querySelectorAll('[data-open-solo-combo]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      openSoloComboDetails(trigger.dataset.openSoloCombo);
    });
  });

  $('menu').querySelectorAll('[data-open-bundle]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      openBundleDetails(trigger.dataset.openBundle);
    });
  });

  $('menu').querySelectorAll('[data-add]').forEach((button) => {
    button.addEventListener('click', () => {
      const targetItem = state.menu.items.find((item) => item.id === button.dataset.add);
      if (!targetItem) return;
      if (isQuickAddItem(targetItem)) {
        quickAddToCart(targetItem, button);
      } else {
        openItemDetails(targetItem);
      }
    });
  });

  $('menu').querySelectorAll('[data-card-add]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = state.menu.items.find((entry) => entry.id === button.dataset.cardAdd);
      if (item) quickAddToCart(item);
    });
  });
  $('menu').querySelectorAll('[data-card-quantity]').forEach((button) => {
    button.addEventListener('click', () => {
      changeQuantity(button.dataset.cardQuantity, Number(button.dataset.change) || 0);
    });
  });

  $('menu').querySelectorAll('[data-open-item]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      openItemDetails(state.menu.items.find((item) => item.id === trigger.dataset.openItem));
    });
  });

  const itemCount = count();
  const isEmpty = itemCount === 0;
  $('cart-count').textContent = `${itemCount} ${itemCount === 1 ? 'item' : 'itens'}`;
  $('cart-total').textContent = formattedTotalWithFeeHint();
  if ($('floating-cart-text')) {
    $('floating-cart-text').textContent =
      itemCount > 0 ? `Ver pedido (${itemCount})` : 'Ver pedido';
  }
  $('floating-total').textContent = money(total());
  $('open-cart').classList.toggle('visible', itemCount > 0);
  $('open-cart').setAttribute(
    'aria-label',
    `Ver pedido, ${itemCount} ${itemCount === 1 ? 'item' : 'itens'}, ${money(total())}`
  );

  $('cart-items').innerHTML =
    cartRows()
      .map((row) => {
        if (row.kind === 'bundle') {
          const rowKey = row.id;
          const isJustAdded = rowKey === state.lastUpdatedCartKey;
          const bPricing = bundleRowPricing(row);
          const firstImg = row.image || row.details?.burgers?.[0]?.image || '';
          return `
    <div class="cart-row ${isJustAdded ? 'just-added' : ''}">
      ${renderMediaThumb(firstImg, '', 'cart-item-image', 'Hambúrgueres')}
      <div class="cart-item-details">
        <strong>${escapeHtml(row.title)} <span class="cart-combo-pill">-${money(bPricing.totalUnitSavings)}</span></strong>
        <ul class="cart-bundle-lines" aria-label="Itens do combo">
          ${(row.details?.burgers || [])
            .map((b, idx) => {
              const exStr = b.extras?.length
                ? ` · ${b.extras.map((ex) => `+${ex.quantity}x ${ex.name}`).join(', ')}`
                : '';
              const noteStr = b.notes ? ` · Obs.: ${b.notes}` : '';
              return `<li><strong>${idx + 1}º: ${escapeHtml(b.name)}</strong> (${escapeHtml(b.meatPoint)})${escapeHtml(exStr)}${escapeHtml(noteStr)}</li>`;
            })
            .join('')}
          ${(row.details?.kits || [])
            .map((k, kIdx) => {
              const liveK = buildComboDetails(k.sideId, k.drinkId) || k;
              return `<li class="cart-bundle-kit-line">Kit ${kIdx + 1}: ${escapeHtml(liveK.sideName)} + ${escapeHtml(liveK.drinkName)} (+${money(liveK.price)})</li>`;
            })
            .join('')}
        </ul>
        <div class="quantity"><button type="button" data-minus="${escapeHtml(rowKey)}" aria-label="Diminuir ${escapeHtml(row.title)}">${uiIcons.minus}</button><span>${row.quantity}</span><button type="button" data-plus="${escapeHtml(rowKey)}" aria-label="Aumentar ${escapeHtml(row.title)}">${uiIcons.plus}</button><button class="edit-item" type="button" data-edit="${escapeHtml(rowKey)}" aria-label="Editar ${escapeHtml(row.title)}">${uiIcons.edit}<span>Editar</span></button></div>
      </div>
      <div class="cart-line-price"><small>${money(rowUnitPrice(row))} cada</small><strong class="cart-line-total">${money(rowTotal(row))}</strong></div>
    </div>
  `;
        }

        const rowKey = row.id || row.item.id;
        const isJustAdded = rowKey === state.lastUpdatedCartKey;
        return `
    <div class="cart-row ${isJustAdded ? 'just-added' : ''}">
      ${renderMediaThumb(row.item.image, '', 'cart-item-image', row.item.category)}
      <div class="cart-item-details">
        <strong>${escapeHtml(row.item.name)}${row.details?.combo ? ' <span class="cart-combo-pill">Combo</span>' : ''}</strong>
        <small class="cart-category">${escapeHtml(categoryLabel(row.item.category))}</small>
        ${row.details?.meatPoint ? `<small class="cart-spec">Carne: ${escapeHtml(row.details.meatPoint)}</small>` : ''}
        ${
          row.details?.combo
            ? `<small class="cart-spec cart-combo-spec">Combo: ${escapeHtml(row.details.combo.sideName)} + ${escapeHtml(row.details.combo.drinkName)} (+${money(rowComboUnitPrice(row))})</small>`
            : ''
        }
        ${row.details?.extras?.length ? `<ul class="cart-extras" aria-label="Adicionais">${row.details.extras.map((extra) => `<li>${extra.quantity}x ${escapeHtml(extra.name)}</li>`).join('')}</ul>` : ''}
        ${row.details?.notes ? `<small class="cart-spec cart-note">Obs.: ${escapeHtml(row.details.notes)}</small>` : ''}
        <div class="quantity"><button type="button" data-minus="${escapeHtml(rowKey)}" aria-label="Diminuir ${escapeHtml(row.item.name)}">${uiIcons.minus}</button><span>${row.quantity}</span><button type="button" data-plus="${escapeHtml(rowKey)}" aria-label="Aumentar ${escapeHtml(row.item.name)}">${uiIcons.plus}</button><button class="edit-item" type="button" data-edit="${escapeHtml(rowKey)}" aria-label="Editar ${escapeHtml(row.item.name)}">${uiIcons.edit}<span>Editar</span></button></div>
      </div>
      <div class="cart-line-price"><small>${money(rowUnitPrice(row))} cada</small><strong class="cart-line-total">${money(rowTotal(row))}</strong></div>
    </div>
  `;
      })
      .join('') ||
    `<div class="cart-empty"><span class="cart-empty-icon">${stateIcons.emptyCart}</span><strong>Sua sacola está vazia</strong><p>Escolha seus itens no cardápio, adicione sem pressa e volte aqui para finalizar.</p><button type="button" class="cart-empty-action" id="cart-empty-close">Explorar cardápio</button></div>`;

  state.lastUpdatedCartKey = null;
  $('cart-empty-close')?.addEventListener('click', () => {
    $('close-cart').click();
    $('search')?.focus();
  });

  if ($('cart-step-meta')) {
    $('cart-step-meta').hidden = isEmpty;
    if (!isEmpty && $('cart-fee-preview')) {
      const feeText =
        currentOrderType() === 'delivery'
          ? `Entrega: <strong>${deliveryFeeSummaryText({ html: false })}</strong>`
          : 'Recebimento: <strong>Retirada no balcão</strong>';
      $('cart-fee-preview').innerHTML = `Subtotal: <strong>${money(subtotal())}</strong> · ${feeText}`;
    }
  }

  if (isEmpty) {
    state.orderSent = null;
    state.checkoutStep = 'cart';
  }
  renderOrderSentBanner();
  setCheckoutStep(state.checkoutStep);

  $('cart-items')
    .querySelectorAll('[data-minus]')
    .forEach((button) =>
      button.addEventListener('click', () => changeQuantity(button.dataset.minus, -1))
    );
  $('cart-items')
    .querySelectorAll('[data-plus]')
    .forEach((button) =>
      button.addEventListener('click', () => changeQuantity(button.dataset.plus, 1))
    );
  $('cart-items')
    .querySelectorAll('[data-edit]')
    .forEach((button) =>
      button.addEventListener('click', () => {
        const row = state.cart[button.dataset.edit];
        if (!row) return;
        if (row.kind === 'bundle') {
          openBundleDetails(row.tierId, row, button.dataset.edit);
        } else {
          openItemDetails(row.item, row, button.dataset.edit);
        }
      })
    );
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character]
  );
}

function setCartOpen(isOpen) {
  const panel = $('cart-panel');
  const wasOpen = panel.classList.contains('open');
  panel.classList.toggle('open', isOpen);
  panel.setAttribute('aria-hidden', String(!isOpen));
  panel.inert = !isOpen;
  $('cart-backdrop').classList.toggle('visible', isOpen);
  $('open-cart').setAttribute('aria-expanded', String(isOpen));
  syncBodyOverlayLock();
  if (isOpen && !wasOpen) {
    focusDialogWhenVisible(panel, '#close-cart', 'open');
  } else if (!isOpen && wasOpen) {
    if (count() > 0) $('open-cart')?.focus?.({ preventScroll: true });
    else $('search')?.focus?.({ preventScroll: true });
  }
}

function currentOrderType() {
  const checked = $('checkout-form')?.querySelector('[name="type"]:checked');
  return checked?.value || $('checkout-form')?.querySelector('[name="type"]')?.value || 'delivery';
}

function setFieldError(inputId, errorId, message) {
  const input = $(inputId);
  const error = $(errorId);
  if (!input || !error) return;
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    error.textContent = message;
    error.hidden = false;
  } else {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
    error.hidden = true;
  }
  refreshCheckoutErrorSummary();
}

const checkoutErrorFields = [
  { inputId: 'checkout-name', errorId: 'error-name', label: 'Seu nome' },
  { inputId: 'checkout-phone', errorId: 'error-phone', label: 'Celular / WhatsApp' },
  { inputId: 'checkout-street', errorId: 'error-street', label: 'Rua e número' },
  { inputId: 'checkout-neighborhood', errorId: 'error-neighborhood', label: 'Bairro' },
  { inputId: 'checkout-change-for', errorId: 'error-change', label: 'Troco para quanto?' },
];

function refreshCheckoutErrorSummary() {
  const summary = $('checkout-error-summary');
  const list = $('checkout-error-list');
  if (!summary || !list) return;

  list.replaceChildren();
  checkoutErrorFields.forEach(({ inputId, errorId, label }) => {
    const input = $(inputId);
    const error = $(errorId);
    if (!input || !error || input.getAttribute('aria-invalid') !== 'true') return;

    const message = error.textContent.trim();
    if (!message) return;

    const item = document.createElement('li');
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'checkout-error-link';
    link.textContent = `${label}: ${message}`;
    link.addEventListener('click', () => {
      input.focus?.();
      input.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'center' });
    });
    item.appendChild(link);
    list.appendChild(item);
  });

  summary.hidden = list.children.length === 0;
}

function parseDecimalBRL(raw) {
  const cleaned = String(raw || '')
    .replace(/[^\d.,-]/g, '')
    .trim();
  if (!cleaned) return NaN;
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(',', '.');
  const val = parseFloat(normalized);
  return Number.isFinite(val) ? Math.round(val * 100) / 100 : NaN;
}

function renderCashPresets() {
  const container = $('cash-presets');
  if (!container) return;
  const orderTotal = total();
  if (orderTotal <= 0) {
    container.innerHTML = '';
    return;
  }
  const candidates = [];
  const nextTen = Math.ceil(orderTotal / 10) * 10;
  if (nextTen > orderTotal) candidates.push(nextTen);
  for (const bill of [50, 100, 200]) {
    if (bill >= orderTotal && !candidates.includes(bill)) {
      candidates.push(bill);
    }
  }
  container.innerHTML = candidates
    .slice(0, 4)
    .map(
      (val) =>
        `<button type="button" class="cash-preset-btn" data-cash-preset="${val}">${money(val)}</button>`
    )
    .join('');

  container.querySelectorAll('[data-cash-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.cashPreset);
      if ($('checkout-no-change')) $('checkout-no-change').checked = false;
      if ($('checkout-change-for')) {
        $('checkout-change-for').disabled = false;
        $('checkout-change-for').value = val.toFixed(2).replace('.', ',');
      }
      setFieldError('checkout-change-for', 'error-change', '');
      updateCashChangeFeedback();
      updateCheckoutSummary();
    });
  });
}

function updateCashChangeFeedback() {
  const hint = $('change-calc-hint');
  const input = $('checkout-change-for');
  const noChange = $('checkout-no-change')?.checked;
  if (!hint || !input) return;

  if (noChange) {
    input.disabled = true;
    input.value = '';
    setFieldError('checkout-change-for', 'error-change', '');
    hint.hidden = false;
    hint.textContent = 'Valor exato combinado — não é necessário levar troco.';
    return;
  }

  input.disabled = false;
  const raw = input.value.trim();
  if (!raw) {
    hint.hidden = true;
    hint.textContent = '';
    return;
  }

  const parsed = parseDecimalBRL(raw);
  const orderTotal = total();
  if (!Number.isFinite(parsed) || parsed < orderTotal - 0.009) {
    hint.hidden = true;
    hint.textContent = '';
    return;
  }

  setFieldError('checkout-change-for', 'error-change', '');
  const diff = Math.max(0, Math.round((parsed - orderTotal) * 100) / 100);
  hint.hidden = false;
  hint.textContent =
    diff > 0.009
      ? `Troco estimado: ${money(diff)}`
      : 'Valor igual ao total — sem troco.';
}

function resolveChangeForSummaryAndApi() {
  const payment = $('checkout-payment')?.value || 'PIX';
  if (payment !== 'Dinheiro' || !ENABLE_CASH_CHANGE_PROMPT) {
    return { valid: true, summary: '', apiValue: undefined };
  }

  const noChange = Boolean($('checkout-no-change')?.checked);
  if (noChange) {
    return {
      valid: true,
      summary: 'Sem troco (valor exato)',
      apiValue: 'Sem troco',
    };
  }

  const raw = String($('checkout-change-for')?.value || '').trim();
  if (!raw) {
    return { valid: false, summary: '', apiValue: undefined, reason: 'missing' };
  }
  const parsed = parseDecimalBRL(raw);
  const orderTotal = total();
  if (!Number.isFinite(parsed) || parsed < orderTotal - 0.009) {
    return { valid: false, summary: '', apiValue: undefined, reason: 'below_total' };
  }
  const diff = Math.max(0, Math.round((parsed - orderTotal) * 100) / 100);
  const summary =
    diff > 0.009
      ? `${money(parsed)} (troco: ${money(diff)})`
      : `${money(parsed)} (valor exato)`;
  return {
    valid: true,
    summary,
    apiValue: parsed.toFixed(2).replace('.', ','),
  };
}

function syncPaymentUI() {
  const payment = $('checkout-payment')?.value || 'PIX';
  const pixBox = $('pix-payment-box');
  const pixKeyWrap = $('pix-key-wrap');
  const pixKeyValue = $('pix-key-value');
  const cashBox = $('cash-payment-box');

  const isPix = payment === 'PIX';
  const isCash = payment === 'Dinheiro';

  if (pixBox) pixBox.hidden = !isPix;
  const pixInstruction = $('pix-payment-instruction');
  if (pixInstruction) {
    const hasKey = Boolean(String(state.menu?.pixKey || '').trim());
    const feeNeedsConfirmation =
      currentOrderType() === 'delivery' && deliveryFeeMode() === 'to_combine';
    pixInstruction.textContent =
      hasKey && !feeNeedsConfirmation
        ? 'Envie o pedido pelo WhatsApp e encaminhe o comprovante após confirmar os dados com a loja.'
        : 'Aguarde a loja confirmar o valor final e a chave PIX nesta conversa. Não envie comprovante antes dessa confirmação.';
  }
  if (isPix && pixKeyWrap && pixKeyValue) {
    const key = String(state.menu?.pixKey || '').trim();
    pixKeyWrap.hidden = !key;
    pixKeyValue.textContent = key;
  }

  const showCashChangeBox = isCash && ENABLE_CASH_CHANGE_PROMPT;
  if (cashBox) {
    cashBox.hidden = !showCashChangeBox;
    if (showCashChangeBox) {
      renderCashPresets();
      updateCashChangeFeedback();
    } else {
      setFieldError('checkout-change-for', 'error-change', '');
    }
  }
  updateCheckoutSummary();
}

function syncPaymentOptionsForOrderType() {
  const select = $('checkout-payment');
  if (!select) return;
  const isDelivery = currentOrderType() === 'delivery';
  const cardOption = $('card-payment-option');
  if (cardOption) {
    const wasSelected = cardOption.selected;
    const label = isDelivery ? 'Cartão na entrega' : 'Cartão na retirada';
    cardOption.value = label;
    cardOption.textContent = label;
    if (wasSelected) select.value = label;
  }

  const allowCash = !isDelivery || ALLOW_CASH_ON_DELIVERY;
  const existingCashOption = select.querySelector('option[value="Dinheiro"]');
  if (allowCash) {
    if (!existingCashOption) {
      const cashOpt = document.createElement('option');
      cashOpt.value = 'Dinheiro';
      cashOpt.id = 'cash-payment-option';
      cashOpt.textContent = 'Dinheiro';
      select.appendChild(cashOpt);
    }
  } else if (existingCashOption) {
    const wasCash = select.value === 'Dinheiro';
    existingCashOption.remove();
    if (wasCash) select.value = 'PIX';
  }
}

function syncOrderTypeUI() {
  const isDelivery = currentOrderType() === 'delivery';
  const addressWrap = $('delivery-address-field');
  const streetInput = $('checkout-street');
  const neighborhoodInput = $('checkout-neighborhood');
  const phoneInput = $('checkout-phone');
  const phoneReqBadge = $('phone-req-badge');
  const phoneOptBadge = $('phone-opt-badge');
  const pickupHint = $('pickup-hint');

  if (addressWrap) addressWrap.hidden = !isDelivery;
  if (streetInput) streetInput.required = isDelivery;
  if (neighborhoodInput) neighborhoodInput.required = isDelivery;
  if (phoneInput) phoneInput.required = isDelivery;
  if (phoneReqBadge) phoneReqBadge.hidden = !isDelivery;
  if (phoneOptBadge) phoneOptBadge.hidden = isDelivery;

  if (!isDelivery) {
    setFieldError('checkout-street', 'error-street', '');
    setFieldError('checkout-neighborhood', 'error-neighborhood', '');
    setFieldError('checkout-phone', 'error-phone', '');
  }

  if (pickupHint) {
    pickupHint.hidden = isDelivery;
    const storeAddr = state.menu?.storeAddress;
    pickupHint.textContent = storeAddr
      ? `Retirada no balcão: ${storeAddr}`
      : 'O endereço de retirada será confirmado pela loja no WhatsApp antes de concluir o pedido.';
  }

  const notesInput = $('checkout-notes');
  if (notesInput) {
    notesInput.placeholder = isDelivery
      ? 'Ex.: interfone quebrado, tocar campainha...'
      : 'Ex.: passo para retirar em 20 min, guardanapo extra...';
  }

  syncPaymentOptionsForOrderType();

  $('checkout-form')
    ?.querySelectorAll('.type-choice')
    .forEach((choice) => {
      const radio = choice.querySelector('input');
      if (radio) choice.classList.toggle('selected', radio.checked);
    });

  if ($('cart-total')) $('cart-total').textContent = formattedTotalWithFeeHint();
  if ($('floating-total')) $('floating-total').textContent = money(total());
  syncPaymentUI();
}

function composeStructuredAddress() {
  const street = $('checkout-street')?.value?.trim() || '';
  const neighborhood = $('checkout-neighborhood')?.value?.trim() || '';
  const complement = $('checkout-complement')?.value?.trim() || '';
  const base = [street, complement].filter(Boolean).join(', ');
  if (base && neighborhood) return `${base} — ${neighborhood}`;
  return base || neighborhood;
}

// Tipos de via: não contam como nome da rua ("Rua 15" não tem número de imóvel).
const STREET_TYPE_RE =
  /^(?:rua|r\.?|avenida|av\.?|travessa|tv\.?|trav\.?|alameda|al\.?|estrada|estr?\.?|rodovia|rod\.?|praça|pça\.?|pc\.?|largo|lgo\.?|via|viela|beco|vila|servidão|passagem|quadra|qd\.?)$/i;

function hasStreetNumber(value) {
  const street = String(value || '').trim();
  if (
    /,\s*(?:(?:n(?:[ºo.]?)\s*)?\d+[a-z]?(?:\/\d+)?|s\/n|sem número)\s*$/i.test(street) ||
    /\s+n(?:[ºo.]?)\s*\d+[a-z]?(?:\/\d+)?\s*$/i.test(street) ||
    /\s+(?:s\/n|sem número)\s*$/i.test(street)
  ) {
    return true;
  }

  // Número no fim separado só por espaço ("Rua Novis Machado 350"): aceita
  // quando há um nome de rua com letras antes dele, além do tipo da via.
  const bare = street.match(/^(.*\S)\s+\d+[a-z]?(?:\/\d+)?$/i);
  if (!bare) return false;
  return bare[1]
    .split(/\s+/)
    .some((word) => !STREET_TYPE_RE.test(word) && /\p{L}/u.test(word));
}

function updateCheckoutSummary() {
  const summary = $('checkout-summary');
  if (!summary) return;
  if (!count()) {
    summary.innerHTML = '';
    return;
  }
  const isDelivery = currentOrderType() === 'delivery';
  const typeLabel = isDelivery ? 'Entrega' : 'Retirada no balcão';
  const fullAddress = composeStructuredAddress();
  const payment = $('checkout-payment')?.value || 'PIX';
  const changeInfo = resolveChangeForSummaryAndApi();
  const itemCount = count();

  const destinationLine = isDelivery
    ? fullAddress
      ? escapeHtml(fullAddress)
      : '<span class="summary-pending">Informe rua, número e bairro acima</span>'
    : escapeHtml(state.menu?.storeAddress || 'Endereço confirmado pelo WhatsApp');

  const feeRow = isDelivery
    ? `<div><dt>Taxa de entrega</dt><dd>${deliveryFeeSummaryText({ html: true })}</dd></div>`
    : '';

  const paymentDisplay =
    payment === 'Dinheiro' && changeInfo.summary
      ? `Dinheiro · ${escapeHtml(changeInfo.summary)}`
      : escapeHtml(payment);

  summary.innerHTML = `
    <strong class="summary-heading">Resumo antes de enviar</strong>
    <dl class="summary-list">
      <div><dt>Itens (${itemCount})</dt><dd>${money(subtotal())}</dd></div>
      <div><dt>Recebimento</dt><dd>${escapeHtml(typeLabel)}</dd></div>
      <div><dt>${isDelivery ? 'Endereço' : 'Local'}</dt><dd>${destinationLine}</dd></div>
      ${feeRow}
      <div><dt>Pagamento</dt><dd>${paymentDisplay}</dd></div>
      <div class="summary-total-row"><dt>Total</dt><dd>${escapeHtml(formattedTotalWithFeeHint())}</dd></div>
    </dl>
  `;
}

function validateCheckoutForm() {
  let firstInvalid = null;

  const nameInput = $('checkout-name');
  const nameValue = String(nameInput?.value || '').trim();
  if (!nameValue) {
    setFieldError('checkout-name', 'error-name', 'Informe seu nome para identificar o pedido.');
    firstInvalid ||= nameInput;
  } else {
    setFieldError('checkout-name', 'error-name', '');
  }

  const isDelivery = currentOrderType() === 'delivery';
  const phoneInput = $('checkout-phone');
  const phoneVal = String(phoneInput?.value || '').trim();
  if (isDelivery && !isValidBrazilPhone(phoneVal)) {
    setFieldError(
      'checkout-phone',
      'error-phone',
      'Informe um celular válido com DDD no formato (DD) 9XXXX-XXXX.'
    );
    firstInvalid ||= phoneInput;
  } else if (!isDelivery && phoneVal && !isValidBrazilPhone(phoneVal)) {
    setFieldError(
      'checkout-phone',
      'error-phone',
      'Confira o telefone com DDD ou deixe em branco na retirada.'
    );
    firstInvalid ||= phoneInput;
  } else {
    setFieldError('checkout-phone', 'error-phone', '');
  }

  if (isDelivery) {
    const streetInput = $('checkout-street');
    const neighborhoodInput = $('checkout-neighborhood');
    const streetValue = String(streetInput?.value || '').trim();
    if (!streetValue) {
      setFieldError('checkout-street', 'error-street', 'Informe a rua e o número da entrega.');
      firstInvalid ||= streetInput;
    } else if (!hasStreetNumber(streetValue)) {
      setFieldError(
        'checkout-street',
        'error-street',
        'Informe também o número do imóvel (ou “s/n” se não houver numeração).'
      );
      firstInvalid ||= streetInput;
    } else {
      setFieldError('checkout-street', 'error-street', '');
    }
    if (!String(neighborhoodInput?.value || '').trim()) {
      setFieldError('checkout-neighborhood', 'error-neighborhood', 'Informe o bairro para entrega.');
      firstInvalid ||= neighborhoodInput;
    } else {
      setFieldError('checkout-neighborhood', 'error-neighborhood', '');
    }
  } else {
    setFieldError('checkout-street', 'error-street', '');
    setFieldError('checkout-neighborhood', 'error-neighborhood', '');
  }

  const changeInfo = resolveChangeForSummaryAndApi();
  if (!changeInfo.valid) {
    const changeInput = $('checkout-change-for');
    const msg =
      changeInfo.reason === 'below_total'
        ? `Informe um valor igual ou maior que ${money(total())} ou marque “Não preciso de troco”.`
        : 'Informe para quanto precisa de troco ou marque “Não preciso de troco”.';
    setFieldError('checkout-change-for', 'error-change', msg);
    firstInvalid ||= changeInput;
  } else {
    setFieldError('checkout-change-for', 'error-change', '');
  }

  if (firstInvalid) {
    refreshCheckoutErrorSummary();
    const summary = $('checkout-error-summary');
    summary?.focus?.();
    summary?.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'center' });
    return false;
  }
  return true;
}

function formatWhatsAppItem(row) {
  if (row.kind === 'bundle') {
    const bPricing = bundleRowPricing(row);
    const discNote = bPricing.tierDiscount > 0 ? ` (-${money(bPricing.tierDiscount)})` : '';
    const lines = [`• ${row.quantity}x ${row.title}${discNote} — ${money(rowTotal(row))}`];
    (row.details?.burgers || []).forEach((b, idx) => {
      const parts = [`${b.name} (${b.meatPoint})`];
      if (b.extras?.length) {
        parts.push(`Adicionais: ${b.extras.map((ex) => `${ex.quantity}x ${ex.name}`).join(', ')}`);
      }
      if (b.notes?.trim()) {
        parts.push(`Obs.: ${b.notes.trim()}`);
      }
      lines.push(`  ${idx + 1}º: ${parts.join(' | ')}`);
    });
    (row.details?.kits || []).forEach((k, kIdx) => {
      const liveK = buildComboDetails(k.sideId, k.drinkId) || k;
      lines.push(
        `  Kit ${kIdx + 1}: ${liveK.sideName} + ${liveK.drinkName} (+${money(liveK.price)})`
      );
    });
    return lines.join('\n');
  }

  const combo = row.details?.combo
    ? buildComboDetails(row.details.combo.sideId, row.details.combo.drinkId) || row.details.combo
    : null;
  const titleSuffix = combo ? ' (Combo)' : '';
  const itemLines = [`• ${row.quantity}x ${row.item.name}${titleSuffix} — ${money(rowTotal(row))}`];
  if (row.details?.meatPoint) itemLines.push(`  Ponto: ${row.details.meatPoint}`);
  if (combo) {
    itemLines.push(`  Combo: ${combo.sideName} + ${combo.drinkName} (+${money(rowComboUnitPrice(row))})`);
  }
  if (row.details?.extras?.length) {
    itemLines.push(
      `  Adicionais: ${row.details.extras.map((extra) => `${extra.quantity}x ${extra.name}`).join(', ')}`
    );
  }
  if (row.details?.notes?.trim()) itemLines.push(`  Obs.: ${row.details.notes.trim()}`);
  return itemLines.join('\n');
}

function renderOrderSentBanner() {
  const banner = $('order-sent-banner');
  if (!banner) return;
  if (!state.orderSent || !count()) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }
  banner.hidden = false;
  const orderRefText = state.orderSent.orderRef ? ` (${escapeHtml(state.orderSent.orderRef)})` : '';
  banner.innerHTML = `
    <div class="order-sent-header">
      <span class="order-sent-icon">${stateIcons.success}</span>
      <div>
        <span class="state-badge state-badge-success">Pedido encaminhado${orderRefText}</span>
        <strong>Confirme o envio no WhatsApp</strong>
      </div>
    </div>
    <p>Abrimos a conversa com ${state.orderSent.count} ${state.orderSent.count === 1 ? 'item' : 'itens'} (${escapeHtml(state.orderSent.total)}). Envie a mensagem aberta no WhatsApp para a loja confirmar seu pedido.</p>
    <div class="order-sent-actions">
      <a class="order-sent-link" href="${escapeHtml(state.orderSent.url)}" target="_blank" rel="noopener">Abrir WhatsApp novamente</a>
      <button type="button" class="order-sent-reset" id="start-new-order">Iniciar novo pedido</button>
    </div>
  `;
  $('start-new-order')?.addEventListener('click', () => {
    state.cart = {};
    state.orderSent = null;
    state.checkoutStep = 'cart';
    rotateClientOrderId();
    persistCartToStorage();
    if ($('checkout-notes')) $('checkout-notes').value = '';
    if ($('checkout-change-for')) $('checkout-change-for').value = '';
    if ($('checkout-no-change')) $('checkout-no-change').checked = false;
    render();
    setCartOpen(false);
  });
}

function renderWhatsAppLoadingSplash(targetWindow, restaurantName) {
  if (!targetWindow || targetWindow.closed) return;
  try {
    const safeTitle = escapeHtml(restaurantName || 'Péricles Burger');
    targetWindow.document.open();
    targetWindow.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Abrindo WhatsApp — ${safeTitle}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #fffaf3; color: #211a12; font: 16px/1.5 system-ui, sans-serif; padding: 24px; text-align: center; }
    .box { max-width: 360px; padding: 28px 24px; border-radius: 20px; background: #fff; border: 1px solid #eadfd1; box-shadow: 0 12px 30px rgba(33,26,18,.08); }
    .spin { width: 32px; height: 32px; margin: 0 auto 14px; border: 3px solid #eadfd1; border-top-color: #176b3a; border-radius: 50%; animation: s .75s linear infinite; }
    @keyframes s { to { transform: rotate(360deg); } }
    strong { display: block; font-size: 1.1rem; margin-bottom: 6px; }
    p { margin: 0; color: #655b52; font-size: .92rem; }
  </style>
</head>
<body>
  <div class="box" role="status" aria-live="polite">
    <div class="spin" aria-hidden="true"></div>
    <strong>Abrindo o WhatsApp...</strong>
    <p>Estamos registrando o seu pedido em ${safeTitle}. Só um instante!</p>
  </div>
</body>
</html>`);
    targetWindow.document.close();
  } catch {
    // Cross-origin or browser security fallback
  }
}

async function registerPublicPreOrder({
  name,
  phone,
  isPickup,
  street,
  neighborhood,
  complement,
  payment,
  changeFor,
  notes,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const itemsPayload = cartRows().map((row) => {
      if (row.kind === 'bundle') {
        return {
          bundle_tier: row.tierId,
          qty: row.quantity,
          burgers: (row.details?.burgers || []).map((b) => ({
            item: b.itemId,
            meat_point: b.meatPoint || '',
            notes: b.notes || '',
            addons: (b.extras || []).map((ex) => ({
              id: ex.id,
              qty: ex.quantity,
            })),
          })),
          kits: (row.details?.kits || []).map((k) => ({
            side: k.sideId,
            drink: k.drinkId,
          })),
        };
      }
      return {
        item: row.item.item || row.item.id,
        qty: row.quantity,
        meat_point: row.details?.meatPoint || '',
        notes: row.details?.notes || '',
        addons: (row.details?.extras || []).map((extra) => ({
          id: extra.id,
          qty: extra.quantity,
        })),
        ...(row.details?.combo
          ? {
              combo: {
                side: row.details.combo.sideId,
                drink: row.details.combo.drinkId,
              },
            }
          : {}),
      };
    });

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (window.csrf_token) {
      headers['X-Frappe-CSRF-Token'] = window.csrf_token;
    }

    const res = await fetch('/api/method/ury.ury_pos.api.create_public_order', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      signal: controller.signal,
      body: JSON.stringify({
        items: itemsPayload,
        customer_name: name,
        customer_phone: phone || undefined,
        delivery_type: isPickup ? 'Retirada' : 'Delivery',
        address: isPickup ? undefined : street,
        neighborhood: isPickup ? undefined : neighborhood,
        complement: isPickup ? undefined : complement || undefined,
        payment_method: payment,
        change_for: payment === 'Dinheiro' && ENABLE_CASH_CHANGE_PROMPT ? changeFor : undefined,
        order_notes: notes || undefined,
        client_order_id: getOrCreateClientOrderId(),
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.message || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function sendWhatsApp(event) {
  event.preventDefault();
  if (!count() || state.submittingOrder) return;
  const alertBox = $('checkout-alert');
  if (alertBox) {
    alertBox.hidden = true;
    alertBox.innerHTML = '';
  }

  const liveStatus = resolveLiveStoreStatus();
  if (!liveStatus.isOpen) {
    if (alertBox) {
      alertBox.innerHTML = `${stateIcons.error}<div><strong>Loja fechada no momento</strong><span>${liveStatus.hoursLabel ? `Nosso atendimento funciona ${escapeHtml(liveStatus.hoursLabel)}.` : 'Não estamos recebendo pedidos agora.'} Sua sacola continua salva para você enviar assim que abrirmos!</span></div>`;
      alertBox.hidden = false;
      alertBox.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'nearest' });
    }
    return;
  }

  if (!validateCheckoutForm()) return;

  const phone = String(state.menu?.whatsappPhone || '').replace(/\D/g, '');
  if (!phone) {
    if (alertBox) {
      alertBox.innerHTML = `${stateIcons.error}<div><strong>WhatsApp da loja pendente de configuração</strong><span>Cadastre o número oficial de WhatsApp em Dados da Loja no painel /ury para liberar o envio.</span></div>`;
      alertBox.hidden = false;
      alertBox.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'nearest' });
    } else {
      window.alert('O WhatsApp oficial da loja ainda não foi configurado.');
    }
    return;
  }

  persistCustomerProfile();

  const form = new FormData(event.currentTarget);
  const isPickup = form.get('type') === 'pickup';
  const type = isPickup ? 'Retirada no balcão' : 'Entrega';
  const name = String(form.get('name') || '').trim();
  const phoneField = String(form.get('phone') || '').trim();
  const street = String(form.get('street') || '').trim();
  const neighborhood = String(form.get('neighborhood') || '').trim();
  const complement = String(form.get('complement') || '').trim();
  const fullAddress = composeStructuredAddress();
  const payment = String(form.get('payment') || 'PIX').trim();
  const notes = String(form.get('notes') || '').trim();
  const changeInfo = resolveChangeForSummaryAndApi();

  // Open target window synchronously during the user click gesture and paint friendly splash
  const waWindow = window.open('', '_blank');
  renderWhatsAppLoadingSplash(waWindow, state.menu?.restaurantName);

  state.submittingOrder = true;
  syncSubmitButtonAvailability();

  let preOrder = null;
  try {
    preOrder = await registerPublicPreOrder({
      name,
      phone: phoneField,
      isPickup,
      street,
      neighborhood,
      complement,
      payment,
      changeFor: changeInfo.apiValue,
      notes,
    });
  } finally {
    state.submittingOrder = false;
    syncSubmitButtonAvailability();
  }

  const fee = deliveryFee();
  const feeMode = deliveryFeeMode();
  const orderRef = preOrder?.invoice || '';
  const lines = [
    `🍔 *NOVO PEDIDO — ${(state.menu.restaurantName || 'PÉRICLES BURGER').toUpperCase()}*`,
  ];
  if (orderRef) {
    lines.push(`*Pré-pedido:* ${orderRef}${preOrder?.updated ? ' (atualizado)' : ''}`);
  }
  lines.push(`*Cliente:* ${name}`, `*Tipo:* ${type}`);
  if (phoneField) lines.push(`*Telefone:* ${phoneField}`);
  if (!isPickup && fullAddress) lines.push(`*Endereço:* ${fullAddress}`);
  lines.push('', '*ITENS:*', ...cartRows().map(formatWhatsAppItem), '');

  if (!isPickup) {
    lines.push(`*Subtotal:* ${money(subtotal())}`);
    if (feeMode === 'fixed' && fee > 0) {
      lines.push(`*Taxa de entrega:* ${money(fee)}`);
    } else if (feeMode === 'free') {
      lines.push('*Taxa de entrega:* Entrega grátis');
    } else {
      lines.push('*Taxa de entrega:* A combinar conforme bairro');
    }
  }

  lines.push(`*TOTAL:* ${formattedTotalWithFeeHint()}`, `*Pagamento:* ${payment}`);
  if (payment === 'Dinheiro' && changeInfo.summary) {
    lines.push(`*Troco:* ${changeInfo.summary}`);
  } else if (payment === 'PIX') {
    const pixNeedsConfirmation =
      !String(state.menu?.pixKey || '').trim() ||
      (!isPickup && feeMode === 'to_combine');
    lines.push(
      pixNeedsConfirmation
        ? '*PIX:* Aguardo a confirmação do valor final e da chave PIX pela loja antes de enviar o comprovante.'
        : '*PIX:* Enviarei o comprovante nesta conversa após confirmar os dados com a loja.'
    );
  }
  if (notes) lines.push(`*Observações:* ${notes}`);

  const destination = `https://wa.me/${phone.startsWith('55') ? phone : `55${phone}`}`;
  const whatsappUrl = `${destination}?text=${encodeURIComponent(lines.join('\n'))}`;

  if (waWindow && !waWindow.closed) {
    try {
      waWindow.opener = null;
    } catch {
      /* ignore */
    }
    waWindow.location.replace(whatsappUrl);
  } else {
    window.location.assign(whatsappUrl);
  }

  state.orderSent = {
    url: whatsappUrl,
    total: formattedTotalWithFeeHint(),
    count: count(),
    type,
    orderRef,
  };
  syncSubmitButtonAvailability();
  renderOrderSentBanner();
  $('order-sent-banner')?.scrollIntoView?.({
    behavior: preferredScrollBehavior(),
    block: 'nearest',
  });
}

$('search').addEventListener('input', (event) => {
  state.search = event.target.value;
  state.category = 'Todos';
  $('clear-search').hidden = !state.search;
  render();
});

$('clear-search')?.addEventListener('click', () => {
  state.search = '';
  $('search').value = '';
  $('clear-search').hidden = true;
  state.category = 'Todos';
  render();
  $('search').focus();
});

$('categories')?.addEventListener('scroll', syncCategoryOverflow, { passive: true });
window.addEventListener('resize', syncCategoryOverflow);

document.addEventListener(
  'error',
  (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.classList.contains('media-image')) return;
    const fallback = document.createElement('div');
    fallback.className = `${[...image.classList].filter((name) => name !== 'media-image').join(' ')} media-placeholder`;
    if (image.alt) {
      fallback.setAttribute('role', 'img');
      fallback.setAttribute('aria-label', image.alt);
    } else {
      fallback.setAttribute('aria-hidden', 'true');
    }
    fallback.innerHTML = categoryIconFor(image.dataset.mediaCategory || '');
    image.replaceWith(fallback);
  },
  true
);

$('categories').addEventListener('keydown', (event) => {
  const buttons = [...$('categories').querySelectorAll('button')];
  if (!buttons.length) return;
  const currentIndex = buttons.indexOf(document.activeElement);
  if (currentIndex === -1) return;
  let nextIndex = -1;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % buttons.length;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = buttons.length - 1;
  }
  if (nextIndex !== -1) {
    event.preventDefault();
    buttons[nextIndex].focus();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    buttons[nextIndex].scrollIntoView?.({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }
});

$('continue-to-checkout')?.addEventListener('click', () => {
  if (!count()) return;
  setCheckoutStep('details');
  $('cart-scroll')?.scrollTo?.({ top: 0, behavior: preferredScrollBehavior() });
  const firstEmpty = !$('checkout-name')?.value?.trim()
    ? $('checkout-name')
    : currentOrderType() === 'delivery' && !$('checkout-street')?.value?.trim()
      ? $('checkout-street')
      : $('checkout-payment');
  firstEmpty?.focus?.({ preventScroll: true });
});

$('back-to-cart-btn')?.addEventListener('click', () => {
  setCheckoutStep('cart');
  $('cart-scroll')?.scrollTo?.({ top: 0, behavior: preferredScrollBehavior() });
});

$('step-btn-cart')?.addEventListener('click', () => {
  setCheckoutStep('cart');
});

$('step-btn-details')?.addEventListener('click', () => {
  if (count() > 0) setCheckoutStep('details');
});

$('clear-cart-btn')?.addEventListener('click', clearEntireCart);
$('clear-saved-customer')?.addEventListener('click', clearSavedCustomerProfile);

$('checkout-form').querySelectorAll('[name="type"]').forEach((input) => {
  input.addEventListener('change', () => {
    syncOrderTypeUI();
    persistCustomerProfile();
  });
});

$('checkout-name')?.addEventListener('input', () => {
  if ($('checkout-name').value.trim()) setFieldError('checkout-name', 'error-name', '');
  persistCustomerProfile();
});

$('checkout-phone')?.addEventListener('input', (event) => {
  const formatted = formatBrazilPhoneMask(event.target.value);
  event.target.value = formatted;
  if (isValidBrazilPhone(formatted)) setFieldError('checkout-phone', 'error-phone', '');
  persistCustomerProfile();
});

$('checkout-street')?.addEventListener('input', () => {
  const streetValue = $('checkout-street').value.trim();
  if (!streetValue || hasStreetNumber(streetValue)) {
    setFieldError('checkout-street', 'error-street', '');
  }
  updateCheckoutSummary();
  persistCustomerProfile();
});

$('checkout-neighborhood')?.addEventListener('input', () => {
  if ($('checkout-neighborhood').value.trim()) {
    setFieldError('checkout-neighborhood', 'error-neighborhood', '');
  }
  updateCheckoutSummary();
  persistCustomerProfile();
});

$('checkout-complement')?.addEventListener('input', () => {
  updateCheckoutSummary();
  persistCustomerProfile();
});

$('checkout-payment')?.addEventListener('change', () => {
  syncPaymentUI();
  persistCustomerProfile();
});

$('checkout-change-for')?.addEventListener('input', () => {
  updateCashChangeFeedback();
  updateCheckoutSummary();
});

$('checkout-no-change')?.addEventListener('change', () => {
  updateCashChangeFeedback();
  updateCheckoutSummary();
});

$('copy-pix-key')?.addEventListener('click', async () => {
  const key = String(state.menu?.pixKey || '').trim();
  if (!key) return;
  const btn = $('copy-pix-key');
  try {
    await navigator.clipboard.writeText(key);
    if (btn) btn.textContent = 'Chave copiada!';
    announceFeedback('Chave PIX copiada para a área de transferência.');
  } catch {
    if (btn) btn.textContent = 'Selecione e copie';
  }
  setTimeout(() => {
    if (btn) btn.textContent = 'Copiar chave';
  }, 2200);
});

$('open-cart').addEventListener('click', () => {
  setCartOpen(true);
});
$('close-cart').addEventListener('click', () => {
  setCartOpen(false);
});
$('cart-backdrop').addEventListener('click', () => $('close-cart').click());
$('item-details').addEventListener('click', (event) => {
  if (event.target === $('item-details')) closeItemDetails();
});
$('cart-panel').addEventListener('keydown', (event) => {
  trapDialogKeydown(event, $('cart-panel'), () => $('close-cart').click());
});
$('item-details').addEventListener('keydown', (event) => {
  trapDialogKeydown(event, $('item-details'), () => closeItemDetails());
});
$('checkout-form').addEventListener('submit', sendWhatsApp);

// Refresh open/closed indicator every 60s when running in auto-hours mode
window.setInterval(() => {
  if (state.menu) {
    renderStoreStatusUI();
    syncSubmitButtonAvailability();
  }
}, 60000);

initMenuHistory();
loadMenu();
