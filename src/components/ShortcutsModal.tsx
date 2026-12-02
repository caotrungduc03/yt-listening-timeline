import { useEffect, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { label: 'Play / Pause', keys: ['Space'] },
  { label: 'Replay current segment', keys: ['R'] },
  { label: 'Toggle loop mode', keys: ['L'] },
  { label: 'Previous / Next item', keys: ['↑', '↓'] },
  { label: 'Seek backward / forward 3s', keys: ['←', '→'] },
  { label: 'Save lesson', keys: ['Ctrl + S'] },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-zinc-200 p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center">
              <Keyboard className="w-4 h-4" />
            </div>
            <h3 id="shortcuts-modal-title" className="text-sm font-bold text-zinc-900">
              Keyboard shortcuts
            </h3>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 text-sm text-zinc-700">
          {SHORTCUTS.map(({ label, keys }) => (
            <div
              key={label}
              className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-50"
            >
              <span className="font-medium text-xs text-zinc-700">{label}</span>
              <div className="flex items-center gap-1">
                {keys.map((key) => (
                  <kbd
                    key={key}
                    className="px-2.5 py-1 rounded-md bg-white border border-zinc-200 font-mono text-xs font-medium text-zinc-800"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-1 text-right">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
