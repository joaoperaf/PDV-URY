import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  showToast,
  Button,
  Badge,
  Card,
  Kbd,
  StateMessage,
  cn,
  useTheme,
  isEditableTarget,
  hasOpenModalDialog,
} from '@ury/ui';
import { call as frappeCall, parseFrappeError } from '@ury/core';
import {
  ChefHat,
  Clock,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Truck,
  ShoppingBag,
  Globe,
  Phone,
  MessageSquare,
  Check,
  Wifi,
  WifiOff,
  Ban,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  Flame,
} from 'lucide-react';
import { usePOSStore } from '../store/pos-store';
import { getProductionUnitsForBranch } from '../lib/production-api';
import { useKitchenRealtime } from '../lib/realtime';
import { getActiveLanguage, t } from '../i18n';
import { KDS_FULLSCREEN_EVENT } from '../components/AppLayout';

interface KotItem {
  name: string;
  item: string;
  item_name: string;
  quantity: number;
  cancelled_qty?: number;
  comments?: string;
  striked?: number;
}

interface KotDoc {
  name: string;
  invoice: string;
  customer_name?: string;
  order_type?: string;
  type: string;
  order_status: string;
  creation: string;
  time?: string;
  comments?: string;
  order_no?: string | number;
  custom_ury_order_number?: string | number;
  ifood_sync_action?: 'retry' | 'dispatch' | '';
  ifood_sync_error?: string;
  kot_items: KotItem[];
}

const CHECK_STORAGE_PREFIX = 'ury_kds_check_';
const STARTED_STORAGE_PREFIX = 'ury_kds_started_';
const SOUND_STORAGE_KEY = 'ury_kds_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;

function playKitchenChime(urgent = false): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }

    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;
    const notes = urgent ? [880, 659.25, 880] : [783.99, 1046.5];

    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.16);

      gain.gain.setValueAtTime(0.0001, now + index * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.22, now + index * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.16 + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.16);
      osc.stop(now + index * 0.16 + 0.34);
    });
  } catch {
    // Ignore Web Audio autoplay/device restrictions silently
  }
}

function readStoredSoundPref(): boolean {
  try {
    const stored = localStorage.getItem(SOUND_STORAGE_KEY);
    return stored === null ? true : stored === '1';
  } catch {
    return true;
  }
}

function getItemCheckStorageKey(kotName: string, itemKey: string | number): string {
  return `${CHECK_STORAGE_PREFIX}${kotName}_${itemKey}`;
}

function readStoredItemCheck(kotName: string, itemKey: string | number): boolean {
  try {
    return localStorage.getItem(getItemCheckStorageKey(kotName, itemKey)) === '1';
  } catch {
    return false;
  }
}

function writeStoredItemCheck(kotName: string, itemKey: string | number, checked: boolean): void {
  try {
    const key = getItemCheckStorageKey(kotName, itemKey);
    if (checked) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // Ignore storage quota errors
  }
}

function readStoredKotStarted(kotName: string): boolean {
  try {
    return localStorage.getItem(`${STARTED_STORAGE_PREFIX}${kotName}`) === '1';
  } catch {
    return false;
  }
}

function writeStoredKotStarted(kotName: string, started: boolean): void {
  try {
    const key = `${STARTED_STORAGE_PREFIX}${kotName}`;
    if (started) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredChecksForKot(kotName: string): void {
  try {
    const checkPrefix = `${CHECK_STORAGE_PREFIX}${kotName}_`;
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith(checkPrefix)) {
        localStorage.removeItem(key);
      }
    });
    localStorage.removeItem(`${STARTED_STORAGE_PREFIX}${kotName}`);
  } catch {
    // Ignore storage errors
  }
}

function getElapsedMinutes(creation: string, nowMs: number): number {
  const created = new Date(creation).getTime();
  if (Number.isNaN(created)) return 0;
  return Math.max(0, Math.floor((nowMs - created) / 60000));
}

function getOrderTypeInfo(orderType: string | undefined, darkMode: boolean) {
  switch (orderType) {
    case 'Delivery':
      return {
        label: t('kitchen.type_delivery'),
        icon: Truck,
        color: darkMode
          ? 'bg-blue-950 text-blue-200 border-blue-700'
          : 'bg-blue-50 text-blue-900 border-blue-200',
      };
    case 'Aggregators':
      return {
        label: t('kitchen.type_aggregators'),
        icon: Globe,
        color: darkMode
          ? 'bg-rose-950 text-rose-200 border-rose-700'
          : 'bg-rose-50 text-rose-900 border-rose-200',
      };
    case 'Take Away':
      return {
        label: t('kitchen.type_takeaway'),
        icon: ShoppingBag,
        color: darkMode
          ? 'bg-emerald-950 text-emerald-200 border-emerald-700'
          : 'bg-emerald-50 text-emerald-900 border-emerald-200',
      };
    case 'Phone In':
      return {
        label: t('kitchen.type_phone'),
        icon: Phone,
        color: darkMode
          ? 'bg-purple-950 text-purple-200 border-purple-700'
          : 'bg-purple-50 text-purple-900 border-purple-200',
      };
    default:
      return {
        label: orderType || t('kitchen.type_default'),
        icon: ShoppingBag,
        color: darkMode
          ? 'bg-slate-800 text-slate-200 border-slate-600'
          : 'bg-slate-100 text-slate-800 border-slate-300',
      };
  }
}

function formatSyncTime(timestamp: Date | null): string {
  if (!timestamp) return '';
  const locale = getActiveLanguage() || 'pt-BR';
  try {
    return timestamp.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return timestamp.toTimeString().slice(0, 5);
  }
}

