import { useState, useEffect, useRef } from 'react';
import { t } from '../i18n';
import { Link, useLocation } from 'react-router-dom';
import {
  User,
  ChevronDown,
  Monitor,
  LogOut,
  RefreshCw,
  Lock,
  HelpCircle,
} from 'lucide-react';
import {
  Button,
  Input,
  Kbd,
  showToast,
  ThemeToggle,
  QuickHelpDialog,
  ClearCacheDialog,
  isEditableTarget,
  hasOpenModalDialog,
} from '@ury/ui';
import { useRootStore } from '../store/root-store';
import { usePOSStore } from '../store/pos-store';
import type { RootState } from '../store/root-store';
import {
  logout,
  getPendingPosTabsSummary,
  clearAppCache,
  type PendingPosTabsSummary,
} from '@ury/core';

const Header = () => {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showQuickHelp, setShowQuickHelp] = useState(false);
  const [cacheConfirmSummary, setCacheConfirmSummary] =
    useState<PendingPosTabsSummary | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const user = useRootStore((state: RootState) => state.user);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const roles = user?.roles || [];
  const isManager =
    user?.name === 'Administrator' ||
    roles.some((r) => ['URY Manager', 'URY Admin', 'System Manager'].includes(r));
  const canAccessDesk =
    user?.name === 'Administrator' || roles.includes('System Manager');
  const isKitchenOnly =
    !!user &&
    !isManager &&
    !roles.includes('URY Cashier') &&
    roles.includes('URY Captain');
  const canCloseShift = !isKitchenOnly && !location.pathname.startsWith('/kitchen');
  const { searchQuery, setSearchQuery, setShowVoluntaryClosing } = usePOSStore();
  const { orderSearchQuery, setOrderSearchQuery } = useRootStore();
  const [orderSearchInput, setOrderSearchInput] = useState(orderSearchQuery);

  // Determine placeholder and handlers based on route
  let searchPlaceholder = t('header.search_placeholder_default');
  let searchValue: string | undefined = undefined;
  let searchOnChange: ((e: React.ChangeEvent<HTMLInputElement>) => void) | undefined =
    undefined;
  if (location.pathname === '/orders') {
    searchPlaceholder = t('header.search_placeholder_orders');
    searchValue = orderSearchInput;
    searchOnChange = (e) => setOrderSearchInput(e.target.value);
  } else if (location.pathname === '/pos') {
    searchPlaceholder = t('header.search_placeholder_menu');
    searchValue = searchQuery;
    searchOnChange = (e) => setSearchQuery(e.target.value);
  }

  // Debounce order search
  useEffect(() => {
    if (location.pathname !== '/orders') return;
    const handler = setTimeout(() => {
      setOrderSearchQuery(orderSearchInput);
    }, 300);
    return () => clearTimeout(handler);
  }, [orderSearchInput, setOrderSearchQuery, location.pathname]);

  // Keep input in sync with store (if cleared elsewhere)
  useEffect(() => {
    if (location.pathname === '/orders') {
      setOrderSearchInput(orderSearchQuery);
    }
  }, [location.pathname, orderSearchQuery]);

  // Handle clicks outside of menus
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (hasOpenModalDialog()) return;
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (showUserMenu) {
          setShowUserMenu(false);
          return;
        }
        if (
          document.activeElement === searchInputRef.current &&
          !hasOpenModalDialog()
        ) {
          searchInputRef.current?.blur();
        }
        return;
      }

      if (
        e.key === '?' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.repeat &&
        !isEditableTarget(e.target) &&
        !hasOpenModalDialog()
      ) {
        e.preventDefault();
        setShowUserMenu(false);
        setShowQuickHelp(true);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showUserMenu]);

  const handleUserMenuToggle = () => {
    setShowUserMenu(!showUserMenu);
  };

  const handleLogout = async () => {
    try {
      await logout();
      window.location.href = '/login?redirect-to=%2Fpos';
    } catch {
      showToast.error(t('errors.failed_logout'));
    }
  };

  const executeClearCache = (preserveOrderTabs: boolean) => {
    setCacheConfirmSummary(null);
    clearAppCache({ preserveOrderTabs });
    window.location.reload();
  };

  const handleClearCache = () => {
    setShowUserMenu(false);
    const summary = getPendingPosTabsSummary();
    if (summary.hasPendingTabs) {
      setCacheConfirmSummary(summary);
      return;
    }
    executeClearCache(true);
  };

  const handleOpenQuickHelp = () => {
    setShowUserMenu(false);
    setShowQuickHelp(true);
  };

  const handleCloseShift = () => {
    setShowUserMenu(false);
    setShowVoluntaryClosing(true);
  };

  return (
    <header className="bg-white border-b border-gray-200">
      <div className="flex items-center justify-between h-16 px-3 md:px-6">
        {/* Logo */}
        <div className="flex items-center shrink-0">
          <Link to="/pos" className="flex items-center gap-3">
            <img
              src="/assets/ury/pos/logo-pericles-burger.png"
              alt="Péricles Burger"
              className="h-10 w-auto"
            />
          </Link>
        </div>

        {/* Search Bar */}
        {location.pathname !== '/kitchen' ? (
          <div className="px-3.5 py-2 flex-1 flex items-center max-w-2xl mx-2 md:mx-8 bg-gray-50 min-w-0 hover:bg-gray-100 border border-input rounded-md gap-2">
            <Input
              ref={searchInputRef}
              placeholder={searchPlaceholder}
              aria-keyshortcuts="Control+K"
              className="h-fit p-0 w-full bg-transparent border-0 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
              value={searchValue}
              onChange={searchOnChange}
            />
            <Kbd aria-hidden="true" className="hidden md:inline-flex">
              Ctrl+K
            </Kbd>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Right side actions */}
        <div className="flex items-center gap-2 md:gap-4">
          {location.pathname !== '/kitchen' && <ThemeToggle />}
          {/* User menu */}
          <div className="relative" ref={userMenuRef}>
            <Button
              onClick={handleUserMenuToggle}
              variant="ghost"
              aria-haspopup="menu"
              aria-expanded={showUserMenu}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
            >
              <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center">
                <User className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <span className="hidden md:inline text-sm font-medium">
                {user?.full_name || t('header.default_user')}
              </span>
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </Button>

            {/* User dropdown */}
            {showUserMenu && (
              <div
                role="menu"
                className="absolute end-0 mt-2 w-72 bg-white rounded-lg shadow-lg border border-gray-200 z-50"
              >
                <div className="p-4 border-b border-gray-200">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {user?.full_name || t('header.default_user')}
                  </p>
                  <p className="text-xs text-gray-500 truncate mt-0.5">
                    {user?.name || ''}
                  </p>
                </div>
                <div className="py-1.5">
                  <Button
                    variant="ghost"
                    role="menuitem"
                    aria-keyshortcuts="?"
                    className="flex justify-between items-center w-full min-h-10 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                    onClick={handleOpenQuickHelp}
                  >
                    <span className="flex items-center min-w-0">
                      <HelpCircle className="w-4 h-4 me-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('header.quick_help')}</span>
                    </span>
                    <Kbd aria-hidden="true">?</Kbd>
                  </Button>

                  {canCloseShift && (
                    <Button
                      variant="ghost"
                      role="menuitem"
                      className="flex justify-start items-center w-full min-h-10 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                      onClick={handleCloseShift}
                    >
                      <Lock className="w-4 h-4 me-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('header.close_shift')}</span>
                    </Button>
                  )}

                  {isManager && (
                    <Button
                      variant="ghost"
                      role="menuitem"
                      className="flex justify-start items-center w-full min-h-10 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                      onClick={() => (window.location.href = '/ury/dashboard')}
                    >
                      <Monitor className="w-4 h-4 me-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('header.manage_panel')}</span>
                    </Button>
                  )}

                  {canAccessDesk && (
                    <Button
                      variant="ghost"
                      role="menuitem"
                      className="flex justify-start items-center w-full min-h-10 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                      onClick={() => (window.location.href = '/app')}
                    >
                      <Monitor className="w-4 h-4 me-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('header.switch_to_desk')}</span>
                    </Button>
                  )}

                  <Button
                    variant="ghost"
                    role="menuitem"
                    className="flex justify-start items-center w-full min-h-10 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
                    onClick={handleClearCache}
                  >
                    <RefreshCw className="w-4 h-4 me-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t('header.clear_cache')}</span>
                  </Button>

                  <Button
                    variant="ghost"
                    role="menuitem"
                    className="flex justify-start items-center w-full min-h-10 px-4 py-2 text-sm text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors"
                    onClick={handleLogout}
                  >
                    <LogOut className="w-4 h-4 me-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t('header.logout')}</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <QuickHelpDialog
        open={showQuickHelp}
        onOpenChange={setShowQuickHelp}
        canManagePosRules={isManager}
        labels={{
          title: t('header.help_title'),
          description: t('header.help_desc'),
          posSectionTitle: t('header.help_pos_section'),
          shortcutChargeLabel: t('header.help_charge_label'),
          shortcutSendKitchenLabel: t('header.help_send_kitchen_label'),
          shortcutSwitchTabsLabel: t('header.help_switch_tabs_label'),
          shortcutSearchLabel: t('header.help_search_label'),
          shortcutHelpLabel: t('header.help_open_label'),
          typingGuardNote: t('header.help_typing_guard'),
          kdsSectionTitle: t('header.help_kds_section'),
          shortcutKdsServeLabel: t('header.help_kds_serve_label'),
          shortcutKdsExitFullscreenLabel: t('header.help_kds_exit_fs_label'),
          qzSectionTitle: t('header.help_qz_section'),
          qzStep1: t('header.help_qz_step1'),
          qzStep2: t('header.help_qz_step2'),
          qzStep3: t('header.help_qz_step3'),
          openPosProfileAction: t('header.help_open_pos_profile'),
          closeAction: t('header.help_got_it'),
        }}
      />

      <ClearCacheDialog
        open={Boolean(cacheConfirmSummary)}
        onOpenChange={(open) => {
          if (!open) setCacheConfirmSummary(null);
        }}
        pendingTabCount={cacheConfirmSummary?.pendingTabCount ?? 0}
        totalItems={cacheConfirmSummary?.totalItems ?? 0}
        onConfirmPreserve={() => executeClearCache(true)}
        onConfirmDiscard={() => executeClearCache(false)}
        labels={{
          title: t('header.cache_confirm_title'),
          description:
            (cacheConfirmSummary?.totalItems ?? 0) > 0
              ? t('header.cache_confirm_desc_items', {
                  tabs: cacheConfirmSummary?.pendingTabCount ?? 0,
                  items: cacheConfirmSummary?.totalItems ?? 0,
                })
              : t('header.cache_confirm_desc_drafts', {
                  tabs: cacheConfirmSummary?.pendingTabCount ?? 0,
                }),
          cancelAction: t('common.cancel'),
          discardAndClearAction: t('header.cache_discard_orders'),
          keepOrdersAndClearAction: t('header.cache_keep_orders'),
        }}
      />
    </header>
  );
};

export default Header;
