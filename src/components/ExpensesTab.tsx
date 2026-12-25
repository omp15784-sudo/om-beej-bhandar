import React, { useMemo, useState } from 'react';
import { Pencil, Share2, Trash2, Wallet } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../constants';
import { Expense, ExpenseCategory, StoreSettings } from '../types';
import {
  buildWhatsAppUrl,
  formatDateFull,
  formatDateShort,
  formatINR,
  getCurrentMonthPrefix,
  getTodayISO,
} from '../utils';

interface ExpensesTabProps {
  expenses: Expense[];
  settings: StoreSettings;
  onSaveExpense: (
    payload: Omit<Expense, 'id' | 'createdAt'> & { id?: string }
  ) => void;
  onDeleteExpense: (expense: Expense) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type ViewScope = 'date' | 'month' | 'all';

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  expenses,
  settings,
  onSaveExpense,
  onDeleteExpense,
  onNotify,
}) => {
  const today = getTodayISO();
  const monthPrefix = getCurrentMonthPrefix();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<ExpenseCategory>('चाय/नाश्ता');
  const [note, setNote] = useState('');

  const [scope, setScope] = useState<ViewScope>('date');
  const [filterDate, setFilterDate] = useState(today);

  const summary = useMemo(() => {
    let todayTotal = 0;
    let monthTotal = 0;
    const catTotals = new Map<ExpenseCategory, number>();
    for (const e of expenses) {
      if (e.date === today) todayTotal += e.amount;
      if (e.date.startsWith(monthPrefix)) {
        monthTotal += e.amount;
        catTotals.set(e.category, (catTotals.get(e.category) ?? 0) + e.amount);
      }
    }
    let topCat: { name: ExpenseCategory; total: number } | null = null;
    for (const [name, total] of catTotals.entries()) {
      if (!topCat || total > topCat.total) topCat = { name, total };
    }
    return { todayTotal, monthTotal, topCat, catTotals };
  }, [expenses, today, monthPrefix]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (scope === 'date') return e.date === filterDate;
      if (scope === 'month') return e.date.startsWith(monthPrefix);
      return true;
    });
  }, [expenses, scope, filterDate, monthPrefix]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const whatsAppHref = useMemo(() => {
    const label =
      scope === 'date'
        ? formatDateFull(filterDate)
        : scope === 'month'
          ? `इस माह (${monthPrefix})`
          : 'सभी खर्च';
    const lines = [
      `*${settings.storeName} — खर्च रिपोर्ट*`,
      `अवधि: ${label}`,
      `───────────────`,
      ...filteredExpenses.map(
        (e, i) =>
          `${i + 1}. ${e.category}${e.note ? ` (${e.note})` : ''} — ${formatINR(e.amount)}`
      ),
      `───────────────`,
      `*कुल खर्च: ${formatINR(filteredTotal)}*`,
    ];
    return buildWhatsAppUrl('', lines.join('\n'));
  }, [settings.storeName, scope, filterDate, monthPrefix, filteredExpenses, filteredTotal]);

  const resetForm = () => {
    setEditingId(null);
    setAmount('');
    setDate(today);
    setCategory('चाय/नाश्ता');
    setNote('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      onNotify('कृपया सही खर्च राशि लिखें', 'error');
      return;
    }
    onSaveExpense({
      id: editingId ?? undefined,
      amount: Math.round(num),
      date: date || today,
      category,
      note,
    });
    onNotify(editingId ? 'खर्च अपडेट हो गया' : 'खर्च सेव हो गया');
    if (scope === 'date' && date) setFilterDate(date);
    resetForm();
  };

  const startEdit = (item: Expense) => {
    setEditingId(item.id);
    setAmount(String(item.amount));
    setDate(item.date);
    setCategory(item.category);
    setNote(item.note);
  };

  return (
    <div className="space-y-5 animate-view">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-[#e2e7e2]">
          <div className="text-xs font-medium text-slate-500">आज का कुल खर्च</div>
          <div className="text-2xl font-bold text-rose-700 tabular-nums mt-1.5">
            {formatINR(summary.todayTotal)}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#e2e7e2]">
          <div className="text-xs font-medium text-slate-500">इस महीने का खर्च</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatINR(summary.monthTotal)}
          </div>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white rounded-2xl p-4 border border-[#e2e7e2]">
          <div className="text-xs font-medium text-slate-500">
            सबसे बड़ा खर्च (इस माह)
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1.5 truncate">
            {summary.topCat
              ? `${summary.topCat.name} · ${formatINR(summary.topCat.total)}`
              : 'कोई डेटा नहीं'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4 lg:sticky lg:top-6"
        >
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'खर्च एडिट करें' : 'नया खर्च लिखें'}
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                राशि (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="जैसे: 50"
                className="w-full min-h-[46px] bg-rose-50/60 border border-rose-200 rounded-xl px-3.5 text-base font-bold text-rose-900 tabular-nums outline-none focus:border-rose-600 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                तारीख
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              श्रेणी
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm font-medium outline-none focus:border-[#1b5e20] focus:bg-white"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              विवरण
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="जैसे: बाइक पेट्रोल, होटल चाय"
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="submit"
              className="min-h-[46px] rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] active:scale-[0.98] transition-all"
            >
              {editingId ? 'अपडेट करें' : 'खर्च सेव करें'}
            </button>
            <a
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] rounded-xl bg-[#15803d] text-white text-sm font-semibold hover:bg-[#166534] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>WhatsApp भेजें</span>
            </a>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="w-full min-h-[42px] rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200 transition-colors"
            >
              एडिट रद्द करें
            </button>
          )}
        </form>

        {/* Expense List */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                खर्च का ब्योरा
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                कुल दिखाया गया: {formatINR(filteredTotal)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    ['date', 'तारीख'],
                    ['month', 'इस माह'],
                    ['all', 'सभी'],
                  ] as [ViewScope, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setScope(id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      scope === id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {scope === 'date' && (
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="min-h-[40px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-2.5 text-xs font-semibold outline-none focus:border-[#1b5e20]"
                />
              )}
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Wallet className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-600">
                इस अवधि में कोई खर्च दर्ज नहीं है
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {exp.note || exp.category}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{exp.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateShort(exp.date)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-rose-700 tabular-nums">
                      -{formatINR(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEdit(exp)}
                      className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors"
                      aria-label="एडिट करें"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp)}
                      className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors"
                      aria-label="हटाएं"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
