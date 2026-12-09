export const DEFAULT_PENGURUS_PIN = '1234';

export function resolvePengurusPin(settingsPin?: string): string {
  return settingsPin?.trim() || DEFAULT_PENGURUS_PIN;
}
