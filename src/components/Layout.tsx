import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Landmark,
  IndianRupee,
  Repeat,
  Receipt,
  UserCheck,
  BookOpen,
  MessageSquare,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/loans', label: 'Loans', icon: Landmark },
  { to: '/collections', label: 'Collections', icon: IndianRupee },
  { to: '/auto-debit', label: 'Auto-Debit', icon: Repeat },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/staff', label: 'Staff', icon: UserCheck },
  { to: '/accounting', label: 'Accounting', icon: BookOpen },
  { to: '/notifications', label: 'SMS & WhatsApp', icon: MessageSquare },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Executive Overview',
  '/customers': 'Customers & KYC',
  '/loans': 'Loan Portfolio & Calculator',
  '/collections': 'Daily Collections & Receipts',
  '/auto-debit': 'Automated Recurring Payments',
  '/expenses': 'Expense Ledger',
  '/staff': 'Field Staff & Collectors',
  '/accounting': 'Accounting & Profit / Loss',
  '/notifications': 'WhatsApp & SMS Alerts',
  '/settings': 'Settings & Cloud Backup',
};

export function Layout({ children }: LayoutProps) {
  const { appUser, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = ROUTE_TITLES[location.pathname] || 'DhanFlow Finance';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center justify-between px-5 border-b border-[#DCEBDD]">
          <span className="font-display text-lg font-bold tracking-tight text-[#166534] whitespace-nowrap shrink-0">
            DhanFlow
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-[#64748B] dark:hover:text-[#1F2937]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'text-slate-600 hover:bg-[#F3FAF4] hover:text-[#166534]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0 text-[#166534]" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#DCEBDD] space-y-3">
        <div className="px-2">
          <div className="text-sm font-semibold text-[#1F2937] truncate">
            {appUser?.name || 'Finance Owner'}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#64748B] truncate">
            {appUser?.role ? `${appUser.role.charAt(0).toUpperCase()}${appUser.role.slice(1)}` : 'Admin'} · {appUser?.email}
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[#DCEBDD] text-slate-700 hover:bg-[#F3FAF4] hover:text-slate-900 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EAF7EC] text-[#1F2937] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#DCEBDD] sticky top-0 h-screen overflow-y-auto">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full border-r border-[#DCEBDD] z-10 overflow-y-auto">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[#F3FAF4] border-b border-[#DCEBDD] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-[#166534] hover:bg-[#DCFCE7]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                DhanFlow
              </span>
              <span className="hidden sm:inline text-slate-300">
                /
              </span>
              <h1 className="font-display font-semibold text-base sm:text-lg text-[#111827] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Record Collection</span>
              <span className="sm:hidden">Collect</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Quick Bottom Bar (compact <= 64px, <= 15% mobile height) */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white border-t border-[#DCEBDD] grid grid-cols-4 z-30">
          {[
            { to: '/', label: 'Home', icon: LayoutDashboard },
            { to: '/customers', label: 'Customers', icon: Users },
            { to: '/loans', label: 'Loans', icon: Landmark },
            { to: '/collections', label: 'Collect', icon: IndianRupee },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 text-xs font-medium ${
                    isActive
                      ? 'text-[#166534]'
                      : 'text-slate-500'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
