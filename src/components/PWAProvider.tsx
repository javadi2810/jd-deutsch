'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function PWAProvider() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/service-worker.js', { scope: '/' })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/95 px-3.5 py-2 text-[12px] font-semibold text-white shadow-xl backdrop-blur-sm">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>حالت آفلاین — از اطلاعات ذخیره‌شده استفاده می‌شود</span>
    </div>
  );
}
