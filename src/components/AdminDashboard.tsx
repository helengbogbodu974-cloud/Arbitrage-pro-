import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Filter,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AdminDashboardPayload,
  ArbitrageOpportunity,
  BottomNavTab,
  ConnectedWalletState,
  DashboardStatePayload,
  OpportunityFilterOption,
  SolanaPaymentNetwork,
  SubscriptionTierId,
  UserRole,
} from '../types/arbitrage';
import { BottomNavBar } from './BottomNavBar';
import { LeaderboardSection } from './LeaderboardSection';
import { OpportunityCard } from './OpportunityCard';
import { PortfolioSection } from './PortfolioSection';
import { TodaysProfitSection } from './TodaysProfitSection';
import { TotalProfitSection } from './TotalProfitSection';
import {
  formatDateTime,
  formatNativeAmount,
  formatSignedUsd,
  formatTimeShort,
  shortenAddress,
} from '../utils/formatters';

interface AdminDashboardProps {
  sessionToken: string;
  wallet: ConnectedWalletState;
  getExecutionEligibility: (opp: ArbitrageOpportunity) => {
    canExecute: boolean;
    disabledReason: string | null;
    availableBalance: number;
  };
  onExecuteOpportunity: (opp: ArbitrageOpportunity) => void;
  onOpenConnectWallet: () => void;
  onRefreshWalletBalances: () => void;
  onStateUpdated: (nextState: DashboardStatePayload) => void;
  onReturnToMainDashboard: () => void;
  onLogoutAdmin: () => Promise<void>;
}

