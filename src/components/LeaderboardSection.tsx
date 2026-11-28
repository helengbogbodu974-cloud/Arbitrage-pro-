import React, { useMemo, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  History,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Trophy,
  User,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminLeaderboardUserRow,
  ConnectedWalletState,
  LeaderboardEntry,
  LeaderboardProfile,
  LeaderboardUserRankSummary,
  UserProfitHistoryPayload,
} from '../types/arbitrage';
import { formatDateTime, formatSignedUsd, shortenAddress } from '../utils/formatters';

interface LeaderboardSectionProps {
  leaderboard: LeaderboardEntry[];
  profile: LeaderboardProfile | null;
  currentUserRank?: LeaderboardUserRankSummary | null;
  allRankedUsers?: AdminLeaderboardUserRow[];
  adminSessionToken?: string | null;
  wallet: ConnectedWalletState;
  isAdminView?: boolean;
  onOpenConnectWallet: () => void;
  onRegisterIdentity: (payload: {
    mode: 'custom' | 'wallet';
    username?: string;
    walletAddress?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const getPodiumPlanDisplay = (planName: string) => {
  const hasNoPlan =
    planName === 'No Plan' || planName.includes('(Expired)') || planName.includes('(None)');
  if (hasNoPlan) return { badge: '—', label: 'No Plan' };
  if (planName === 'Unlimited Access') return { badge: 'Unlimited Access', label: 'Admin' };
  return { badge: planName, label: 'Active Plan' };
};

const LaurelWreathSvg: React.FC<{ side: 'left' | 'right'; accentClass: string }> = ({
  side,
  accentClass,
}) => (
  <svg
    viewBox="0 0 28 52"
    className={`h-11 w-6 shrink-0 ${accentClass} ${side === 'right' ? '-scale-x-100' : ''}`}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M22 46c-5.5-2.8-9.5-7.4-11.8-13.2-2.2-5.6-2.4-12.1-.6-18.3.9-3.1 2.4-6 4.4-8.5l1.6 1.2c-1.8 2.3-3.1 4.9-3.9 7.8-1.6 5.8-1.4 11.8.6 17 2.1 5.3 5.8 9.6 10.9 12.2L22 46Z" />
    <ellipse cx="10.5" cy="11.5" rx="3.4" ry="1.8" transform="rotate(-35 10.5 11.5)" />
    <ellipse cx="7.4" cy="18.2" rx="3.7" ry="1.9" transform="rotate(-22 7.4 18.2)" />
    <ellipse cx="6.2" cy="25.5" rx="3.8" ry="1.9" transform="rotate(-6 6.2 25.5)" />
    <ellipse cx="7.2" cy="32.8" rx="3.8" ry="1.9" transform="rotate(14 7.2 32.8)" />
    <ellipse cx="10.2" cy="39.4" rx="3.7" ry="1.9" transform="rotate(30 10.2 39.4)" />
    <ellipse cx="15.2" cy="44.2" rx="3.4" ry="1.8" transform="rotate(42 15.2 44.2)" />
  </svg>
);

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  leaderboard,
  profile,
  currentUserRank,
  allRankedUsers = [],
  adminSessionToken = null,
  wallet,
  isAdminView = false,
  onOpenConnectWallet,
  onRegisterIdentity,
}) => {
  const [selectedChoice, setSelectedChoice] = useState<'custom' | 'wallet' | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingWalletAutoSave, setPendingWalletAutoSave] = useState(false);

  // Admin All-Users search & Profit History modal state
  const [adminSearch, setAdminSearch] = useState('');
  const [historyModalUserId, setHistoryModalUserId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPayload, setHistoryPayload] = useState<UserProfitHistoryPayload | null>(null);

