export const POS_ORDER_TABS_STORAGE_KEY = 'posOrderTabsData';

const PRESERVED_PREFERENCE_KEYS = [
  'ury_theme_mode',
  'ury_kds_dark_mode',
  'ury_kds_sound_enabled',
  'ury_language',
] as const;

const PRESERVED_KDS_PREFIXES = ['ury_kds_check_', 'ury_kds_started_'] as const;

interface StoredOrderLine {
  quantity?: number;
  parentUniqueId?: string;
}

interface StoredTabSnapshot {
  activeOrders?: StoredOrderLine[];
  orderId?: string | null;
  isUpdatingOrder?: boolean;
  orderComment?: string;
  deliveryAddress?: string;
}

interface StoredTabsPayload {
  tabOrder?: Array<{ id: string; name?: string }>;
  activeTabId?: string;
  heldTabs?: Record<string, StoredTabSnapshot>;
  activeTabState?: StoredTabSnapshot;
}

export interface PendingPosTabsSummary {
  hasPendingTabs: boolean;
  pendingTabCount: number;
  totalItems: number;
}

function isTabSnapshotDirty(tab: StoredTabSnapshot | undefined | null): {
  dirty: boolean;
  items: number;
} {
  if (!tab || typeof tab !== 'object') {
    return { dirty: false, items: 0 };
  }

  const lines = Array.isArray(tab.activeOrders) ? tab.activeOrders : [];
  const primaryItems = lines
    .filter((line) => !line?.parentUniqueId)
    .reduce((sum, line) => sum + (Number(line?.quantity) || 0), 0);
  const totalLinesQty =
    primaryItems > 0
      ? primaryItems
      : lines.reduce((sum, line) => sum + (Number(line?.quantity) || 0), 0);

  const hasItems = lines.length > 0;
  const hasDraftOrder = Boolean(tab.orderId) || Boolean(tab.isUpdatingOrder);
  const hasNotes =
    typeof tab.orderComment === 'string' && tab.orderComment.trim().length > 0;
  const hasAddress =
    typeof tab.deliveryAddress === 'string' && tab.deliveryAddress.trim().length > 0;

  return {
    dirty: hasItems || hasDraftOrder || hasNotes || hasAddress,
    items: Math.round(totalLinesQty * 1000) / 1000,
  };
}

/**
 * Inspects localStorage (`posOrderTabsData`) to detect whether the terminal
 * currently holds any open cart items or draft order tabs (`heldTabs` + active tab).
 */
export function getPendingPosTabsSummary(): PendingPosTabsSummary {
  try {
    if (typeof localStorage === 'undefined') {
      return { hasPendingTabs: false, pendingTabCount: 0, totalItems: 0 };
    }
    const raw = localStorage.getItem(POS_ORDER_TABS_STORAGE_KEY);
    if (!raw) {
      return { hasPendingTabs: false, pendingTabCount: 0, totalItems: 0 };
    }

    const parsed = JSON.parse(raw) as StoredTabsPayload | null;
    if (!parsed || typeof parsed !== 'object') {
      return { hasPendingTabs: false, pendingTabCount: 0, totalItems: 0 };
    }

    const activeId = parsed.activeTabId || '';
    const heldTabs = parsed.heldTabs && typeof parsed.heldTabs === 'object' ? parsed.heldTabs : {};
    const inspectedIds = new Set<string>();
    let pendingTabCount = 0;
    let totalItems = 0;

    if (activeId) {
      inspectedIds.add(activeId);
    }
    const activeStats = isTabSnapshotDirty(parsed.activeTabState);
    if (activeStats.dirty) {
      pendingTabCount += 1;
      totalItems += activeStats.items;
    }

    if (Array.isArray(parsed.tabOrder)) {
      for (const tab of parsed.tabOrder) {
        if (!tab?.id || inspectedIds.has(tab.id)) continue;
        inspectedIds.add(tab.id);
        const stats = isTabSnapshotDirty(heldTabs[tab.id]);
        if (stats.dirty) {
          pendingTabCount += 1;
          totalItems += stats.items;
        }
      }
    }

    for (const [tabId, snapshot] of Object.entries(heldTabs)) {
      if (inspectedIds.has(tabId)) continue;
      inspectedIds.add(tabId);
      const stats = isTabSnapshotDirty(snapshot);
      if (stats.dirty) {
        pendingTabCount += 1;
        totalItems += stats.items;
      }
    }

    return {
      hasPendingTabs: pendingTabCount > 0,
      pendingTabCount,
      totalItems: Math.round(totalItems * 1000) / 1000,
    };
  } catch {
    return { hasPendingTabs: false, pendingTabCount: 0, totalItems: 0 };
  }
}

export interface ClearAppCacheOptions {
  /** Keep open order tabs (`posOrderTabsData`) across the cache reset. Defaults to true. */
  preserveOrderTabs?: boolean;
  /** Keep theme, language, sound, and KDS progress markers. Defaults to true. */
  preservePreferences?: boolean;
}

/**
 * Clears cached profile/menu/session state in localStorage & sessionStorage
 * while optionally preserving open POS order tabs (`heldTabs`) and UI preferences.
 */
export function clearAppCache(options: ClearAppCacheOptions = {}): void {
  const { preserveOrderTabs = true, preservePreferences = true } = options;

  try {
    const preserved = new Map<string, string>();

    if (preserveOrderTabs) {
      const savedTabs = localStorage.getItem(POS_ORDER_TABS_STORAGE_KEY);
      if (savedTabs !== null) {
        preserved.set(POS_ORDER_TABS_STORAGE_KEY, savedTabs);
      }
    }

    if (preservePreferences) {
      for (const key of PRESERVED_PREFERENCE_KEYS) {
        const val = localStorage.getItem(key);
        if (val !== null) {
          preserved.set(key, val);
        }
      }

      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (PRESERVED_KDS_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          const val = localStorage.getItem(key);
          if (val !== null) {
            preserved.set(key, val);
          }
        }
      }
    }

    localStorage.clear();
    sessionStorage.clear();

    preserved.forEach((value, key) => {
      localStorage.setItem(key, value);
    });
  } catch {
    // Fallback if storage access is restricted
    try {
      sessionStorage.clear();
    } catch {
      // Ignore
    }
  }
}

export const storage = {
  savePosProfileFull: (profile: unknown) => {
    localStorage.setItem('pos_profile', JSON.stringify(profile));
  },

  getPosProfileFull: () => {
    const profile = localStorage.getItem('pos_profile');
    return profile ? JSON.parse(profile) : null;
  },

  setItem: (key: string, value: string) => {
    localStorage.setItem(key, value);
  },

  getItem: (key: string): string | null => {
    return localStorage.getItem(key);
  },

  removeItem: (key: string) => {
    localStorage.removeItem(key);
  },
};
