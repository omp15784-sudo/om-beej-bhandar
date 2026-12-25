import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Printer,
  Share2,
  WifiOff,
  X,
} from 'lucide-react';
import { StoreSettings, ToastMessage, Transaction } from '../types';
import {
  buildBillWhatsAppText,
  buildWhatsAppUrl,
  formatDateFull,
  formatINR,
} from '../utils';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="no-print fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[calc(100%-24px)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border animate-view ${
            t.tone === 'error'
              ? 'bg-rose-700 text-white border-rose-800'
              : t.tone === 'info'
                ? 'bg-slate-900 text-white border-slate-800'
                : 'bg-[#1b5e20] text-white border-[#144a18]'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="p-1 rounded-lg hover:bg-white/15 shrink-0"
            aria-label="बंद करें"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'पुष्टि करें',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#e2e7e2] animate-view">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 transition-colors"
          >
            रद्द करें
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold text-white transition-colors ${
              danger
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-[#1b5e20] hover:bg-[#144a18]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  onNotify?: (msg: string) => void;
}> = ({ compact = false, onNotify }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const ok = await install();
          if (ok && onNotify) onNotify('ऐप होम स्क्रीन पर इंस्टॉल हो गया!');
        }}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white text-[#1b5e20] text-xs font-bold hover:bg-green-50 transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center justify-center gap-2 min-h-[44px] w-full px-4 rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] transition-colors whitespace-nowrap'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'इंस्टॉल' : 'फोन में ऐप इंस्टॉल करें'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 transition-colors whitespace-nowrap shrink-0'
              : 'inline-flex items-center justify-center gap-2 min-h-[44px] w-full px-4 rounded-xl border border-[#1b5e20] text-[#1b5e20] bg-[#ebf3ec] text-sm font-semibold hover:bg-green-100 transition-colors whitespace-nowrap'
          }
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{compact ? 'इंस्टॉल' : 'iPhone / iPad में इंस्टॉल करें'}</span>
        </button>

        {showIOSGuide && (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#e2e7e2] animate-view">
              <h3 className="text-base font-bold text-slate-900">
                iPhone / iPad में इंस्टॉल करें
              </h3>
              <ol className="mt-3 space-y-2 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
                <li>
                  Safari ब्राउज़र के नीचे <strong>Share</strong> बटन पर टैप करें।
                </li>
                <li>
                  नीचे स्क्रॉल करके <strong>Add to Home Screen</strong> चुनें।
                </li>
                <li>
                  ऊपर दाईं ओर <strong>Add</strong> दबाएं।
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold hover:bg-slate-200 transition-colors"
              >
                समझ गया
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="no-print fixed top-16 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white shadow-md">
      <WifiOff className="w-3.5 h-3.5" />
      <span>ऑफ़लाइन मोड — डेटा फोन में सुरक्षित है</span>
    </div>
  );
};

export const ReceiptModal: React.FC<{
  tx: Transaction | null;
  settings: StoreSettings;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ tx, settings, onClose, onNotify }) => {
  const [copied, setCopied] = useState(false);

  if (!tx) return null;

  const waText = buildBillWhatsAppText(tx, settings);
  const waUrl = buildWhatsAppUrl(tx.phone, waText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      setCopied(true);
      onNotify('बिल का मैसेज कॉपी हो गया');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('कॉपी नहीं हो सका');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]">
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-[#e2e7e2] animate-view">
        <div className="no-print mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="no-print flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#e2e7e2]">
          <h3 className="text-base font-bold text-slate-900">
            {tx.type === 'sale' ? 'बिक्री बिल / रसीद' : 'पेमेंट रसीद'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Content */}
        <div className="p-5 space-y-4">
          <div className="text-center pb-3 border-b border-dashed border-slate-300">
            <h4 className="text-lg font-bold text-[#1b5e20]">
              {settings.storeName}
            </h4>
            {settings.subtitle && (
              <p className="text-xs text-slate-600 mt-0.5">{settings.subtitle}</p>
            )}
            {settings.phone && (
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                संपर्क: {settings.phone}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-slate-500">बिल / रसीद नं.</div>
              <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                {tx.billNo}
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-500">तारीख</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {formatDateFull(tx.date)}
              </div>
            </div>
            <div className="col-span-2 pt-1">
              <div className="text-slate-500">ग्राहक / दुकानदार</div>
              <div className="font-bold text-slate-900 mt-0.5">
                {tx.shopName}
                {tx.village ? ` · ${tx.village}` : ''}
                {tx.phone ? ` · ${tx.phone}` : ''}
              </div>
            </div>
          </div>

          {tx.type === 'sale' && tx.items.length > 0 && (
            <div className="border-y border-[#e2e7e2] py-2.5">
              <div className="grid grid-cols-12 text-[11px] font-semibold text-slate-500 pb-1.5">
                <span className="col-span-6">आइटम</span>
                <span className="col-span-3 text-right">मात्रा</span>
                <span className="col-span-3 text-right">राशि</span>
              </div>
              <div className="space-y-1.5">
                {tx.items.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 text-xs text-slate-800 items-baseline"
                  >
                    <span className="col-span-6 pr-1 font-medium">
                      {item.name}
                    </span>
                    <span className="col-span-3 text-right text-slate-600 tabular-nums">
                      {item.qty} {item.unit} × ₹{item.rate}
                    </span>
                    <span className="col-span-3 text-right font-semibold tabular-nums">
                      {formatINR(item.total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5 text-sm">
            {tx.type === 'sale' ? (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>उप-योग (Subtotal)</span>
                  <span className="tabular-nums font-medium">
                    {formatINR(tx.subtotal)}
                  </span>
                </div>
                {tx.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>छूट (Discount)</span>
                    <span className="tabular-nums font-medium">
                      -{formatINR(tx.discount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-slate-900 pt-1 border-t border-slate-100">
                  <span>कुल बिल</span>
                  <span className="tabular-nums">{formatINR(tx.grandTotal)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>प्राप्त राशि ({tx.payMode})</span>
                  <span className="tabular-nums font-semibold">
                    {formatINR(tx.paidAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-orange-700 font-bold">
                  <span>बाक़ी राशि (Due)</span>
                  <span className="tabular-nums">{formatINR(tx.dueAmount)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-base font-bold text-emerald-700 py-1">
                <span>वसूली प्राप्त ({tx.payMode})</span>
                <span className="tabular-nums">{formatINR(tx.paidAmount)}</span>
              </div>
            )}
          </div>

          {tx.note && (
            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">
              नोट: {tx.note}
            </p>
          )}
          {settings.upiId && tx.dueAmount > 0 && (
            <p className="text-xs text-center font-semibold text-slate-700 bg-[#ebf3ec] rounded-xl px-3 py-2">
              UPI भुगतान: {settings.upiId}
            </p>
          )}
          <p className="text-center text-xs text-slate-500 pt-1">
            {settings.footerNote}
          </p>
        </div>

        <div className="no-print px-5 pb-5 pt-2 space-y-2.5">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 min-h-[46px] w-full rounded-xl bg-[#15803d] text-white text-sm font-bold hover:bg-[#166534] transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>WhatsApp पर रसीद भेजें</span>
          </a>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copied ? 'कॉपी हुआ' : 'टेक्स्ट कॉपी'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>प्रिंट / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
