import React, { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { UserRole } from '../types';
import {
  getNotificationPermission,
  isNotificationSupported,
  requestNotificationPermission,
  registerServiceWorker,
  showTestNotification,
  subscribeToPushNotifications,
} from '../lib/notifications';
import { showAlert } from '../lib/dialogs';
import { sound } from '../lib/audio';

interface Props {
  role: UserRole;
}

export const NotificationPermissionButton: React.FC<Props> = ({ role }) => {
  const [permission, setPermission] = useState(getNotificationPermission());
  const [isBusy, setIsBusy] = useState(false);

  if (role !== 'pemantau' || !isNotificationSupported() || permission === 'granted') {
    return null;
  }

  const handleClick = async () => {
    if (permission === 'denied') {
      showAlert(
        'Notifikasi diblokir oleh browser. Buka pengaturan situs aplikasi ini di browser HP, ubah izin Notifikasi menjadi "Izinkan", lalu muat ulang aplikasi.',
        { title: 'Notifikasi Diblokir', variant: 'warning', duration: 8000 }
      );
      return;
    }

    setIsBusy(true);
    registerServiceWorker();
    const result = await requestNotificationPermission();
    setPermission(result);
    setIsBusy(false);

    if (result === 'granted') {
      sound.playSuccess();
      await showTestNotification();
      void subscribeToPushNotifications();
    }
  };

  const isDenied = permission === 'denied';

  return (
    <button
      onClick={handleClick}
      disabled={isBusy}
      title={isDenied ? 'Notifikasi diblokir browser' : 'Izinkan notifikasi peminjaman & pengembalian di HP ini'}
      className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto border disabled:opacity-60 ${
        isDenied
          ? 'bg-amber-200 text-amber-950 border-amber-400 hover:bg-amber-100'
          : 'bg-amber-600 text-white border-amber-500 hover:bg-amber-500'
      }`}
    >
      {isDenied ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
      <span>
        {isBusy ? 'Meminta izin...' : isDenied ? 'Notifikasi Diblokir' : 'Aktifkan Notifikasi'}
      </span>
    </button>
  );
};
