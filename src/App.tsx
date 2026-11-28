import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Filter,
  Globe,
  History,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Settings as SettingsIcon,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AppSettings,
  ArbitrageOpportunity,
  BottomNavTab,
  ConnectedWalletState,
  DashboardStatePayload,
  OpportunityFilterOption,
  ScannerSnapshot,
  SubscriptionPlan,
  WalletBalances,
} from './types/arbitrage';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { BottomNavBar } from './components/BottomNavBar';
import { ConnectWalletModal } from './components/ConnectWalletModal';
import { LandingPage } from './components/LandingPage';
import { LeaderboardSection } from './components/LeaderboardSection';
import { OpportunityCard } from './components/OpportunityCard';
import { PaymentPlansSection, SUBSCRIPTION_PLANS } from './components/PaymentPlansSection';
import { PortfolioSection } from './components/PortfolioSection';
import { SettingsSection } from './components/SettingsSection';
import { SubscriptionPaymentModal } from './components/SubscriptionPaymentModal';
import { TodaysProfitSection } from './components/TodaysProfitSection';
import { TotalProfitSection } from './components/TotalProfitSection';
import { TradeExecutionModal } from './components/TradeExecutionModal';
import { TradeHistorySection } from './components/TradeHistorySection';
import { WalletMenuDropdown } from './components/WalletMenuDropdown';
import { formatDuration30Days, formatTimeShort } from './utils/formatters';
import {
  WalletConnectResult,
  disconnectBrowserWallet,
  evmChainIdToNetworkLabel,
  subscribeToWalletProviderEvents,
  switchWalletEvmChain,
} from './utils/walletProviders';

const PENDING_SESSION_STORAGE_KEY = 'arbitrage_pro_pending_session_v1';
const PUBLIC_WALLET_STORAGE_KEY = 'arbitrage_pro_public_wallet_v1';

interface StoredPendingSession {
  opportunity: ArbitrageOpportunity;
  startedAt: number;
}

const EMPTY_BALANCES: WalletBalances = {
  SOL: 0,
  BTC: 0,
  ETH: 0,
  BNB: 0,
  POL: 0,
  USDT: 0,
  USDC: 0,
  usdtBreakdown: { solana: 0, ethereum: 0, bsc: 0, polygon: 0 },
  usdcBreakdown: { solana: 0, ethereum: 0, bsc: 0, polygon: 0 },
  fetchedAt: 0,
};

