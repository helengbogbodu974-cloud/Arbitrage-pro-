export type NetworkId = 'solana' | 'bitcoin' | 'ethereum' | 'bsc' | 'polygon';

export type NativeCapitalAsset = 'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL';

export type AssetCategory =
  | 'SOL'
  | 'BTC'
  | 'ETH'
  | 'BNB'
  | 'POL'
  | 'USDT'
  | 'USDC'
  | 'OTHER';

export type OpportunityFilterOption =
  | 'ALL'
  | 'Solana'
  | 'BTC'
  | 'Ethereum'
  | 'BNB'
  | 'Polygon'
  | 'USDT'
  | 'USDC'
  | 'Other Supported Coins';

export type WalletProviderId =
  | 'phantom'
  | 'solflare'
  | 'metamask'
  | 'trustwallet'
  | 'okx'
  | 'jupiter'
  | 'walletconnect';

export type ExecutionMode = 'paper_testnet' | 'live_wallet_check';

export type GasPriority = 'standard' | 'fast' | 'turbo';

export type SubscriptionTierId = 'free' | 'bronze' | 'silver' | 'diamond';

export type SubscriptionStatus = 'None' | 'Active' | 'Expired';

export type PaymentTokenType = 'SOL' | 'USDT';

export type PaymentMethodType = 'connected_wallet' | 'external_transfer';

export type SolanaPaymentNetwork = 'mainnet-beta' | 'devnet';

export type UserRole = 'user' | 'admin';

export interface ArbitrageOpportunity {
  id: string;
  tokenSymbol: string;
  tokenName: string;
  tokenAddress: string;
  pairLabel: string;
  network: NetworkId;
  networkLabel: string;
  assetCategory: AssetCategory;
  quoteSymbol: string;
  buyingExchange: string;
  sellingExchange: string;
  buyPriceUsd: number;
  sellPriceUsd: number;
  spreadPct: number;
  minCapitalNative: number;
  minCapitalAsset: NativeCapitalAsset;
  minCapitalUsd: number;
  estimatedGasFeeNative: number;
  estimatedGasFeeAsset: NativeCapitalAsset;
  estimatedGasFeeUsd: number;
  estimatedTradingFeeNative: number;
  estimatedTradingFeeUsd: number;
  estimatedNetProfitNative: number;
  estimatedNetProfitUsd: number;
  buyLiquidityUsd: number;
  sellLiquidityUsd: number;
  buyPairUrl?: string;
  sellPairUrl?: string;
  discoveredAt: number;
  expiresAt: number;
  source: string;
}

export interface ScannerSnapshot {
  opportunities: ArbitrageOpportunity[];
  totalScannedTokens: number;
  totalPoolsEvaluated: number;
  qualifyingCount: number;
  lastScanAt: number;
  nextScanAt: number;
  scanCycleCount: number;
  nativeUsdPrices: Record<'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL' | 'USDT' | 'USDC', number>;
  networkGasGweiOrSats: {
    solanaLamports: number;
    ethereumGwei: number;
    bscGwei: number;
    polygonGwei: number;
    bitcoinSatPerVb: number;
  };
  degradedReason?: string | null;
}

export interface WalletBalances {
  SOL: number;
  BTC: number;
  ETH: number;
  BNB: number;
  POL: number;
  USDT: number;
  USDC: number;
  usdtBreakdown: {
    solana: number;
    ethereum: number;
    bsc: number;
    polygon: number;
  };
  usdcBreakdown: {
    solana: number;
    ethereum: number;
    bsc: number;
    polygon: number;
  };
  fetchedAt: number;
}

export interface ConnectedWalletState {
  connected: boolean;
  provider: WalletProviderId | null;
  providerLabel: string | null;
  primaryAddress: string | null;
  activeNetworkLabel?: string | null;
  selectedNetwork?: NetworkId | 'all';
  evmChainId?: number | null;
  addresses: {
    solana?: string;
    evm?: string;
    bitcoin?: string;
  };
  balances: WalletBalances;
  isLoadingBalances: boolean;
  balanceError?: string | null;
}

export type TradeStatus = 'Completed' | 'Failed' | 'Cancelled';

