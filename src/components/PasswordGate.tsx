import { useState } from 'react';
import { Lock } from 'lucide-react';

interface PasswordGateProps {
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (password: string) => void;
}

export function PasswordGate({ isSubmitting, error, onSubmit }: PasswordGateProps) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || isSubmitting) return;
    onSubmit(password);
  };

  return (
    <div className="min-h-dvh bg-zinc-100 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white rounded-2xl shadow-sm p-6 flex flex-col gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-700 shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-zinc-900">Enter Password</h1>
            <p className="text-xs text-zinc-500">
              Enter your admin password to access your lessons.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            autoFocus
            autoComplete="current-password"
            enterKeyHint="go"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-zinc-50 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || !password.trim()}
          className="w-full py-2 px-4 rounded-lg bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {isSubmitting ? 'Checking...' : 'Unlock'}
        </button>
      </form>
    </div>
  );
}
