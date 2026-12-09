export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertItem {
  id: string;
  title?: string;
  message: string;
  variant: AlertVariant;
  duration: number;
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface ConfirmState {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger: boolean;
}

type Listener = () => void;

let alerts: AlertItem[] = [];
let confirmState: ConfirmState | null = null;
let confirmResolver: ((value: boolean) => void) | null = null;
const listeners = new Set<Listener>();

const emit = () => {
  listeners.forEach((listener) => listener());
};

export const subscribeDialogs = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getAlerts = () => alerts;
export const getConfirmState = () => confirmState;

let alertCounter = 0;

export const dismissAlert = (id: string) => {
  const next = alerts.filter((item) => item.id !== id);
  if (next.length === alerts.length) return;
  alerts = next;
  emit();
};

export const showAlert = (
  message: string,
  options?: { title?: string; variant?: AlertVariant; duration?: number }
) => {
  const item: AlertItem = {
    id: `alert-${Date.now()}-${alertCounter++}`,
    message,
    title: options?.title,
    variant: options?.variant ?? 'info',
    duration: options?.duration ?? 4000,
  };
  alerts = [...alerts, item];
  emit();
  return item.id;
};

export const askConfirm = (options: ConfirmOptions): Promise<boolean> => {
  if (confirmResolver) {
    confirmResolver(false);
    confirmResolver = null;
  }
  confirmState = {
    title: options.title,
    message: options.message,
    confirmLabel: options.confirmLabel ?? 'Ya, Lanjutkan',
    cancelLabel: options.cancelLabel ?? 'Batal',
    danger: options.danger ?? true,
  };
  emit();
  return new Promise<boolean>((resolve) => {
    confirmResolver = resolve;
  });
};

export const resolveConfirm = (value: boolean) => {
  const resolver = confirmResolver;
  confirmResolver = null;
  confirmState = null;
  emit();
  if (resolver) resolver(value);
};
