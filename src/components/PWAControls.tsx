import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

export const PWAInstallButton: React.FC<{ variant?: 'title' | 'pause' }> = ({
  variant = 'title',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'title'
            ? 'inline-flex items-center gap-2 rounded-xl bg-white/12 px-4 py-3 text-sm font-medium text-white border border-white/20 transition-colors hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0'
            : 'inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-[#49e7db] border border-[#49e7db]/30 transition-colors hover:bg-white/18 cursor-pointer'
        }
      >
        <Download className="h-4 w-4" />
        <span>Install Offline App</span>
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
            variant === 'title'
              ? 'inline-flex items-center gap-2 rounded-xl bg-white/12 px-4 py-3 text-sm font-medium text-white border border-white/20 transition-colors hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0'
              : 'inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-[#49e7db] border border-[#49e7db]/30 transition-colors hover:bg-white/18 cursor-pointer'
          }
        >
          <Smartphone className="h-4 w-4" />
          <span>Save for Offline (iOS)</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#061018]/80 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0d1c29] p-6 text-white border border-white/15 shadow-2xl">
              <h3 className="font-display text-xl font-bold">Play Offline on iPhone / iPad</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Tap <strong>Add to Home Screen</strong> to cache the game for offline play.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-[#27d3c6] py-2.5 text-sm font-semibold text-slate-950 hover:bg-[#49e7db] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 rounded-lg bg-[#0b1824] px-3 py-1.5 text-[11px] font-medium text-amber-300 border border-amber-300/35 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Offline Mode · Saved locally</span>
    </div>
  );
};
