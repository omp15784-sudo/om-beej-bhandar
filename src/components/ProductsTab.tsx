import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ImageOff,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PRODUCT_CATEGORIES, PRODUCT_UNITS } from '../constants';
import { Product, ProductCategory, ProductUnit } from '../types';
import { compressProductImage, formatINR } from '../utils';

interface ProductsTabProps {
  products: Product[];
  onSaveProduct: (payload: Omit<Product, 'id'> & { id?: string }) => void;
  onRemoveProductPhoto: (product: Product) => void;
  onAdjustStock: (id: string, delta: number) => void;
  onDeleteProduct: (product: Product) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({
  products,
  onSaveProduct,
  onRemoveProductPhoto,
  onAdjustStock,
  onDeleteProduct,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ProductCategory>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('बीज');
  const [unit, setUnit] = useState<ProductUnit>('पैकेट');
  const [rate, setRate] = useState('');
  const [stock, setStock] = useState('');
  const [lowStockAt, setLowStockAt] = useState('5');
  const [photoData, setPhotoData] = useState<string | undefined>(undefined);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const formRef = useRef<HTMLFormElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, catFilter, search]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.lowStockAt).length,
    [products]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('बीज');
    setUnit('पैकेट');
    setRate('');
    setStock('');
    setLowStockAt('5');
    setPhotoData(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const compressed = await compressProductImage(file);
      setPhotoData(compressed);
      onNotify('फोटो जुड़ गई — अब प्रोडक्ट सेव करें');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'फोटो अपलोड नहीं हो सकी',
        'error'
      );
    } finally {
      setProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('प्रोडक्ट का नाम लिखें', 'error');
      return;
    }
    const r = Number(rate);
    if (!Number.isFinite(r) || r < 0) {
      onNotify('सही रेट (₹) लिखें', 'error');
      return;
    }
    onSaveProduct({
      id: editingId ?? undefined,
      name: name.trim(),
      category,
      unit,
      rate: Math.round(r),
      stock: Math.max(0, Number(stock) || 0),
      lowStockAt: Math.max(0, Number(lowStockAt) || 5),
      photoData,
    });
    onNotify(editingId ? 'प्रोडक्ट अपडेट हो गया' : 'प्रोडक्ट स्टॉक में जुड़ गया');
    resetForm();
  };

  const startEdit = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setCategory(p.category);
    setUnit(p.unit);
    setRate(String(p.rate));
    setStock(String(p.stock));
    setLowStockAt(String(p.lowStockAt));
    setPhotoData(p.photoData);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-view">
      {/* Add/Edit Product Form */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-3.5 lg:sticky lg:top-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'प्रोडक्ट एडिट करें' : 'नया प्रोडक्ट जोड़ें'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              नया जोड़ें
            </button>
          )}
        </div>

        {/* Photo Upload & Preview */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600">
            प्रोडक्ट फोटो (वैकल्पिक)
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />

          {photoData ? (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#f4f6f4] border border-[#e2e7e2]">
              <img
                src={photoData}
                alt="प्रोडक्ट फोटो प्रीव्यू"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200 bg-white"
              />
              <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processingPhoto}
                  className="min-h-[34px] px-3 rounded-lg bg-white border border-[#e2e7e2] text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  {processingPhoto ? 'प्रोसेस हो रहा है...' : 'फोटो बदलें'}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoData(undefined)}
                  className="min-h-[34px] px-3 rounded-lg bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 inline-flex items-center justify-center gap-1 transition-colors"
                >
                  <ImageOff className="w-3.5 h-3.5" />
                  <span>फोटो हटाएं</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processingPhoto}
              className="w-full min-h-[72px] rounded-xl border border-dashed border-slate-300 bg-[#f4f6f4] hover:border-[#1b5e20] hover:bg-[#ebf3ec]/60 transition-colors flex items-center justify-center gap-2.5 px-4 text-sm font-semibold text-slate-700"
            >
              <Camera className="w-5 h-5 text-[#1b5e20] shrink-0" />
              <span>
                {processingPhoto
                  ? 'फोटो तैयार हो रही है...'
                  : 'फोटो चुनें या कैमरा खोलें'}
              </span>
            </button>
          )}
        </div>

        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="प्रोडक्ट का नाम (जैसे: हाइब्रिड धान बीज) *"
          className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              श्रेणी
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm outline-none focus:border-[#1b5e20]"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              इकाई
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as ProductUnit)}
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm outline-none focus:border-[#1b5e20]"
            >
              {PRODUCT_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              रेट (₹)
            </label>
            <input
              type="number"
              min="0"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm font-semibold tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              स्टॉक
            </label>
            <input
              type="number"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm font-semibold tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              कम अलर्ट
            </label>
            <input
              type="number"
              min="0"
              value={lowStockAt}
              onChange={(e) => setLowStockAt(e.target.value)}
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={processingPhoto}
            className="flex-1 min-h-[46px] rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] disabled:opacity-60 transition-colors"
          >
            {editingId ? 'प्रोडक्ट अपडेट करें' : 'प्रोडक्ट सेव करें'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[46px] px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold"
            >
              रद्द
            </button>
          )}
        </div>
      </form>

      {/* Product List */}
      <div className="lg:col-span-8 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              प्रोडक्ट व स्टॉक सूची
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              कुल प्रोडक्ट: {products.length}
              {lowStockCount > 0 ? ` · कम स्टॉक: ${lowStockCount}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="बीज, खाद या दवाई खोजें..."
              className="w-full min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl pl-10 pr-4 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) =>
              setCatFilter(e.target.value as 'all' | ProductCategory)
            }
            className="min-h-[44px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3 text-sm font-medium outline-none focus:border-[#1b5e20]"
          >
            <option value="all">सभी श्रेणियाँ</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Package className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600">
              कोई प्रोडक्ट नहीं मिला
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              ऊपर दिए फॉर्म से फोटो के साथ नया प्रोडक्ट जोड़ें। बिल बनाने पर
              स्टॉक अपने-आप घट जाएगा।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((p) => {
              const isLow = p.stock <= p.lowStockAt;
              return (
                <div
                  key={p.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {p.photoData ? (
                      <button
                        type="button"
                        onClick={() => setPreviewProduct(p)}
                        className="shrink-0 w-14 h-14 rounded-xl overflow-hidden border border-[#e2e7e2] bg-white hover:opacity-90 transition-opacity"
                        title="फोटो देखें"
                      >
                        <img
                          src={p.photoData}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="shrink-0 w-14 h-14 rounded-xl border border-dashed border-slate-200 bg-[#f4f6f4] text-slate-400 hover:text-[#1b5e20] hover:border-[#1b5e20] flex items-center justify-center transition-colors"
                        title="फोटो जोड़ें"
                        aria-label={`${p.name} में फोटो जोड़ें`}
                      >
                        <Camera className="w-5 h-5" />
                      </button>
                    )}

                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {p.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center flex-wrap gap-x-1.5 tabular-nums">
                        <span>{p.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatINR(p.rate)} / {p.unit}
                        </span>
                        {isLow && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700">
                              कम स्टॉक
                            </span>
                          </>
                        )}
                      </div>
                      {p.photoData && (
                        <button
                          type="button"
                          onClick={() => onRemoveProductPhoto(p)}
                          className="mt-1 text-[11px] font-semibold text-rose-700 hover:underline inline-flex items-center gap-1"
                        >
                          <ImageOff className="w-3 h-3" />
                          <span>फोटो हटाएं</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <div className="inline-flex items-center gap-1 bg-[#f4f6f4] rounded-xl p-1 border border-[#e2e7e2]">
                      <button
                        type="button"
                        onClick={() => onAdjustStock(p.id, -1)}
                        className="w-9 h-9 rounded-lg bg-white text-slate-800 font-bold hover:bg-slate-100 transition-colors"
                        aria-label="स्टॉक घटाएं"
                      >
                        −
                      </button>
                      <span
                        className={`min-w-[40px] text-center text-xs font-bold tabular-nums ${
                          isLow ? 'text-amber-800' : 'text-slate-900'
                        }`}
                      >
                        {p.stock}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustStock(p.id, 1)}
                        className="w-9 h-9 rounded-lg bg-white text-[#1b5e20] font-bold hover:bg-green-50 flex items-center justify-center transition-colors"
                        aria-label="स्टॉक बढ़ाएं"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="min-h-[40px] min-w-[40px] rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors"
                      aria-label="एडिट करें"
                      title="प्रोडक्ट एडिट करें"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(p)}
                      className="min-h-[40px] min-w-[40px] rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors"
                      aria-label="प्रोडक्ट हटाएं"
                      title="प्रोडक्ट हटाएं"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full Photo Preview Modal */}
      {previewProduct && previewProduct.photoData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          onClick={() => setPreviewProduct(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white overflow-hidden shadow-2xl animate-view"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e7e2]">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {previewProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
                aria-label="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewProduct.photoData}
              alt={previewProduct.name}
              referrerPolicy="no-referrer"
              className="w-full max-h-[60vh] object-contain bg-[#f4f6f4]"
            />
            <div className="p-4 flex items-center justify-between gap-2">
              <div className="text-xs text-slate-600 tabular-nums">
                {formatINR(previewProduct.rate)} / {previewProduct.unit} · स्टॉक{' '}
                {previewProduct.stock}
              </div>
              <button
                type="button"
                onClick={() => {
                  onRemoveProductPhoto(previewProduct);
                  setPreviewProduct(null);
                }}
                className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition-colors"
              >
                <ImageOff className="w-3.5 h-3.5" />
                <span>फोटो हटाएं</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
