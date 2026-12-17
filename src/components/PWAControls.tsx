import React, {useState} from 'react';
import {Download, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{label: string; compact?: boolean}> = ({label, compact}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`liquid-btn-glass inline-flex items-center justify-center gap-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-2 min-h-[40px]' : 'px-4 py-2.5 min-h-[44px] w-full'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-sky-300" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`liquid-btn-glass inline-flex items-center justify-center gap-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-2 min-h-[40px]' : 'px-4 py-2.5 min-h-[44px] w-full'
          }`}
        >
          <Download className="w-3.5 h-3.5 text-sky-300" />
          <span>{label}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="liquid-glass w-full max-w-sm rounded-2xl p-6 text-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">iOS / iPadOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Select <strong>Add to Home Screen</strong> to install My Car AI.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full liquid-btn-primary rounded-xl py-2.5 text-sm font-medium cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{message: string}> = ({message}) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 md:right-auto z-50 flex items-center gap-2.5 rounded-xl bg-amber-950/90 border border-amber-500/40 px-4 py-2.5 text-xs font-medium text-amber-100 backdrop-blur-md"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <span>{message}</span>
    </div>
  );
};
