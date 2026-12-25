import React, { useMemo, useState } from 'react';
import { Plus, Receipt, Share2, Trash2 } from 'lucide-react';
import { PAYMENT_MODES, PRODUCT_UNITS } from '../constants';
import {
  PaymentMode,
  Product,
  ProductUnit,
  SaleItem,
  Transaction,
} from '../types';
import { ShopSummary } from '../hooks/useAppData';
import { formatINR, getTodayISO, uid } from '../utils';

interface CartRow {
  id: string;
  productId: string;
  name: string;
  qty: string;
  unit: ProductUnit;
  rate: string;
}

function makeEmptyRow(): CartRow {
  return {
    id: uid('row'),
    productId: '',
    name: '',
    qty: '1',
    unit: 'पैकेट',
    rate: '',
  };
}

interface NewSaleTabProps {
  shops: ShopSummary[];
  products: Product[];
  onSaveSale: (payload: {
    existingShopId?: string;
    shopName: string;
    phone: string;
    village: string;
    date: string;
    items: SaleItem[];
    discount: number;
    paidAmount: number;
    payMode: PaymentMode;
    note: string;
  }) => Transaction;
  onOpenReceipt: (tx: Transaction) => void;
  onOpenProducts: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const NewSaleTab: React.FC<NewSaleTabProps> = ({
  shops,
  products,
  onSaveSale,
  onOpenReceipt,
  onOpenProducts,
  onNotify,
}) => {
  const [selectedShopId, setSelectedShopId] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [date, setDate] = useState(getTodayISO);

  const [rows, setRows] = useState<CartRow[]>([makeEmptyRow()]);
  const [discount, setDiscount] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('Cash');
  const [note, setNote] = useState('');

  const selectedShop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) ?? null,
    [shops, selectedShopId]
  );

  const handleSelectShop = (id: string) => {
    setSelectedShopId(id);
    if (!id) {
      setShopName('');
      setPhone('');
      setVillage('');
      return;
    }
    const found = shops.find((s) => s.id === id);
    if (found) {
      setShopName(found.name);
      setPhone(found.phone);
      setVillage(found.village);
    }
  };

  const updateRow = (id: string, patch: Partial<CartRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  };

  const pickProduct = (rowId: string, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) {
      updateRow(rowId, { productId: '' });
      return;
    }
    updateRow(rowId, {
      productId: product.id,
      name: product.name,
      unit: product.unit,
      rate: String(product.rate),
    });
  };

  const removeRow = (id: string) => {
    setRows((prev) =>
      prev.length <= 1 ? [makeEmptyRow()] : prev.filter((r) => r.id !== id)
    );
  };

  const subtotal = useMemo(() => {
    return rows.reduce((sum, r) => {
      const qty = Number(r.qty) || 0;
      const rate = Number(r.rate) || 0;
      return sum + Math.max(0, qty) * Math.max(0, rate);
    }, 0);
  }, [rows]);

  const discountNum = Math.max(0, Math.min(Number(discount) || 0, subtotal));
  const grandTotal = Math.max(0, subtotal - discountNum);
  const paidNum = Math.max(0, Math.min(Number(paidAmount) || 0, grandTotal));
  const dueAmount = Math.max(0, grandTotal - paidNum);

  const resetForm = () => {
    setSelectedShopId('');
    setShopName('');
    setPhone('');
    setVillage('');
    setDate(getTodayISO());
    setRows([makeEmptyRow()]);
    setDiscount('');
    setPaidAmount('');
    setPayMode('Cash');
    setNote('');
  };

  const handleSave = (openReceiptAfter: boolean) => {
    if (!shopName.trim()) {
      onNotify('कृपया दुकान या किसान का नाम लिखें', 'error');
      return;
    }
    const validItems: SaleItem[] = rows
      .filter((r) => r.name.trim() && (Number(r.qty) || 0) > 0 && (Number(r.rate) || 0) >= 0)
      .map((r) => {
        const qty = Number(r.qty);
        const rate = Number(r.rate);
        return {
          id: uid('it'),
          productId: r.productId || undefined,
          name: r.name.trim(),
          qty,
          unit: r.unit,
          rate,
          total: Math.round(qty * rate),
        };
      });

    if (validItems.length === 0) {
      onNotify('कृपया कम से कम एक आइटम जोड़ें', 'error');
      return;
    }

    const tx = onSaveSale({
      existingShopId: selectedShopId || undefined,
      shopName,
      phone,
      village,
      date,
      items: validItems,
      discount: discountNum,
      paidAmount: payMode === 'Credit' && paidAmount === '' ? 0 : paidNum,
      payMode,
      note,
    });

    onNotify(`बिल ${tx.billNo} सेव हो गया`);
    resetForm();
    if (openReceiptAfter) {
      onOpenReceipt(tx);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-view">
      {/* Left: Customer & Items */}
      <div className="lg:col-span-8 space-y-5">
        {/* Customer Card */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              ग्राहक / दुकानदार विवरण
            </h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[38px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-2.5 text-xs font-semibold outline-none focus:border-[#1b5e20]"
            />
          </div>

          {shops.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                पुरानी दुकान चुनें (वैकल्पिक)
              </label>
              <select
                value={selectedShopId}
                onChange={(e) => handleSelectShop(e.target.value)}
                className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
              >
                <option value="">-- नई दुकान / किसान जोड़ें --</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.village ? ` (${s.village})` : ''}
                    {s.balanceDue > 0 ? ` — बाक़ी ${formatINR(s.balanceDue)}` : ''}
                  </option>
                ))}
              </select>
              {selectedShop && selectedShop.balanceDue > 0 && (
                <p className="text-xs font-semibold text-orange-700 mt-1.5 tabular-nums">
                  पिछला बकाया: {formatINR(selectedShop.balanceDue)}
                </p>
              )}
            </div>
          )}

          <input
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="दुकान / किसान का नाम *"
            className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="tel"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="मोबाइल नं. (10 अंक)"
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="गाँव / पता"
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
        </div>

        {/* Cart Items */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              प्रोडक्ट जोड़ें (बिल आइटम)
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenProducts}
                className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                स्टॉक / फोटो
              </button>
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, makeEmptyRow()])}
                className="inline-flex items-center gap-1 min-h-[38px] px-3.5 rounded-xl bg-[#ebf3ec] text-[#1b5e20] text-xs font-bold hover:bg-green-100 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>आइटम जोड़ें</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {rows.map((row, idx) => {
              const rowTotal =
                (Number(row.qty) || 0) * (Number(row.rate) || 0);
              const linkedProduct = row.productId
                ? products.find((p) => p.id === row.productId)
                : undefined;
              return (
                <div
                  key={row.id}
                  className="py-3.5 first:pt-0 last:pb-0 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {linkedProduct?.photoData && (
                        <img
                          src={linkedProduct.photoData}
                          alt={linkedProduct.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover border border-[#e2e7e2] shrink-0"
                        />
                      )}
                      <span className="text-xs font-semibold text-slate-500">
                        आइटम #{idx + 1}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-900 tabular-nums">
                        {formatINR(rowTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors"
                        aria-label="आइटम हटाएं"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {products.length > 0 && (
                    <select
                      value={row.productId}
                      onChange={(e) => pickProduct(row.id, e.target.value)}
                      className="w-full min-h-[42px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-xs font-medium text-slate-700 outline-none focus:border-[#1b5e20]"
                    >
                      <option value="">स्टॉक से चुनें (या नीचे नाम लिखें)</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatINR(p.rate)}/{p.unit} (स्टॉक: {p.stock})
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    type="text"
                    value={row.name}
                    onChange={(e) => updateRow(row.id, { name: e.target.value })}
                    placeholder="प्रोडक्ट का नाम (जैसे: धान बीज, यूरिया)"
                    className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
                  />

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        मात्रा
                      </label>
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        value={row.qty}
                        onChange={(e) => updateRow(row.id, { qty: e.target.value })}
                        className="w-full min-h-[42px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm font-semibold tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        इकाई
                      </label>
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          updateRow(row.id, {
                            unit: e.target.value as ProductUnit,
                          })
                        }
                        className="w-full min-h-[42px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-2 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
                      >
                        {PRODUCT_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        रेट (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.rate}
                        onChange={(e) =>
                          updateRow(row.id, { rate: e.target.value })
                        }
                        placeholder="0"
                        className="w-full min-h-[42px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm font-semibold tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Bill Summary */}
      <div className="lg:col-span-4 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4 lg:sticky lg:top-6">
        <h2 className="text-base font-bold text-slate-900">बिल सारांश</h2>

        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-slate-600">उप-योग (Subtotal)</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {formatINR(subtotal)}
            </span>
          </div>

          <div className="flex justify-between items-center gap-3">
            <span className="text-slate-600">छूट / डिस्काउंट (₹)</span>
            <input
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="0"
              className="w-28 min-h-[38px] text-right bg-[#f4f6f4] border border-[#e2e7e2] rounded-lg px-2.5 text-sm font-semibold tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-slate-100">
            <span className="text-base font-bold text-slate-900">कुल बिल</span>
            <span className="text-xl font-bold text-slate-900 tabular-nums">
              {formatINR(grandTotal)}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-600">
              आज प्राप्त राशि (₹)
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setPaidAmount(String(Math.round(grandTotal)));
                  if (payMode === 'Credit') setPayMode('Cash');
                }}
                className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-semibold hover:bg-emerald-100"
              >
                पूरा
              </button>
              <button
                type="button"
                onClick={() =>
                  setPaidAmount(String(Math.round(grandTotal / 2)))
                }
                className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold hover:bg-slate-200"
              >
                आधा
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaidAmount('0');
                  setPayMode('Credit');
                }}
                className="px-2 py-1 rounded-md bg-orange-50 text-orange-800 text-[11px] font-semibold hover:bg-orange-100"
              >
                उधार
              </button>
            </div>
          </div>

          <input
            type="number"
            min="0"
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            placeholder="0"
            className="w-full min-h-[46px] bg-emerald-50/70 border border-emerald-200 rounded-xl px-3.5 text-base font-bold text-emerald-900 tabular-nums outline-none focus:border-emerald-700 focus:bg-white"
          />

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              पेमेंट माध्यम
            </label>
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value as PaymentMode)}
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm font-medium outline-none focus:border-[#1b5e20] focus:bg-white"
            >
              {PAYMENT_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-between items-center bg-orange-50 border border-orange-200 rounded-xl px-3.5 py-3">
          <span className="text-sm font-bold text-orange-900">
            बाक़ी राशि (Due)
          </span>
          <span className="text-lg font-bold text-orange-700 tabular-nums">
            {formatINR(dueAmount)}
          </span>
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="नोट / टिप्पणी (वैकल्पिक)"
          className="w-full min-h-[42px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-xs outline-none focus:border-[#1b5e20] focus:bg-white"
        />

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="w-full min-h-[48px] rounded-xl bg-[#1b5e20] text-white text-sm font-bold hover:bg-[#144a18] active:scale-[0.98] flex items-center justify-center gap-2 transition-all"
          >
            <Receipt className="w-4 h-4" />
            <span>बिल सेव करें</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="w-full min-h-[48px] rounded-xl bg-[#15803d] text-white text-sm font-bold hover:bg-[#166534] active:scale-[0.98] flex items-center justify-center gap-2 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>सेव करें और WhatsApp रसीद भेजें</span>
          </button>
        </div>
      </div>
    </div>
  );
};