export interface TradeRecord {
  id: string;
  userId?: string;
  opportunityId: string;
  executedAt: number;
  tokenSymbol: string;
  tokenName: string;
  pairLabel: string;
  network: NetworkId;
  networkLabel: string;
  buyingExchange: string;
  sellingExchange: string;
  capitalAsset: NativeCapitalAsset;
  capitalUsedNative: number;
  capitalUsedUsd: number;
  buyPriceUsd: number;
  sellPriceUsd: number;
  spreadPct: number;
  grossProfitUsd: number;
  grossProfitNative: number;
  gasFeeUsd: number;
  gasFeeNative: number;
  tradingFeeUsd: number;
  tradingFeeNative: number;
  slippageUsd: number;
  realizedProfitNative: number;
  realizedProfitUsd: number;
  executionMode: ExecutionMode;
  walletProvider: string;
  walletAddress: string;
  txReference: string;
  buyTxRef: string;
  sellTxRef: string;
  finalWalletBalanceNative: number;
  failureReason?: string;
  status: TradeStatus;
}

export interface ProfitPeriodSummary {
  id: string;
  startedAt: number;
  endsAt: number;
  closedAt?: number;
  realizedProfitUsd: number;
  nativeProfits: Record<'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL' | 'USDT' | 'USDC', number>;
  tradesCount: number;
  winningTrades: number;
}

export interface SubscriptionLimits {
  dailyExecutionAllowance: number | null;
  minTradeUsd: number;
  maxTradeUsd: number | null;
  durationDays: number;
  requireActiveSubscription: boolean;
}

export interface SubscriptionPlan {
  id: SubscriptionTierId;
  name: string;
  audience: string;
  priceMonthlyUsd: number;
  scanIntervalLabel: string;
  maxDailyPaperTrades: string;
  supportedNetworksLabel: string;
  limits: SubscriptionLimits;
  features: string[];
}

export interface ActiveSubscriptionState {
  planId: SubscriptionTierId | null;
  planName: string;
  status: SubscriptionStatus;
  startedAt: number | null;
  expiresAt: number | null;
  billingCycle: 'Monthly';
}

export interface AppSettings {
  executionMode: ExecutionMode;
  autoRefresh: boolean;
  refreshIntervalSec: number;
  slippageBps: number;
  gasPriority: GasPriority;
  minLiquidityUsd: number;
  testnetNetworkLabel: string;
  receivingWalletAddress: string;
  solanaPaymentNetwork: SolanaPaymentNetwork;
}

export interface ExecutionLimitsSummary {
  planId: SubscriptionTierId | null;
  subscriptionStatus: SubscriptionStatus;
  isAdminExempt: boolean;
  canExecuteTrades: boolean;
  dailyTradesUsed: number;
  dailyAllowance: number | null;
  minTradeUsd: number;
  maxTradeUsd: number | null;
}

export interface AuthUserSummary {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  walletAddress: string | null;
  createdAt: number;
  lastActiveAt: number;
}

export type BottomNavTab =
  | 'total_profit'
  | 'todays_profit'
  | 'opportunities'
  | 'portfolio'
  | 'leaderboard';

export type LeaderboardIdentityMode = 'custom' | 'wallet';

export interface TotalProfitSummary {
  totalProfitUsd: number;
  nativeProfits: Record<'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL' | 'USDT' | 'USDC', number>;
  completedTrades: number;
  winningTrades: number;
  startedAt: number | null;
}

export interface MonthlyProfitEntry {
  monthKey: string;
  monthLabel: string;
  startedAt: number;
  endsAt: number;
  realizedProfitUsd: number;
  nativeProfits: Record<'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL' | 'USDT' | 'USDC', number>;
  completedTrades: number;
  winningTrades: number;
}

export interface MonthlyProfitSummary {
  currentMonth: MonthlyProfitEntry;
  monthlyHistory: MonthlyProfitEntry[];
}

export interface LeaderboardProfile {
  userId: string;
  username: string;
  identityType: LeaderboardIdentityMode;
  walletAddress: string | null;
  createdAt: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  identityType: LeaderboardIdentityMode | 'account';
  dailyProfitUsd: number;
  totalProfitUsd: number;
  planName: string;
  successfulTradesToday: number;
  successfulTrades: number;
  isCurrentUser?: boolean;
}

export interface LeaderboardUserRankSummary {
  rank: number | null;
  userId: string;
  username: string;
  planName: string;
  dailyProfitUsd: number;
  totalProfitUsd: number;
  successfulTradesToday: number;
  successfulTrades: number;
  inTop50: boolean;
}

export interface AdminLeaderboardUserRow {
  rank: number | null;
  userId: string;
  username: string;
  email: string;
  role: UserRole;
  planName: string;
  dailyProfitUsd: number;
  totalProfitUsd: number;
  successfulTradesToday: number;
  successfulTrades: number;
  lastTradeAt: number | null;
}