const ADMIN_FILTER_OPTIONS: Array<{ value: OpportunityFilterOption; label: string }> = [
  { value: 'ALL', label: 'All Opportunities' },
  { value: 'Solana', label: 'Solana' },
  { value: 'BTC', label: 'BTC' },
  { value: 'Ethereum', label: 'Ethereum' },
  { value: 'BNB', label: 'BNB' },
  { value: 'Polygon', label: 'Polygon' },
  { value: 'USDT', label: 'USDT' },
  { value: 'USDC', label: 'USDC' },
  { value: 'Other Supported Coins', label: 'Other Supported Coins' },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  sessionToken,
  wallet,
  getExecutionEligibility,
  onExecuteOpportunity,
  onOpenConnectWallet,
  onRefreshWalletBalances,
  onStateUpdated,
  onReturnToMainDashboard,
  onLogoutAdmin,
}) => {
  const [overview, setOverview] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [oppFilter, setOppFilter] = useState<OpportunityFilterOption>('ALL');
  const [adminBottomTab, setAdminBottomTab] = useState<BottomNavTab>('opportunities');
  const [refreshCountdownSec, setRefreshCountdownSec] = useState(5);

  const [receivingWalletInput, setReceivingWalletInput] = useState('');
  const receivingWalletInitializedRef = useRef(false);
  const nextRefreshAtRef = useRef<number>(Date.now() + 5000);
  const fetchingOverviewRef = useRef(false);
  const [newPasscodeInput, setNewPasscodeInput] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  const fetchOverview = useCallback(
    async (silent = false) => {
      if (silent && fetchingOverviewRef.current) return;
      fetchingOverviewRef.current = true;
      if (!silent) setLoading(true);
      if (!silent) setErrorMsg(null);
      try {
        const res = await fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || 'Failed to load Admin Dashboard metrics.');
        }
        const data = (await res.json()) as AdminDashboardPayload;
        setOverview(data);
        nextRefreshAtRef.current = Date.now() + 5000;
        setRefreshCountdownSec(5);
        if (!receivingWalletInitializedRef.current) {
          setReceivingWalletInput(data.receivingWalletAddress);
          receivingWalletInitializedRef.current = true;
        }
      } catch (err) {
        if (!silent) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch Admin overview.');
        }
      } finally {
        fetchingOverviewRef.current = false;
        if (!silent) setLoading(false);
      }
    },
    [sessionToken]
  );

  useEffect(() => {
    void fetchOverview(false);
    nextRefreshAtRef.current = Date.now() + 5000;
    const ticker = setInterval(() => {
      const remainingMs = nextRefreshAtRef.current - Date.now();
      if (remainingMs <= 0) {
        nextRefreshAtRef.current = Date.now() + 5000;
        setRefreshCountdownSec(5);
        void fetchOverview(true);
      } else {
        setRefreshCountdownSec(Math.min(5, Math.max(1, Math.ceil(remainingMs / 1000))));
      }
    }, 250);
    return () => {
      clearInterval(ticker);
    };
  }, [fetchOverview]);

  const filteredOpportunities = useMemo(() => {
    const list = overview?.opportunities || [];
    return list.filter((opp) => {
      switch (oppFilter) {
        case 'ALL':
          return true;
        case 'Solana':
          return opp.network === 'solana';
        case 'BTC':
          return opp.network === 'bitcoin' || opp.assetCategory === 'BTC';
        case 'Ethereum':
          return opp.network === 'ethereum';
        case 'BNB':
          return opp.network === 'bsc';
        case 'Polygon':
          return opp.network === 'polygon';
        case 'USDT':
          return (
            opp.assetCategory === 'USDT' ||
            opp.tokenSymbol.toUpperCase() === 'USDT' ||
            opp.quoteSymbol.toUpperCase() === 'USDT'
          );
        case 'USDC':
          return (
            opp.assetCategory === 'USDC' ||
            opp.tokenSymbol.toUpperCase() === 'USDC' ||
            opp.quoteSymbol.toUpperCase() === 'USDC'
          );
        case 'Other Supported Coins':
          return opp.assetCategory === 'OTHER';
        default:
          return true;
      }
    });
  }, [overview?.opportunities, oppFilter]);

  const handleUpdateReceivingWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoticeMsg(null);
    setErrorMsg(null);
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/receiving-wallet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ receivingWalletAddress: receivingWalletInput.trim() }),
      });
      const data = (await res.json()) as {
        receivingWalletAddress?: string;
        state?: DashboardStatePayload;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Failed to update receiving wallet.');
      if (data.state) onStateUpdated(data.state);
      if (data.receivingWalletAddress) setReceivingWalletInput(data.receivingWalletAddress);
      setNoticeMsg('Solana receiving wallet updated and synced across Main Dashboard checkout.');
      await fetchOverview(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update receiving wallet.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleNetworkSwitch = async (network: SolanaPaymentNetwork) => {
    setNoticeMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/payment-network', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ solanaPaymentNetwork: network }),
      });
      const data = (await res.json()) as { state?: DashboardStatePayload; error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to update Solana payment network.');
      if (data.state) onStateUpdated(data.state);
      setNoticeMsg(
        `Solana payment verification switched to ${network === 'devnet' ? 'Solana Devnet' : 'Solana Mainnet'}.`
      );
      await fetchOverview(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network update failed.');
    }
  };

  const handleUpdateAccessCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoticeMsg(null);
    setErrorMsg(null);
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/access-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ newPasscode: newPasscodeInput }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to update administrator access code.');
      setNewPasscodeInput('');
      setNoticeMsg('Administrator access code updated securely.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update access code.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleManageUser = async (
    userId: string,
    payload: {
      action: 'grant_plan' | 'expire_plan' | 'set_role';
      planId?: SubscriptionTierId;
      role?: UserRole;
    }
  ) => {
    setNoticeMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/manage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as AdminDashboardPayload & { error?: string };
      if (!res.ok) throw new Error(data.error || 'User update failed.');
      setOverview(data);
      setNoticeMsg('User subscription / role updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'User action failed.');
    }
  };

  const handleArchivePlatformPeriod = async () => {
    const res = await fetch('/api/admin/period/archive', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    if (res.ok) {
      const data = (await res.json()) as AdminDashboardPayload;
      setOverview(data);
      setNoticeMsg('Platform 10-hour reporting period archived and reset.');
    }
  };

  return (
    <div className="space-y-6 pb-20 min-w-0 w-full max-w-full overflow-x-clip">
      {/* Admin Header Banner */}
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1677FF]/15 border border-[#1677FF]/45 text-[#1677FF] shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-[#FFFFFF]">
              Admin Operations &amp; Payment Verification
            </h1>
            <p className="text-xs text-[#AAB6C5]">
              Unrestricted administrator subscription access enabled · All user trade limits bypassed
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void fetchOverview(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2 text-xs font-medium text-[#1677FF] hover:border-[#1677FF] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="font-mono tabular-nums">Refresh ({refreshCountdownSec}s)</span>
          </button>
          <button
            type="button"
            onClick={onReturnToMainDashboard}
            className="rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
          >
            Main Dashboard
          </button>
          <button
            type="button"
            onClick={() => void onLogoutAdmin()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-3 py-2 text-xs font-medium text-[#FF4D5A] hover:bg-[#FF4D5A]/20 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Exit Admin</span>
          </button>
        </div>
      </div>

      {noticeMsg && (
        <div className="rounded-xl border border-[#00C781]/45 bg-[#00C781]/10 px-4 py-3 flex items-center gap-2.5 text-xs text-[#FFFFFF]">
          <CheckCircle2 className="h-4 w-4 text-[#00C781] shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-4 py-3 flex items-center gap-2.5 text-xs text-[#FF4D5A]">
          <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {overview && adminBottomTab === 'total_profit' && (
        <TotalProfitSection totalProfit={overview.platformTotalProfit} isPlatformScope />
      )}

      {overview && adminBottomTab === 'todays_profit' && (
        <TodaysProfitSection
          currentPeriod={overview.platformTodaysProfit.currentPeriod}
          periodHistory={overview.platformTodaysProfit.periodHistory}
          onArchivePeriod={handleArchivePlatformPeriod}
          isPlatformScope
        />
      )}

      {overview && adminBottomTab === 'portfolio' && (
        <PortfolioSection
          totalProfit={overview.platformTotalProfit}
          monthlyProfit={overview.platformMonthlyProfit}
          trades={overview.recentTrades}
          isPlatformScope
        />
      )}

      {overview && adminBottomTab === 'leaderboard' && (
        <LeaderboardSection
          leaderboard={overview.leaderboard}
          profile={null}
          allRankedUsers={overview.allRankedUsers}
          adminSessionToken={sessionToken}
          wallet={wallet}
          isAdminView
          onOpenConnectWallet={onOpenConnectWallet}
          onRegisterIdentity={async () => ({ ok: false })}
        />
      )}

      {/* ARBITRAGE OPPORTUNITY (Center Tab) — Admin KPIs, Wallet, Live Scanner & Operations */}
      {adminBottomTab === 'opportunities' && overview && (
        <>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Registered Users', value: overview.metrics.totalRegisteredUsers.toString() },
            { label: 'Active Subscribers', value: overview.metrics.activeSubscribers.toString() },
            { label: 'Expired Subscribers', value: overview.metrics.expiredSubscribers.toString(), tone: 'danger' as const },
            {
              label: 'Total Subscription Revenue',
              value: `$${overview.metrics.totalSubscriptionRevenueUsd.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`,
              tone: 'profit' as const,
            },
            { label: 'Total Executed Trades', value: overview.metrics.totalExecutedTrades.toString() },
            { label: 'Successful Trades', value: overview.metrics.successfulTrades.toString(), tone: 'profit' as const },
            { label: 'Failed Trades', value: overview.metrics.failedTrades.toString(), tone: 'danger' as const },
            {
              label: 'Available Opportunities (>3%)',
              value: overview.metrics.availableArbitrageOpportunities.toString(),
              tone: 'accent' as const,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 space-y-1"
            >
              <div className="text-[11px] font-medium text-[#AAB6C5]">{item.label}</div>
              <div
                className={`font-mono text-2xl font-bold tabular-nums ${
                  item.tone === 'profit'
                    ? 'text-[#00C781]'
                    : item.tone === 'danger'
                      ? 'text-[#FF4D5A]'
                      : item.tone === 'accent'
                        ? 'text-[#1677FF]'
                        : 'text-[#FFFFFF]'
                }`}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>

      {/* Synchronized Connected Wallet Information */}
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#172F52]">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-4 w-4 text-[#1677FF]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
                Connected Wallet Information (Synchronized with Main Dashboard)
              </h2>
              <p className="text-xs text-[#AAB6C5]">
                {wallet.connected ? (
                  <>
                    <span className="font-semibold text-[#00C781]">WALLET CONNECTED</span>
                    {' · '}
                    <span className="text-[#FFFFFF] font-medium">{wallet.providerLabel || 'Wallet'}</span>
                    {' · '}
                    <span className="text-[#1677FF]">{wallet.activeNetworkLabel || 'Multi-Chain'}</span>
                    {' · '}
                    <span className="font-mono text-[#AAB6C5]">{wallet.primaryAddress}</span>
                  </>
                ) : (
                  'No wallet currently connected on the dashboard.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {wallet.connected && (
              <button
                type="button"
                onClick={onRefreshWalletBalances}
                className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-1.5 text-xs font-medium text-[#1677FF] hover:border-[#1677FF] cursor-pointer"
              >
                Sync On-Chain Balances
              </button>
            )}
            <button
              type="button"
              onClick={onOpenConnectWallet}
              className="rounded-lg bg-[#1677FF] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
            >
              {wallet.connected ? 'Change Wallet' : 'Connect Wallet'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {(['SOL', 'BTC', 'ETH', 'BNB', 'POL', 'USDT', 'USDC'] as const).map((sym) => (
            <div
              key={sym}
              className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-2.5 flex items-center justify-between"
            >
              <span className="font-mono text-xs text-[#AAB6C5]">{sym}</span>
              <span className="font-mono text-xs font-semibold text-[#FFFFFF] tabular-nums">
                {wallet.connected
                  ? wallet.balances[sym] === 0
                    ? '0.00'
                    : formatNativeAmount(wallet.balances[sym], sym).replace(` ${sym}`, '')
                  : '0.00'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Live Available Arbitrage Opportunities (All Qualifying >3% Opportunities) */}
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#172F52]">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="h-4 w-4 text-[#1677FF]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
                Available Arbitrage Opportunities (Live 5s Sync)
              </h2>
              <p className="text-xs text-[#AAB6C5]">
                Showing {filteredOpportunities.length} of {overview?.opportunities.length ?? 0}{' '}
                qualifying live opportunities (&gt;3% spread) · Next refresh in{' '}
                <span className="font-mono font-semibold text-[#1677FF] tabular-nums">{refreshCountdownSec}s</span>
                {overview?.serverTime ? ` · Last synced ${formatTimeShort(overview.serverTime)}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="admin-opp-filter"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#AAB6C5] whitespace-nowrap"
            >
              <Filter className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>FILTER</span>
            </label>
            <select
              id="admin-opp-filter"
              value={oppFilter}
              onChange={(e) => setOppFilter(e.target.value as OpportunityFilterOption)}
              className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none cursor-pointer"
            >
              {ADMIN_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!overview || filteredOpportunities.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#AAB6C5]">
            Scanning live DEX liquidity pools for genuine &gt;3% spread opportunities...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOpportunities.map((opp) => {
              const eligibility = getExecutionEligibility(opp);
              return (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  canExecute={eligibility.canExecute}
                  disabledReason={eligibility.disabledReason}
                  availableBalance={eligibility.availableBalance}
                  onExecuteClick={onExecuteOpportunity}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Receiving Wallet, Solana Payment Network & Admin Access Code Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleUpdateReceivingWallet}
          className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 space-y-4"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
              Subscription Receiving Wallet (Solana)
            </h2>
            <p className="text-xs text-[#AAB6C5]">
              All Free, Bronze, Silver, and Diamond SOL / SOL USDT subscription payments verify against this
              receiving address.
            </p>
          </div>

          <input
            type="text"
            value={receivingWalletInput}
            onChange={(e) => setReceivingWalletInput(e.target.value)}
            className="w-full rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5 font-mono text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#AAB6C5]">Verification Network:</span>
              {(['mainnet-beta', 'devnet'] as SolanaPaymentNetwork[]).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => void handleNetworkSwitch(net)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                    overview?.solanaPaymentNetwork === net
                      ? 'border-[#1677FF] bg-[#1677FF]/15 text-[#1677FF]'
                      : 'border-[#1A3358] bg-[#09182D] text-[#AAB6C5] hover:text-[#FFFFFF]'
                  }`}
                >
                  {net === 'mainnet-beta' ? 'Mainnet' : 'Devnet'}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
            >
              Update Receiving Wallet
            </button>
          </div>
        </form>

        <form
          onSubmit={handleUpdateAccessCode}
          className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <KeyRound className="h-4 w-4 text-[#1677FF] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
                Update Administrator Access Code
              </h2>
              <p className="text-xs text-[#AAB6C5]">
                Change the administrator access passcode stored as a salted scrypt hash in SQLite.
              </p>
            </div>
          </div>

          <input
            type="password"
            minLength={4}
            value={newPasscodeInput}
            onChange={(e) => setNewPasscodeInput(e.target.value)}
            placeholder="Enter new access code (min 4 characters)"
            className="w-full rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5 text-xs text-[#FFFFFF] placeholder:text-[#AAB6C5]/70 focus:border-[#1677FF] focus:outline-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConfig || newPasscodeInput.trim().length < 4}
              className="rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-45 cursor-pointer"
            >
              Save New Access Code
            </button>
          </div>
        </form>
      </div>

      {/* Payment Verification Records */}
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 sm:p-6 space-y-4 min-w-0">
        <div className="flex items-center justify-between pb-3 border-b border-[#172F52]">
          <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
            Payment Verification Records
          </h2>
          <span className="font-mono text-xs text-[#AAB6C5]">
            {overview?.paymentRecords.length || 0} records
          </span>
        </div>

        {!overview || overview.paymentRecords.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#AAB6C5]">
            No Solana subscription payment verification attempts recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                  <th className="py-2.5 pr-4 font-medium">User Account</th>
                  <th className="py-2.5 pr-4 font-medium">Selected Plan</th>
                  <th className="py-2.5 pr-4 font-medium">Transaction Hash</th>
                  <th className="py-2.5 pr-4 font-medium">Amount / Token</th>
                  <th className="py-2.5 pr-4 font-medium">Receiving Wallet</th>
                  <th className="py-2.5 pr-4 font-medium">Network</th>
                  <th className="py-2.5 pr-4 font-medium">Verification</th>
                  <th className="py-2.5 pr-4 font-medium">Activation</th>
                  <th className="py-2.5 font-medium">Payment Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172F52]">
                {overview.paymentRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#09182D]">
                    <td className="py-2.5 pr-4 text-[#FFFFFF] font-medium">{rec.userAccountLabel}</td>
                    <td className="py-2.5 pr-4 font-medium text-[#1677FF]">{rec.planName}</td>
                    <td className="py-2.5 pr-4 font-mono text-[#AAB6C5]">
                      {shortenAddress(rec.txHash)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#FFFFFF] tabular-nums">
                      {rec.paymentAmount} {rec.paymentToken}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#AAB6C5]">
                      {shortenAddress(rec.receivingWallet)}
                    </td>
                    <td className="py-2.5 pr-4 text-[#AAB6C5]">{rec.network}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`font-semibold ${
                          rec.verificationStatus === 'Verified'
                            ? 'text-[#00C781]'
                            : 'text-[#FF4D5A]'
                        }`}
                      >
                        {rec.verificationStatus}
                      </span>
                      {rec.failureReason && (
                        <div className="text-[10px] text-[#AAB6C5] max-w-[180px] truncate">
                          {rec.failureReason}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-[#FFFFFF]">
                      {rec.subscriptionActivationStatus}
                    </td>
                    <td className="py-2.5 font-mono text-[#AAB6C5] whitespace-nowrap">
                      {formatDateTime(rec.paymentDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* User & Subscription Management */}
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 sm:p-6 space-y-4 min-w-0">
        <div className="flex items-center justify-between pb-3 border-b border-[#172F52]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#1677FF]" />
            <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
              User &amp; Subscription Management
            </h2>
          </div>
          <span className="font-mono text-xs text-[#AAB6C5]">
            {overview?.users.length || 0} accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                <th className="py-2.5 pr-4 font-medium">User</th>
                <th className="py-2.5 pr-4 font-medium">Role</th>
                <th className="py-2.5 pr-4 font-medium">Wallet</th>
                <th className="py-2.5 pr-4 font-medium">Subscription</th>
                <th className="py-2.5 pr-4 font-medium">Trades</th>
                <th className="py-2.5 font-medium">Manage Subscription / Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172F52]">
              {(overview?.users || []).map((u) => (
                <tr key={u.id} className="hover:bg-[#09182D]">
                  <td className="py-2.5 pr-4">
                    <div className="font-semibold text-[#FFFFFF]">{u.displayName}</div>
                    <div className="text-[11px] text-[#AAB6C5]">{u.email}</div>
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`font-semibold uppercase text-[11px] ${
                        u.role === 'admin' ? 'text-[#1677FF]' : 'text-[#AAB6C5]'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[#AAB6C5]">
                    {u.walletAddress ? shortenAddress(u.walletAddress) : '—'}
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="font-medium text-[#FFFFFF]">
                      {u.planId ? u.planId.toUpperCase() : 'No Plan'} ·{' '}
                      <span
                        className={
                          u.subscriptionStatus === 'Active'
                            ? 'text-[#00C781]'
                            : u.subscriptionStatus === 'Expired'
                              ? 'text-[#FF4D5A]'
                              : 'text-[#AAB6C5]'
                        }
                      >
                        {u.subscriptionStatus}
                      </span>
                    </div>
                    {u.subscriptionExpiresAt && (
                      <div className="text-[10px] font-mono text-[#AAB6C5]">
                        Exp {formatDateTime(u.subscriptionExpiresAt)}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[#FFFFFF] tabular-nums">{u.tradesCount}</td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['free', 'bronze', 'silver', 'diamond'] as SubscriptionTierId[]).map((tier) => (
                        <button
                          key={tier}
                          type="button"
                          onClick={() =>
                            void handleManageUser(u.id, { action: 'grant_plan', planId: tier })
                          }
                          className="rounded border border-[#1A3358] bg-[#09182D] px-2 py-1 text-[11px] font-medium text-[#1677FF] hover:border-[#1677FF] capitalize cursor-pointer"
                        >
                          Grant {tier}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => void handleManageUser(u.id, { action: 'expire_plan' })}
                        className="rounded border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-2 py-1 text-[11px] font-medium text-[#FF4D5A] hover:bg-[#FF4D5A]/20 cursor-pointer"
                      >
                        Expire
                      </button>
                      {u.id !== 'admin-root' && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleManageUser(u.id, {
                              action: 'set_role',
                              role: u.role === 'admin' ? 'user' : 'admin',
                            })
                          }
                          className="rounded border border-[#1A3358] bg-[#09182D] px-2 py-1 text-[11px] font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
                        >
                          {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Trade Execution Monitor */}
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 sm:p-6 space-y-4 min-w-0">
        <div className="flex items-center justify-between pb-3 border-b border-[#172F52]">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#1677FF]" />
            <h2 className="font-display text-base font-semibold text-[#FFFFFF]">
              Global Trade Execution Monitor
            </h2>
          </div>
          <span className="font-mono text-xs text-[#AAB6C5]">
            Latest {overview?.recentTrades.length || 0} trades
          </span>
        </div>

        {!overview || overview.recentTrades.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#AAB6C5]">No trades executed yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                  <th className="py-2 pr-4 font-medium">Time</th>
                  <th className="py-2 pr-4 font-medium">Coin / Network</th>
                  <th className="py-2 pr-4 font-medium">Route</th>
                  <th className="py-2 pr-4 font-medium">Capital</th>
                  <th className="py-2 pr-4 font-medium">Net P&amp;L</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172F52]">
                {overview.recentTrades.slice(0, 25).map((t) => (
                  <tr key={t.id} className="hover:bg-[#09182D]">
                    <td className="py-2 pr-4 font-mono text-[#AAB6C5] whitespace-nowrap">
                      {formatDateTime(t.executedAt)}
                    </td>
                    <td className="py-2 pr-4 text-[#FFFFFF] font-medium">
                      {t.tokenSymbol} · {t.networkLabel}
                    </td>
                    <td className="py-2 pr-4 text-[#AAB6C5]">
                      {t.buyingExchange} -&gt; {t.sellingExchange}
                    </td>
                    <td className="py-2 pr-4 font-mono text-[#FFFFFF] tabular-nums">
                      {formatNativeAmount(t.capitalUsedNative, t.capitalAsset)}
                    </td>
                    <td
                      className={`py-2 pr-4 font-mono font-semibold tabular-nums ${
                        t.realizedProfitUsd >= 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                      }`}
                    >
                      {formatSignedUsd(t.realizedProfitUsd)}
                    </td>
                    <td
                      className={`py-2 font-medium ${
                        t.status === 'Completed'
                          ? 'text-[#00C781]'
                          : t.status === 'Failed' || t.status === 'Cancelled'
                            ? 'text-[#FF4D5A]'
                            : 'text-[#FFFFFF]'
                      }`}
                    >
                      {t.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}

      <BottomNavBar
        activeTab={adminBottomTab}
        onSelectTab={(tab) => {
          setAdminBottomTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};
