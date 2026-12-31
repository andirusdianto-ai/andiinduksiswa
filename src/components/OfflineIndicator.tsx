import { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const prevOnline = useRef(isOnline);
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (!prevOnline.current && isOnline) {
      setShowReconnected(true);
      const timer = window.setTimeout(() => setShowReconnected(false), 3500);
      prevOnline.current = isOnline;
      return () => window.clearTimeout(timer);
    }
    prevOnline.current = isOnline;
    return undefined;
  }, [isOnline]);

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 left-4 z-50 max-w-sm flex items-start gap-2.5 rounded-lg bg-amber-600 text-white px-3.5 py-2.5 text-xs font-medium shadow-lg border border-amber-500"
      >
        <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="leading-snug">
          <div className="font-bold">Mode Offline</div>
          <div className="text-amber-50 text-[11px]">
            Menggunakan cache lokal. Perubahan disimpan di perangkat &amp; otomatis disinkronkan saat internet kembali.
          </div>
        </div>
      </div>
    );
  }

  if (showReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#047857] text-white px-3.5 py-2 text-xs font-semibold shadow-lg"
      >
        <Wifi className="w-4 h-4 shrink-0" />
        <span>Kembali online — data tersinkronisasi.</span>
      </div>
    );
  }

  return null;
}