export interface UserProfitHistoryPayload {
  userId: string;
  username: string;
  planName: string;
  dailyProfitUsd: number;
  totalProfitUsd: number;
  successfulTradesToday: number;
  successfulTrades: number;
  dailyBreakdown: Array<{
    dateKey: string;
    profitUsd: number;
    tradesCount: number;
  }>;
  recentCompletedTrades: TradeRecord[];
}

export interface DashboardStatePayload {
  user: AuthUserSummary | null;
  currentPeriod: ProfitPeriodSummary;
  periodHistory: ProfitPeriodSummary[];
  totalProfit: TotalProfitSummary;
  monthlyProfit: MonthlyProfitSummary;
  leaderboardProfile: LeaderboardProfile | null;
  leaderboard: LeaderboardEntry[];
  currentUserRank: LeaderboardUserRankSummary | null;
  trades: TradeRecord[];
  paperBalances: WalletBalances;
  activeSubscription: ActiveSubscriptionState;
  settings: AppSettings;
  limits: ExecutionLimitsSummary;
  receivingWalletAddress: string;
  solanaPaymentNetwork: SolanaPaymentNetwork;
  serverTime: number;
}

export interface PendingTradeSession {
  sessionId: string;
  opportunityId: string;
  startedAt: number;
  expiresAt: number;
  reservedNative: number;
  reservedAsset: NativeCapitalAsset;
}

export interface TradeCalculationBreakdown {
  capitalNative: number;
  capitalAsset: NativeCapitalAsset;
  capitalUsd: number;
  buyPriceUsd: number;
  sellPriceUsd: number;
  spreadPct: number;
  grossProfitUsd: number;
  grossProfitNative: number;
  gasFeeUsd: number;
  gasFeeNative: number;
  tradingFeeUsd: number;
  tradingFeeNative: number;
  slippageUsd: number;
  slippageNative: number;
  estimatedNetProfitUsd: number;
  estimatedNetProfitNative: number;
}

export interface PreflightCheckResult {
  ok: boolean;
  reason?: string;
  opportunity: ArbitrageOpportunity;
  breakdown: TradeCalculationBreakdown;
  availableBalanceNative: number;
  checks: {
    opportunityFresh: boolean;
    spreadValid: boolean;
    balanceSufficient: boolean;
    liquiditySufficient: boolean;
    slippageAcceptable: boolean;
    remainsProfitable: boolean;
    limitsSatisfied: boolean;
  };
}

export type ProcessingStepStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface TradeProcessingStep {
  stepNumber: number;
  label: string;
  status: ProcessingStepStatus;
  detail?: string;
  completedAt?: number;
}

export interface TradeExecutionJob {
  jobId: string;
  opportunityId: string;
  status: 'processing' | 'completed' | 'failed';
  currentStep: number;
  steps: TradeProcessingStep[];
  trade?: TradeRecord;
  error?: string;
  startedAt: number;
  completedAt?: number;
}

export interface PaymentVerificationRecord {
  id: string;
  userId: string;
  userAccountLabel: string;
  planId: SubscriptionTierId;
  planName: string;
  txHash: string;
  paymentAmount: number;
  paymentAmountUsd: number;
  paymentToken: PaymentTokenType;
  receivingWallet: string;
  network: string;
  verificationStatus: 'Verified' | 'Failed';
  failureReason?: string | null;
  paymentDate: number;
  subscriptionActivationStatus: 'Activated' | 'Rejected';
}

export interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  walletAddress: string | null;
  planId: SubscriptionTierId | null;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: number | null;
  tradesCount: number;
  createdAt: number;
  lastActiveAt: number;
}

export interface AdminDashboardPayload {
  metrics: {
    totalRegisteredUsers: number;
    activeSubscribers: number;
    expiredSubscribers: number;
    totalSubscriptionRevenueUsd: number;
    totalExecutedTrades: number;
    successfulTrades: number;
    failedTrades: number;
    availableArbitrageOpportunities: number;
  };
  platformTotalProfit: TotalProfitSummary;
  platformTodaysProfit: {
    currentPeriod: ProfitPeriodSummary;
    periodHistory: ProfitPeriodSummary[];
  };
  platformMonthlyProfit: MonthlyProfitSummary;
  leaderboard: LeaderboardEntry[];
  allRankedUsers: AdminLeaderboardUserRow[];
  receivingWalletAddress: string;
  solanaPaymentNetwork: SolanaPaymentNetwork;
  opportunities: ArbitrageOpportunity[];
  paymentRecords: PaymentVerificationRecord[];
  users: AdminUserRow[];
  recentTrades: TradeRecord[];
  serverTime: number;
}