function KitchenSkeletonGrid({ darkMode }: { darkMode: boolean }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="space-y-4"
    >
      <p
        className={cn(
          'text-base font-semibold',
          darkMode ? 'text-slate-300' : 'text-slate-700',
        )}
      >
        {t('kitchen.loading')}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className={cn(
              'rounded-xl border-2 overflow-hidden shadow-sm motion-safe:animate-pulse',
              darkMode
                ? 'border-slate-700 bg-slate-900'
                : 'border-slate-200 bg-white',
            )}
          >
            <div
              className={cn(
                'px-4 py-3.5 border-b flex items-center justify-between',
                darkMode
                  ? 'bg-slate-800/80 border-slate-700'
                  : 'bg-slate-50 border-slate-200',
              )}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={cn(
                    'h-7 w-16 rounded',
                    darkMode ? 'bg-slate-700' : 'bg-slate-200',
                  )}
                />
                <div
                  className={cn(
                    'h-6 w-24 rounded-full',
                    darkMode ? 'bg-slate-700' : 'bg-slate-200',
                  )}
                />
              </div>
              <div
                className={cn(
                  'h-8 w-24 rounded-lg',
                  darkMode ? 'bg-slate-700' : 'bg-slate-200',
                )}
              />
            </div>
            <div
              className={cn(
                'px-4 py-2.5 border-b flex items-center justify-between',
                darkMode ? 'border-slate-800' : 'border-slate-100',
              )}
            >
              <div
                className={cn(
                  'h-4 w-40 rounded',
                  darkMode ? 'bg-slate-800' : 'bg-slate-200',
                )}
              />
              <div
                className={cn(
                  'h-6 w-28 rounded-full',
                  darkMode ? 'bg-slate-800' : 'bg-slate-200',
                )}
              />
            </div>
            <div className="p-4 space-y-3.5">
              <div
                className={cn(
                  'h-6 w-4/5 rounded',
                  darkMode ? 'bg-slate-800' : 'bg-slate-200',
                )}
              />
              <div
                className={cn(
                  'h-6 w-3/5 rounded',
                  darkMode ? 'bg-slate-800' : 'bg-slate-200',
                )}
              />
              <div
                className={cn(
                  'h-12 w-full rounded-lg mt-4',
                  darkMode ? 'bg-slate-800' : 'bg-slate-100',
                )}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Kitchen() {
  const { posProfile } = usePOSStore();
  const branch = posProfile?.branch || '';

  const [activeTab, setActiveTab] = useState<'active' | 'served'>('active');
  const [kots, setKots] = useState<KotDoc[]>([]);
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [alertTime, setAlertTime] = useState<number>(15);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [startedKots, setStartedKots] = useState<Record<string, boolean>>({});
  const [servingId, setServingId] = useState<string | null>(null);
  const [orderTypeFilter, setOrderTypeFilter] = useState<string>('ALL');
  const [productionUnits, setProductionUnits] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(readStoredSoundPref);
  const { darkMode, toggleDarkMode } = useTheme();
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );

  const seenActiveKotSignaturesRef = useRef<Map<string, string> | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const setFullscreenMode = useCallback((nextActive: boolean) => {
    setIsFullscreen(nextActive);
    window.dispatchEvent(
      new CustomEvent(KDS_FULLSCREEN_EVENT, { detail: { active: nextActive } }),
    );
    if (nextActive) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onNativeFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
        window.dispatchEvent(
          new CustomEvent(KDS_FULLSCREEN_EVENT, { detail: { active: false } }),
        );
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setFullscreenMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onNativeFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onNativeFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, setFullscreenMode]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      if (next) {
        playKitchenChime(false);
        showToast.success(t('kitchen.sound_enabled_toast'));
      } else {
        showToast.info(t('kitchen.sound_disabled_toast'));
      }
      return next;
    });
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    toggleDarkMode();
    showToast.info(
      darkMode ? t('kitchen.dark_mode_disabled_toast') : t('kitchen.dark_mode_enabled_toast'),
    );
  }, [darkMode, toggleDarkMode]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!branch) {
      setProductionUnits([]);
      return;
    }
    let mounted = true;
    getProductionUnitsForBranch()
      .then((units) => {
        if (mounted) setProductionUnits(units);
      })
      .catch(() => {
        if (mounted) setProductionUnits([]);
      });
    return () => {
      mounted = false;
    };
  }, [branch]);

  const fetchKots = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      } else {
        setRefreshing(true);
      }

      try {
        const endpoint =
          activeTab === 'active'
            ? 'ury.ury.api.ury_kot_display.kot_list'
            : 'ury.ury.api.ury_kot_display.served_kot_list';

        const res = await frappeCall.get(endpoint);
        const data = res?.message || res || {};
        const kotList: KotDoc[] = Array.isArray(data.KOT) ? data.KOT : [];
        if (data.kot_alert_time) {
          setAlertTime(Number(data.kot_alert_time) || 15);
        }
        setKots(kotList);
        if (activeTab === 'active') {
          setActiveCount(kotList.length);
          const nextMap = new Map<string, string>();
          let hasNewOrder = false;
          let hasUrgentChange = false;
          kotList.forEach((kot) => {
            const sig = `${kot.type}|${(kot.kot_items || []).length}`;
            nextMap.set(kot.name, sig);
            if (seenActiveKotSignaturesRef.current !== null) {
              const prevSig = seenActiveKotSignaturesRef.current.get(kot.name);
              if (prevSig === undefined) {
                hasNewOrder = true;
                if (kot.type === 'Cancelled' || kot.type === 'Partially cancelled') {
                  hasUrgentChange = true;
                }
              } else if (prevSig !== sig) {
                hasUrgentChange = true;
              }
            }
          });
          seenActiveKotSignaturesRef.current = nextMap;
          if ((hasNewOrder || hasUrgentChange) && soundEnabledRef.current) {
            playKitchenChime(hasUrgentChange);
            if (hasNewOrder) {
              showToast.info(t('kitchen.new_order_toast'));
            }
          }
        }
        setCheckedItems((prev) => {
          const next = { ...prev };
          kotList.forEach((kot) => {
            (kot.kot_items || []).forEach((item, idx) => {
              const itemKey = item.name || idx;
              const stateKey = `${kot.name}_${itemKey}`;
              if (!(stateKey in next)) {
                next[stateKey] = readStoredItemCheck(kot.name, itemKey);
              }
            });
          });
          return next;
        });
        setStartedKots((prev) => {
          const next = { ...prev };
          kotList.forEach((kot) => {
            if (!(kot.name in next)) {
              next[kot.name] = readStoredKotStarted(kot.name);
            }
          });
          return next;
        });
        setLoadError(null);
        setSyncError(null);
        setLastSyncedAt(new Date());
        setNowMs(Date.now());
      } catch (err) {
        console.error('Erro ao carregar KOTs da cozinha:', err);
        const parsedMessage = parseFrappeError(err, t('kitchen.error_desc'));
        if (!silent) {
          setLoadError(parsedMessage);
        } else {
          setSyncError(parsedMessage);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab],
  );

  const handleRealtimeUpdate = useCallback(() => {
    fetchKots(true);
  }, [fetchKots]);

  const { socketState, reconnectSocket } = useKitchenRealtime(
    branch,
    productionUnits,
    handleRealtimeUpdate,
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncError(null);
      reconnectSocket();
      fetchKots(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchKots, reconnectSocket]);

  useEffect(() => {
    fetchKots(false);
    const interval = window.setInterval(() => {
      if (navigator.onLine) {
        fetchKots(true);
      }
    }, 6000);
    return () => window.clearInterval(interval);
  }, [fetchKots]);

  const handleReconnect = useCallback(async () => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    await reconnectSocket();
    await fetchKots(kots.length > 0 && !loadError);
  }, [reconnectSocket, fetchKots, kots.length, loadError]);

  const toggleItemCheck = (kotName: string, itemKey: string | number) => {
    const stateKey = `${kotName}_${itemKey}`;
    setCheckedItems((prev) => {
      const nextChecked = !prev[stateKey];
      writeStoredItemCheck(kotName, itemKey, nextChecked);
      return { ...prev, [stateKey]: nextChecked };
    });
  };

  const handleStartKot = (kotName: string) => {
    writeStoredKotStarted(kotName, true);
    setStartedKots((prev) => ({ ...prev, [kotName]: true }));
  };

  const handleServeKot = async (kot: KotDoc) => {
    setServingId(kot.name);
    try {
      const isCancelledKot =
        kot.type === 'Cancelled' || kot.type === 'Partially cancelled';
      if (isCancelledKot) {
        await frappeCall.post('ury.ury.api.ury_kot_display.confirm_cancel_kot', {
          name: kot.name,
        });
        showToast.success(t('kitchen.cancel_confirmed_toast'));
      } else {
        const response = await frappeCall.post('ury.ury.api.ury_kot_display.serve_kot', {
          name: kot.name,
        });
        const data = response?.message ?? response;
        if (data?.ifood?.status === 'failed') {
          showToast.warning(t('kitchen.ifood_callback_failed'));
        } else {
          showToast.success(t('kitchen.served_toast'));
        }
      }
      clearStoredChecksForKot(kot.name);
      setStartedKots((prev) => {
        const next = { ...prev };
        delete next[kot.name];
        return next;
      });
      setKots((prev) => {
        const next = prev.filter((k) => k.name !== kot.name);
        if (activeTab === 'active') {
          setActiveCount(next.length);
        }
        return next;
      });
    } catch (err) {
      console.error('Falha ao dar baixa no KOT:', err);
      showToast.error(parseFrappeError(err, t('kitchen.serve_error')));
    } finally {
      setServingId(null);
    }
  };

  const handleIFoodSync = async (kot: KotDoc) => {
    setServingId(kot.name);
    try {
      const response = await frappeCall.post(
        'ury.ury.api.ury_kot_display.sync_ifood_kot',
        { name: kot.name },
      );
      const data = response?.message ?? response;
      if (data?.ifood?.status === 'failed') {
        showToast.warning(t('kitchen.ifood_callback_failed'));
      } else {
        showToast.success(
          kot.ifood_sync_action === 'dispatch'
            ? t('kitchen.ifood_dispatch_success')
            : t('kitchen.ifood_sync_success'),
        );
      }
      await fetchKots(false);
    } catch (err) {
      console.error('Falha ao sincronizar status iFood:', err);
      showToast.error(parseFrappeError(err, t('kitchen.serve_error')));
    } finally {
      setServingId(null);
    }
  };

  const filteredKots = useMemo(() => {
    return kots.filter((k) => {
      if (orderTypeFilter === 'ALL') return true;
      return k.order_type === orderTypeFilter;
    });
  }, [kots, orderTypeFilter]);

  const handleServeKotRef = useRef(handleServeKot);
  handleServeKotRef.current = handleServeKot;

  useEffect(() => {
    if (activeTab !== 'active') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (!/^[1-9]$/.test(e.key)) return;
      if (isEditableTarget(e.target) || hasOpenModalDialog()) return;
      if (loading || servingId !== null) return;

      const targetKot = filteredKots[Number(e.key) - 1];
      if (!targetKot) return;

      e.preventDefault();
      void handleServeKotRef.current(targetKot);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, filteredKots, loading, servingId]);

  const queueStats = useMemo(() => {
    if (activeTab !== 'active') return { queued: 0, preparing: 0 };
    let queued = 0;
    let preparing = 0;
    filteredKots.forEach((kot) => {
      if (kot.type === 'Cancelled' || kot.type === 'Partially cancelled') return;
      const items = kot.kot_items || [];
      const doneCount = items.reduce((acc, item, idx) => {
        const itemKey = item.name || idx;
        return acc + (checkedItems[`${kot.name}_${itemKey}`] ? 1 : 0);
      }, 0);
      if (startedKots[kot.name] || doneCount > 0) {
        preparing += 1;
      } else {
        queued += 1;
      }
    });
    return { queued, preparing };
  }, [activeTab, filteredKots, checkedItems, startedKots]);

  const isRealtimeDegraded =
    !isOnline ||
    Boolean(syncError) ||
    socketState === 'error' ||
    socketState === 'disconnected';

  const formattedSyncTime = formatSyncTime(lastSyncedAt);

  const filterOptions = useMemo(
    () => [
      { id: 'ALL', label: t('kitchen.filter_all') },
      { id: 'Delivery', label: t('kitchen.type_delivery') },
      { id: 'Aggregators', label: t('kitchen.filter_aggregators') },
      { id: 'Take Away', label: t('kitchen.type_takeaway') },
    ],
    [],
  );

  const focusRingClass = darkMode
    ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400'
    : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600';

  return (
    <div
      className={cn(
        'flex flex-col h-full overflow-hidden transition-colors',
        darkMode ? 'dark bg-slate-950 text-slate-50' : 'bg-slate-100 text-slate-900',
      )}
    >
      {/* Top Operational Bar */}
      <header
        className={cn(
          'border-b px-3 sm:px-6 py-2.5 sm:py-3 space-y-2 sm:space-y-3 transition-colors',
          darkMode
            ? 'bg-slate-900 border-slate-800'
            : 'bg-white border-slate-200',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              className={cn(
                'w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0',
                darkMode
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-amber-100 text-amber-800',
              )}
            >
              <ChefHat className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1
                className={cn(
                  'text-base sm:text-lg font-bold truncate',
                  darkMode ? 'text-slate-50' : 'text-slate-900',
                )}
              >
                {t('kitchen.title')}
              </h1>
              <p
                className={cn(
                  'hidden sm:block text-xs truncate',
                  darkMode ? 'text-slate-300' : 'text-slate-600',
                )}
              >
                {t('kitchen.subtitle')}
              </p>
            </div>
          </div>

          {/* Connection, Sound, Dark Mode, Fullscreen & Manual Refresh */}
          <div className="flex flex-wrap items-center gap-2 ms-auto">
            <div
              role="status"
              aria-live="polite"
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border tabular-nums',
                !isOnline
                  ? darkMode
                    ? 'bg-red-950 text-red-200 border-red-700'
                    : 'bg-red-50 text-red-900 border-red-200'
                  : isRealtimeDegraded
                  ? darkMode
                    ? 'bg-amber-950 text-amber-200 border-amber-700'
                    : 'bg-amber-50 text-amber-900 border-amber-200'
                  : darkMode
                  ? 'bg-emerald-950 text-emerald-200 border-emerald-700'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200',
              )}
            >
              {!isOnline ? (
                <WifiOff
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    darkMode ? 'text-red-300' : 'text-red-700',
                  )}
                  aria-hidden="true"
                />
              ) : isRealtimeDegraded ? (
                <AlertTriangle
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    darkMode ? 'text-amber-300' : 'text-amber-700',
                  )}
                  aria-hidden="true"
                />
              ) : (
                <Wifi
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    darkMode ? 'text-emerald-300' : 'text-emerald-700',
                  )}
                  aria-hidden="true"
                />
              )}
              <span>
                {!isOnline
                  ? t('kitchen.status_offline')
                  : isRealtimeDegraded
                  ? t('kitchen.status_degraded')
                  : t('kitchen.status_live')}
              </span>
              {formattedSyncTime && (
                <span className="hidden sm:inline opacity-90 font-medium">
                  • {formattedSyncTime}
                </span>
              )}
            </div>

            <button
              type="button"
              aria-pressed={soundEnabled}
              aria-label={t('kitchen.sound_toggle_aria')}
              onClick={handleToggleSound}
              className={cn(
                'min-h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                focusRingClass,
                soundEnabled
                  ? darkMode
                    ? 'bg-sky-950 text-sky-200 border-sky-700 hover:bg-sky-900'
                    : 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100/70'
                  : darkMode
                  ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
              )}
            >
              {soundEnabled ? (
                <Volume2
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    darkMode ? 'text-sky-300' : 'text-blue-700',
                  )}
                  aria-hidden="true"
                />
              ) : (
                <VolumeX
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    darkMode ? 'text-slate-400' : 'text-slate-500',
                  )}
                  aria-hidden="true"
                />
              )}
              <span>{soundEnabled ? t('kitchen.sound_on') : t('kitchen.sound_off')}</span>
            </button>

            <button
              type="button"
              aria-pressed={darkMode}
              aria-label={t('kitchen.dark_mode_toggle_aria')}
              onClick={handleToggleDarkMode}
              className={cn(
                'min-h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                focusRingClass,
                darkMode
                  ? 'bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50',
              )}
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {darkMode ? t('kitchen.dark_mode_on') : t('kitchen.dark_mode_off')}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={isFullscreen}
              onClick={() => setFullscreenMode(!isFullscreen)}
              className={cn(
                'min-h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors',
                focusRingClass,
                isFullscreen
                  ? darkMode
                    ? 'bg-slate-100 text-slate-950 border-slate-200 hover:bg-white'
                    : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  : darkMode
                  ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50',
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isFullscreen
                  ? t('kitchen.fullscreen_exit')
                  : t('kitchen.fullscreen_enter')}
              </span>
            </button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReconnect}
              disabled={refreshing || loading}
              className={cn(
                'min-h-10 px-3 flex items-center gap-1.5 text-xs font-semibold',
                darkMode &&
                  'bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-700',
              )}
            >
              <RefreshCw
                className={cn(
                  'w-3.5 h-3.5 shrink-0',
                  (refreshing || loading) && 'motion-safe:animate-spin',
                )}
                aria-hidden="true"
              />
              <span>{t('kitchen.refresh')}</span>
            </Button>
          </div>
        </div>

        {/* Tabs, Live Queue Breakdown & Channel Filter Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label={t('kitchen.tabs_aria')}
              className={cn(
                'inline-flex rounded-lg p-1 border max-w-full',
                darkMode
                  ? 'bg-slate-950 border-slate-800'
                  : 'bg-slate-100 border-slate-200',
              )}
            >
              <button
                type="button"
                aria-pressed={activeTab === 'active'}
                onClick={() => setActiveTab('active')}
                className={cn(
                  'min-h-9 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors tabular-nums',
                  focusRingClass,
                  activeTab === 'active'
                    ? darkMode
                      ? 'bg-slate-800 text-slate-50 shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm'
                    : darkMode
                    ? 'text-slate-300 hover:text-slate-50'
                    : 'text-slate-700 hover:text-slate-900',
                )}
              >
                {t('kitchen.tab_active')} (
                {activeTab === 'active' ? kots.length : activeCount ?? '–'})
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'served'}
                onClick={() => setActiveTab('served')}
                className={cn(
                  'min-h-9 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors tabular-nums',
                  focusRingClass,
                  activeTab === 'served'
                    ? darkMode
                      ? 'bg-slate-800 text-slate-50 shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm'
                    : darkMode
                    ? 'text-slate-300 hover:text-slate-50'
                    : 'text-slate-700 hover:text-slate-900',
                )}
              >
                {t('kitchen.tab_served')}
                {activeTab === 'served' ? ` (${kots.length})` : ''}
              </button>
            </div>

            {activeTab === 'active' && filteredKots.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border',
                    darkMode
                      ? 'bg-sky-950 text-sky-200 border-sky-700'
                      : 'bg-sky-50 text-sky-900 border-sky-200',
                  )}
                >
                  <span
                    className={cn(
                      'w-2 h-2 rounded-full',
                      darkMode ? 'bg-sky-400' : 'bg-sky-600',
                    )}
                    aria-hidden="true"
                  />
                  {t('kitchen.summary_queued', { count: queueStats.queued })}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border',
                    darkMode
                      ? 'bg-emerald-950 text-emerald-200 border-emerald-700'
                      : 'bg-emerald-50 text-emerald-900 border-emerald-200',
                  )}
                >
                  <span
                    className={cn(
                      'w-2 h-2 rounded-full',
                      darkMode ? 'bg-emerald-400' : 'bg-emerald-600',
                    )}
                    aria-hidden="true"
                  />
                  {t('kitchen.summary_preparing', { count: queueStats.preparing })}
                </span>
              </div>
            )}
          </div>

          <div
            role="group"
            aria-label={t('kitchen.channel_filter_aria')}
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full"
          >
            {filterOptions.map((ft) => (
              <button
                key={ft.id}
                type="button"
                aria-pressed={orderTypeFilter === ft.id}
                onClick={() => setOrderTypeFilter(ft.id)}
                className={cn(
                  'min-h-9 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium border whitespace-nowrap transition-colors shrink-0',
                  focusRingClass,
                  orderTypeFilter === ft.id
                    ? darkMode
                      ? 'bg-sky-950 text-sky-200 border-sky-600 font-semibold'
                      : 'bg-blue-50 text-blue-900 border-blue-300 font-semibold'
                    : darkMode
                    ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
                )}
              >
                {ft.label}
              </button>
            ))}
          </div>
        </div>

        {/* Degraded Connection / Sync Warning Banner */}
        {(!loadError || kots.length > 0) && (!isOnline || Boolean(syncError)) && (
          <div
            role="alert"
            className={cn(
              'rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm',
              !isOnline
                ? darkMode
                  ? 'bg-red-950 border-red-700 text-red-100'
                  : 'bg-red-50 border-red-200 text-red-900'
                : darkMode
                ? 'bg-amber-950 border-amber-700 text-amber-100'
                : 'bg-amber-50 border-amber-200 text-amber-900',
            )}
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              {!isOnline ? (
                <WifiOff
                  className={cn(
                    'w-4 h-4 shrink-0 mt-0.5 sm:mt-0',
                    darkMode ? 'text-red-300' : 'text-red-700',
                  )}
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className={cn(
                    'w-4 h-4 shrink-0 mt-0.5 sm:mt-0',
                    darkMode ? 'text-amber-300' : 'text-amber-700',
                  )}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="font-semibold">
                  {!isOnline
                    ? t('kitchen.banner_offline_title')
                    : t('kitchen.banner_sync_error_title')}
                </p>
                <p className="opacity-95 mt-0.5">
                  {!isOnline
                    ? t('kitchen.banner_offline_desc')
                    : syncError || t('kitchen.banner_sync_error_desc')}
                  {formattedSyncTime
                    ? ` (${t('kitchen.last_synced_at', { time: formattedSyncTime })})`
                    : ''}
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleReconnect}
              disabled={refreshing}
              className={cn(
                'min-h-9 font-semibold shrink-0',
                darkMode
                  ? 'bg-slate-900 text-slate-50 border-slate-600 hover:bg-slate-800'
                  : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50',
              )}
            >
              {t('kitchen.reconnect_action')}
            </Button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-3 sm:p-6">
        {loading && kots.length === 0 ? (
          <KitchenSkeletonGrid darkMode={darkMode} />
        ) : loadError && kots.length === 0 ? (
          <StateMessage
            variant={isOnline ? 'error' : 'offline'}
            title={!isOnline ? t('kitchen.offline_title') : t('kitchen.error_title')}
            description={!isOnline ? t('kitchen.offline_desc') : loadError}
            actionLabel={t('common.retry')}
            onAction={handleReconnect}
            className={cn(
              'rounded-xl border shadow-sm',
              darkMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white border-slate-200',
            )}
          />
        ) : kots.length > 0 && filteredKots.length === 0 ? (
          <StateMessage
            variant="empty"
            title={t('kitchen.empty_filter_title')}
            description={t('kitchen.empty_filter_desc')}
            actionLabel={t('kitchen.clear_filter')}
            onAction={() => setOrderTypeFilter('ALL')}
            className={cn(
              'rounded-xl border shadow-sm',
              darkMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white border-slate-200',
            )}
          />
        ) : filteredKots.length === 0 ? (
          <StateMessage
            variant="empty"
            title={
              activeTab === 'active'
                ? t('kitchen.empty_active_title')
                : t('kitchen.empty_served_title')
            }
            description={
              !isOnline
                ? t('kitchen.empty_offline_desc')
                : activeTab === 'active'
                ? isRealtimeDegraded
                  ? t('kitchen.empty_degraded_desc')
                  : t('kitchen.empty_active_desc')
                : t('kitchen.empty_served_desc')
            }
            actionLabel={t('kitchen.refresh_now')}
            onAction={() => fetchKots(false)}
            className={cn(
              'rounded-xl border shadow-sm',
              darkMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white border-slate-200',
            )}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
            {filteredKots.map((kot, kotIndex) => {
              const shortcutKey =
                activeTab === 'active' && kotIndex < 9 ? String(kotIndex + 1) : null;
              const elapsed = getElapsedMinutes(kot.creation, nowMs);
              const isCancelled =
                kot.type === 'Cancelled' || kot.type === 'Partially cancelled';
              const isPartiallyCancelled = kot.type === 'Partially cancelled';
              const isDelayed =
                activeTab === 'active' && !isCancelled && elapsed >= alertTime;
              const isModified = kot.type === 'Order Modified';
              const typeInfo = getOrderTypeInfo(kot.order_type, darkMode);
              const TypeIcon = typeInfo.icon;

              const items = kot.kot_items || [];
              const totalItems = items.length;
              const checkedCount = items.reduce((acc, item, idx) => {
                const itemKey = item.name || idx;
                return acc + (checkedItems[`${kot.name}_${itemKey}`] ? 1 : 0);
              }, 0);
              const isStarted =
                activeTab === 'active' &&
                !isCancelled &&
                (Boolean(startedKots[kot.name]) || checkedCount > 0);
              const isQueued = activeTab === 'active' && !isCancelled && !isStarted;
              const allItemsChecked = totalItems > 0 && checkedCount === totalItems;

              const rawOrderNumber = kot.custom_ury_order_number ?? kot.order_no;
              const shortInvoice = rawOrderNumber
                ? `#${rawOrderNumber}`
                : kot.invoice
                ? `#${kot.invoice.slice(-4)}`
                : kot.name;

              return (
                <Card
                  key={kot.name}
                  padding="none"
                  role="region"
                  aria-label={`${t('kitchen.order_card_aria', { number: shortInvoice })}`}
                  className={cn(
                    'flex flex-col rounded-xl border-2 shadow-sm overflow-hidden transition-colors',
                    darkMode ? 'bg-slate-900 text-slate-50' : 'bg-white text-slate-900',
                    isCancelled
                      ? darkMode
                        ? 'border-red-500'
                        : 'border-red-400'
                      : isDelayed
                      ? darkMode
                        ? 'border-amber-400 ring-2 ring-amber-500/40'
                        : 'border-amber-500 ring-2 ring-amber-200'
                      : isModified
                      ? darkMode
                        ? 'border-orange-400'
                        : 'border-orange-300'
                      : isQueued
                      ? darkMode
                        ? 'border-sky-400/80'
                        : 'border-sky-400'
                      : allItemsChecked && activeTab === 'active'
                      ? darkMode
                        ? 'border-emerald-400/80'
                        : 'border-emerald-500'
                      : darkMode
                      ? 'border-slate-700'
                      : 'border-slate-200',
                  )}
                >
                  {/* Card Header — 24px tabular #Order & Timer for 2m readability */}
                  <div
                    className={cn(
                      'px-4 py-3.5 border-b flex flex-wrap items-center justify-between gap-2.5',
                      isCancelled
                        ? darkMode
                          ? 'bg-red-950/80 border-red-800'
                          : 'bg-red-50 border-red-200'
                        : isDelayed
                        ? darkMode
                          ? 'bg-amber-950/80 border-amber-800'
                          : 'bg-amber-50 border-amber-200'
                        : isModified
                        ? darkMode
                          ? 'bg-orange-950/80 border-orange-800'
                          : 'bg-orange-50 border-orange-200'
                        : isQueued
                        ? darkMode
                          ? 'bg-sky-950/70 border-sky-800/80'
                          : 'bg-sky-50/80 border-sky-200'
                        : darkMode
                        ? 'bg-slate-800/90 border-slate-700'
                        : 'bg-slate-50 border-slate-200',
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'text-2xl leading-none font-extrabold tracking-tight tabular-nums',
                          darkMode ? 'text-slate-50' : 'text-slate-900',
                        )}
                      >
                        {shortInvoice}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs sm:text-sm font-bold border',
                          typeInfo.color,
                        )}
                      >
                        <TypeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{typeInfo.label}</span>
                      </span>
                    </div>

                    <div
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-2xl leading-none font-extrabold tabular-nums',
                        isDelayed
                          ? 'bg-red-700 text-white motion-safe:animate-pulse'
                          : darkMode
                          ? 'bg-slate-950 text-slate-100 border border-slate-700'
                          : 'bg-white text-slate-900 border border-slate-200',
                      )}
                    >
                      {isDelayed ? (
                        <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock
                          className={cn(
                            'w-5 h-5 shrink-0',
                            darkMode ? 'text-slate-300' : 'text-slate-600',
                          )}
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isDelayed
                          ? t('kitchen.delayed_time', { minutes: elapsed })
                          : t('kitchen.elapsed_minutes', { minutes: elapsed })}
                      </span>
                    </div>
                  </div>

                  {/* Customer & Explicit Queue / Prep Status Subheader */}
                  <div
                    className={cn(
                      'px-4 py-2.5 border-b flex items-center justify-between gap-2 text-sm',
                      darkMode
                        ? 'bg-slate-900 border-slate-800'
                        : 'bg-white border-slate-100',
                    )}
                  >
                    <span
                      className={cn(
                        'font-semibold truncate',
                        darkMode ? 'text-slate-200' : 'text-slate-800',
                      )}
                    >
                      {t('kitchen.customer_prefix')}:{' '}
                      {kot.customer_name || t('kitchen.walkin_customer')}
                    </span>

                    {isCancelled ? (
                      <Badge className="bg-red-700 text-white text-xs font-extrabold px-2.5 py-1 shrink-0">
                        {isPartiallyCancelled
                          ? t('kitchen.badge_partial_cancel')
                          : t('kitchen.badge_cancelled')}
                      </Badge>
                    ) : isDelayed ? (
                      <Badge
                        className={cn(
                          'text-xs font-extrabold px-2.5 py-1 shrink-0 tabular-nums',
                          darkMode
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-800 text-white',
                        )}
                      >
                        {isStarted
                          ? t('kitchen.badge_delayed_progress', {
                              done: checkedCount,
                              total: totalItems,
                            })
                          : t('kitchen.badge_delayed')}
                      </Badge>
                    ) : isModified ? (
                      <Badge
                        className={cn(
                          'text-xs font-extrabold px-2.5 py-1 shrink-0 tabular-nums',
                          darkMode
                            ? 'bg-orange-400 text-slate-950'
                            : 'bg-orange-800 text-white',
                        )}
                      >
                        {isStarted
                          ? t('kitchen.badge_modified_progress', {
                              done: checkedCount,
                              total: totalItems,
                            })
                          : t('kitchen.badge_modified')}
                      </Badge>
                    ) : activeTab === 'served' ? (
                      <Badge
                        className={cn(
                          'text-xs font-extrabold px-2.5 py-1 shrink-0',
                          darkMode
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-emerald-800 text-white',
                        )}
                      >
                        {t('kitchen.badge_served')}
                      </Badge>
                    ) : isQueued ? (
                      <Badge
                        className={cn(
                          'text-xs font-extrabold px-2.5 py-1 shrink-0',
                          darkMode
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-sky-800 text-white',
                        )}
                      >
                        {t('kitchen.badge_queued')}
                      </Badge>
                    ) : (
                      <Badge
                        className={cn(
                          'text-xs font-extrabold px-2.5 py-1 shrink-0 tabular-nums',
                          allItemsChecked
                            ? darkMode
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-emerald-800 text-white'
                            : darkMode
                            ? 'bg-slate-200 text-slate-950'
                            : 'bg-slate-800 text-white',
                        )}
                      >
                        {t('kitchen.badge_preparing_progress', {
                          done: checkedCount,
                          total: totalItems,
                        })}
                      </Badge>
                    )}
                  </div>

                  {/* Items List — 18px-20px bold items & 16px highlighted meat point / notes */}
                  <div
                    className={cn(
                      'p-4 divide-y flex-1',
                      darkMode ? 'divide-slate-800' : 'divide-slate-100',
                    )}
                  >
                    {items.map((item, idx) => {
                      const itemKey = item.name || idx;
                      const stateKey = `${kot.name}_${itemKey}`;
                      const isChecked = !!checkedItems[stateKey];
                      const remainingQty =
                        isPartiallyCancelled && item.cancelled_qty
                          ? Math.max(0, item.quantity - item.cancelled_qty)
                          : item.quantity;
                      const isItemCancelled =
                        kot.type === 'Cancelled' ||
                        (isPartiallyCancelled && remainingQty === 0);
                      const displayQty = isItemCancelled ? item.quantity : remainingQty;
                      const canCheckItem = activeTab === 'active' && !isItemCancelled;

                      const itemContent = (
                        <>
                          {canCheckItem && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                'mt-0.5 w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors',
                                isChecked
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : darkMode
                                  ? 'border-slate-500 bg-slate-950'
                                  : 'border-slate-400 bg-white',
                              )}
                            >
                              {isChecked && <Check className="w-4 h-4 stroke-[3]" />}
                            </span>
                          )}

                          <span className="flex-1 min-w-0 block">
                            <span className="flex items-baseline justify-between gap-2">
                              <span
                                className={cn(
                                  'text-lg sm:text-xl font-bold leading-snug tabular-nums',
                                  darkMode ? 'text-slate-50' : 'text-slate-900',
                                  (isChecked || isItemCancelled) && 'line-through',
                                )}
                              >
                                {displayQty}x {item.item_name}
                              </span>
                            </span>

                            {item.comments && (
                              <span
                                className={cn(
                                  'mt-2 px-3 py-2 rounded-lg border text-base font-semibold leading-snug flex items-start gap-2',
                                  darkMode
                                    ? 'bg-amber-950/90 border-amber-500/70 text-amber-100'
                                    : 'bg-amber-50 border-amber-300 text-amber-950',
                                )}
                              >
                                <MessageSquare
                                  className={cn(
                                    'w-4 h-4 mt-1 shrink-0',
                                    darkMode ? 'text-amber-300' : 'text-amber-800',
                                  )}
                                  aria-hidden="true"
                                />
                                <span>
                                  {t('kitchen.item_note_prefix')}: {item.comments}
                                </span>
                              </span>
                            )}
                          </span>
                        </>
                      );

                      if (canCheckItem) {
                        return (
                          <div key={itemKey} className="py-2.5 first:pt-0 last:pb-0">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isChecked}
                              onClick={() => toggleItemCheck(kot.name, itemKey)}
                              className={cn(
                                'w-full min-h-12 rounded-lg px-2 py-2 text-left flex items-start gap-3 select-none transition-colors',
                                focusRingClass,
                                darkMode
                                  ? 'hover:bg-slate-800/80'
                                  : 'hover:bg-slate-50',
                                isChecked && 'opacity-60',
                              )}
                            >
                              {itemContent}
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={itemKey}
                          className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3"
                        >
                          {itemContent}
                        </div>
                      );
                    })}

                    {kot.comments && (
                      <div className="pt-3.5 mt-1">
                        <div
                          className={cn(
                            'p-3 rounded-lg border text-base font-semibold leading-snug',
                            darkMode
                              ? 'bg-sky-950/90 border-sky-500/70 text-sky-100'
                              : 'bg-blue-50 border-blue-300 text-blue-950',
                          )}
                        >
                          <strong>{t('kitchen.order_note_prefix')}:</strong> {kot.comments}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer Action */}
                  {activeTab === 'active' && (
                    <div
                      className={cn(
                        'p-3.5 border-t',
                        darkMode
                          ? 'bg-slate-950/70 border-slate-800'
                          : 'bg-slate-50 border-slate-100',
                      )}
                    >
                      <div
                        className={cn(
                          'gap-2.5',
                          isQueued
                            ? 'grid grid-cols-1 sm:grid-cols-[auto_1fr]'
                            : 'flex',
                        )}
                      >
                        {isQueued && (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={t('kitchen.start_prep_aria', {
                              number: shortInvoice,
                            })}
                            onClick={() => handleStartKot(kot.name)}
                            disabled={servingId === kot.name}
                            className={cn(
                              'min-h-12 px-4 text-base font-bold flex items-center justify-center gap-2',
                              darkMode
                                ? 'bg-slate-800 text-slate-100 border-slate-600 hover:bg-slate-700'
                                : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-100',
                            )}
                          >
                            <Flame
                              className={cn(
                                'w-4 h-4 shrink-0',
                                darkMode ? 'text-amber-400' : 'text-amber-700',
                              )}
                              aria-hidden="true"
                            />
                            <span>{t('kitchen.start_prep_action')}</span>
                          </Button>
                        )}

                        <Button
                          type="button"
                          onClick={() => handleServeKot(kot)}
                          disabled={servingId === kot.name}
                          aria-keyshortcuts={shortcutKey ?? undefined}
                          className={cn(
                            'w-full min-h-12 text-base font-bold text-white shadow-sm flex items-center justify-center gap-2',
                            isCancelled
                              ? 'bg-red-700 hover:bg-red-800'
                              : 'bg-emerald-700 hover:bg-emerald-800',
                          )}
                        >
                          {servingId === kot.name ? (
                            <RefreshCw
                              className="w-5 h-5 motion-safe:animate-spin"
                              aria-hidden="true"
                            />
                          ) : isCancelled ? (
                            <Ban className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                          )}
                          <span>
                            {servingId === kot.name
                              ? t('kitchen.processing')
                              : isCancelled
                              ? t('kitchen.confirm_cancel_action')
                              : t('kitchen.serve_action')}
                          </span>
                          {shortcutKey && servingId !== kot.name && (
                            <Kbd
                              variant="onSolid"
                              aria-hidden="true"
                              className="hidden sm:inline-flex ms-1 px-1.5 py-0.5 text-xs"
                            >
                              {shortcutKey}
                            </Kbd>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'served' && kot.ifood_sync_action && (
                    <div
                      className={cn(
                        'p-3.5 border-t',
                        darkMode
                          ? 'bg-amber-950/70 border-amber-800'
                          : 'bg-amber-50 border-amber-200',
                      )}
                    >
                      {kot.ifood_sync_error && (
                        <p
                          className={cn(
                            'mb-2 text-sm font-semibold',
                            darkMode ? 'text-amber-100' : 'text-amber-950',
                          )}
                          role="status"
                        >
                          {t('kitchen.ifood_sync_pending')}
                        </p>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleIFoodSync(kot)}
                        disabled={servingId === kot.name}
                        className={cn(
                          'w-full min-h-12 text-base font-bold',
                          darkMode
                            ? 'border-amber-400 bg-slate-900 text-amber-200 hover:bg-slate-800'
                            : 'border-amber-500 bg-white text-amber-950 hover:bg-amber-100',
                        )}
                      >
                        {servingId === kot.name ? (
                          <RefreshCw
                            className="w-5 h-5 motion-safe:animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Truck className="w-5 h-5" aria-hidden="true" />
                        )}
                        <span>
                          {servingId === kot.name
                            ? t('kitchen.processing')
                            : kot.ifood_sync_action === 'dispatch'
                            ? t('kitchen.ifood_dispatch_action')
                            : t('kitchen.ifood_retry_action')}
                        </span>
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
