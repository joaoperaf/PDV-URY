import { NavLink } from 'react-router-dom';
import {
  Home,
  LayoutGrid,
  ClipboardList,
  ChefHat,
  Smartphone,
  Settings,
} from 'lucide-react';
import { cn } from '@ury/ui';
import { t } from '../i18n';
import { useRootStore } from '../store/root-store';

const Footer = () => {
  const user = useRootStore((s) => s.user);
  const roles = user?.roles || [];
  const isManager =
    user?.name === 'Administrator' ||
    roles.some((r) => ['URY Manager', 'URY Admin', 'System Manager'].includes(r));
  const isKitchenOnly =
    !!user &&
    !isManager &&
    !roles.includes('URY Cashier') &&
    roles.includes('URY Captain');

  const navItems = [
    { icon: LayoutGrid, label: t('footer.pos'), path: '/pos', hidden: isKitchenOnly },
    { icon: ClipboardList, label: t('footer.orders'), path: '/orders', hidden: isKitchenOnly },
    { icon: ChefHat, label: t('footer.kitchen'), path: '/kitchen' },
    { icon: Settings, label: t('footer.settings'), path: '/settings', hidden: true },
  ].filter((item) => !item.hidden);

  return (
    <div className="bg-white border-t border-gray-200 py-2 relative z-30">
      <nav className="max-w-screen-xl mx-auto px-1 md:px-4" aria-label={t('footer.nav_label')}>
        <div className="flex justify-around md:justify-center items-center gap-0 md:gap-6">
          {/* 1ª Posição: Ícone de Casinha (Início / Painel Principal /ury — apenas Gerência) */}
          {isManager && (
            <a
              href="/ury/dashboard"
              className="flex flex-col items-center justify-center min-h-11 min-w-0 flex-1 md:flex-none p-1 md:p-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <Home className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] md:text-xs mt-1 max-w-full truncate">{t('footer.home')}</span>
            </a>
          )}

          {/* Abas internas do PDV */}
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center min-h-11 min-w-0 flex-1 md:flex-none p-1 md:p-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors',
                  isActive && 'bg-blue-50 text-blue-700 font-semibold ring-1 ring-blue-200/80'
                )
              }
            >
              <item.icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] md:text-xs mt-1 max-w-full truncate">{item.label}</span>
            </NavLink>
          ))}

          {/* Atalho direto para o Cardápio Digital do Cliente */}
          <a
            href="/menu"
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center min-h-11 min-w-0 flex-1 md:flex-none p-1 md:p-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <Smartphone className="w-5 h-5" aria-hidden="true" />
            <span className="text-[11px] md:text-xs mt-1 max-w-full truncate">{t('footer.digital_menu')}</span>
          </a>
        </div>
      </nav>
    </div>
  );
};

export default Footer; 