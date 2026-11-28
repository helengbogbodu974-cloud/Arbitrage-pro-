import React, { useState } from 'react';
import { Lock, ShieldCheck, Sliders, Unlock } from 'lucide-react';
import {
  AppSettings,
  AuthUserSummary,
  ExecutionLimitsSummary,
  GasPriority,
} from '../types/arbitrage';

interface SettingsSectionProps {
  settings: AppSettings;
  limits?: ExecutionLimitsSummary;
  user: AuthUserSummary | null;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onOpenAdminLogin: () => void;
  onLogoutAdmin: () => Promise<void>;
  onOpenAdminDashboard: () => void;
}

export const SettingsSection: React.FC<SettingsSectionProps> = ({
  settings,
  limits,
  user,
  onUpdateSettings,
  onOpenAdminLogin,
  onLogoutAdmin,
  onOpenAdminDashboard,
}) => {
  const [saving, setSaving] = useState(false);

  const handlePatch = async (partial: Partial<AppSettings>) => {
    setSaving(true);
    try {
      await onUpdateSettings(partial);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="settings"
      className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-center justify-between pb-4 border-b border-[#172F52]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1677FF]/15 text-[#1677FF]">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-[#FFFFFF]">Settings</h2>
            <p className="text-xs text-[#AAB6C5]">
              Configure gas fee priority, slippage tolerance, minimum pool liquidity, 5s auto-refresh, and administrator access
            </p>
          </div>
        </div>
        {saving && <span className="text-xs font-semibold text-[#1677FF]">Saving...</span>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Gas Priority */}
        <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 space-y-3">
          <div>
            <div className="text-xs font-semibold text-[#FFFFFF]">Gas Fee Priority</div>
            <p className="text-[11px] text-[#AAB6C5] mt-0.5">
              Adjusts estimated network gas fees across Solana, EVM, and Bitcoin
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['standard', 'fast', 'turbo'] as GasPriority[]).map((tier) => {
              const active = settings.gasPriority === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handlePatch({ gasPriority: tier })}
                  className={`rounded-lg px-2.5 py-2 text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1677FF] bg-[#1677FF] text-[#FFFFFF]'
                      : 'border-[#1A3358] bg-[#0C1D36] text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF]'
                  }`}
                >
                  {tier}
                </button>
              );
            })}
          </div>
        </div>

        {/* Slippage & Liquidity Floor */}
        <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="slippage-select" className="text-xs font-semibold text-[#FFFFFF]">
              Max Slippage
            </label>
            <select
              id="slippage-select"
              value={settings.slippageBps}
              onChange={(e) => handlePatch({ slippageBps: Number(e.target.value) })}
              className="rounded-md border border-[#1A3358] bg-[#0C1D36] px-2.5 py-1 font-mono text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none"
            >
              <option value={25}>0.25%</option>
              <option value={50}>0.50%</option>
              <option value={100}>1.00%</option>
              <option value={200}>2.00%</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <label htmlFor="min-liq-select" className="text-xs font-semibold text-[#FFFFFF]">
              Min Pool Liquidity
            </label>
            <select
              id="min-liq-select"
              value={settings.minLiquidityUsd}
              onChange={(e) => handlePatch({ minLiquidityUsd: Number(e.target.value) })}
              className="rounded-md border border-[#1A3358] bg-[#0C1D36] px-2.5 py-1 font-mono text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none"
            >
              <option value={1500}>$1,500</option>
              <option value={3000}>$3,000</option>
              <option value={10000}>$10,000</option>
              <option value={25000}>$25,000</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[#AAB6C5]">Auto-Refresh (5s)</span>
            <button
              type="button"
              onClick={() => handlePatch({ autoRefresh: !settings.autoRefresh })}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                settings.autoRefresh
                  ? 'bg-[#1677FF] text-[#FFFFFF]'
                  : 'border border-[#1A3358] bg-[#0C1D36] text-[#AAB6C5]'
              }`}
            >
              {settings.autoRefresh ? 'Enabled' : 'Paused'}
            </button>
          </div>
        </div>
      </div>

      {/* Administrator Access Controls */}
      <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {limits?.isAdminExempt ? (
            <Unlock className="h-4 w-4 text-[#00C781] shrink-0 mt-0.5" />
          ) : (
            <Lock className="h-4 w-4 text-[#1677FF] shrink-0 mt-0.5" />
          )}
          <div>
            <div className="text-xs font-semibold text-[#FFFFFF]">Administrator Access</div>
            <p className="text-[11px] text-[#AAB6C5]">
              {limits?.isAdminExempt
                ? `Authenticated as Administrator (${user?.displayName || 'Admin'}). Unrestricted subscription access enabled.`
                : 'Unlock the Admin Dashboard to monitor live opportunities, verify Solana subscription payments, and manage users.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {limits?.isAdminExempt ? (
            <>
              <button
                type="button"
                onClick={onOpenAdminDashboard}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1677FF] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Open Admin Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => void onLogoutAdmin()}
                className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-3.5 py-1.5 text-xs font-medium text-[#FF4D5A] hover:bg-[#FF4D5A]/20 cursor-pointer"
              >
                Exit Admin
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="rounded-lg bg-[#1677FF] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
            >
              Admin Login
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
