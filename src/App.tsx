import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Cloud,
  Home,
  Package,
  PlusCircle,
  Settings,
  Sprout,
  Users,
  Wallet,
} from 'lucide-react';
import { DashboardTab } from './components/DashboardTab';
import { ExpensesTab } from './components/ExpensesTab';
import { NewSaleTab } from './components/NewSaleTab';
import { ProductsTab } from './components/ProductsTab';
import { RoutineTab } from './components/RoutineTab';
import { SettingsTab } from './components/SettingsTab';
import {
  ConfirmModal,
  OfflineBanner,
  PWAInstallButton,
  ReceiptModal,
  ToastStack,
} from './components/ShellUI';
import { ShopsTab } from './components/ShopsTab';
import { useAppData } from './hooks/useAppData';
import { TabId, ToastMessage, Transaction } from './types';
import {
  formatDateShort,
  getRoutineTodayISO,
  getTaskStatus,
  getTodayISO,
  uid,
} from './utils';

interface NavItem {
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: React.FC<{ className?: string }>;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'डैशबोर्ड', mobileLabel: 'होम', icon: Home },
  { id: 'sale', label: 'नई बिक्री', mobileLabel: 'बिक्री', icon: PlusCircle },
  { id: 'products', label: 'प्रोडक्ट व स्टॉक', mobileLabel: 'प्रोडक्ट', icon: Package },
  { id: 'expenses', label: 'दैनिक खर्च', mobileLabel: 'खर्च', icon: Wallet },
  { id: 'shops', label: 'दुकानें व बकाया', mobileLabel: 'खाता', icon: Users },
  { id: 'routine', label: 'दिनचर्या', mobileLabel: 'दिनचर्या', icon: Clock },
  { id: 'settings', label: 'सेटिंग्स व बैकअप', mobileLabel: 'सेटिंग्स', icon: Settings },
];

const MOBILE_BOTTOM_TABS = ALL_NAV_ITEMS.slice(0, 6);

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

