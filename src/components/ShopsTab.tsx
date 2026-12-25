import React, { useEffect, useMemo, useState } from 'react';
import {
  IndianRupee,
  Phone,
  Plus,
  Search,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { PAYMENT_MODES } from '../constants';
import { PaymentMode, StoreSettings, Transaction } from '../types';
import { ShopSummary } from '../hooks/useAppData';
import {
  buildWhatsAppUrl,
  formatDateFull,
  formatDateShort,
  formatINR,
  getTodayISO,
} from '../utils';

interface ShopsTabProps {
  shops: ShopSummary[];
  transactions: Transaction[];
  settings: StoreSettings;
  quickCollectShopId: string | null;
  onClearQuickCollect: () => void;
  onSaveShop: (payload: {
    id?: string;
    name: string;
    phone: string;
    village: string;
    openingDue: number;
  }) => void;
  onDeleteShop: (shop: ShopSummary) => void;
  onCollectPayment: (payload: {
    shopId: string;
    amount: number;
    date: string;
    payMode: PaymentMode;
    note: string;
  }) => Transaction | null;
  onViewReceipt: (tx: Transaction) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type ShopFilter = 'all' | 'due' | 'settled';

export const ShopsTab: React.FC<ShopsTabProps> = ({
  shops,
  transactions,
  settings,
  quickCollectShopId,
  onClearQuickCollect,
  onSaveShop,
  onDeleteShop,
  onCollectPayment,
  onViewReceipt,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ShopFilter>('all');

  // Add Shop Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newVillage, setNewVillage] = useState('');
  const [newOpeningDue, setNewOpeningDue] = useState('');

  // Collect Payment Modal
  const [collectShopId, setCollectShopId] = useState<string | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectDate, setCollectDate] = useState(getTodayISO);
  const [collectMode, setCollectMode] = useState<PaymentMode>('Cash');
  const [collectNote, setCollectNote] = useState('');

  // Statement Drawer
  const [statementShopId, setStatementShopId] = useState<string | null>(null);

  useEffect(() => {
    if (quickCollectShopId) {
      const target = shops.find((s) => s.id === quickCollectShopId);
      if (target) {
        setCollectShopId(target.id);
        setCollectAmount(target.balanceDue > 0 ? String(target.balanceDue) : '');
        setCollectDate(getTodayISO());
        setCollectMode('Cash');
        setCollectNote('');
      }
      onClearQuickCollect();
    }
  }, [quickCollectShopId, shops, onClearQuickCollect]);

  const totalDue = useMemo(
    () => shops.reduce((sum, s) => sum + Math.max(0, s.balanceDue), 0),
    [shops]
  );

  const filteredShops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shops.filter((s) => {
      if (filter === 'due' && s.balanceDue <= 0) return false;
      if (filter === 'settled' && s.balanceDue > 0) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.village.toLowerCase().includes(q) ||
        s.phone.includes(q)
      );
    });
  }, [shops, filter, search]);

  const collectShop = useMemo(
    () => shops.find((s) => s.id === collectShopId) ?? null,
    [shops, collectShopId]
  );

  const statementShop = useMemo(
    () => shops.find((s) => s.id === statementShopId) ?? null,
    [shops, statementShopId]
  );

  const statementTx = useMemo(
    () =>
      statementShop
        ? transactions.filter((t) => t.shopId === statementShop.id)
        : [],
    [transactions, statementShop]
  );

  const handleCreateShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onNotify('दुकान या किसान का नाम लिखें', 'error');
      return;
    }
    onSaveShop({
      name: newName,
      phone: newPhone,
      village: newVillage,
      openingDue: Math.max(0, Number(newOpeningDue) || 0),
    });
    setNewName('');
    setNewPhone('');
    setNewVillage('');
    setNewOpeningDue('');
    setShowAddForm(false);
    onNotify('दुकान खाता बही में जुड़ गई');
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectShop) return;
    const amt = Number(collectAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onNotify('कृपया सही राशि लिखें', 'error');
      return;
    }
    const tx = onCollectPayment({
      shopId: collectShop.id,
      amount: amt,
      date: collectDate,
      payMode: collectMode,
      note: collectNote,
    });
    setCollectShopId(null);
    if (tx) {
      onNotify(`${formatINR(amt)} वसूली दर्ज हो गई`);
      onViewReceipt(tx);
    }
  };

  const getReminderUrl = (shop: ShopSummary) => {
    const msg = [
      `नमस्ते *${shop.name}* जी,`,
      `${settings.storeName}${settings.subtitle ? ` (${settings.subtitle})` : ''} से आपका बकाया विवरण:`,
      `कुल बकाया राशि: *${formatINR(shop.balanceDue)}*`,
      settings.upiId ? `UPI पेमेंट: ${settings.upiId}` : '',
      `कृपया सुविधा अनुसार भुगतान करें। धन्यवाद!`,
    ]
      .filter(Boolean)
      .join('\n');
    return buildWhatsAppUrl(shop.phone, msg);
  };

  return (
    <div className="space-y-5 animate-view">
      {/* Header Summary */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            दुकानें व बकाया खाता बही
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            कुल ग्राहक: {shops.length} · कुल बकाया:{' '}
            <span className="font-bold text-orange-700">
              {formatINR(totalDue)}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>नई दुकान जोड़ें</span>
        </button>
      </div>

      {/* Add Shop Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateShop}
          className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-3 animate-view"
        >
          <h3 className="text-sm font-bold text-slate-900">
            नया ग्राहक / दुकान खाता
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="दुकान / किसान का नाम *"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
            <input
              type="tel"
              maxLength={10}
              value={newPhone}
              onChange={(e) =>
                setNewPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              placeholder="मोबाइल नं. (10 अंक)"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
            <input
              type="text"
              value={newVillage}
              onChange={(e) => setNewVillage(e.target.value)}
              placeholder="गाँव / पता"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
            <input
              type="number"
              min="0"
              value={newOpeningDue}
              onChange={(e) => setNewOpeningDue(e.target.value)}
              placeholder="पुराना बकाया (₹) — वैकल्पिक"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[42px] px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold"
            >
              रद्द
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18]"
            >
              सेव करें
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="नाम, गाँव या मोबाइल खोजें..."
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl pl-10 pr-4 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(
              [
                ['all', 'सभी'],
                ['due', 'केवल बाक़ी'],
                ['settled', 'चुक्ता'],
              ] as [ShopFilter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredShops.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              कोई दुकान या ग्राहक नहीं मिला
            </p>
            <p className="text-xs text-slate-500">
              नई बिक्री बनाने पर ग्राहक का खाता यहाँ स्वतः जुड़ जाएगा।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredShops.map((shop) => (
              <div
                key={shop.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setStatementShopId(shop.id)}
                  className="text-left min-w-0 flex-1 group"
                >
                  <div className="text-sm font-bold text-slate-900 group-hover:text-[#1b5e20] transition-colors truncate">
                    {shop.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center flex-wrap gap-x-1.5">
                    {shop.village && <span>{shop.village}</span>}
                    {shop.village && shop.phone && (
                      <span aria-hidden="true">·</span>
                    )}
                    {shop.phone && (
                      <span className="tabular-nums">{shop.phone}</span>
                    )}
                    {(shop.village || shop.phone) && (
                      <span aria-hidden="true">·</span>
                    )}
                    <span className="tabular-nums">
                      कुल बिक्री {formatINR(shop.totalSales)}
                    </span>
                  </div>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
                  <div className="sm:text-right">
                    <div
                      className={`text-base font-bold tabular-nums ${
                        shop.balanceDue > 0
                          ? 'text-orange-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {shop.balanceDue > 0
                        ? formatINR(shop.balanceDue)
                        : 'चुक्ता'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {shop.balanceDue > 0 ? 'बकाया राशि' : 'कोई बाक़ी नहीं'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {shop.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCollectShopId(shop.id);
                          setCollectAmount(String(shop.balanceDue));
                          setCollectDate(getTodayISO());
                          setCollectMode('Cash');
                          setCollectNote('');
                        }}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg bg-[#1b5e20] text-white text-xs font-semibold hover:bg-[#144a18] transition-colors whitespace-nowrap"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        <span>वसूली</span>
                      </button>
                    )}
                    {shop.balanceDue > 0 && (
                      <a
                        href={getReminderUrl(shop)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 flex items-center justify-center transition-colors"
                        title="WhatsApp बकाया रिमाइंडर"
                        aria-label="WhatsApp रिमाइंडर"
                      >
                        <Share2 className="w-4 h-4" />
                      </a>
                    )}
                    {shop.phone && (
                      <a
                        href={`tel:${shop.phone}`}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center transition-colors"
                        title="कॉल करें"
                        aria-label="कॉल करें"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteShop(shop)}
                      className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors"
                      aria-label="खाता हटाएं"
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

      {/* Collect Payment Modal */}
      {collectShop && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSubmitPayment}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-[#e2e7e2] space-y-4 animate-view"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  बकाया वसूली दर्ज करें
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {collectShop.name} · बाक़ी {formatINR(collectShop.balanceDue)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollectShopId(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  प्राप्त राशि (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full min-h-[46px] bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 text-base font-bold text-emerald-900 tabular-nums outline-none focus:border-emerald-700 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  तारीख
                </label>
                <input
                  type="date"
                  value={collectDate}
                  onChange={(e) => setCollectDate(e.target.value)}
                  className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm outline-none focus:border-[#1b5e20]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                माध्यम
              </label>
              <select
                value={collectMode}
                onChange={(e) => setCollectMode(e.target.value as PaymentMode)}
                className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm outline-none focus:border-[#1b5e20]"
              >
                {PAYMENT_MODES.filter((m) => m.value !== 'Credit').map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={collectNote}
              onChange={(e) => setCollectNote(e.target.value)}
              placeholder="टिप्पणी (वैकल्पिक)"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20]"
            />

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#1b5e20] text-white text-sm font-bold hover:bg-[#144a18] transition-colors"
            >
              वसूली सेव करें व रसीद देखें
            </button>
          </form>
        </div>
      )}

      {/* Statement Drawer */}
      {statementShop && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]">
          <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-[#e2e7e2] animate-view">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e7e2]">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {statementShop.name} — खाता विवरण
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  बकाया:{' '}
                  <span className="font-bold text-orange-700">
                    {formatINR(statementShop.balanceDue)}
                  </span>{' '}
                  · कुल बिक्री: {formatINR(statementShop.totalSales)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStatementShopId(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-2">
              {statementShop.openingDue > 0 && (
                <div className="flex justify-between items-center py-2.5 px-3 rounded-xl bg-amber-50 text-xs">
                  <span className="font-semibold text-amber-900">
                    प्रारंभिक बकाया (Opening Due)
                  </span>
                  <span className="font-bold text-amber-900 tabular-nums">
                    {formatINR(statementShop.openingDue)}
                  </span>
                </div>
              )}

              {statementTx.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  इस खाते में अभी कोई लेन-देन नहीं है।
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {statementTx.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setStatementShopId(null);
                        onViewReceipt(tx);
                      }}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-lg px-2 transition-colors"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900 tabular-nums">
                          {tx.billNo} ·{' '}
                          {tx.type === 'sale' ? 'बिक्री बिल' : 'वसूली'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatDateFull(tx.date)} · {tx.payMode}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        {tx.type === 'sale' ? (
                          <>
                            <div className="text-sm font-bold text-slate-900">
                              {formatINR(tx.grandTotal)}
                            </div>
                            <div className="text-xs text-orange-700">
                              {tx.dueAmount > 0
                                ? `बाक़ी ${formatINR(tx.dueAmount)}`
                                : 'चुक्ता'}
                            </div>
                          </>
                        ) : (
                          <div className="text-sm font-bold text-emerald-700">
                            +{formatINR(tx.paidAmount)}
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
