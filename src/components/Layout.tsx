import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Brain,
  Network,
  GitBranch,
  Compass,
  BarChart3,
  UploadCloud,
  Menu,
  X,
  LogIn,
  LogOut,
  AlertCircle,
  FlaskConical,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const NAV_ITEMS = [
  { to: '/', label: '學習首頁', sub: 'Dashboard', icon: LayoutDashboard },
  { to: '/library', label: '公式資料庫', sub: 'Formula Library', icon: BookOpen },
  { to: '/memory', label: '記憶訓練', sub: 'Memory Center', icon: Brain },
  { to: '/graph', label: '知識關聯圖', sub: 'Knowledge Graph', icon: Network },
  { to: '/derivation', label: '公式推導實驗室', sub: 'Derivation Lab', icon: GitBranch },
  { to: '/application', label: '實際應用訓練', sub: 'Application Lab', icon: Compass },
  { to: '/analytics', label: '學習分析', sub: 'Analytics', icon: BarChart3 },
  { to: '/import', label: 'AI 資料匯入中心', sub: 'Import Center', icon: UploadCloud },
];

export const Layout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, authLoading, signInWithGoogle, signOut, syncError, clearSyncError, formulas } = useApp();

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide text-slate-900">FORMULA LAB</div>
            <div className="text-[11px] text-slate-500">高中全科知識實驗室</div>
          </div>
        </div>

        <nav className="mt-3 space-y-1 px-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                    isActive
                      ? 'bg-slate-900 font-medium text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{item.label}</div>
                </div>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-3">
        <div className="mb-2.5 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
          已匯入公式：<span className="font-semibold text-slate-900">{formulas.length}</span> 筆
        </div>
        {authLoading ? (
          <div className="px-2 py-2 text-xs text-slate-500">驗證連線中...</div>
        ) : user ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-slate-900">
                {user.displayName || '已登入'}
              </div>
              <div className="truncate text-[11px] text-slate-500">{user.email}</div>
            </div>
            <button
              onClick={signOut}
              title="登出"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={signInWithGoogle}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-sm transition hover:bg-slate-50"
          >
            <LogIn className="h-4 w-4" />
            使用 Google 帳號登入同步
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
              aria-label="開啟選單"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-bold tracking-wide">FORMULA LAB</span>
          </div>
          {!authLoading && !user && (
            <button
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              Google 登入
            </button>
          )}
        </header>

        {syncError && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{syncError}</span>
              </div>
              <button onClick={clearSyncError} className="font-medium underline">
                關閉
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