export default function App() {
  const {
    data,
    productsWithPhotos,
    shopSummaries,
    sortedRoutineTasks,
    user,
    syncState,
    pendingLocalCount,
    signInCloud,
    signOutCloud,
    migrateLocalToCloud,
    updateSettings,
    addSale,
    addPayment,
    deleteTransaction,
    saveShop,
    deleteShop,
    saveExpense,
    deleteExpense,
    saveProduct,
    removeProductPhoto,
    adjustProductStock,
    deleteProduct,
    toggleRoutineTask,
    saveRoutineTask,
    deleteRoutineTask,
    resetRoutineDefaults,
    exportBackupJSON,
    importBackupJSON,
    exportTransactionsCSV,
    exportExpensesCSV,
    resetAllData,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [quickCollectShopId, setQuickCollectShopId] = useState<string | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const notifiedTasksRef = useRef<Set<string>>(new Set());

  const notify = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'success') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const switchTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Periodic gentle reminder check for overdue routine tasks (only if user enabled Notifications)
  useEffect(() => {
    const checkOverdue = () => {
      if (
        typeof Notification === 'undefined' ||
        Notification.permission !== 'granted'
      ) {
        return;
      }
      const routineToday = getRoutineTodayISO();
      const doneIds = data.routineLogs[routineToday] ?? [];
      for (const task of sortedRoutineTasks) {
        const key = `${routineToday}:${task.id}`;
        if (notifiedTasksRef.current.has(key)) continue;
        if (getTaskStatus(task, routineToday, doneIds) === 'overdue') {
          notifiedTasksRef.current.add(key);
          try {
            new Notification('अधूरे काम का रिमाइंडर', {
              body: `${task.name} का समय पूरा हो चुका है।`,
              icon: '/pwa-192x192.png',
            });
          } catch {
            // ignore environments where direct Notification constructor is blocked
          }
          break; // at most one notification per interval
        }
      }
    };

    const timer = window.setInterval(checkOverdue, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [data.routineLogs, sortedRoutineTasks]);

  const handleQuickCollect = (shopId: string) => {
    setQuickCollectShopId(shopId);
    switchTab('shops');
  };

  const todayFormatted = formatDateShort(getTodayISO());
  const currentTitle =
    ALL_NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'डैशबोर्ड';

  return (
    <div className="min-h-screen bg-[#f4f6f4] text-slate-900 flex flex-col lg:flex-row">
      <OfflineBanner />

      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#e2e7e2] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#e2e7e2] flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1b5e20] text-white flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-900 truncate">
              {data.settings.storeName}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {data.settings.subtitle}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="मुख्य नेविगेशन">
          {ALL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#ebf3ec] text-[#1b5e20]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#e2e7e2] space-y-2.5">
          {user ? (
            <button
              type="button"
              onClick={() => switchTab('settings')}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#f4f6f4] text-left flex items-center gap-2 text-xs text-slate-700 hover:bg-[#ebf3ec] transition-colors"
            >
              <Cloud className="w-4 h-4 text-[#1b5e20] shrink-0" />
              <span className="truncate font-semibold">
                {syncState === 'syncing'
                  ? 'सिंक हो रहा है...'
                  : user.email || 'क्लाउड सिंक चालू'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const res = await signInCloud();
                if (res.ok) notify('क्लाउड सिंक चालू हो गया');
                else notify('लॉगिन नहीं हो सका', 'error');
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#1b5e20]/30 bg-[#ebf3ec] text-[#1b5e20] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-green-100 transition-colors"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>Google क्लाउड सिंक</span>
            </button>
          )}
          <PWAInstallButton onNotify={(m) => notify(m)} />
          <div className="text-xs text-slate-500 text-center tabular-nums">
            आज: {todayFormatted}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top App Bar (compact 56px) */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 bg-[#1b5e20] text-white px-3.5 flex items-center justify-between gap-2 shadow-xs">
          <button
            type="button"
            onClick={() => switchTab('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4 text-green-100" />
            </div>
            <span className="text-sm font-bold truncate whitespace-nowrap">
              {data.settings.storeName}
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton compact onNotify={(m) => notify(m)} />
            <button
              type="button"
              onClick={() => switchTab('products')}
              className={`min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center transition-colors ${
                activeTab === 'products'
                  ? 'bg-white/25 text-white'
                  : 'text-green-100 hover:bg-white/10'
              }`}
              aria-label="प्रोडक्ट व स्टॉक"
              title="प्रोडक्ट व स्टॉक"
            >
              <Package className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => switchTab('settings')}
              className={`min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center transition-colors ${
                activeTab === 'settings'
                  ? 'bg-white/25 text-white'
                  : 'text-green-100 hover:bg-white/10'
              }`}
              aria-label="सेटिंग्स"
              title="सेटिंग्स"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Desktop Page Bar */}
        <div className="no-print hidden lg:flex items-center justify-between px-8 pt-6 pb-2 max-w-6xl w-full mx-auto">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              {currentTitle}
            </h2>
          </div>
          <div className="text-sm text-slate-500 tabular-nums">
            {todayFormatted}
            {data.settings.subtitle ? ` · ${data.settings.subtitle}` : ''}
          </div>
        </div>

        {/* Scrollable Content */}
        <main className="no-print flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-5 lg:px-8 pt-4 pb-24 lg:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardTab
              transactions={data.transactions}
              expenses={data.expenses}
              shopSummaries={shopSummaries}
              routineTasks={sortedRoutineTasks}
              routineLogs={data.routineLogs}
              onSwitchTab={switchTab}
              onViewReceipt={setReceiptTx}
              onQuickCollect={handleQuickCollect}
              onDeleteTx={(tx) =>
                setConfirmState({
                  title: 'लेन-देन हटाएं?',
                  message: `${tx.shopName} (${tx.billNo}) का यह रिकॉर्ड हमेशा के लिए हट जाएगा।`,
                  confirmLabel: 'हटाएं',
                  onConfirm: () => {
                    deleteTransaction(tx.id);
                    setConfirmState(null);
                    notify('लेन-देन हट गया');
                  },
                })
              }
            />
          )}

          {activeTab === 'routine' && (
            <RoutineTab
              tasks={sortedRoutineTasks}
              routineLogs={data.routineLogs}
              onToggleTask={toggleRoutineTask}
              onSaveTask={saveRoutineTask}
              onDeleteTask={(task) =>
                setConfirmState({
                  title: 'काम हटाएं?',
                  message: `"${task.name}" को दिनचर्या सूची से हटाना चाहते हैं?`,
                  confirmLabel: 'हटाएं',
                  onConfirm: () => {
                    deleteRoutineTask(task.id);
                    setConfirmState(null);
                    notify('काम सूची से हट गया');
                  },
                })
              }
              onResetDefaults={() =>
                setConfirmState({
                  title: 'डिफ़ॉल्ट दिनचर्या रीस्टोर करें?',
                  message:
                    'आपकी वर्तमान दिनचर्या सूची बदलकर डिफ़ॉल्ट 15 कामों (3:30 AM – 3:30 AM) पर सेट हो जाएगी।',
                  confirmLabel: 'रीस्टोर करें',
                  danger: false,
                  onConfirm: () => {
                    resetRoutineDefaults();
                    setConfirmState(null);
                    notify('डिफ़ॉल्ट 15 काम रीस्टोर हो गए');
                  },
                })
              }
              onNotify={notify}
            />
          )}

          {activeTab === 'sale' && (
            <NewSaleTab
              shops={shopSummaries}
              products={productsWithPhotos}
              onSaveSale={addSale}
              onOpenReceipt={setReceiptTx}
              onOpenProducts={() => switchTab('products')}
              onNotify={notify}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesTab
              expenses={data.expenses}
              settings={data.settings}
              onSaveExpense={saveExpense}
              onDeleteExpense={(exp) =>
                setConfirmState({
                  title: 'खर्च हटाएं?',
                  message: `${exp.category} (${exp.note || 'बिना विवरण'}) का खर्च रिकॉर्ड हटाया जाएगा।`,
                  confirmLabel: 'हटाएं',
                  onConfirm: () => {
                    deleteExpense(exp.id);
                    setConfirmState(null);
                    notify('खर्च हट गया');
                  },
                })
              }
              onNotify={notify}
            />
          )}

          {activeTab === 'shops' && (
            <ShopsTab
              shops={shopSummaries}
              transactions={data.transactions}
              settings={data.settings}
              quickCollectShopId={quickCollectShopId}
              onClearQuickCollect={() => setQuickCollectShopId(null)}
              onSaveShop={saveShop}
              onDeleteShop={(shop) =>
                setConfirmState({
                  title: 'खाता हटाएं?',
                  message: `${shop.name} और उससे जुड़े सभी बिल/पेमेंट रिकॉर्ड हमेशा के लिए हट जाएंगे।`,
                  confirmLabel: 'हटाएं',
                  onConfirm: () => {
                    deleteShop(shop.id);
                    setConfirmState(null);
                    notify('खाता हट गया');
                  },
                })
              }
              onCollectPayment={addPayment}
              onViewReceipt={setReceiptTx}
              onNotify={notify}
            />
          )}

          {activeTab === 'products' && (
            <ProductsTab
              products={productsWithPhotos}
              onSaveProduct={saveProduct}
              onRemoveProductPhoto={(p) =>
                setConfirmState({
                  title: 'प्रोडक्ट फोटो हटाएं?',
                  message: `"${p.name}" की फोटो हटाना चाहते हैं?`,
                  confirmLabel: 'फोटो हटाएं',
                  onConfirm: () => {
                    removeProductPhoto(p.id);
                    setConfirmState(null);
                    notify('प्रोडक्ट की फोटो हट गई');
                  },
                })
              }
              onAdjustStock={adjustProductStock}
              onDeleteProduct={(p) =>
                setConfirmState({
                  title: 'प्रोडक्ट हटाएं?',
                  message: `"${p.name}" को स्टॉक सूची और उसकी फोटो के साथ हटाना चाहते हैं?`,
                  confirmLabel: 'हटाएं',
                  onConfirm: () => {
                    deleteProduct(p.id);
                    setConfirmState(null);
                    notify('प्रोडक्ट हट गया');
                  },
                })
              }
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              settings={data.settings}
              counts={{
                shops: data.shops.length,
                products: data.products.length,
                transactions: data.transactions.length,
                expenses: data.expenses.length,
              }}
              user={user}
              syncState={syncState}
              pendingLocalCount={pendingLocalCount}
              onSignInCloud={signInCloud}
              onSignOutCloud={signOutCloud}
              onMigrateLocalToCloud={migrateLocalToCloud}
              onSaveSettings={updateSettings}
              onExportJSON={exportBackupJSON}
              onImportJSON={importBackupJSON}
              onExportSalesCSV={exportTransactionsCSV}
              onExportExpensesCSV={exportExpensesCSV}
              onResetRoutine={() =>
                setConfirmState({
                  title: 'डिफ़ॉल्ट दिनचर्या रीस्टोर करें?',
                  message:
                    'वर्तमान सूची बदलकर 15 डिफ़ॉल्ट कामों पर सेट हो जाएगी।',
                  confirmLabel: 'रीस्टोर करें',
                  danger: false,
                  onConfirm: () => {
                    resetRoutineDefaults();
                    setConfirmState(null);
                    notify('डिफ़ॉल्ट दिनचर्या रीस्टोर हो गई');
                  },
                })
              }
              onResetAllData={() =>
                setConfirmState({
                  title: 'सारा डेटा साफ करें?',
                  message:
                    'सभी बिल, दुकानें, खर्च, प्रोडक्ट और दिनचर्या रिकॉर्ड मिट जाएंगे। कृपया पहले बैकअप डाउनलोड कर लें।',
                  confirmLabel: 'सब कुछ मिटाएं',
                  onConfirm: () => {
                    resetAllData();
                    setConfirmState(null);
                    notify('सारा डेटा साफ हो गया');
                  },
                })
              }
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (64px) */}
      <nav
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#e2e7e2] pb-safe"
        aria-label="नीचे का नेविगेशन"
      >
        <div className="grid grid-cols-6 h-16 items-center">
          {MOBILE_BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#1b5e20]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
                <span
                  className={`text-[10px] leading-tight whitespace-nowrap ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Toasts */}
      <ReceiptModal
        tx={receiptTx}
        settings={data.settings}
        onClose={() => setReceiptTx(null)}
        onNotify={(msg) => notify(msg)}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
