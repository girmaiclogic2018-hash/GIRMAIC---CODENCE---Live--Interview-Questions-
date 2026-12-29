import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded-md border border-gold/50 bg-[#FFFDF8] text-ink hover:border-accent hover:text-accent cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs font-medium' : 'px-3.5 py-2 text-xs font-semibold'
        }`}
      >
        <Download className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-md border border-gold/50 bg-[#FFFDF8] text-ink hover:border-accent hover:text-accent cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-1.5 text-xs font-medium' : 'px-3.5 py-2 text-xs font-semibold'
          }`}
        >
          <Share className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Install</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-xl border border-line-strong bg-[#FFFDF8] p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-ink">
                  Install on iPhone or iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="list-decimal list-inside space-y-2 text-sm text-ink-secondary leading-relaxed">
                <li>Tap the <strong className="text-ink">Share</strong> button in your Safari toolbar.</li>
                <li>Scroll down and tap <strong className="text-ink">Add to Home Screen</strong>.</li>
                <li>Tap <strong className="text-ink">Add</strong> to use GIRMAIC CADENCE online and offline like a native app.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-md bg-accent py-2.5 text-sm font-medium text-white hover:bg-accent-hover cursor-pointer transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
