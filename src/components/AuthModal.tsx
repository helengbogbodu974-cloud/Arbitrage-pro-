import React, { useState } from 'react';
import { AlertCircle, KeyRound, Lock, X } from 'lucide-react';
import { DashboardStatePayload } from '../types/arbitrage';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, state: DashboardStatePayload, isAdmin: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
}) => {
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as {
        token?: string;
        state?: DashboardStatePayload;
        error?: string;
      };
      if (!res.ok || !data.token || !data.state) {
        throw new Error(data.error || 'Invalid administrator access code.');
      }
      setPasscode('');
      onAuthenticated(data.token, data.state, true);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Administrator authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B16]/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl border border-[#1A3358] bg-[#0C1D36] text-[#FFFFFF] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#172F52] bg-[#09182D]">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#1677FF]" />
            <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
              Administrator Access
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#AAB6C5] hover:bg-[#1677FF]/15 hover:text-[#FFFFFF] cursor-pointer"
            aria-label="Close administrator access modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAdminSubmit} className="p-5 space-y-4">
          <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-3 flex items-start gap-2.5 text-xs text-[#AAB6C5]">
            <Lock className="h-4 w-4 text-[#1677FF] shrink-0 mt-0.5" />
            <span>
              Enter your administrator access code to unlock the Admin Dashboard, payment
              verification records, user management, and unrestricted execution.
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#AAB6C5] mb-1">
              Administrator Access Code
            </label>
            <input
              type="password"
              required
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter access code"
              className="w-full rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#AAB6C5]/70 focus:border-[#1677FF] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-3 py-2 text-xs text-[#FF4D5A]">
              <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !passcode.trim()}
            className="w-full rounded-lg bg-[#1677FF] py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Verifying...' : 'Unlock Admin Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
