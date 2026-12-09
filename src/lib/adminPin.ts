const ADMIN_PIN_KEY = 'maktabah_admin_pin_v1';
export const DEFAULT_ADMIN_PIN = '123456';

export function getAdminPin(): string {
  try {
    return localStorage.getItem(ADMIN_PIN_KEY) || DEFAULT_ADMIN_PIN;
  } catch {
    return DEFAULT_ADMIN_PIN;
  }
}

export function resolveAdminPin(settingsPin?: string): string {
  return settingsPin?.trim() || getAdminPin();
}

export function setAdminPin(newPin: string) {
  localStorage.setItem(ADMIN_PIN_KEY, newPin.trim());
}