const FILTER_OPTIONS: Array<{ value: OpportunityFilterOption; label: string }> = [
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

export default function App() {
  const [scanner, setScanner] = useState<ScannerSnapshot | null>(null);
  const [dashboardState, setDashboardState] = useState<DashboardStatePayload | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<OpportunityFilterOption>('ALL');
  const [isRefreshingScanner, setIsRefreshingScanner] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [refreshCountdownSec, setRefreshCountdownSec] = useState(5);
  const [showLanding, setShowLanding] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'home' | 'plans' | 'history' | 'settings'>('home');
  const [activeBottomTab, setActiveBottomTab] = useState<BottomNavTab>('opportunities');
  const [logoFailed, setLogoFailed] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [subscriptionErrorBanner, setSubscriptionErrorBanner] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'dashboard' | 'admin'>('dashboard');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const nextRefreshAtRef = useRef<number>(Date.now() + 5000);
  const scannerFetchingRef = useRef(false);

  // Admin Bearer session token held strictly in React memory (never persisted in browser storage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [adminAuthModalOpen, setAdminAuthModalOpen] = useState(false);
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState<SubscriptionPlan | null>(
    null
  );

  const [wallet, setWallet] = useState<ConnectedWalletState>(() => {
    try {
      const raw = localStorage.getItem(PUBLIC_WALLET_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          provider: WalletConnectResult['provider'];
          providerLabel: string;
          primaryAddress: string;
          activeNetworkLabel?: string | null;
          evmChainId?: number | null;
          addresses: { solana?: string; evm?: string; bitcoin?: string };
        };
        if (parsed?.primaryAddress && parsed?.addresses) {
          return {
            connected: true,
            provider: parsed.provider,
            providerLabel: parsed.providerLabel,
            primaryAddress: parsed.primaryAddress,
            activeNetworkLabel: parsed.activeNetworkLabel || null,
            evmChainId: parsed.evmChainId ?? null,
            addresses: parsed.addresses,
            balances: EMPTY_BALANCES,
            isLoadingBalances: true,
            balanceError: null,
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      connected: false,
      provider: null,
      providerLabel: null,
      primaryAddress: null,
      activeNetworkLabel: null,
      evmChainId: null,
      addresses: {},
      balances: EMPTY_BALANCES,
      isLoadingBalances: false,
      balanceError: null,
    };
  });

  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [activePendingTrade, setActivePendingTrade] = useState<StoredPendingSession | null>(() => {
    try {
      const raw = localStorage.getItem(PENDING_SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredPendingSession;
      if (parsed?.opportunity?.id && typeof parsed.startedAt === 'number') {
        return parsed;
      }
    } catch {
      // ignore invalid stored state
    }
    return null;
  });

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = {};
    if (sessionToken) h.Authorization = `Bearer ${sessionToken}`;
    return h;
  }, [sessionToken]);

  // 1-second tick for active subscription countdown in header strip
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchDashboardState = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/state', { headers: authHeaders });
      if (!res.ok) throw new Error('Failed to load dashboard state');
      const data = (await res.json()) as DashboardStatePayload;
      setDashboardState(data);
    } catch {
      // Keep previous state on transient network drop
    }
  }, [authHeaders]);

  const fetchScannerOpportunities = useCallback(async () => {
    if (scannerFetchingRef.current) return;
    scannerFetchingRef.current = true;
    setIsRefreshingScanner(true);
    try {
      const res = await fetch('/api/scanner/opportunities');
      if (!res.ok) throw new Error(`Scanner HTTP ${res.status}`);
      const data = (await res.json()) as ScannerSnapshot;
      setScanner(data);
      setScannerError(data.degradedReason || null);
      nextRefreshAtRef.current = Date.now() + 5000;
      setRefreshCountdownSec(5);
    } catch (err) {
      setScannerError(err instanceof Error ? err.message : 'Unable to reach scanner API');
    } finally {
      scannerFetchingRef.current = false;
      setIsRefreshingScanner(false);
    }
  }, []);

  const fetchWalletBalances = useCallback(
    async (addresses: { solana?: string; evm?: string; bitcoin?: string }) => {
      if (!addresses.solana && !addresses.evm && !addresses.bitcoin) return;
      setWallet((prev) => ({ ...prev, isLoadingBalances: true, balanceError: null }));
      try {
        const res = await fetch('/api/wallet/balances', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(addresses),
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || 'Failed to fetch blockchain balances');
        }
        const balances = (await res.json()) as WalletBalances;
        setWallet((prev) => ({
          ...prev,
          balances,
          isLoadingBalances: false,
          balanceError: null,
        }));
      } catch (err) {
        setWallet((prev) => ({
          ...prev,
          isLoadingBalances: false,
          balanceError: err instanceof Error ? err.message : 'Balance lookup failed',
        }));
      }
    },
    []
  );

  // Initial load + refresh public wallet balances if restored
  useEffect(() => {
    void fetchDashboardState();
    void fetchScannerOpportunities();
    if (wallet.connected && (wallet.addresses.solana || wallet.addresses.evm || wallet.addresses.bitcoin)) {
      void fetchWalletBalances(wallet.addresses);
    }
  }, [fetchDashboardState, fetchScannerOpportunities]);

  // Deterministic 5-second countdown & live scanner refresh (preserves active filter!)
  const autoRefreshEnabled = dashboardState?.settings.autoRefresh ?? true;
  useEffect(() => {
    if (!autoRefreshEnabled) return;
    nextRefreshAtRef.current = Date.now() + 5000;
    const ticker = setInterval(() => {
      const remainingMs = nextRefreshAtRef.current - Date.now();
      if (remainingMs <= 0) {
        nextRefreshAtRef.current = Date.now() + 5000;
        setRefreshCountdownSec(5);
        void fetchScannerOpportunities();
        void fetchDashboardState();
      } else {
        setRefreshCountdownSec(Math.min(5, Math.max(1, Math.ceil(remainingMs / 1000))));
      }
    }, 250);
    return () => {
      clearInterval(ticker);
    };
  }, [autoRefreshEnabled, fetchScannerOpportunities, fetchDashboardState]);

  const syncWalletWithBackend = useCallback(
    async (address: string | null, tokenOverride?: string | null) => {
      const tok = tokenOverride !== undefined ? tokenOverride : sessionToken;
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (tok) headers.Authorization = `Bearer ${tok}`;
        const res = await fetch('/api/auth/wallet-sync', {
          method: 'POST',
          headers,
          body: JSON.stringify({ walletAddress: address }),
        });
        if (res.ok) {
          const json = (await res.json()) as { state: DashboardStatePayload };
          setDashboardState(json.state);
        }
      } catch {
        // non-blocking
      }
    },
    [sessionToken]
  );

  const handleWalletConnect = (result: WalletConnectResult) => {
    setWallet({
      connected: true,
      provider: result.provider,
      providerLabel: result.providerLabel,
      primaryAddress: result.primaryAddress,
      activeNetworkLabel: result.activeNetworkLabel,
      evmChainId: result.evmChainId ?? null,
      addresses: result.addresses,
      balances: EMPTY_BALANCES,
      isLoadingBalances: true,
      balanceError: null,
    });
    try {
      localStorage.setItem(
        PUBLIC_WALLET_STORAGE_KEY,
        JSON.stringify({
          provider: result.provider,
          providerLabel: result.providerLabel,
          primaryAddress: result.primaryAddress,
          activeNetworkLabel: result.activeNetworkLabel,
          evmChainId: result.evmChainId ?? null,
          addresses: result.addresses,
        })
      );
    } catch {
      // ignore storage errors
    }
    void fetchWalletBalances(result.addresses);
    void syncWalletWithBackend(result.primaryAddress);
  };

  const handleWalletDisconnect = useCallback(() => {
    void disconnectBrowserWallet(wallet.provider);
    try {
      localStorage.removeItem(PUBLIC_WALLET_STORAGE_KEY);
      localStorage.removeItem(PENDING_SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    setActivePendingTrade(null);
    setWallet({
      connected: false,
      provider: null,
      providerLabel: null,
      primaryAddress: null,
      activeNetworkLabel: null,
      evmChainId: null,
      addresses: {},
      balances: EMPTY_BALANCES,
      isLoadingBalances: false,
      balanceError: null,
    });
    void syncWalletWithBackend(null);
  }, [wallet.provider, syncWalletWithBackend]);

  const handleSwitchEvmNetwork = useCallback(
    async (network: 'ethereum' | 'bsc' | 'polygon') => {
      if (!wallet.connected || !wallet.provider) return;
      try {
        const nextChainId = await switchWalletEvmChain(wallet.provider, network);
        if (nextChainId) {
          setWallet((prev) => {
            const parts: string[] = [];
            if (prev.addresses.solana) parts.push('Solana');
            if (prev.addresses.evm) parts.push(evmChainIdToNetworkLabel(nextChainId));
            if (prev.addresses.bitcoin) parts.push('Bitcoin');
            const nextLabel = parts.join(' · ') || 'Multi-Chain';
            try {
              localStorage.setItem(
                PUBLIC_WALLET_STORAGE_KEY,
                JSON.stringify({
                  provider: prev.provider,
                  providerLabel: prev.providerLabel,
                  primaryAddress: prev.primaryAddress,
                  activeNetworkLabel: nextLabel,
                  evmChainId: nextChainId,
                  addresses: prev.addresses,
                })
              );
            } catch {
              // ignore
            }
            return {
              ...prev,
              evmChainId: nextChainId,
              activeNetworkLabel: nextLabel,
            };
          });
        }
        await fetchWalletBalances(wallet.addresses);
      } catch (err) {
        setStatusToast(
          err instanceof Error ? err.message : 'Network switch was rejected by the wallet.'
        );
      }
    },
    [wallet.connected, wallet.provider, wallet.addresses, fetchWalletBalances]
  );

  // Subscribe to live wallet account/chain/disconnect events & periodic balance sync
  useEffect(() => {
    if (!wallet.connected || !wallet.provider) return;

    const unsubscribe = subscribeToWalletProviderEvents(wallet.provider, {
      onEvmAccountsChanged: (accounts) => {
        if (!accounts.length && !wallet.addresses.solana && !wallet.addresses.bitcoin) {
          handleWalletDisconnect();
          return;
        }
        const nextEvm = accounts[0] || undefined;
        const nextAddrs = { ...wallet.addresses, evm: nextEvm };
        const nextPrimary = nextAddrs.solana || nextAddrs.evm || nextAddrs.bitcoin || null;
        if (!nextPrimary) {
          handleWalletDisconnect();
          return;
        }
        setWallet((prev) => ({
          ...prev,
          primaryAddress: nextPrimary,
          addresses: nextAddrs,
          isLoadingBalances: true,
        }));
        void fetchWalletBalances(nextAddrs);
        void syncWalletWithBackend(nextPrimary);
      },
      onEvmChainChanged: (chainIdNum) => {
        setWallet((prev) => {
          const parts: string[] = [];
          if (prev.addresses.solana) parts.push('Solana');
          if (prev.addresses.evm) parts.push(evmChainIdToNetworkLabel(chainIdNum));
          if (prev.addresses.bitcoin) parts.push('Bitcoin');
          return {
            ...prev,
            evmChainId: chainIdNum,
            activeNetworkLabel: parts.join(' · ') || 'Multi-Chain',
          };
        });
        void fetchWalletBalances(wallet.addresses);
      },
      onSolanaAccountChanged: (newPubkey) => {
        if (!newPubkey && !wallet.addresses.evm && !wallet.addresses.bitcoin) {
          handleWalletDisconnect();
          return;
        }
        const nextAddrs = { ...wallet.addresses, solana: newPubkey || undefined };
        const nextPrimary = nextAddrs.solana || nextAddrs.evm || nextAddrs.bitcoin || null;
        if (!nextPrimary) {
          handleWalletDisconnect();
          return;
        }
        setWallet((prev) => ({
          ...prev,
          primaryAddress: nextPrimary,
          addresses: nextAddrs,
          isLoadingBalances: true,
        }));
        void fetchWalletBalances(nextAddrs);
        void syncWalletWithBackend(nextPrimary);
      },
      onDisconnect: () => {
        handleWalletDisconnect();
      },
    });

    const balPoll = setInterval(() => {
      void fetchWalletBalances(wallet.addresses);
    }, 20000);

    return () => {
      unsubscribe();
      clearInterval(balPoll);
    };
  }, [
    wallet.connected,
    wallet.provider,
    wallet.addresses,
    fetchWalletBalances,
    syncWalletWithBackend,
    handleWalletDisconnect,
  ]);

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(partial),
    });
    if (res.ok) {
      const json = (await res.json()) as { state: DashboardStatePayload };
      setDashboardState(json.state);
      void fetchScannerOpportunities();
    }
  };

  const handleArchivePeriod = async () => {
    const res = await fetch('/api/period/archive', {
      method: 'POST',
      headers: authHeaders,
    });
    if (res.ok) {
      const nextState = (await res.json()) as DashboardStatePayload;
      setDashboardState(nextState);
    }
  };

  const handleRegisterLeaderboardIdentity = useCallback(
    async (payload: { mode: 'custom' | 'wallet'; username?: string; walletAddress?: string }) => {
      try {
        const res = await fetch('/api/leaderboard/identity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          state?: DashboardStatePayload;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Could not save leaderboard identity.' };
        }
        if (data.state) {
          setDashboardState(data.state);
        }
        setStatusToast('Permanent leaderboard identity saved.');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to save leaderboard identity.',
        };
      }
    },
    [authHeaders]
  );

  const handleAuthenticated = (token: string, state: DashboardStatePayload, isAdmin: boolean) => {
    setSessionToken(token);
    setDashboardState(state);
    setSubscriptionErrorBanner(null);
    if (wallet.connected && wallet.primaryAddress) {
      void syncWalletWithBackend(wallet.primaryAddress, token);
    }
    if (isAdmin) {
      setViewMode('admin');
    }
  };

  const handleLogout = async () => {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: authHeaders,
    });
    setSessionToken(null);
    setViewMode('dashboard');
    if (res.ok) {
      const data = (await res.json()) as { state: DashboardStatePayload };
      setDashboardState(data.state);
    }
  };

  // First Execute Button: Enforce Part 3 active subscription check, then start 50s timer & open modal
  const handleOpenExecuteFlow = (opp: ArbitrageOpportunity) => {
    setStatusToast(null);
    setSubscriptionErrorBanner(null);

    const isAdminExempt = Boolean(dashboardState?.limits.isAdminExempt);
    const hasActiveSub =
      dashboardState?.activeSubscription.status === 'Active' &&
      typeof dashboardState.activeSubscription.expiresAt === 'number' &&
      dashboardState.activeSubscription.expiresAt > Date.now();

    if (!isAdminExempt && !hasActiveSub) {
      setSubscriptionErrorBanner(
        "You don't have an active plan. Please purchase a subscription to execute trades."
      );
      return;
    }

    const existing =
      activePendingTrade && activePendingTrade.opportunity.id === opp.id
        ? activePendingTrade
        : { opportunity: opp, startedAt: Date.now() };

    setActivePendingTrade(existing);
    try {
      localStorage.setItem(PENDING_SESSION_STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // ignore storage errors
    }

    void fetch('/api/trades/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        opportunityId: opp.id,
        reservedNative: opp.minCapitalNative,
        reservedAsset: opp.minCapitalAsset,
      }),
    });
  };

  const clearPendingTradeSession = () => {
    setActivePendingTrade(null);
    try {
      localStorage.removeItem(PENDING_SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  // STOP TRADE: Cancel pending trade, release reserved funds, return to dashboard, show Trade Cancelled Successfully
  const handleStopTrade = async (opportunityId: string, capitalNative: number) => {
    try {
      const res = await fetch('/api/trades/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          opportunityId,
          capitalNative,
          walletProvider: wallet.providerLabel || 'Connected Wallet',
          walletAddress: wallet.primaryAddress || 'Not Connected',
          recordCancelled: true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { state?: DashboardStatePayload; message?: string };
        if (data.state) setDashboardState(data.state);
      }
    } finally {
      clearPendingTradeSession();
      setStatusToast('Trade Cancelled Successfully');
    }
  };

  // Filter Opportunities (continues working seamlessly across automatic 5s refreshes)
  const filteredOpportunities = useMemo(() => {
    const list = scanner?.opportunities || [];
    return list.filter((opp) => {
      switch (selectedFilter) {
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
  }, [scanner, selectedFilter]);

  // Wallet-based Opportunity Access Check (asset + network sufficiency)
  const getExecutionEligibility = useCallback(
    (
      opp: ArbitrageOpportunity
    ): { canExecute: boolean; disabledReason: string | null; availableBalance: number } => {
      if (!wallet.connected || !wallet.primaryAddress) {
        return { canExecute: false, disabledReason: 'Connect Wallet', availableBalance: 0 };
      }

      // Live Wallet Balance Check: enforce correct asset & network
      let available = 0;
      if (opp.minCapitalAsset === 'SOL') {
        available = opp.network === 'solana' ? wallet.balances.SOL : 0;
      } else if (opp.minCapitalAsset === 'BTC') {
        available = opp.network === 'bitcoin' ? wallet.balances.BTC : 0;
      } else if (opp.minCapitalAsset === 'ETH') {
        available = opp.network === 'ethereum' ? wallet.balances.ETH : 0;
      } else if (opp.minCapitalAsset === 'BNB') {
        available = opp.network === 'bsc' ? wallet.balances.BNB : 0;
      } else if (opp.minCapitalAsset === 'POL') {
        available = opp.network === 'polygon' ? wallet.balances.POL : 0;
      }

      if (available < opp.minCapitalNative) {
        return {
          canExecute: false,
          disabledReason: `Insufficient ${opp.minCapitalAsset}`,
          availableBalance: available,
        };
      }

      return { canExecute: true, disabledReason: null, availableBalance: available };
    },
    [wallet]
  );

  const activePlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === dashboardState?.activeSubscription.planId) || null;
  const isSubscriptionActive =
    dashboardState?.activeSubscription.status === 'Active' &&
    typeof dashboardState.activeSubscription.expiresAt === 'number' &&
    dashboardState.activeSubscription.expiresAt > nowTick;
  const subscriptionRemainingMs =
    isSubscriptionActive && dashboardState?.activeSubscription.expiresAt
      ? Math.max(0, dashboardState.activeSubscription.expiresAt - nowTick)
      : 0;

  const isAdmin = dashboardState?.user?.role === 'admin' && Boolean(sessionToken);

  const handleOpenAdminButton = () => {
    if (isAdmin && sessionToken) {
      setViewMode((prev) => (prev === 'admin' ? 'dashboard' : 'admin'));
    } else {
      setAdminAuthModalOpen(true);
    }
  };

  if (showLanding) {
    return (
      <LandingPage
        scanner={scanner}
        onLaunchApp={(section) => {
          setShowLanding(false);
          setViewMode('dashboard');
          setActiveSection(section || 'home');
          if (!section || section === 'home') {
            setActiveBottomTab('opportunities');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#071426] text-[#FFFFFF] flex flex-col">
      {/* Top Bar: Brand Wordmark + Wallet Connection + Permanent 3-Line Menu Trigger */}
      <header className="sticky top-0 z-40 w-full border-b border-[#1A3358] bg-[#071426]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Zone 1: Brand Logo & Slightly Lowered ARBITRAGE PRO Title */}
          <button
            type="button"
            onClick={() => {
              setViewMode('dashboard');
              setActiveSection('home');
              setMenuOpen(false);
            }}
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 focus:outline-none cursor-pointer"
          >
            {!logoFailed ? (
              <img
                src="/src/assets/images/arbitrage_pro_navy_emblem_1795819502986.jpg"
                alt="ARBITRAGE PRO emblem"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-9 w-9 rounded-lg object-cover border border-[#1A3358] shrink-0"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1677FF] text-[#FFFFFF] font-display font-bold text-sm shrink-0">
                AP
              </span>
            )}
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#FFFFFF] pt-1 sm:pt-1.5 leading-none truncate">
              ARBITRAGE PRO
            </span>
          </button>

          {/* Zone 2: Synchronized Wallet Connection + Permanent Easy-to-Tap 3-Line Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <WalletMenuDropdown
              wallet={wallet}
              onOpenConnectModal={() => setIsConnectModalOpen(true)}
              onRefreshBalances={() => fetchWalletBalances(wallet.addresses)}
              onSwitchEvmNetwork={handleSwitchEvmNetwork}
              onDisconnect={handleWalletDisconnect}
            />

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1A3358] bg-[#0C1D36] text-[#FFFFFF] hover:border-[#1677FF] hover:text-[#1677FF] transition-colors shrink-0 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Straight Vertical 3-Line Dropdown Menu */}
        {menuOpen && (
          <nav className="border-t border-[#1A3358] bg-[#0C1D36] shadow-xl">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 flex flex-col divide-y divide-[#172F52] text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setViewMode('dashboard');
                  setActiveSection('home');
                  setMenuOpen(false);
                }}
                className={`flex items-center gap-3 py-3 text-left transition-colors cursor-pointer ${
                  viewMode === 'dashboard' && activeSection === 'home'
                    ? 'text-[#1677FF] font-semibold'
                    : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                }`}
              >
                <LayoutDashboard className="h-4 w-4 text-[#1677FF] shrink-0" />
                <span>Main Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMode('dashboard');
                  setActiveSection('plans');
                  setMenuOpen(false);
                }}
                className={`flex items-center gap-3 py-3 text-left transition-colors cursor-pointer ${
                  viewMode === 'dashboard' && activeSection === 'plans'
                    ? 'text-[#1677FF] font-semibold'
                    : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                }`}
              >
                <CreditCard className="h-4 w-4 text-[#1677FF] shrink-0" />
                <span>Payment Plans</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMode('dashboard');
                  setActiveSection('history');
                  setMenuOpen(false);
                }}
                className={`flex items-center gap-3 py-3 text-left transition-colors cursor-pointer ${
                  viewMode === 'dashboard' && activeSection === 'history'
                    ? 'text-[#1677FF] font-semibold'
                    : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                }`}
              >
                <History className="h-4 w-4 text-[#1677FF] shrink-0" />
                <span>Trade History</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMode('dashboard');
                  setActiveSection('settings');
                  setMenuOpen(false);
                }}
                className={`flex items-center gap-3 py-3 text-left transition-colors cursor-pointer ${
                  viewMode === 'dashboard' && activeSection === 'settings'
                    ? 'text-[#1677FF] font-semibold'
                    : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                }`}
              >
                <SettingsIcon className="h-4 w-4 text-[#1677FF] shrink-0" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleOpenAdminButton();
                }}
                className={`flex items-center gap-3 py-3 text-left transition-colors cursor-pointer ${
                  viewMode === 'admin'
                    ? 'text-[#1677FF] font-semibold'
                    : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                }`}
              >
                <ShieldCheck className="h-4 w-4 text-[#1677FF] shrink-0" />
                <span>{viewMode === 'admin' ? 'Admin Dashboard' : 'Administrator Access'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setShowLanding(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center gap-3 py-3 text-left transition-colors text-[#AAB6C5] hover:text-[#FFFFFF] cursor-pointer"
              >
                <Globe className="h-4 w-4 text-[#1677FF] shrink-0" />
                <span>Bot Overview</span>
              </button>
            </div>
          </nav>
        )}
      </header>

      <main
        id="top"
        className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-3 sm:px-6 py-5 sm:py-6 space-y-6"
      >
        {viewMode === 'admin' && isAdmin && sessionToken ? (
          <AdminDashboard
            sessionToken={sessionToken}
            wallet={wallet}
            getExecutionEligibility={getExecutionEligibility}
            onExecuteOpportunity={handleOpenExecuteFlow}
            onOpenConnectWallet={() => setIsConnectModalOpen(true)}
            onRefreshWalletBalances={() => void fetchWalletBalances(wallet.addresses)}
            onStateUpdated={(next) => setDashboardState(next)}
            onReturnToMainDashboard={() => {
              setViewMode('dashboard');
              setActiveSection('home');
            }}
            onLogoutAdmin={handleLogout}
          />
        ) : activeSection !== 'home' ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveSection('home')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3.5 py-2 text-xs font-semibold text-[#1677FF] hover:border-[#1677FF] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Main Dashboard</span>
              </button>
            </div>

            {activeSection === 'plans' && dashboardState && (
              <PaymentPlansSection
                activeSubscription={dashboardState.activeSubscription}
                limits={dashboardState.limits}
                onStartPurchasePlan={(plan) => setSelectedPlanForCheckout(plan)}
              />
            )}

            {activeSection === 'history' && (
              <TradeHistorySection trades={dashboardState?.trades || []} />
            )}

            {activeSection === 'settings' && dashboardState && (
              <SettingsSection
                settings={dashboardState.settings}
                limits={dashboardState.limits}
                user={dashboardState.user}
                onUpdateSettings={handleUpdateSettings}
                onOpenAdminLogin={() => setAdminAuthModalOpen(true)}
                onLogoutAdmin={handleLogout}
                onOpenAdminDashboard={() => setViewMode('admin')}
              />
            )}
          </div>
        ) : (
          <>
            {statusToast && (
              <div className="rounded-xl border border-[#00C781]/45 bg-[#00C781]/10 px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#FFFFFF]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#00C781] shrink-0" />
                  <span className="font-semibold">{statusToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusToast(null)}
                  className="text-[#AAB6C5] hover:text-[#FFFFFF] cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {activeBottomTab === 'total_profit' && dashboardState && (
              <TotalProfitSection totalProfit={dashboardState.totalProfit} />
            )}

            {activeBottomTab === 'todays_profit' && dashboardState && (
              <TodaysProfitSection
                currentPeriod={dashboardState.currentPeriod}
                periodHistory={dashboardState.periodHistory}
                onArchivePeriod={handleArchivePeriod}
              />
            )}

            {activeBottomTab === 'portfolio' && dashboardState && (
              <PortfolioSection
                totalProfit={dashboardState.totalProfit}
                monthlyProfit={dashboardState.monthlyProfit}
                trades={dashboardState.trades}
                wallet={wallet}
              />
            )}

            {activeBottomTab === 'leaderboard' && dashboardState && (
              <LeaderboardSection
                leaderboard={dashboardState.leaderboard}
                profile={dashboardState.leaderboardProfile}
                currentUserRank={dashboardState.currentUserRank}
                wallet={wallet}
                onOpenConnectWallet={() => setIsConnectModalOpen(true)}
                onRegisterIdentity={handleRegisterLeaderboardIdentity}
              />
            )}

            {activeBottomTab === 'opportunities' && (
              <>
            {/* Workspace Overview Strip: Active Subscription + Execution Mode + Live Network Metrics */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold tracking-wider text-[#AAB6C5]">
                    ACTIVE SUBSCRIPTION
                  </div>
                  <div className="mt-1 font-display text-base font-semibold text-[#FFFFFF]">
                    {dashboardState?.limits.isAdminExempt
                      ? 'Administrator (Unrestricted)'
                      : activePlan && isSubscriptionActive
                        ? activePlan.name
                        : dashboardState?.activeSubscription.status === 'Expired'
                          ? 'Plan Expired'
                          : 'No Active Plan'}
                  </div>
                  <div
                    className={`text-xs mt-0.5 font-mono tabular-nums ${
                      dashboardState?.limits.isAdminExempt || isSubscriptionActive
                        ? 'text-[#00C781]'
                        : dashboardState?.activeSubscription.status === 'Expired'
                          ? 'text-[#FF4D5A]'
                          : 'text-[#AAB6C5]'
                    }`}
                  >
                    {dashboardState?.limits.isAdminExempt
                      ? 'Admin Exempt · Unlimited'
                      : isSubscriptionActive
                        ? `${formatDuration30Days(subscriptionRemainingMs)} · ${dashboardState?.limits.dailyTradesUsed}/${dashboardState?.limits.dailyAllowance ?? '∞'} today`
                        : 'Purchase a plan to unlock trade execution'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('plans')}
                  className="rounded-lg bg-[#1677FF] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isSubscriptionActive ? 'View Plan' : 'Choose Plan'}
                </button>
              </div>

              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold tracking-wider text-[#AAB6C5]">
                    LIVE 5S ARBITRAGE SCANNER
                  </div>
                  <div className="mt-1 font-display text-base font-semibold text-[#FFFFFF] font-mono tabular-nums">
                    {scanner ? `${scanner.opportunities.length} Qualifying (>3%)` : 'Scanning Live DEXs...'}
                  </div>
                  <div className="text-xs text-[#1677FF] mt-0.5 font-mono tabular-nums">
                    {autoRefreshEnabled
                      ? `Next refresh in ${refreshCountdownSec}s · ${scanner?.totalPoolsEvaluated || 0} pools`
                      : 'Auto-refresh paused'}
                  </div>
                </div>
                <RefreshCw
                  className={`h-5 w-5 text-[#1677FF] shrink-0 ${isRefreshingScanner ? 'animate-spin' : ''}`}
                />
              </div>

              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold tracking-wider text-[#AAB6C5]">
                    SUPPORTED NETWORKS
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#FFFFFF]">
                    Solana · Bitcoin · Ethereum · BNB · Polygon
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#AAB6C5] tabular-nums">
                    {scanner
                      ? `SOL $${scanner.nativeUsdPrices.SOL.toFixed(2)} · BTC $${scanner.nativeUsdPrices.BTC.toLocaleString('en-US', { maximumFractionDigits: 0 })} · ETH $${scanner.nativeUsdPrices.ETH.toFixed(0)}`
                      : 'Loading live market feeds...'}
                  </div>
                </div>
                <Activity className="h-5 w-5 text-[#00C781] shrink-0" />
              </div>
            </section>

            {/* LIVE ARBITRAGE SCANNER & OPPORTUNITY FILTER */}
            <section id="opportunities" className="space-y-4">
              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-xl font-semibold text-[#FFFFFF]">
                      Available Arbitrage Opportunities
                    </h1>
                    <span className="text-xs text-[#1A3358]">·</span>
                    <span className="font-mono text-xs font-semibold text-[#00C781] tabular-nums">
                      {filteredOpportunities.length} qualifying (&gt;3% spread)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#AAB6C5]">
                    Live DEX quotes across Raydium, Orca, Meteora, Jupiter, Uniswap, SushiSwap,
                    PancakeSwap, QuickSwap, THORChain &amp; Maya. Displayed profits are estimates;
                    completed trades update Today&apos;s Profit and Portfolio.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* FILTER OPPORTUNITIES Dropdown */}
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="filter-opportunities"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#AAB6C5] whitespace-nowrap"
                    >
                      <Filter className="h-3.5 w-3.5 text-[#1677FF]" />
                      <span>FILTER OPPORTUNITIES</span>
                    </label>
                    <select
                      id="filter-opportunities"
                      value={selectedFilter}
                      onChange={(e) => setSelectedFilter(e.target.value as OpportunityFilterOption)}
                      className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-2 text-xs font-medium text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none cursor-pointer"
                    >
                      {FILTER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => void fetchScannerOpportunities()}
                    disabled={isRefreshingScanner}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2 text-xs font-medium text-[#1677FF] hover:border-[#1677FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#1677FF] ${
                        isRefreshingScanner ? 'animate-spin' : ''
                      }`}
                    />
                    <span className="font-mono tabular-nums">
                      {autoRefreshEnabled ? `Refresh (${refreshCountdownSec}s)` : 'Refresh Now'}
                    </span>
                  </button>
                </div>
              </div>

              {subscriptionErrorBanner && (
                <div className="rounded-xl border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#FFFFFF]">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-[#FF4D5A] shrink-0" />
                    <span className="font-semibold">{subscriptionErrorBanner}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSubscriptionErrorBanner(null);
                        setActiveSection('plans');
                      }}
                      className="rounded-lg bg-[#1677FF] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] whitespace-nowrap cursor-pointer"
                    >
                      Choose Your Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubscriptionErrorBanner(null)}
                      className="text-[#AAB6C5] hover:text-[#FFFFFF] cursor-pointer"
                      aria-label="Dismiss subscription notice"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {!wallet.connected && (
                <div className="rounded-xl border border-[#1677FF]/45 bg-[#1677FF]/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 text-[#FFFFFF]">
                    <Shield className="h-4 w-4 text-[#1677FF] shrink-0" />
                    <span>
                      You can inspect all live opportunities without a wallet. Connect a wallet to
                      verify asset balances and unlock trade execution.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsConnectModalOpen(true)}
                    className="rounded-lg bg-[#1677FF] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    Connect Wallet
                  </button>
                </div>
              )}

              {scannerError && (
                <div className="rounded-xl border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-4 py-3 flex items-center gap-2.5 text-xs text-[#FF4D5A]">
                  <AlertTriangle className="h-4 w-4 text-[#FF4D5A] shrink-0" />
                  <span>{scannerError}</span>
                </div>
              )}

              {/* Opportunities Grid */}
              {!scanner ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-64 rounded-xl border border-[#1A3358] bg-[#0C1D36] animate-pulse p-5"
                    />
                  ))}
                </div>
              ) : filteredOpportunities.length === 0 ? (
                <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-10 text-center space-y-2">
                  <div className="text-sm font-semibold text-[#FFFFFF]">
                    No Genuine Opportunities Above 3% Spread for &ldquo;{selectedFilter}&rdquo;
                  </div>
                  <p className="text-xs text-[#AAB6C5] max-w-lg mx-auto">
                    The live scanner evaluated {scanner.totalPoolsEvaluated} DEX liquidity pools
                    across {scanner.totalScannedTokens} assets at {formatTimeShort(scanner.lastScanAt)}{' '}
                    and never fabricates spreads. Switch the filter or wait for the next 5-second
                    refresh.
                  </p>
                  {selectedFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSelectedFilter('ALL')}
                      className="mt-2 inline-flex items-center rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
                    >
                      Show All Opportunities
                    </button>
                  )}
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
                        onExecuteClick={handleOpenExecuteFlow}
                      />
                    );
                  })}
                </div>
              )}

              {scanner && scanner.lastScanAt > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#AAB6C5] px-1 font-mono tabular-nums">
                  <span>
                    Last Live Scan: {formatTimeShort(scanner.lastScanAt)} · Cycle #
                    {scanner.scanCycleCount} · {scanner.totalPoolsEvaluated} DEX pools verified
                  </span>
                  <span>
                    Gas Feeds: ETH {scanner.networkGasGweiOrSats.ethereumGwei} gwei · BSC{' '}
                    {scanner.networkGasGweiOrSats.bscGwei} gwei · POL{' '}
                    {scanner.networkGasGweiOrSats.polygonGwei} gwei · BTC{' '}
                    {scanner.networkGasGweiOrSats.bitcoinSatPerVb} sat/vB
                  </span>
                </div>
              )}
            </section>
              </>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#1A3358] bg-[#071426] pt-5 pb-24 px-4 sm:px-6 text-xs text-[#AAB6C5]">
        <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>ARBITRAGE PRO — Multi-Chain DEX Arbitrage &amp; Subscription Terminal</span>
          <span>Non-custodial wallet monitoring · Live multi-chain DEX market data</span>
        </div>
      </footer>

      {!(viewMode === 'admin' && isAdmin && sessionToken) && (
        <BottomNavBar
          activeTab={activeSection === 'home' ? activeBottomTab : null}
          onSelectTab={(tab) => {
            setViewMode('dashboard');
            setActiveSection('home');
            setActiveBottomTab(tab);
            setMenuOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* Connect Wallet Modal */}
      <ConnectWalletModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onConnect={handleWalletConnect}
      />

      {/* Administrator Authentication Modal */}
      <AuthModal
        isOpen={adminAuthModalOpen}
        onClose={() => setAdminAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {/* Subscription Payment & Solana Verification Modal */}
      {selectedPlanForCheckout && dashboardState && (
        <SubscriptionPaymentModal
          plan={selectedPlanForCheckout}
          receivingWallet={dashboardState.receivingWalletAddress}
          solanaPaymentNetwork={dashboardState.solanaPaymentNetwork}
          liveSolUsdPrice={scanner?.nativeUsdPrices.SOL || 71}
          wallet={wallet}
          sessionToken={sessionToken}
          onClose={() => setSelectedPlanForCheckout(null)}
          onActivated={(nextState) => setDashboardState(nextState)}
          onOpenConnectWallet={() => setIsConnectModalOpen(true)}
        />
      )}

      {/* Part 2 Trade Execution, Profit Calculator, 50s Warning & 11-Step Processing Modal */}
      {activePendingTrade && (
        <TradeExecutionModal
          opportunity={activePendingTrade.opportunity}
          availableBalance={
            getExecutionEligibility(activePendingTrade.opportunity).availableBalance
          }
          slippageBps={dashboardState?.settings.slippageBps || 50}
          nativeUsdPrice={
            scanner?.nativeUsdPrices[activePendingTrade.opportunity.minCapitalAsset] || 1
          }
          limits={dashboardState?.limits}
          walletProvider={wallet.providerLabel}
          walletAddress={wallet.primaryAddress}
          addresses={wallet.addresses}
          adminToken={sessionToken}
          sessionStartedAt={activePendingTrade.startedAt}
          onClose={clearPendingTradeSession}
          onStopTrade={handleStopTrade}
          onStateUpdated={(next) => setDashboardState(next)}
          onRefreshWalletBalances={() => fetchWalletBalances(wallet.addresses)}
        />
      )}
    </div>
  );
}