  // Complete wallet identity registration automatically after connecting wallet
  useEffect(() => {
    if (!pendingWalletAutoSave || profile || !wallet.connected || !wallet.primaryAddress) return;
    setPendingWalletAutoSave(false);
    setSubmitting(true);
    setErrorMsg(null);
    void onRegisterIdentity({
      mode: 'wallet',
      walletAddress: wallet.primaryAddress,
    }).then((res) => {
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not register wallet username.');
      }
    });
  }, [pendingWalletAutoSave, profile, wallet.connected, wallet.primaryAddress, onRegisterIdentity]);

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = usernameInput.trim();
    if (trimmed.length < 3 || trimmed.length > 24) {
      setErrorMsg('Username must be 3 to 24 characters.');
      return;
    }
    setSubmitting(true);
    const res = await onRegisterIdentity({
      mode: 'custom',
      username: trimmed,
      walletAddress: wallet.primaryAddress || undefined,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to save leaderboard username.');
    }
  };

  const handleUseWalletUsername = async () => {
    setErrorMsg(null);
    setSelectedChoice('wallet');
    if (!wallet.connected || !wallet.primaryAddress) {
      setPendingWalletAutoSave(true);
      onOpenConnectWallet();
      return;
    }
    setSubmitting(true);
    const res = await onRegisterIdentity({
      mode: 'wallet',
      walletAddress: wallet.primaryAddress,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not register wallet username.');
    }
  };

  const openProfitHistoryModal = async (userId: string) => {
    if (!adminSessionToken) return;
    setHistoryModalUserId(userId);
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryPayload(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/profit-history`, {
        headers: { Authorization: `Bearer ${adminSessionToken}` },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Failed to load user profit history.');
      }
      const data = (await res.json()) as UserProfitHistoryPayload;
      setHistoryPayload(data);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to fetch profit history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  // Should we dim non-current-user ranking numbers to highlight the viewer's rank?
  const hasHighlightedCurrentUser = Boolean(
    leaderboard.some((e) => e.isCurrentUser) || (currentUserRank && currentUserRank.rank !== null)
  );

  const firstEntry = leaderboard[0] || null;
  const secondEntry = leaderboard[1] || null;
  const thirdEntry = leaderboard[2] || null;
  const remainingEntries = leaderboard.slice(3);

  const topEarnerToday = useMemo(() => {
    if (allRankedUsers.length > 0) return allRankedUsers[0];
    return leaderboard[0] || null;
  }, [allRankedUsers, leaderboard]);

  const filteredAdminUsers = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return allRankedUsers;
    return allRankedUsers.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.planName.toLowerCase().includes(q)
    );
  }, [allRankedUsers, adminSearch]);

  const renderPodiumSpot = (
    rankNum: 1 | 2 | 3,
    entry: LeaderboardEntry | null,
    position: 'center' | 'side'
  ) => {
    const isCenter = position === 'center';
    const isSelf = Boolean(entry?.isCurrentUser);
    const shouldDimRank = hasHighlightedCurrentUser && !isSelf;

    const ringStyle = isSelf
      ? 'border-[#FFFFFF] bg-[#1677FF]/25 shadow-[0_0_28px_rgba(22,119,255,0.65)] ring-2 ring-[#1677FF]'
      : rankNum === 1
        ? 'border-[#FACC15] bg-[#09182D] shadow-[0_0_24px_rgba(250,204,21,0.35)]'
        : rankNum === 2
          ? 'border-[#AAB6C5] bg-[#09182D] shadow-[0_0_18px_rgba(170,182,197,0.22)]'
          : 'border-[#1677FF]/80 bg-[#09182D] shadow-[0_0_18px_rgba(22,119,255,0.22)]';

    const laurelColor =
      rankNum === 1 ? 'text-[#FACC15]' : rankNum === 2 ? 'text-[#AAB6C5]' : 'text-[#1677FF]';

    const trophyColor =
      rankNum === 1 ? 'text-[#FACC15]' : rankNum === 2 ? 'text-[#AAB6C5]' : 'text-[#1677FF]';

    const rankNumberClasses = isSelf
      ? 'text-[#FFFFFF] drop-shadow-[0_0_14px_rgba(22,119,255,0.95)] scale-110'
      : shouldDimRank
        ? 'text-[#AAB6C5]/40 opacity-45'
        : rankNum === 1
          ? 'text-[#FACC15]'
          : rankNum === 2
            ? 'text-[#FFFFFF]'
            : 'text-[#1677FF]';

    const planDisplay = entry ? getPodiumPlanDisplay(entry.planName) : null;

    return (
      <div
        className={`flex flex-col items-center text-center min-w-0 ${
          isCenter ? 'order-1 sm:order-2 -mt-2 sm:-mt-5' : rankNum === 2 ? 'order-2 sm:order-1 sm:mt-4' : 'order-3 sm:mt-4'
        }`}
      >
        <div
          className={`font-display font-extrabold tracking-tight transition-all tabular-nums mb-1.5 ${
            isCenter ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'
          } ${rankNumberClasses}`}
        >
          #{rankNum}
        </div>

        <div className="relative flex items-center justify-center">
          <LaurelWreathSvg side="left" accentClass={laurelColor} />
          <div
            className={`relative flex items-center justify-center rounded-full border-[3px] transition-all ${ringStyle} ${
              isCenter ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-16 w-16 sm:h-20 sm:w-20'
            }`}
          >
            {entry ? (
              <User
                className={`${isCenter ? 'h-10 w-10 sm:h-12 sm:w-12' : 'h-8 w-8 sm:h-10 sm:w-10'} ${
                  isSelf ? 'text-[#FFFFFF]' : 'text-[#AAB6C5]'
                }`}
              />
            ) : (
              <User className="h-7 w-7 text-[#AAB6C5]/40" />
            )}

            <span
              className={`absolute -bottom-2.5 flex items-center justify-center rounded-full border border-[#1A3358] bg-[#071426] shadow-md ${
                isCenter ? 'h-7 w-7' : 'h-6 w-6'
              }`}
            >
              {rankNum === 1 ? (
                <Crown className={`${isCenter ? 'h-4 w-4' : 'h-3.5 w-3.5'} ${trophyColor}`} />
              ) : (
                <Trophy
                  className="h-3.5 w-3.5"
                  style={{ color: rankNum === 2 ? '#AAB6C5' : '#1677FF' }}
                />
              )}
            </span>
          </div>
          <LaurelWreathSvg side="right" accentClass={laurelColor} />
        </div>

        <div className="mt-4 w-full max-w-[170px] space-y-1">
          {entry ? (
            <>
              <div className="flex items-center justify-center gap-1 min-w-0">
                <span className="font-display text-xs sm:text-sm font-bold text-[#FFFFFF] truncate">
                  {entry.username}
                </span>
                {isSelf && (
                  <span className="shrink-0 rounded bg-[#1677FF] text-[#FFFFFF] px-1.5 py-0.5 text-[9px] font-bold">
                    YOU
                  </span>
                )}
              </div>

              <div
                className={`font-mono text-sm sm:text-base font-extrabold tabular-nums ${
                  entry.dailyProfitUsd > 0
                    ? 'text-[#00C781]'
                    : entry.dailyProfitUsd < 0
                      ? 'text-[#FF4D5A]'
                      : 'text-[#FFFFFF]'
                }`}
              >
                {formatSignedUsd(entry.dailyProfitUsd)}
              </div>

              <div className="text-[10px] font-mono text-[#AAB6C5] truncate">
                {planDisplay?.badge} · {entry.successfulTradesToday}{' '}
                {entry.successfulTradesToday === 1 ? 'trade' : 'trades'} today
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-semibold text-[#AAB6C5]/60">Open Spot</div>
              <div className="font-mono text-xs text-[#AAB6C5]/45 tabular-nums">$0.00</div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <section id="leaderboard" className="space-y-5 min-w-0">
      {/* First-Time Leaderboard Identity Onboarding (Main Dashboard Users) */}
      {!isAdminView && !profile && (
        <div className="rounded-2xl border border-[#1A3358] bg-[#0C1D36] p-4 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1677FF]/15 border border-[#1677FF]/45 text-[#1677FF] shrink-0">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#FFFFFF]">
                Set Your Permanent Leaderboard Identity
              </h2>
              <p className="mt-1 text-xs text-[#AAB6C5] leading-relaxed">
                Choose how your name appears on the Top 50 Daily Leaderboard. Once saved, your
                leaderboard identity is permanent and cannot be changed later.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-3.5 py-2.5 text-xs text-[#FFFFFF]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Option 1: Add Username */}
            <div
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                selectedChoice === 'custom'
                  ? 'border-[#1677FF] bg-[#1677FF]/10'
                  : 'border-[#1A3358] bg-[#09182D]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FFFFFF]">
                  <UserPlus className="h-4 w-4 text-[#1677FF]" />
                  <span>Add Username</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedChoice('custom');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-medium text-[#1677FF] hover:underline cursor-pointer"
                >
                  Select
                </button>
              </div>

              <p className="text-xs text-[#AAB6C5]">
                Create a unique username (3–24 characters). Your chosen username will be your
                permanent leaderboard identity.
              </p>

              <form onSubmit={handleSubmitCustom} className="space-y-2.5">
                <input
                  type="text"
                  value={usernameInput}
                  onFocus={() => setSelectedChoice('custom')}
                  onChange={(e) => {
                    setSelectedChoice('custom');
                    setUsernameInput(e.target.value);
                  }}
                  maxLength={24}
                  placeholder="Enter permanent username"
                  className="w-full rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#AAB6C5]/70 focus:border-[#1677FF] focus:outline-none"
                />
                <div className="flex items-center gap-1.5 text-[11px] text-[#FF4D5A]">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>Permanent once confirmed · Cannot be edited later</span>
                </div>
                <button
                  type="submit"
                  disabled={submitting || usernameInput.trim().length < 3}
                  className="w-full rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-45 cursor-pointer"
                >
                  {submitting && selectedChoice === 'custom'
                    ? 'Saving Permanent Username...'
                    : 'Confirm Permanent Username'}
                </button>
              </form>
            </div>

            {/* Option 2: Use Wallet Username */}
            <div
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                selectedChoice === 'wallet'
                  ? 'border-[#1677FF] bg-[#1677FF]/10'
                  : 'border-[#1A3358] bg-[#09182D]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FFFFFF]">
                  <Wallet className="h-4 w-4 text-[#1677FF]" />
                  <span>Use Wallet Username</span>
                </div>
                <p className="text-xs text-[#AAB6C5]">
                  {wallet.connected && wallet.primaryAddress
                    ? `Use your authenticated wallet address (${shortenAddress(
                        wallet.primaryAddress
                      )}) as your permanent leaderboard display identity.`
                    : 'No wallet is currently connected. Click below to connect a wallet and generate your permanent wallet username.'}
                </p>
              </div>

              <div className="space-y-2.5">
                {wallet.connected && wallet.primaryAddress && (
                  <div className="rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2 font-mono text-xs text-[#00C781]">
                    Preview: {shortenAddress(wallet.primaryAddress)}
                  </div>
                )}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleUseWalletUsername()}
                  className="w-full rounded-lg border border-[#1677FF]/60 bg-[#0C1D36] px-4 py-2 text-xs font-semibold text-[#1677FF] hover:bg-[#1677FF] hover:text-[#FFFFFF] disabled:opacity-45 cursor-pointer transition-colors"
                >
                  {submitting && selectedChoice === 'wallet'
                    ? 'Saving Wallet Identity...'
                    : wallet.connected && wallet.primaryAddress
                      ? 'Confirm Wallet Username'
                      : 'Connect Wallet & Use Wallet Username'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Unlimited Access + Highest Earner Today Strip */}
      {isAdminView && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] px-4 py-3.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-[#AAB6C5] min-w-0">
              <CheckCircle2 className="h-4 w-4 text-[#00C781] shrink-0" />
              <span className="truncate">
                Administrator Access: <strong className="text-[#00C781]">Unlimited Access</strong>
              </span>
            </div>
            <span className="text-[11px] text-[#AAB6C5] shrink-0">Admin Exempt</span>
          </div>

          <div className="rounded-xl border border-[#1677FF]/45 bg-[#0C1D36] px-4 py-3.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <Crown className="h-4 w-4 text-[#FACC15] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-[#1677FF] font-semibold">
                  Highest-Earning User Today
                </div>
                <div className="text-sm font-bold text-[#FFFFFF] truncate">
                  {topEarnerToday ? topEarnerToday.username : 'No active earners yet'}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm font-bold text-[#00C781] tabular-nums">
                {topEarnerToday ? formatSignedUsd(topEarnerToday.dailyProfitUsd) : '$0.00'}
              </div>
              <div className="text-[10px] text-[#AAB6C5] font-mono tabular-nums">
                {topEarnerToday ? `${topEarnerToday.successfulTradesToday} trades today` : '0 trades'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Personal Rank Highlight Banner (Identifies current user's position & handles outside Top 50) */}
      {currentUserRank && (
        <div className="rounded-2xl border-2 border-[#1677FF] bg-[#0C1D36] p-4 sm:p-5 shadow-[0_0_24px_rgba(22,119,255,0.22)]">
          {currentUserRank.inTop50 && currentUserRank.rank !== null ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#1677FF] bg-[#1677FF] font-mono text-lg font-extrabold text-[#FFFFFF] shadow-[0_0_16px_rgba(22,119,255,0.45)] shrink-0 tabular-nums">
                  #{currentUserRank.rank}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1677FF]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Your Current Daily Ranking</span>
                  </div>
                  <div className="font-display text-sm sm:text-base font-bold text-[#FFFFFF] truncate">
                    {currentUserRank.username}
                  </div>
                  <div className="text-[11px] text-[#AAB6C5]">
                    {currentUserRank.planName} · {currentUserRank.successfulTradesToday} verified{' '}
                    {currentUserRank.successfulTradesToday === 1 ? 'trade' : 'trades'} today
                  </div>
                </div>
              </div>
              <div className="sm:text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-[#AAB6C5] font-semibold">
                  Verified Daily Earnings
                </div>
                <div
                  className={`font-mono text-xl font-extrabold tabular-nums ${
                    currentUserRank.dailyProfitUsd > 0
                      ? 'text-[#00C781]'
                      : currentUserRank.dailyProfitUsd < 0
                        ? 'text-[#FF4D5A]'
                        : 'text-[#FFFFFF]'
                  }`}
                >
                  {formatSignedUsd(currentUserRank.dailyProfitUsd)}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF4D5A]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    Outside Top 50
                    {currentUserRank.rank ? ` (Current Position #${currentUserRank.rank})` : ''}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#FFFFFF] leading-relaxed">
                  You are currently outside the Top 50. Increase your verified daily earnings to
                  enter the Top 50 leaderboard and compete for a higher position.
                </p>
              </div>
              <div className="sm:text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-[#AAB6C5] font-semibold">
                  Your Daily Earnings
                </div>
                <div
                  className={`font-mono text-lg font-bold tabular-nums ${
                    currentUserRank.dailyProfitUsd > 0
                      ? 'text-[#00C781]'
                      : currentUserRank.dailyProfitUsd < 0
                        ? 'text-[#FF4D5A]'
                        : 'text-[#FFFFFF]'
                  }`}
                >
                  {formatSignedUsd(currentUserRank.dailyProfitUsd)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Podium + Capsule List Card (Dark Navy Stage + Electric Blue Ribbon & Navy Capsule List) */}
      <div className="rounded-2xl border border-[#1A3358] bg-[#0C1D36] overflow-hidden shadow-xl">
        {/* Top Navy-Blue Podium Stage + Electric Blue Ribbon Header */}
        <div
          className="relative px-4 pt-6 pb-10 sm:px-8 sm:pt-7 sm:pb-12"
          style={{
            background:
              'linear-gradient(180deg, #0E2952 0%, #0A1E3D 55%, #071426 100%)',
          }}
        >
          {/* Ribbon Banner */}
          <div className="flex flex-col items-center text-center mb-7 sm:mb-9">
            <div className="relative inline-flex items-center justify-center">
              <span
                className="hidden sm:block h-8 w-5 -mr-2 bg-[#1677FF]/30 border-y border-l border-[#1677FF]/60 skew-y-12 rounded-l-sm"
                aria-hidden="true"
              />
              <div className="relative z-10 inline-flex items-center gap-2.5 rounded-lg border-2 border-[#1677FF] bg-[#0C1D36] px-7 sm:px-10 py-2 shadow-lg">
                <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-[#1677FF] shrink-0" />
                <h2 className="font-display text-lg sm:text-2xl font-extrabold tracking-widest text-[#FFFFFF]">
                  LEADERBOARD
                </h2>
              </div>
              <span
                className="hidden sm:block h-8 w-5 -ml-2 bg-[#1677FF]/30 border-y border-r border-[#1677FF]/60 -skew-y-12 rounded-r-sm"
                aria-hidden="true"
              />
            </div>

            <p className="mt-3 text-[11px] sm:text-xs text-[#AAB6C5] max-w-lg">
              Top 50 traders ranked automatically by verified daily earnings (UTC). Updated every 5
              seconds.
            </p>
            <div className="mt-1.5 font-mono text-[11px] font-semibold text-[#1677FF] tabular-nums">
              Showing {leaderboard.length} of Top 50 Daily Traders
            </div>
          </div>

          {/* 3-Spot Podium: #2 Left | #1 Center (Largest) | #3 Right */}
          <div className="grid grid-cols-1 sm:grid-cols-3 items-end gap-6 sm:gap-4 max-w-3xl mx-auto">
            {renderPodiumSpot(2, secondEntry, 'side')}
            {renderPodiumSpot(1, firstEntry, 'center')}
            {renderPodiumSpot(3, thirdEntry, 'side')}
          </div>

          {/* Subtle curved arch transition into lower capsule list */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-5 rounded-t-[100%] bg-[#0C1D36] border-t border-[#1A3358]"
            aria-hidden="true"
          />
        </div>

        {/* Lower Capsule List (#4 to #50) */}
        <div className="bg-[#0C1D36] px-3 sm:px-6 pt-2 pb-6 space-y-2.5">
          {leaderboard.length === 0 ? (
            <div className="rounded-xl border border-[#1A3358] bg-[#09182D] px-4 py-8 text-center text-xs text-[#AAB6C5]">
              No ranked traders yet today. Complete verified arbitrage trades to appear on the Top
              50 daily leaderboard.
            </div>
          ) : remainingEntries.length === 0 ? (
            <div className="rounded-xl border border-[#1A3358] bg-[#09182D] px-4 py-5 text-center text-xs text-[#AAB6C5]">
              Positions #4 through #50 will appear here as more traders record verified daily
              earnings.
            </div>
          ) : (
            remainingEntries.map((entry) => {
              const isSelf = Boolean(entry.isCurrentUser);
              const shouldDimRank = hasHighlightedCurrentUser && !isSelf;

              return (
                <div
                  key={entry.userId}
                  className={`flex items-center justify-between gap-2.5 sm:gap-4 rounded-full border px-3.5 sm:px-5 py-2.5 sm:py-3 transition-all min-w-0 ${
                    isSelf
                      ? 'border-2 border-[#1677FF] bg-[#1677FF]/15 shadow-[0_0_20px_rgba(22,119,255,0.28)]'
                      : 'border-[#1A3358] bg-[#09182D] hover:border-[#1677FF]/60'
                  }`}
                >
                  {/* Left: Rank # + Circular Avatar + Name */}
                  <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                    <span
                      className={`font-mono text-sm sm:text-base font-extrabold tabular-nums shrink-0 w-9 sm:w-11 text-center transition-all ${
                        isSelf
                          ? 'text-[#1677FF] drop-shadow-[0_0_8px_rgba(22,119,255,0.65)] scale-110'
                          : shouldDimRank
                            ? 'text-[#AAB6C5] opacity-40'
                            : 'text-[#FFFFFF]'
                      }`}
                    >
                      #{entry.rank}
                    </span>

                    <span
                      className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border shrink-0 ${
                        isSelf
                          ? 'border-[#1677FF] bg-[#1677FF] text-[#FFFFFF]'
                          : 'border-[#1A3358] bg-[#0C1D36] text-[#1677FF]'
                      }`}
                    >
                      <User className="h-4 w-4 sm:h-5 sm:w-5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-display text-xs sm:text-sm font-bold text-[#FFFFFF] truncate">
                          {entry.username}
                        </span>
                        {isSelf && (
                          <span className="shrink-0 rounded-full bg-[#1677FF] px-2 py-0.5 text-[9px] font-bold text-[#FFFFFF]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-[#AAB6C5] truncate">
                        {entry.planName} · {entry.successfulTradesToday}{' '}
                        {entry.successfulTradesToday === 1 ? 'trade' : 'trades'} today
                      </div>
                    </div>
                  </div>

                  {/* Right: Verified Daily Earnings */}
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-sm sm:text-base font-extrabold tabular-nums ${
                        entry.dailyProfitUsd > 0
                          ? 'text-[#00C781]'
                          : entry.dailyProfitUsd < 0
                            ? 'text-[#FF4D5A]'
                            : 'text-[#FFFFFF]'
                      }`}
                    >
                      {formatSignedUsd(entry.dailyProfitUsd)}
                    </div>
                    <div className="hidden sm:block text-[10px] font-mono text-[#AAB6C5] tabular-nums">
                      Total {formatSignedUsd(entry.totalProfitUsd)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Permanent Profile Status Footer (Main Dashboard) */}
      {profile && (
        <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#AAB6C5]">
            <CheckCircle2 className="h-4 w-4 text-[#00C781] shrink-0" />
            <span>
              Your Permanent Leaderboard Identity:{' '}
              <strong className="font-mono text-[#FFFFFF]">{profile.username}</strong>
            </span>
          </div>
          <span className="text-[11px] text-[#AAB6C5]">
            {profile.identityType === 'wallet' ? 'Wallet Identity' : 'Custom Username'} · Locked
          </span>
        </div>
      )}

      {/* Admin Leaderboard Management: All Users, Daily Earnings & Profit History Inspection */}
      {isAdminView && (
        <div className="rounded-2xl border border-[#1A3358] bg-[#0C1D36] p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#172F52]">
            <div className="flex items-center gap-2.5">
              <Users className="h-4 w-4 text-[#1677FF] shrink-0" />
              <div>
                <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                  Admin Leaderboard Management — All Users &amp; Daily Earnings
                </h3>
                <p className="text-xs text-[#AAB6C5]">
                  Real-time synchronized rankings across all registered accounts, including users
                  outside the Top 50.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-[#AAB6C5] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder="Search user or plan..."
                className="w-full rounded-lg border border-[#1A3358] bg-[#09182D] pl-8 pr-3 py-2 text-xs text-[#FFFFFF] placeholder:text-[#AAB6C5]/70 focus:border-[#1677FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                  <th className="py-2.5 pr-3 font-medium">Rank</th>
                  <th className="py-2.5 pr-3 font-medium">User</th>
                  <th className="py-2.5 pr-3 font-medium">Plan</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Today Trades</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Daily Profit</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Total Profit</th>
                  <th className="py-2.5 font-medium text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172F52]">
                {filteredAdminUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#AAB6C5]">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredAdminUsers.map((row) => (
                    <tr key={row.userId} className="hover:bg-[#09182D]">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#1677FF] tabular-nums whitespace-nowrap">
                        {row.rank ? `#${row.rank}` : '—'}
                      </td>
                      <td className="py-2.5 pr-3 min-w-[140px]">
                        <div className="font-semibold text-[#FFFFFF]">{row.username}</div>
                        <div className="text-[11px] text-[#AAB6C5] truncate max-w-[180px]">
                          {row.email}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[#FFFFFF] whitespace-nowrap">
                        {row.planName}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-right text-[#FFFFFF] tabular-nums">
                        {row.successfulTradesToday}
                      </td>
                      <td
                        className={`py-2.5 pr-3 font-mono text-right font-semibold tabular-nums whitespace-nowrap ${
                          row.dailyProfitUsd > 0
                            ? 'text-[#00C781]'
                            : row.dailyProfitUsd < 0
                              ? 'text-[#FF4D5A]'
                              : 'text-[#FFFFFF]'
                        }`}
                      >
                        {formatSignedUsd(row.dailyProfitUsd)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-right text-[#AAB6C5] tabular-nums whitespace-nowrap">
                        {formatSignedUsd(row.totalProfitUsd)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void openProfitHistoryModal(row.userId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1A3358] bg-[#09182D] px-2.5 py-1.5 text-[11px] font-medium text-[#1677FF] hover:border-[#1677FF] cursor-pointer"
                        >
                          <History className="h-3 w-3" />
                          <span>Profit History</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Profit History Inspection Modal */}
      {isAdminView && historyModalUserId && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#040B16]/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#1A3358] bg-[#0C1D36] text-[#FFFFFF] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#172F52]">
              <div className="flex items-center gap-2.5">
                <History className="h-4 w-4 text-[#1677FF]" />
                <h4 className="font-display text-base font-semibold text-[#FFFFFF]">
                  User Profit History{historyPayload ? ` · ${historyPayload.username}` : ''}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistoryModalUserId(null);
                  setHistoryPayload(null);
                  setHistoryError(null);
                }}
                className="rounded-lg p-1.5 text-[#AAB6C5] hover:bg-[#09182D] hover:text-[#FFFFFF] cursor-pointer"
                aria-label="Close profit history modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
              {historyLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#AAB6C5]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1677FF]" />
                  <span>Loading verified profit history...</span>
                </div>
              ) : historyError ? (
                <div className="rounded-xl border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-4 text-xs text-[#FF4D5A]">
                  {historyError}
                </div>
              ) : historyPayload ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-3">
                      <div className="text-[10px] text-[#AAB6C5]">Verified Daily</div>
                      <div
                        className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${
                          historyPayload.dailyProfitUsd >= 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                        }`}
                      >
                        {formatSignedUsd(historyPayload.dailyProfitUsd)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-3">
                      <div className="text-[10px] text-[#AAB6C5]">Lifetime Total</div>
                      <div className="font-mono text-sm font-bold text-[#FFFFFF] tabular-nums mt-0.5">
                        {formatSignedUsd(historyPayload.totalProfitUsd)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-3">
                      <div className="text-[10px] text-[#AAB6C5]">Today Trades</div>
                      <div className="font-mono text-sm font-bold text-[#FFFFFF] tabular-nums mt-0.5">
                        {historyPayload.successfulTradesToday}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-3">
                      <div className="text-[10px] text-[#AAB6C5]">Plan</div>
                      <div className="text-xs font-semibold text-[#1677FF] mt-1 truncate">
                        {historyPayload.planName}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#FFFFFF]">Daily Breakdown (UTC)</div>
                    {historyPayload.dailyBreakdown.length === 0 ? (
                      <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-4 text-xs text-[#AAB6C5]">
                        No completed daily profit records yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#172F52] rounded-xl border border-[#1A3358] bg-[#09182D]">
                        {historyPayload.dailyBreakdown.map((d) => (
                          <div
                            key={d.dateKey}
                            className="flex items-center justify-between px-4 py-2.5 text-xs"
                          >
                            <span className="font-mono text-[#FFFFFF]">{d.dateKey}</span>
                            <span className="font-mono text-[#AAB6C5] tabular-nums">
                              {d.tradesCount} {d.tradesCount === 1 ? 'trade' : 'trades'}
                            </span>
                            <span
                              className={`font-mono font-semibold tabular-nums ${
                                d.profitUsd >= 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                              }`}
                            >
                              {formatSignedUsd(d.profitUsd)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#FFFFFF]">
                      Recent Verified Completed Trades
                    </div>
                    {historyPayload.recentCompletedTrades.length === 0 ? (
                      <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-4 text-xs text-[#AAB6C5]">
                        No completed trades recorded for this account.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#172F52] rounded-xl border border-[#1A3358] bg-[#09182D]">
                        {historyPayload.recentCompletedTrades.map((t) => (
                          <div
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-[#FFFFFF]">
                                {t.tokenSymbol} · {t.networkLabel}
                              </div>
                              <div className="text-[11px] text-[#AAB6C5]">
                                {t.buyingExchange} -&gt; {t.sellingExchange} ·{' '}
                                {formatDateTime(t.executedAt)}
                              </div>
                            </div>
                            <div
                              className={`font-mono font-bold tabular-nums ${
                                t.realizedProfitUsd >= 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                              }`}
                            >
                              {formatSignedUsd(t.realizedProfitUsd)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
