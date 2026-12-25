import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  LogOut,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { CloudSyncState } from '../hooks/useAppData';
import { StoreSettings } from '../types';
import { PWAInstallButton } from './ShellUI';

interface SettingsTabProps {
  settings: StoreSettings;
  counts: {
    shops: number;
    products: number;
    transactions: number;
    expenses: number;
  };
  user: User | null;
  syncState: CloudSyncState;
  pendingLocalCount: number;
  onSignInCloud: () => Promise<{ ok: boolean; error?: string }>;
  onSignOutCloud: () => Promise<void>;
  onMigrateLocalToCloud: () => Promise<{ ok: boolean; count: number }>;
  onSaveSettings: (settings: StoreSettings) => void;
  onExportJSON: () => void;
  onImportJSON: (raw: string) => boolean;
  onExportSalesCSV: () => void;
  onExportExpensesCSV: () => void;
  onResetRoutine: () => void;
  onResetAllData: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  counts,
  user,
  syncState,
  pendingLocalCount,
  onSignInCloud,
  onSignOutCloud,
  onMigrateLocalToCloud,
  onSaveSettings,
  onExportJSON,
  onImportJSON,
  onExportSalesCSV,
  onExportExpensesCSV,
  onResetRoutine,
  onResetAllData,
  onNotify,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [migrating, setMigrating] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.storeName.trim()) {
      onNotify('दुकान का नाम खाली नहीं हो सकता', 'error');
      return;
    }
    onSaveSettings({
      ...form,
      storeName: form.storeName.trim(),
      subtitle: form.subtitle.trim(),
      phone: form.phone.trim(),
      upiId: form.upiId.trim(),
      footerNote: form.footerNote.trim(),
    });
    onNotify('दुकान की जानकारी सेव हो गई');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJSON(String(reader.result ?? ''));
      if (ok) {
        onNotify('बैकअप सफलतापूर्वक रीस्टोर हो गया');
      } else {
        onNotify('गलत बैकअप फ़ाइल है', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSignIn = async () => {
    const res = await onSignInCloud();
    if (res.ok) {
      onNotify('Google अकाउंट से क्लाउड सिंक चालू हो गया');
    } else {
      onNotify('लॉगिन नहीं हो सका — दोबारा प्रयास करें', 'error');
    }
  };

  const handleMigrate = async () => {
    setMigrating(true);
    try {
      const res = await onMigrateLocalToCloud();
      if (res.ok) {
        onNotify(`${res.count} लोकल रिकॉर्ड क्लाउड में सुरक्षित अपलोड हुए`);
      }
    } catch {
      onNotify('अपलोड में समस्या आई', 'error');
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-view">
      {/* Store Profile */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-slate-900">
            दुकान की जानकारी (बिल व रसीद के लिए)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            यह विवरण हेडर, प्रिंट बिल और WhatsApp रसीद पर दिखेगा।
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              दुकान का नाम *
            </label>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, storeName: e.target.value }))
              }
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm font-semibold outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              स्थान / उपशीर्षक
            </label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, subtitle: e.target.value }))
              }
              placeholder="जैसे: Lohardaga, Jharkhand"
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                मोबाइल नंबर
              </label>
              <input
                type="tel"
                maxLength={10}
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                placeholder="10 अंक"
                className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm tabular-nums outline-none focus:border-[#1b5e20] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                UPI ID (बकाया मैसेज के लिए)
              </label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, upiId: e.target.value }))
                }
                placeholder="जैसे: name@upi"
                className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              रसीद के नीचे का संदेश
            </label>
            <input
              type="text"
              value={form.footerNote}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, footerNote: e.target.value }))
              }
              className="w-full min-h-[46px] bg-[#f4f6f4] border border-[#e2e7e2] rounded-xl px-3.5 text-sm outline-none focus:border-[#1b5e20] focus:bg-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="min-h-[46px] px-6 rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] transition-colors"
        >
          सेटिंग्स सेव करें
        </button>
      </form>

      {/* Right: Cloud Sync, Backup, PWA */}
      <div className="lg:col-span-5 space-y-4">
        {/* Cloud Sync Card */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                क्लाउड सिंक (Google अकाउंट)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {user
                  ? user.email
                  : 'अन्य फोन और लैपटॉप पर डेटा एक साथ सिंक रखें।'}
              </p>
            </div>
            {user ? (
              <Cloud className="w-5 h-5 text-[#1b5e20] shrink-0" />
            ) : (
              <CloudOff className="w-5 h-5 text-slate-400 shrink-0" />
            )}
          </div>

          {user ? (
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-700 bg-[#f4f6f4] rounded-xl px-3.5 py-2.5">
                स्थिति:{' '}
                <span className="font-bold text-[#1b5e20]">
                  {syncState === 'syncing'
                    ? 'सिंक हो रहा है...'
                    : syncState === 'error'
                      ? 'सिंक में त्रुटि आई'
                      : 'क्लाउड सिंक चालू'}
                </span>
              </div>

              {pendingLocalCount > 0 && (
                <button
                  type="button"
                  disabled={migrating}
                  onClick={handleMigrate}
                  className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-60 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {migrating
                      ? 'अपलोड हो रहा है...'
                      : `पुराना लोकल डेटा अपलोड करें (${pendingLocalCount})`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await onSignOutCloud();
                  onNotify('लॉगआउट हो गया — अब लोकल मोड चालू है', 'info');
                }}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>लॉगआउट करें</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] transition-colors"
            >
              <Cloud className="w-4 h-4" />
              <span>Google से लॉगिन करें</span>
            </button>
          )}
        </div>

        {/* App Install */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            ऑफ़लाइन ऐप और डेटा सारांश
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
            दुकानें: {counts.shops} · प्रोडक्ट: {counts.products} · बिल/रसीद:{' '}
            {counts.transactions} · खर्च: {counts.expenses}
          </p>
          <PWAInstallButton onNotify={(m) => onNotify(m)} />
        </div>

        {/* Backup & CSV */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            बैकअप व एक्सपोर्ट
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onExportJSON();
                onNotify('JSON बैकअप डाउनलोड हुआ');
              }}
              className="flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl bg-[#ebf3ec] text-[#1b5e20] text-xs font-bold hover:bg-green-100 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>बैकअप डाउनलोड</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>बैकअप रीस्टोर</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                onExportSalesCSV();
                onNotify('बिक्री CSV एक्सपोर्ट हुई');
              }}
              className="flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl border border-[#e2e7e2] bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#1b5e20]" />
              <span>बिक्री CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onExportExpensesCSV();
                onNotify('खर्च CSV एक्सपोर्ट हुई');
              }}
              className="flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl border border-[#e2e7e2] bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-rose-700" />
              <span>खर्च CSV</span>
            </button>
          </div>
        </div>

        {/* Reset */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e2e7e2] space-y-2.5">
          <h3 className="text-base font-bold text-slate-900">रीसेट विकल्प</h3>
          <button
            type="button"
            onClick={onResetRoutine}
            className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>डिफ़ॉल्ट 15 दिनचर्या काम रीस्टोर करें</span>
          </button>
          <button
            type="button"
            onClick={onResetAllData}
            className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>लोकल डेटा साफ करें</span>
          </button>
        </div>
      </div>
    </div>
  );
};
