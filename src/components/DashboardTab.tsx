import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Expense, RoutineTask, TabId, Transaction } from '../types';
import { ShopSummary } from '../hooks/useAppData';
import {
  formatDateShort,
  formatINR,
  getCurrentMonthPrefix,
  getLast7Days,
  getRoutineTodayISO,
  getTaskStatus,
  getTodayISO,
} from '../utils';

type TxFilter = 'all' | 'sale' | 'payment' | 'due';

interface DashboardTabProps {
  transactions: Transaction[];
  expenses: Expense[];
  shopSummaries: ShopSummary[];
  routineTasks: RoutineTask[];
  routineLogs: Record<string, string[]>;
  onSwitchTab: (tab: TabId) => void;
  onViewReceipt: (tx: Transaction) => void;
  onDeleteTx: (tx: Transaction) => void;
  onQuickCollect: (shopId: string) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  transactions,
  expenses,
  shopSummaries,
  routineTasks,
  routineLogs,
  onSwitchTab,
  onViewReceipt,
  onDeleteTx,
  onQuickCollect,
}) => {
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [txSearch, setTxSearch] = useState('');

  const today = getTodayISO();
  const monthPrefix = getCurrentMonthPrefix();
  const routineToday = getRoutineTodayISO();

  const metrics = useMemo(() => {
    let todaySales = 0;
    let todayOrders = 0;
    let todayCollection = 0;
    for (const tx of transactions) {
      if (tx.date === today) {
        if (tx.type === 'sale') {
          todaySales += tx.grandTotal;
          todayOrders += 1;
        }
        todayCollection += tx.paidAmount;
      }
    }

    let todayExpense = 0;
    let monthExpense = 0;
    for (const e of expenses) {
      if (e.date === today) todayExpense += e.amount;
      if (e.date.startsWith(monthPrefix)) monthExpense += e.amount;
    }

    let totalDue = 0;
    let dueShopsCount = 0;
    for (const s of shopSummaries) {
      if (s.balanceDue > 0) {
        totalDue += s.balanceDue;
        dueShopsCount += 1;
      }
    }

    const doneIds = routineLogs[routineToday] ?? [];
    const doneCount = routineTasks.filter((t) => doneIds.includes(t.id)).length;
    const totalTasks = routineTasks.length || 1;
    const routinePct = Math.round((doneCount / totalTasks) * 100);
    const overdueTasks = routineTasks.filter(
      (t) => getTaskStatus(t, routineToday, doneIds) === 'overdue'
    );

    return {
      todaySales,
      todayOrders,
      todayCollection,
      todayExpense,
      monthExpense,
      totalDue,
      dueShopsCount,
      doneCount,
      totalTasks: routineTasks.length,
      routinePct,
      overdueTasks,
    };
  }, [transactions, expenses, shopSummaries, routineTasks, routineLogs, today, monthPrefix, routineToday]);

  const weeklyChart = useMemo(() => {
    const days = getLast7Days();
    const series = days.map((dateStr) => {
      const sales = transactions
        .filter((t) => t.date === dateStr && t.type === 'sale')
        .reduce((sum, t) => sum + t.grandTotal, 0);
      const expense = expenses
        .filter((e) => e.date === dateStr)
        .reduce((sum, e) => sum + e.amount, 0);
      return {
        dateStr,
        label: formatDateShort(dateStr),
        sales,
        expense,
      };
    });
    const maxVal = Math.max(
      100,
      ...series.map((d) => Math.max(d.sales, d.expense))
    );
    return { series, maxVal };
  }, [transactions, expenses]);

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (txFilter === 'sale' && tx.type !== 'sale') return false;
        if (txFilter === 'payment' && tx.type !== 'payment') return false;
        if (txFilter === 'due' && !(tx.type === 'sale' && tx.dueAmount > 0))
          return false;
        if (!q) return true;
        return (
          tx.shopName.toLowerCase().includes(q) ||
          tx.village.toLowerCase().includes(q) ||
          tx.billNo.toLowerCase().includes(q) ||
          tx.phone.includes(q)
        );
      })
      .slice(0, 25);
  }, [transactions, txFilter, txSearch]);

  const hasChartActivity = weeklyChart.series.some(
    (d) => d.sales > 0 || d.expense > 0
  );

  return (
    <div className="space-y-5 animate-view">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-[#e2e7e2]">
          <div className="text-xs font-medium text-slate-500">आज की बिक्री</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5 tracking-tight">
            {formatINR(metrics.todaySales)}
          </div>
          <div className="text-xs text-[#1b5e20] font-medium mt-1 tabular-nums">
            {metrics.todayOrders} बिल आज
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#e2e7e2]">
          <div className="text-xs font-medium text-slate-500">आज का कलेक्शन</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1.5 tracking-tight">
            {formatINR(metrics.todayCollection)}
          </div>
          <div className="text-xs text-slate-500 mt-1">नकद / UPI / बैंक</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#e2e7e2]">
          <div className="text-xs font-medium text-slate-500">आज का खर्च</div>
          <div className="text-2xl font-bold text-rose-700 tabular-nums mt-1.5 tracking-tight">
            {formatINR(metrics.todayExpense)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            इस माह · {formatINR(metrics.monthExpense)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTab('shops')}
          className="text-left bg-white rounded-2xl p-4 border border-[#e2e7e2] hover:border-orange-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">कुल बकाया (Due)</div>
          <div className="text-2xl font-bold text-orange-700 tabular-nums mt-1.5 tracking-tight">
            {formatINR(metrics.totalDue)}
          </div>
          <div className="text-xs text-orange-700 font-medium mt-1 tabular-nums">
            {metrics.dueShopsCount} दुकानों पर बाक़ी
          </div>
        </button>
      </div>

      {/* Middle Split: Routine + Actions on Left, 7-day Trend on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => onSwitchTab('sale')}
              className="min-h-[60px] rounded-2xl bg-[#1b5e20] text-white px-2.5 py-3 font-semibold text-xs flex flex-col items-center justify-center gap-1 hover:bg-[#144a18] active:scale-[0.98] transition-all"
            >
              <Plus className="w-5 h-5" />
              <span>नई बिक्री</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('products')}
              className="min-h-[60px] rounded-2xl bg-white border border-[#e2e7e2] text-slate-900 px-2.5 py-3 font-semibold text-xs flex flex-col items-center justify-center gap-1 hover:bg-[#ebf3ec] active:scale-[0.98] transition-all"
            >
              <Package className="w-5 h-5 text-[#1b5e20]" />
              <span>प्रोडक्ट जोड़ें</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('routine')}
              className="min-h-[60px] rounded-2xl bg-white border border-[#e2e7e2] text-slate-900 px-2.5 py-3 font-semibold text-xs flex flex-col items-center justify-center gap-1 hover:bg-[#ebf3ec] active:scale-[0.98] transition-all"
            >
              <Clock className="w-5 h-5 text-[#1b5e20]" />
              <span>दिनचर्या</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('expenses')}
              className="min-h-[60px] rounded-2xl bg-white border border-[#e2e7e2] text-slate-900 px-2.5 py-3 font-semibold text-xs flex flex-col items-center justify-center gap-1 hover:bg-rose-50 active:scale-[0.98] transition-all"
            >
              <Wallet className="w-5 h-5 text-rose-700" />
              <span>खर्च जोड़ें</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('shops')}
              className="col-span-2 sm:col-span-1 min-h-[60px] rounded-2xl bg-white border border-[#e2e7e2] text-slate-900 px-2.5 py-3 font-semibold text-xs flex flex-col items-center justify-center gap-1 hover:bg-orange-50 active:scale-[0.98] transition-all"
            >
              <IndianRupee className="w-5 h-5 text-orange-700" />
              <span>खाता वसूली</span>
            </button>
          </div>

          {/* Routine Progress Card */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onSwitchTab('routine')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSwitchTab('routine');
            }}
            className="bg-white rounded-2xl p-4 border border-[#e2e7e2] hover:border-[#1b5e20]/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  आज की दिनचर्या प्रगति
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  3:30 AM – 3:30 AM शेड्यूल · देखने के लिए टैप करें
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-sm font-bold text-[#1b5e20] tabular-nums">
                  {metrics.doneCount}/{metrics.totalTasks} ({metrics.routinePct}%)
                </span>
              </div>
            </div>
            <div className="mt-3 w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1b5e20] rounded-full transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${metrics.routinePct / 100})` }}
              />
            </div>
          </div>

          {/* Overdue Routine Alert Banner */}
          {metrics.overdueTasks.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-amber-900">
                    अधूरे काम का रिमाइंडर ({metrics.overdueTasks.length})
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5 leading-relaxed truncate">
                    {metrics.overdueTasks
                      .slice(0, 2)
                      .map((t) => t.name)
                      .join(', ')}
                    {metrics.overdueTasks.length > 2
                      ? ` और ${metrics.overdueTasks.length - 2} अन्य`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('routine')}
                className="shrink-0 min-h-[38px] px-3.5 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors whitespace-nowrap"
              >
                देखें
              </button>
            </div>
          )}
        </div>

        {/* 7-day Sales vs Expense Chart */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-4 border border-[#e2e7e2] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-slate-900">
              पिछले 7 दिन (बिक्री बनाम खर्च)
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1b5e20]" />
                बिक्री
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                खर्च
              </span>
            </div>
          </div>

          {hasChartActivity ? (
            <div className="flex-1 flex items-end justify-between gap-2 pt-4 min-h-[156px]">
              {weeklyChart.series.map((day) => {
                const salesH = Math.round(
                  (day.sales / weeklyChart.maxVal) * 100
                );
                const expH = Math.round(
                  (day.expense / weeklyChart.maxVal) * 100
                );
                return (
                  <div
                    key={day.dateStr}
                    className="flex-1 flex flex-col items-center gap-1.5"
                    title={`${day.label}: बिक्री ${formatINR(day.sales)} · खर्च ${formatINR(day.expense)}`}
                  >
                    <div className="w-full h-28 flex items-end justify-center gap-1">
                      <div
                        className="w-2.5 sm:w-3 rounded-t-sm bg-[#1b5e20] transition-all"
                        style={{
                          height: `${day.sales > 0 ? Math.max(8, salesH) : 2}%`,
                          opacity: day.sales > 0 ? 1 : 0.18,
                        }}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t-sm bg-rose-600 transition-all"
                        style={{
                          height: `${day.expense > 0 ? Math.max(8, expH) : 2}%`,
                          opacity: day.expense > 0 ? 1 : 0.18,
                        }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 min-h-[156px] flex flex-col items-center justify-center text-center text-sm text-slate-500 px-4">
              <p>पहली बिक्री या खर्च जोड़ने पर 7 दिनों का ग्राफ़ यहाँ दिखेगा।</p>
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            हाल के लेन-देन
          </h2>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(
              [
                ['all', 'सभी'],
                ['sale', 'बिक्री'],
                ['payment', 'कलेक्शन'],
                ['due', 'बाक़ी बिल'],
              ] as [TxFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTxFilter(id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  txFilter === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={txSearch}
            onChange={(e) => setTxSearch(e.target.value)}
            placeholder="दुकान / किसान नाम, गाँव या बिल नं. खोजें..."
            className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl pl-10 pr-4 text-sm outline-none focus:border-[#1b5e20] focus:bg-white transition-colors"
          />
        </div>

        {filteredTx.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              कोई लेन-देन नहीं मिला
            </p>
            <p className="text-xs text-slate-500">
              नई बिक्री जोड़ने के लिए नीचे बटन दबाएं।
            </p>
            <button
              type="button"
              onClick={() => onSwitchTab('sale')}
              className="mt-2 inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#1b5e20] text-white text-xs font-semibold hover:bg-[#144a18] transition-colors"
            >
              <span>नई बिक्री बनाएं</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTx.map((tx) => (
              <div
                key={tx.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onViewReceipt(tx)}
                  className="text-left min-w-0 flex-1 group"
                >
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 group-hover:text-[#1b5e20] transition-colors truncate">
                      {tx.shopName}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {tx.billNo}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                    <span>{formatDateShort(tx.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tx.type === 'sale' ? 'बिक्री बिल' : 'बकाया वसूली'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tx.payMode}</span>
                    {tx.village && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{tx.village}</span>
                      </>
                    )}
                  </div>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="sm:text-right">
                    {tx.type === 'sale' ? (
                      <>
                        <div className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatINR(tx.grandTotal)}
                        </div>
                        <div
                          className={`text-xs font-medium tabular-nums ${
                            tx.dueAmount > 0
                              ? 'text-orange-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {tx.dueAmount > 0
                            ? `बाक़ी ${formatINR(tx.dueAmount)}`
                            : 'पूरा भुगतान'}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-bold text-emerald-700 tabular-nums">
                          +{formatINR(tx.paidAmount)}
                        </div>
                        <div className="text-xs text-slate-500">वसूली प्राप्त</div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {tx.type === 'sale' && tx.dueAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => onQuickCollect(tx.shopId)}
                        className="min-h-[38px] px-2.5 rounded-lg bg-orange-50 text-orange-800 text-xs font-semibold hover:bg-orange-100 transition-colors whitespace-nowrap"
                      >
                        वसूली
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewReceipt(tx)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors whitespace-nowrap"
                    >
                      रसीद
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTx(tx)}
                      className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors"
                      aria-label="लेन-देन हटाएं"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
