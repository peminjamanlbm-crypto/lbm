import React, { useEffect, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import {
  AlertItem,
  AlertVariant,
  dismissAlert,
  getAlerts,
  getConfirmState,
  resolveConfirm,
  subscribeDialogs,
} from '../lib/dialogs';

const variantStyle: Record<
  AlertVariant,
  { card: string; icon: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    card: 'border-sky-200 bg-white text-stone-900',
    icon: 'bg-sky-50 text-sky-700',
    Icon: Info,
  },
  success: {
    card: 'border-emerald-200 bg-white text-stone-900',
    icon: 'bg-emerald-50 text-emerald-700',
    Icon: CheckCircle2,
  },
  warning: {
    card: 'border-amber-200 bg-white text-stone-900',
    icon: 'bg-amber-50 text-amber-700',
    Icon: AlertTriangle,
  },
  error: {
    card: 'border-red-200 bg-white text-stone-900',
    icon: 'bg-red-50 text-red-700',
    Icon: XCircle,
  },
};

const Toast: React.FC<{ item: AlertItem }> = ({ item }) => {
  const { card, icon, Icon } = variantStyle[item.variant];

  useEffect(() => {
    const timer = window.setTimeout(() => dismissAlert(item.id), item.duration);
    return () => window.clearTimeout(timer);
  }, [item.id, item.duration]);

  return (
    <div
      role="status"
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-2xl border p-3.5 shadow-lg shadow-stone-900/5 animate-dialog-in ${card}`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${icon}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div className="min-w-0 flex-1">
        {item.title && <p className="text-xs font-bold leading-snug">{item.title}</p>}
        <p className={`text-xs leading-relaxed ${item.title ? 'mt-0.5 text-stone-600' : 'font-medium'}`}>
          {item.message}
        </p>
      </div>
      <button
        type="button"
        onClick={() => dismissAlert(item.id)}
        className="shrink-0 rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
        aria-label="Tutup notifikasi"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export const DialogHost: React.FC = () => {
  const alerts = useSyncExternalStore(subscribeDialogs, getAlerts, getAlerts);
  const confirm = useSyncExternalStore(subscribeDialogs, getConfirmState, getConfirmState);

  useEffect(() => {
    if (!confirm) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        resolveConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirm]);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6 print:hidden">
        {alerts.map((item) => (
          <div key={item.id} className="w-full max-w-sm">
            <Toast item={item} />
          </div>
        ))}
      </div>

      {confirm && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs print:hidden"
          onClick={() => resolveConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl animate-dialog-in"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3 p-5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  confirm.danger ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 id="confirm-dialog-title" className="text-sm font-bold leading-snug text-stone-900">
                  {confirm.title}
                </h3>
                {confirm.message && (
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600 whitespace-pre-line">
                    {confirm.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="shrink-0 rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-2 border-t border-stone-100 bg-stone-50/70 p-3">
              <button
                type="button"
                autoFocus
                onClick={() => resolveConfirm(false)}
                className="flex-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-700 transition hover:bg-stone-100 active:scale-[0.98] cursor-pointer"
              >
                {confirm.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`flex-1 rounded-xl py-2.5 text-xs font-bold text-white shadow-sm transition active:scale-[0.98] cursor-pointer ${
                  confirm.danger
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {confirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
