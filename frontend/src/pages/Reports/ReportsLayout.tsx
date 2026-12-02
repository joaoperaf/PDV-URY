import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@ury/ui';
import { reportsRegistry } from './reportsRegistry';

/**
 * Deliberately keeps navigation flat inside DashboardLayout's single <main>
 * (desktop navigation lives in components/layout/Sidebar.tsx). On < lg
 * viewports, renders a compact horizontal pill strip so switching between the
 * 4 consolidated reports takes a single tap without opening the drawer.
 */
export function ReportsLayout() {
  return (
    <div className="space-y-5">
      <nav
        aria-label="Visões de relatórios"
        className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {reportsRegistry.map((report) => {
          const Icon = report.icon;
          return (
            <NavLink
              key={report.id}
              to={`/reports/${report.path}`}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 shrink-0 rounded-lg px-3 py-2 text-xs font-semibold border transition-colors min-h-9',
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                )
              }
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{report.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <Outlet />
    </div>
  );
}
