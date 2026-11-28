import crypto from 'crypto';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import {
  ActiveSubscriptionState,
  AdminDashboardPayload,
  AdminLeaderboardUserRow,
  AdminUserRow,
  AppSettings,
  ArbitrageOpportunity,
  AuthUserSummary,
  DashboardStatePayload,
  ExecutionLimitsSummary,
  LeaderboardEntry,
  LeaderboardIdentityMode,
  LeaderboardProfile,
  LeaderboardUserRankSummary,
  MonthlyProfitEntry,
  MonthlyProfitSummary,
  NativeCapitalAsset,
  PaymentVerificationRecord,
  PendingTradeSession,
  ProfitPeriodSummary,
  SolanaPaymentNetwork,
  SubscriptionLimits,
  SubscriptionPlan,
  SubscriptionTierId,
  TotalProfitSummary,
  TradeRecord,
  UserProfitHistoryPayload,
  UserRole,
  WalletBalances,
} from '../src/types/arbitrage';

const DATA_DIR = path.resolve(process.cwd(), '.arbitrage-data');
const DB_FILE = path.join(DATA_DIR, 'arbitrage_pro.db');

const TEN_HOURS_MS = 10 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const INITIAL_RECEIVING_WALLET = 'FiwsK79Lq5qqXx6Pq71ynCyTUGiDx4m34F3T8WGfXBZ2';

// Salted scrypt digest for initial administrator access code (never stored in plaintext)
const INITIAL_ADMIN_SCRYPT_HASH =
  'f98f1725081c3314cfb07ddf83022e5e:1c16b91980dc1f8c53467a504b519798159630f6ba8aabcff2c44c6821b6ee17182702edc990b0e9557a4a961ad87d615f224a6ced1e237b5d4d2c99e7f623aa';

export const SUBSCRIPTION_PLANS_CONFIG: Record<SubscriptionTierId, SubscriptionPlan> = {
  free: {
    id: 'free',
    name: 'FREE PLAN',
    audience: 'Starter $1 activation tier to begin live arbitrage execution',
    priceMonthlyUsd: 1,
    scanIntervalLabel: '5-second real-time DEX refresh',
    maxDailyPaperTrades: '10 executions / day',
    supportedNetworksLabel: 'Solana · BTC · ETH · BNB · Polygon',
    limits: {
      dailyExecutionAllowance: 10,
      minTradeUsd: 0.001,
      maxTradeUsd: 10,
      durationDays: 30,
      requireActiveSubscription: true,
    },
    features: [
      '10 executions per day',
      'Minimum trade: $0.001 equivalent',
      'Maximum trade: $10 equivalent',
      'Duration: 30 days',
    ],
  },
  bronze: {
    id: 'bronze',
    name: 'BRONZE PLAN',
    audience: 'For active cross-DEX traders scaling daily volume',
    priceMonthlyUsd: 10,
    scanIntervalLabel: '5-second real-time DEX refresh',
    maxDailyPaperTrades: '100 executions / day',
    supportedNetworksLabel: 'Solana · BTC · ETH · BNB · Polygon',
    limits: {
      dailyExecutionAllowance: 100,
      minTradeUsd: 0.01,
      maxTradeUsd: 100,
      durationDays: 30,
      requireActiveSubscription: true,
    },
    features: [
      '100 executions per day',
      'Minimum trade: $0.01 equivalent',
      'Maximum trade: $100 equivalent',
      '30-day full access window',
    ],
  },
  silver: {
    id: 'silver',
    name: 'SILVER PLAN',
    audience: 'For high-volume multi-chain arbitrage desks',
    priceMonthlyUsd: 100,
    scanIntervalLabel: '5-second real-time DEX refresh',
    maxDailyPaperTrades: '1,000 executions / day',
    supportedNetworksLabel: 'Solana · BTC · ETH · BNB · Polygon',
    limits: {
      dailyExecutionAllowance: 1000,
      minTradeUsd: 0.1,
      maxTradeUsd: 1000,
      durationDays: 30,
      requireActiveSubscription: true,
    },
    features: [
      '1,000 executions per day',
      'Minimum trade: $0.10 equivalent',
      'Maximum trade: $1,000 equivalent',
      '30-day full access window',
    ],
  },
  diamond: {
    id: 'diamond',
    name: 'DIAMOND PLAN',
    audience: 'For institutional desks & maximum capital throughput',
    priceMonthlyUsd: 1000,
    scanIntervalLabel: '5-second priority DEX refresh',
    maxDailyPaperTrades: '10,000 executions / day',
    supportedNetworksLabel: 'All Networks + Priority Execution',
    limits: {
      dailyExecutionAllowance: 10000,
      minTradeUsd: 1,
      maxTradeUsd: 10000,
      durationDays: 30,
      requireActiveSubscription: true,
    },
    features: [
      '10,000 executions per day',
      'Minimum trade: $1 equivalent',
      'Maximum trade: $10,000 equivalent',
      '30-day full access window',
    ],
  },
};

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecretHash(secret: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(secret, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function createEmptyNativeProfits(): ProfitPeriodSummary['nativeProfits'] {
  return { SOL: 0, BTC: 0, ETH: 0, BNB: 0, POL: 0, USDT: 0, USDC: 0 };
}

function createDefaultPaperBalances(): WalletBalances {
  return {
    SOL: 5.0,
    BTC: 0.025,
    ETH: 0.5,
    BNB: 1.5,
    POL: 500,
    USDT: 1500,
    USDC: 1500,
    usdtBreakdown: { solana: 500, ethereum: 500, bsc: 250, polygon: 250 },
    usdcBreakdown: { solana: 500, ethereum: 500, bsc: 250, polygon: 250 },
    fetchedAt: Date.now(),
  };
}

function createNewPeriod(now: number): ProfitPeriodSummary {
  return {
    id: `period-${now}-${crypto.randomBytes(2).toString('hex')}`,
    startedAt: now,
    endsAt: now + TEN_HOURS_MS,
    realizedProfitUsd: 0,
    nativeProfits: createEmptyNativeProfits(),
    tradesCount: 0,
    winningTrades: 0,
  };
}

function createDefaultSettings(
  receivingWalletAddress = INITIAL_RECEIVING_WALLET,
  solanaPaymentNetwork: SolanaPaymentNetwork = 'mainnet-beta'
): AppSettings {
  return {
    executionMode: 'live_wallet_check',
    autoRefresh: true,
    refreshIntervalSec: 5,
    slippageBps: 50,
    gasPriority: 'standard',
    minLiquidityUsd: 1500,
    testnetNetworkLabel: 'Multi-Chain Live Mainnet',
    receivingWalletAddress,
    solanaPaymentNetwork,
  };
}

class ArbitrageDatabase {
  private db: DatabaseSync;
  private pendingSessions = new Map<string, PendingTradeSession>();

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    this.db = new DatabaseSync(DB_FILE);
    this.initSchema();
    this.seedDefaults();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        wallet_address TEXT,
        created_at INTEGER NOT NULL,
        last_active_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subscriptions (
        user_id TEXT PRIMARY KEY,
        plan_id TEXT,
        plan_name TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at INTEGER,
        expires_at INTEGER,
        billing_cycle TEXT NOT NULL DEFAULT 'Monthly'
      );

      CREATE TABLE IF NOT EXISTS payment_verifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_account_label TEXT NOT NULL,
        plan_id TEXT NOT NULL,
        plan_name TEXT NOT NULL,
        tx_hash TEXT NOT NULL,
        payment_amount REAL NOT NULL,
        payment_amount_usd REAL NOT NULL,
        payment_token TEXT NOT NULL,
        receiving_wallet TEXT NOT NULL,
        network TEXT NOT NULL,
        verification_status TEXT NOT NULL,
        failure_reason TEXT,
        payment_date INTEGER NOT NULL,
        subscription_activation_status TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_verified_tx_hash
        ON payment_verifications(tx_hash)
        WHERE verification_status = 'Verified';

      CREATE TABLE IF NOT EXISTS trades (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        executed_at INTEGER NOT NULL,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS profit_periods (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ends_at INTEGER NOT NULL,
        closed_at INTEGER,
        is_current INTEGER NOT NULL,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS paper_balances (
        user_id TEXT PRIMARY KEY,
        data_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leaderboard_profiles (
        user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        username_lower TEXT UNIQUE NOT NULL,
        identity_type TEXT NOT NULL,
        wallet_address TEXT,
        created_at INTEGER NOT NULL
      );
    `);
  }

  private getConfig(key: string): string | null {
    const row = this.db
      .prepare('SELECT value FROM app_config WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row ? row.value : null;
  }

  private setConfig(key: string, value: string): void {
    this.db
      .prepare(
        'INSERT INTO app_config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value);
  }

  private seedDefaults(): void {
    const now = Date.now();
    if (!this.getConfig('receiving_wallet_address')) {
      this.setConfig('receiving_wallet_address', INITIAL_RECEIVING_WALLET);
    }
    if (!this.getConfig('solana_payment_network')) {
      this.setConfig('solana_payment_network', 'mainnet-beta');
    }
    if (!this.getConfig('admin_passcode_hash')) {
      this.setConfig('admin_passcode_hash', INITIAL_ADMIN_SCRYPT_HASH);
    }
    if (!this.getConfig('app_settings')) {
      this.setConfig('app_settings', JSON.stringify(createDefaultSettings()));
    }

    // Seed default Administrator user account (no subscription required)
    const adminUser = this.db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get('admin-root') as { id: string } | undefined;
    if (!adminUser) {
      this.db
        .prepare(
          'INSERT INTO users (id, email, display_name, password_hash, role, wallet_address, created_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          'admin-root',
          'admin@arbitragepro.local',
          'Administrator',
          INITIAL_ADMIN_SCRYPT_HASH,
          'admin',
          null,
          now,
          now
        );
      this.ensureUserAuxiliaryRows('admin-root');
    }
  }

  private ensureUserAuxiliaryRows(userId: string): void {
    const now = Date.now();
    const existingSub = this.db
      .prepare('SELECT user_id FROM subscriptions WHERE user_id = ?')
      .get(userId);
    if (!existingSub) {
      this.db
        .prepare(
          'INSERT INTO subscriptions (user_id, plan_id, plan_name, status, started_at, expires_at, billing_cycle) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(userId, null, 'No Active Plan', 'None', null, null, 'Monthly');
    }

    const existingBal = this.db
      .prepare('SELECT user_id FROM paper_balances WHERE user_id = ?')
      .get(userId);
    if (!existingBal) {
      this.db
        .prepare('INSERT INTO paper_balances (user_id, data_json) VALUES (?, ?)')
        .run(userId, JSON.stringify(createDefaultPaperBalances()));
    }

    const existingPeriod = this.db
      .prepare('SELECT id FROM profit_periods WHERE user_id = ? AND is_current = 1')
      .get(userId);
    if (!existingPeriod) {
      const period = createNewPeriod(now);
      this.db
        .prepare(
          'INSERT INTO profit_periods (id, user_id, started_at, ends_at, closed_at, is_current, data_json) VALUES (?, ?, ?, ?, ?, 1, ?)'
        )
        .run(period.id, userId, period.startedAt, period.endsAt, null, JSON.stringify(period));
    }
  }

  // --- Auth & Session Methods ---

  public authenticateAdmin(
    passcode: string,
    currentUserId?: string | null
  ): { ok: boolean; token?: string; user?: AuthUserSummary; error?: string } {
    const trimmed = passcode.trim();
    if (!trimmed) {
      return { ok: false, error: 'Administrator access code is required.' };
    }

    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    let valid = false;
    if (envPass) {
      const a = Buffer.from(trimmed);
      const b = Buffer.from(envPass);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else {
      const storedHash = this.getConfig('admin_passcode_hash') || INITIAL_ADMIN_SCRYPT_HASH;
      valid = verifySecretHash(trimmed, storedHash);
    }

    if (!valid) {
      return { ok: false, error: 'Invalid administrator access code.' };
    }

    // If user is already logged in with their own account, keep their synced account or use admin-root
    const targetUserId = currentUserId || 'admin-root';
    this.ensureUserAuxiliaryRows(targetUserId);
    this.db
      .prepare('UPDATE users SET last_active_at = ? WHERE id = ?')
      .run(Date.now(), targetUserId);

    const token = this.createSession(targetUserId, 'admin');
    const user = this.getUserById(targetUserId)!;
    return {
      ok: true,
      token,
      user: { ...user, role: 'admin' },
    };
  }

  public updateAdminAccessCode(newPasscode: string): { ok: boolean; error?: string } {
    const trimmed = newPasscode.trim();
    if (trimmed.length < 4) {
      return { ok: false, error: 'Administrator access code must be at least 4 characters.' };
    }
    this.setConfig('admin_passcode_hash', hashSecret(trimmed));
    return { ok: true };
  }

  private createSession(userId: string, role: UserRole): string {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO sessions (token, user_id, role, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(token, userId, role, now, now + 24 * 60 * 60 * 1000);
    return token;
  }

  public resolveSession(
    token?: string | null
  ): { userId: string; role: UserRole; user: AuthUserSummary | null } {
    if (!token) {
      return { userId: 'guest-public', role: 'user', user: null };
    }
    const row = this.db
      .prepare('SELECT user_id, role, expires_at FROM sessions WHERE token = ?')
      .get(token) as { user_id: string; role: UserRole; expires_at: number } | undefined;

    if (!row || Date.now() > row.expires_at) {
      if (row) this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return { userId: 'guest-public', role: 'user', user: null };
    }

    const user = this.getUserById(row.user_id);
    if (!user) {
      return { userId: 'guest-public', role: 'user', user: null };
    }
    // Session role may be elevated to admin when authenticated via /api/admin/auth
    const effectiveRole: UserRole = row.role === 'admin' || user.role === 'admin' ? 'admin' : 'user';
    return {
      userId: user.id,
      role: effectiveRole,
      user: { ...user, role: effectiveRole },
    };
  }

  public logoutSession(token?: string | null): void {
    if (token) {
      this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    }
  }

  public getUserById(userId: string): AuthUserSummary | null {
    const row = this.db
      .prepare(
        'SELECT id, email, display_name, role, wallet_address, created_at, last_active_at FROM users WHERE id = ?'
      )
      .get(userId) as
      | {
          id: string;
          email: string;
          display_name: string;
          role: UserRole;
          wallet_address: string | null;
          created_at: number;
          last_active_at: number;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      walletAddress: row.wallet_address,
      createdAt: row.created_at,
      lastActiveAt: row.last_active_at,
    };
  }

  public syncUserWalletAddress(userId: string, walletAddress: string | null): void {
    const now = Date.now();
    if (userId === 'guest-public') {
      const existing = this.db
        .prepare('SELECT id FROM users WHERE id = ?')
        .get('guest-public') as { id: string } | undefined;
      if (!existing && walletAddress) {
        const label = `Wallet ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
        this.db
          .prepare(
            'INSERT INTO users (id, email, display_name, password_hash, role, wallet_address, created_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(
            'guest-public',
            'wallet@arbitragepro.local',
            label,
            'wallet-session',
            'user',
            walletAddress,
            now,
            now
          );
        this.ensureUserAuxiliaryRows('guest-public');
        return;
      }
      if (existing) {
        const label = walletAddress
          ? `Wallet ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
          : 'Public Wallet Session';
        this.db
          .prepare('UPDATE users SET display_name = ?, wallet_address = ?, last_active_at = ? WHERE id = ?')
          .run(label, walletAddress, now, 'guest-public');
      }
      return;
    }

    this.db
      .prepare('UPDATE users SET wallet_address = ?, last_active_at = ? WHERE id = ?')
      .run(walletAddress, now, userId);
  }

  // --- Subscription & Expiry Enforcement ---

  public getSubscription(userId: string): ActiveSubscriptionState {
    this.ensureUserAuxiliaryRows(userId);
    const row = this.db
      .prepare(
        'SELECT plan_id, plan_name, status, started_at, expires_at, billing_cycle FROM subscriptions WHERE user_id = ?'
      )
      .get(userId) as {
      plan_id: SubscriptionTierId | null;
      plan_name: string;
      status: ActiveSubscriptionState['status'];
      started_at: number | null;
      expires_at: number | null;
      billing_cycle: 'Monthly';
    };

    const now = Date.now();
    // Auto-expire immediately when expiry date is reached
    if (row.status === 'Active' && row.expires_at && now >= row.expires_at) {
      this.db
        .prepare('UPDATE subscriptions SET status = ? WHERE user_id = ?')
        .run('Expired', userId);
      return {
        planId: row.plan_id,
        planName: row.plan_name,
        status: 'Expired',
        startedAt: row.started_at,
        expiresAt: row.expires_at,
        billingCycle: 'Monthly',
      };
    }

    return {
      planId: row.plan_id,
      planName: row.plan_name,
      status: row.status,
      startedAt: row.started_at,
      expiresAt: row.expires_at,
      billingCycle: row.billing_cycle || 'Monthly',
    };
  }

  public activateSubscription(
    userId: string,
    planId: SubscriptionTierId,
    durationDays = 30
  ): ActiveSubscriptionState {
    this.ensureUserAuxiliaryRows(userId);
    const plan = SUBSCRIPTION_PLANS_CONFIG[planId];
    const now = Date.now();
    const expiresAt = now + durationDays * 24 * 60 * 60 * 1000;

    this.db
      .prepare(
        `INSERT INTO subscriptions (user_id, plan_id, plan_name, status, started_at, expires_at, billing_cycle)
         VALUES (?, ?, ?, 'Active', ?, ?, 'Monthly')
         ON CONFLICT(user_id) DO UPDATE SET
           plan_id = excluded.plan_id,
           plan_name = excluded.plan_name,
           status = 'Active',
           started_at = excluded.started_at,
           expires_at = excluded.expires_at`
      )
      .run(userId, plan.id, plan.name, now, expiresAt);

    return this.getSubscription(userId);
  }

  public expireSubscriptionImmediately(userId: string): ActiveSubscriptionState {
    this.ensureUserAuxiliaryRows(userId);
    const now = Date.now();
    this.db
      .prepare('UPDATE subscriptions SET status = ?, expires_at = ? WHERE user_id = ?')
      .run('Expired', now - 1000, userId);
    return this.getSubscription(userId);
  }

  public getDailyTradesCount(userId: string): number {
    const cutoff = Date.now() - TWENTY_FOUR_HOURS_MS;
    const row = this.db
      .prepare(
        "SELECT COUNT(*) as cnt FROM trades WHERE user_id = ? AND executed_at >= ? AND status = 'Completed'"
      )
      .get(userId, cutoff) as { cnt: number };
    return row?.cnt || 0;
  }

  public getLimitsSummary(userId: string, role: UserRole): ExecutionLimitsSummary {
    const isAdminExempt = role === 'admin';
    const sub = this.getSubscription(userId);

    if (isAdminExempt) {
      return {
        planId: sub.planId,
        subscriptionStatus: sub.status,
        isAdminExempt: true,
        canExecuteTrades: true,
        dailyTradesUsed: this.getDailyTradesCount(userId),
        dailyAllowance: null,
        minTradeUsd: 0,
        maxTradeUsd: null,
      };
    }

    if (sub.status !== 'Active' || !sub.planId) {
      return {
        planId: sub.planId,
        subscriptionStatus: sub.status,
        isAdminExempt: false,
        canExecuteTrades: false,
        dailyTradesUsed: this.getDailyTradesCount(userId),
        dailyAllowance: 0,
        minTradeUsd: 0,
        maxTradeUsd: 0,
      };
    }

    const planLimits: SubscriptionLimits = SUBSCRIPTION_PLANS_CONFIG[sub.planId].limits;
    return {
      planId: sub.planId,
      subscriptionStatus: sub.status,
      isAdminExempt: false,
      canExecuteTrades: true,
      dailyTradesUsed: this.getDailyTradesCount(userId),
      dailyAllowance: planLimits.dailyExecutionAllowance,
      minTradeUsd: planLimits.minTradeUsd,
      maxTradeUsd: planLimits.maxTradeUsd,
    };
  }

  public checkExecutionLimits(
    userId: string,
    role: UserRole,
    capitalUsd: number
  ): { ok: boolean; reason?: string } {
    if (role === 'admin') {
      return { ok: true };
    }

    const sub = this.getSubscription(userId);
    if (sub.status !== 'Active' || !sub.planId) {
      return {
        ok: false,
        reason: "You don't have an active plan. Please purchase a subscription to execute trades.",
      };
    }

    const limits = SUBSCRIPTION_PLANS_CONFIG[sub.planId].limits;
    const dailyUsed = this.getDailyTradesCount(userId);

    if (
      limits.dailyExecutionAllowance !== null &&
      dailyUsed >= limits.dailyExecutionAllowance
    ) {
      return {
        ok: false,
        reason: `Daily execution limit reached (${dailyUsed}/${limits.dailyExecutionAllowance} trades on ${sub.planName}).`,
      };
    }

    if (capitalUsd < limits.minTradeUsd) {
      const minLabel = limits.minTradeUsd < 0.01 ? limits.minTradeUsd.toFixed(3) : limits.minTradeUsd.toFixed(2);
      return {
        ok: false,
        reason: `Trade size ($${capitalUsd.toFixed(4)}) is below the $${minLabel} minimum for ${sub.planName}.`,
      };
    }

    if (limits.maxTradeUsd !== null && capitalUsd > limits.maxTradeUsd) {
      return {
        ok: false,
        reason: `Trade size ($${capitalUsd.toFixed(2)}) exceeds the $${limits.maxTradeUsd.toLocaleString()} maximum trade limit for ${sub.planName}.`,
      };
    }

    return { ok: true };
  }

  // --- Payment Verification Records & Duplicate Prevention ---

  public isTxHashAlreadyVerified(txHash: string): boolean {
    const row = this.db
      .prepare(
        "SELECT id FROM payment_verifications WHERE tx_hash = ? AND verification_status = 'Verified'"
      )
      .get(txHash.trim());
    return Boolean(row);
  }

  public recordPaymentVerification(record: PaymentVerificationRecord): void {
    this.db
      .prepare(
        `INSERT INTO payment_verifications (
          id, user_id, user_account_label, plan_id, plan_name, tx_hash,
          payment_amount, payment_amount_usd, payment_token, receiving_wallet,
          network, verification_status, failure_reason, payment_date, subscription_activation_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.userId,
        record.userAccountLabel,
        record.planId,
        record.planName,
        record.txHash,
        record.paymentAmount,
        record.paymentAmountUsd,
        record.paymentToken,
        record.receivingWallet,
        record.network,
        record.verificationStatus,
        record.failureReason || null,
        record.paymentDate,
        record.subscriptionActivationStatus
      );
  }

  // --- Settings & Config ---

  public getReceivingWalletAddress(): string {
    return this.getConfig('receiving_wallet_address') || INITIAL_RECEIVING_WALLET;
  }

  public setReceivingWalletAddress(address: string): string {
    this.setConfig('receiving_wallet_address', address);
    const settings = this.getSettings();
    settings.receivingWalletAddress = address;
    this.setConfig('app_settings', JSON.stringify(settings));
    return address;
  }

  public getSolanaPaymentNetwork(): SolanaPaymentNetwork {
    const val = this.getConfig('solana_payment_network');
    return val === 'devnet' ? 'devnet' : 'mainnet-beta';
  }

  public setSolanaPaymentNetwork(net: SolanaPaymentNetwork): SolanaPaymentNetwork {
    this.setConfig('solana_payment_network', net);
    const settings = this.getSettings();
    settings.solanaPaymentNetwork = net;
    this.setConfig('app_settings', JSON.stringify(settings));
    return net;
  }

  public getSettings(): AppSettings {
    const raw = this.getConfig('app_settings');
    const receiving = this.getReceivingWalletAddress();
    const solNet = this.getSolanaPaymentNetwork();
    if (!raw) return createDefaultSettings(receiving, solNet);
    try {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...createDefaultSettings(receiving, solNet),
        ...parsed,
        executionMode: 'live_wallet_check',
        receivingWalletAddress: receiving,
        solanaPaymentNetwork: solNet,
      };
    } catch {
      return createDefaultSettings(receiving, solNet);
    }
  }

  public updateSettings(partial: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const next: AppSettings = {
      ...current,
      ...partial,
      executionMode: 'live_wallet_check',
    };
    if (partial.receivingWalletAddress) {
      this.setConfig('receiving_wallet_address', partial.receivingWalletAddress);
    }
    if (partial.solanaPaymentNetwork) {
      this.setConfig('solana_payment_network', partial.solanaPaymentNetwork);
    }
    this.setConfig('app_settings', JSON.stringify(next));
    return next;
  }

  // --- Paper Balances, 10h Profit Periods, Trades ---

  public getPaperBalances(userId: string): WalletBalances {
    this.ensureUserAuxiliaryRows(userId);
    const row = this.db
      .prepare('SELECT data_json FROM paper_balances WHERE user_id = ?')
      .get(userId) as { data_json: string };
    return JSON.parse(row.data_json) as WalletBalances;
  }

  public resetPaperBalances(userId: string): WalletBalances {
    const fresh = createDefaultPaperBalances();
    this.db
      .prepare(
        'INSERT INTO paper_balances (user_id, data_json) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json'
      )
      .run(userId, JSON.stringify(fresh));
    return fresh;
  }

  public rolloverPeriodIfNeeded(userId: string): void {
    this.ensureUserAuxiliaryRows(userId);
    const row = this.db
      .prepare('SELECT id, ends_at, data_json FROM profit_periods WHERE user_id = ? AND is_current = 1')
      .get(userId) as { id: string; ends_at: number; data_json: string } | undefined;

    const now = Date.now();
    if (row && now >= row.ends_at) {
      const parsed = JSON.parse(row.data_json) as ProfitPeriodSummary;
      parsed.closedAt = row.ends_at;
      this.db
        .prepare(
          'UPDATE profit_periods SET is_current = 0, closed_at = ?, data_json = ? WHERE id = ?'
        )
        .run(row.ends_at, JSON.stringify(parsed), row.id);

      const fresh = createNewPeriod(now);
      this.db
        .prepare(
          'INSERT INTO profit_periods (id, user_id, started_at, ends_at, closed_at, is_current, data_json) VALUES (?, ?, ?, ?, NULL, 1, ?)'
        )
        .run(fresh.id, userId, fresh.startedAt, fresh.endsAt, JSON.stringify(fresh));
    }
  }

  public archiveAndResetPeriod(userId: string): ProfitPeriodSummary {
    this.ensureUserAuxiliaryRows(userId);
    const row = this.db
      .prepare('SELECT id, data_json FROM profit_periods WHERE user_id = ? AND is_current = 1')
      .get(userId) as { id: string; data_json: string } | undefined;

    const now = Date.now();
    if (row) {
      const parsed = JSON.parse(row.data_json) as ProfitPeriodSummary;
      parsed.closedAt = now;
      this.db
        .prepare(
          'UPDATE profit_periods SET is_current = 0, closed_at = ?, data_json = ? WHERE id = ?'
        )
        .run(now, JSON.stringify(parsed), row.id);
    }

    const fresh = createNewPeriod(now);
    this.db
      .prepare(
        'INSERT INTO profit_periods (id, user_id, started_at, ends_at, closed_at, is_current, data_json) VALUES (?, ?, ?, ?, NULL, 1, ?)'
      )
      .run(fresh.id, userId, fresh.startedAt, fresh.endsAt, JSON.stringify(fresh));
    return fresh;
  }

  public getCurrentAndPastPeriods(userId: string): {
    currentPeriod: ProfitPeriodSummary;
    periodHistory: ProfitPeriodSummary[];
  } {
    this.rolloverPeriodIfNeeded(userId);
    const currRow = this.db
      .prepare('SELECT data_json FROM profit_periods WHERE user_id = ? AND is_current = 1')
      .get(userId) as { data_json: string };
    const histRows = this.db
      .prepare(
        'SELECT data_json FROM profit_periods WHERE user_id = ? AND is_current = 0 ORDER BY started_at DESC LIMIT 50'
      )
      .all(userId) as Array<{ data_json: string }>;

    return {
      currentPeriod: JSON.parse(currRow.data_json) as ProfitPeriodSummary,
      periodHistory: histRows.map((r) => JSON.parse(r.data_json) as ProfitPeriodSummary),
    };
  }

  public getTradesForUser(userId: string): TradeRecord[] {
    const rows = this.db
      .prepare('SELECT data_json FROM trades WHERE user_id = ? ORDER BY executed_at DESC LIMIT 250')
      .all(userId) as Array<{ data_json: string }>;
    return rows.map((r) => JSON.parse(r.data_json) as TradeRecord);
  }

  public recordTrade(
    userId: string,
    role: UserRole,
    trade: TradeRecord,
    updatePaperBalance: boolean
  ): DashboardStatePayload {
    this.rolloverPeriodIfNeeded(userId);
    this.pendingSessions.delete(userId);

    const tradeWithUser = { ...trade, userId };
    this.db
      .prepare('INSERT INTO trades (id, user_id, executed_at, status, data_json) VALUES (?, ?, ?, ?, ?)')
      .run(trade.id, userId, trade.executedAt, trade.status, JSON.stringify(tradeWithUser));

    if (trade.status === 'Completed') {
      const currRow = this.db
        .prepare('SELECT id, data_json FROM profit_periods WHERE user_id = ? AND is_current = 1')
        .get(userId) as { id: string; data_json: string };
      const period = JSON.parse(currRow.data_json) as ProfitPeriodSummary;
      period.realizedProfitUsd = Number(
        (period.realizedProfitUsd + trade.realizedProfitUsd).toFixed(4)
      );
      period.nativeProfits[trade.capitalAsset] = Number(
        ((period.nativeProfits[trade.capitalAsset] || 0) + trade.realizedProfitNative).toFixed(8)
      );
      period.tradesCount += 1;
      if (trade.realizedProfitUsd > 0) {
        period.winningTrades += 1;
      }
      this.db
        .prepare('UPDATE profit_periods SET data_json = ? WHERE id = ?')
        .run(JSON.stringify(period), currRow.id);

      if (updatePaperBalance) {
        const bal = this.getPaperBalances(userId);
        bal[trade.capitalAsset] = Number(
          Math.max(0, (bal[trade.capitalAsset] || 0) + trade.realizedProfitNative).toFixed(8)
        );
        bal.fetchedAt = Date.now();
        this.db
          .prepare('UPDATE paper_balances SET data_json = ? WHERE user_id = ?')
          .run(JSON.stringify(bal), userId);
      }
    }

    return this.getDashboardState(userId, role);
  }

  public startPendingSession(
    userId: string,
    opportunityId: string,
    reservedNative: number,
    reservedAsset: NativeCapitalAsset
  ): PendingTradeSession {
    const now = Date.now();
    const session: PendingTradeSession = {
      sessionId: `sess-${now}-${crypto.randomBytes(3).toString('hex')}`,
      opportunityId,
      startedAt: now,
      expiresAt: now + 50_000,
      reservedNative,
      reservedAsset,
    };
    this.pendingSessions.set(userId, session);
    return session;
  }

  public getPendingSession(userId: string): PendingTradeSession | null {
    return this.pendingSessions.get(userId) || null;
  }

  public cancelPendingSession(userId: string): void {
    this.pendingSessions.delete(userId);
  }

  // --- Total Profit, Monthly Profit, Platform Today's Profit & Leaderboard ---

  private getCompletedTrades(userId: string | null): TradeRecord[] {
    const rows = (
      userId
        ? this.db
            .prepare(
              "SELECT data_json FROM trades WHERE user_id = ? AND status = 'Completed' ORDER BY executed_at ASC"
            )
            .all(userId)
        : this.db
            .prepare("SELECT data_json FROM trades WHERE status = 'Completed' ORDER BY executed_at ASC")
            .all()
    ) as Array<{ data_json: string }>;

    const parsed: TradeRecord[] = [];
    for (const r of rows) {
      try {
        const t = JSON.parse(r.data_json) as TradeRecord;
        if (t && t.status === 'Completed') parsed.push(t);
      } catch {
        // ignore malformed row
      }
    }
    return parsed;
  }

  public getTotalProfitSummary(userId: string | null): TotalProfitSummary {
    const trades = this.getCompletedTrades(userId);
    const nativeProfits = createEmptyNativeProfits();
    let totalProfitUsd = 0;
    let winningTrades = 0;
    let startedAt: number | null = trades.length > 0 ? trades[0].executedAt : null;

    for (const t of trades) {
      totalProfitUsd += Number(t.realizedProfitUsd || 0);
      if (t.capitalAsset && t.capitalAsset in nativeProfits) {
        nativeProfits[t.capitalAsset] = Number(
          ((nativeProfits[t.capitalAsset] || 0) + Number(t.realizedProfitNative || 0)).toFixed(8)
        );
      }
      if ((t.realizedProfitUsd || 0) > 0) {
        winningTrades += 1;
      }
    }

    if (startedAt === null && userId) {
      const user = this.getUserById(userId);
      startedAt = user?.createdAt ?? null;
    }

    return {
      totalProfitUsd: Number(totalProfitUsd.toFixed(4)),
      nativeProfits,
      completedTrades: trades.length,
      winningTrades,
      startedAt,
    };
  }

  private static getMonthWindowUtc(ts: number): {
    monthKey: string;
    monthLabel: string;
    startedAt: number;
    endsAt: number;
  } {
    const d = new Date(ts);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const startedAt = Date.UTC(year, month, 1, 0, 0, 0, 0);
    const endsAt = Date.UTC(year, month + 1, 1, 0, 0, 0, 0) - 1;
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const monthLabel = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(startedAt));
    return { monthKey, monthLabel, startedAt, endsAt };
  }

  public getMonthlyProfitSummary(userId: string | null): MonthlyProfitSummary {
    const now = Date.now();
    const currentWin = ArbitrageDatabase.getMonthWindowUtc(now);
    const trades = this.getCompletedTrades(userId);

    const monthMap = new Map<string, MonthlyProfitEntry>();
    monthMap.set(currentWin.monthKey, {
      monthKey: currentWin.monthKey,
      monthLabel: currentWin.monthLabel,
      startedAt: currentWin.startedAt,
      endsAt: currentWin.endsAt,
      realizedProfitUsd: 0,
      nativeProfits: createEmptyNativeProfits(),
      completedTrades: 0,
      winningTrades: 0,
    });

    for (const t of trades) {
      const win = ArbitrageDatabase.getMonthWindowUtc(t.executedAt || now);
      let entry = monthMap.get(win.monthKey);
      if (!entry) {
        entry = {
          monthKey: win.monthKey,
          monthLabel: win.monthLabel,
          startedAt: win.startedAt,
          endsAt: win.endsAt,
          realizedProfitUsd: 0,
          nativeProfits: createEmptyNativeProfits(),
          completedTrades: 0,
          winningTrades: 0,
        };
        monthMap.set(win.monthKey, entry);
      }

      entry.realizedProfitUsd = Number(
        (entry.realizedProfitUsd + Number(t.realizedProfitUsd || 0)).toFixed(4)
      );
      if (t.capitalAsset && t.capitalAsset in entry.nativeProfits) {
        entry.nativeProfits[t.capitalAsset] = Number(
          ((entry.nativeProfits[t.capitalAsset] || 0) + Number(t.realizedProfitNative || 0)).toFixed(
            8
          )
        );
      }
      entry.completedTrades += 1;
      if ((t.realizedProfitUsd || 0) > 0) {
        entry.winningTrades += 1;
      }
    }

    const currentMonth = monthMap.get(currentWin.monthKey)!;
    const monthlyHistory = Array.from(monthMap.values())
      .filter((m) => m.monthKey !== currentWin.monthKey)
      .sort((a, b) => b.startedAt - a.startedAt);

    return {
      currentMonth,
      monthlyHistory,
    };
  }

  private ensurePlatformPeriodWindow(): {
    id: string;
    startedAt: number;
    endsAt: number;
  } {
    const PLATFORM_KEY = '__platform__';
    let row = this.db
      .prepare('SELECT id, started_at, ends_at, data_json FROM profit_periods WHERE user_id = ? AND is_current = 1')
      .get(PLATFORM_KEY) as
      | { id: string; started_at: number; ends_at: number; data_json: string }
      | undefined;

    const now = Date.now();
    if (!row) {
      const fresh = createNewPeriod(now);
      this.db
        .prepare(
          'INSERT INTO profit_periods (id, user_id, started_at, ends_at, closed_at, is_current, data_json) VALUES (?, ?, ?, ?, NULL, 1, ?)'
        )
        .run(fresh.id, PLATFORM_KEY, fresh.startedAt, fresh.endsAt, JSON.stringify(fresh));
      return { id: fresh.id, startedAt: fresh.startedAt, endsAt: fresh.endsAt };
    }

    if (now >= row.ends_at) {
      const archived = this.buildAggregatedPeriodSnapshot(row.id, row.started_at, row.ends_at, row.ends_at);
      this.db
        .prepare('UPDATE profit_periods SET is_current = 0, closed_at = ?, data_json = ? WHERE id = ?')
        .run(row.ends_at, JSON.stringify(archived), row.id);

      const fresh = createNewPeriod(now);
      this.db
        .prepare(
          'INSERT INTO profit_periods (id, user_id, started_at, ends_at, closed_at, is_current, data_json) VALUES (?, ?, ?, ?, NULL, 1, ?)'
        )
        .run(fresh.id, PLATFORM_KEY, fresh.startedAt, fresh.endsAt, JSON.stringify(fresh));
      return { id: fresh.id, startedAt: fresh.startedAt, endsAt: fresh.endsAt };
    }

    return { id: row.id, startedAt: row.started_at, endsAt: row.ends_at };
  }

  private buildAggregatedPeriodSnapshot(
    id: string,
    startedAt: number,
    endsAt: number,
    closedAt?: number
  ): ProfitPeriodSummary {
    const rows = this.db
      .prepare(
        "SELECT data_json FROM trades WHERE status = 'Completed' AND executed_at >= ? AND executed_at <= ?"
      )
      .all(startedAt, closedAt ?? endsAt) as Array<{ data_json: string }>;

    const nativeProfits = createEmptyNativeProfits();
    let realizedProfitUsd = 0;
    let tradesCount = 0;
    let winningTrades = 0;

    for (const r of rows) {
      try {
        const t = JSON.parse(r.data_json) as TradeRecord;
        realizedProfitUsd += Number(t.realizedProfitUsd || 0);
        if (t.capitalAsset && t.capitalAsset in nativeProfits) {
          nativeProfits[t.capitalAsset] = Number(
            ((nativeProfits[t.capitalAsset] || 0) + Number(t.realizedProfitNative || 0)).toFixed(8)
          );
        }
        tradesCount += 1;
        if ((t.realizedProfitUsd || 0) > 0) winningTrades += 1;
      } catch {
        // ignore
      }
    }

    return {
      id,
      startedAt,
      endsAt,
      ...(closedAt ? { closedAt } : {}),
      realizedProfitUsd: Number(realizedProfitUsd.toFixed(4)),
      nativeProfits,
      tradesCount,
      winningTrades,
    };
  }

  public getPlatformTodaysProfit(): {
    currentPeriod: ProfitPeriodSummary;
    periodHistory: ProfitPeriodSummary[];
  } {
    const currentMeta = this.ensurePlatformPeriodWindow();
    const currentPeriod = this.buildAggregatedPeriodSnapshot(
      currentMeta.id,
      currentMeta.startedAt,
      currentMeta.endsAt
    );

    const histRows = this.db
      .prepare(
        "SELECT data_json FROM profit_periods WHERE user_id = '__platform__' AND is_current = 0 ORDER BY started_at DESC LIMIT 50"
      )
      .all() as Array<{ data_json: string }>;

    return {
      currentPeriod,
      periodHistory: histRows.map((r) => JSON.parse(r.data_json) as ProfitPeriodSummary),
    };
  }

  public archiveAndResetPlatformPeriod(): {
    currentPeriod: ProfitPeriodSummary;
    periodHistory: ProfitPeriodSummary[];
  } {
    const meta = this.ensurePlatformPeriodWindow();
    const now = Date.now();
    const snapshot = this.buildAggregatedPeriodSnapshot(meta.id, meta.startedAt, meta.endsAt, now);
    this.db
      .prepare('UPDATE profit_periods SET is_current = 0, closed_at = ?, data_json = ? WHERE id = ?')
      .run(now, JSON.stringify(snapshot), meta.id);

    const fresh = createNewPeriod(now);
    this.db
      .prepare(
        "INSERT INTO profit_periods (id, user_id, started_at, ends_at, closed_at, is_current, data_json) VALUES (?, '__platform__', ?, ?, NULL, 1, ?)"
      )
      .run(fresh.id, fresh.startedAt, fresh.endsAt, JSON.stringify(fresh));

    return this.getPlatformTodaysProfit();
  }

  public getLeaderboardProfile(userId: string): LeaderboardProfile | null {
    const row = this.db
      .prepare(
        'SELECT user_id, username, identity_type, wallet_address, created_at FROM leaderboard_profiles WHERE user_id = ?'
      )
      .get(userId) as
      | {
          user_id: string;
          username: string;
          identity_type: LeaderboardIdentityMode;
          wallet_address: string | null;
          created_at: number;
        }
      | undefined;

    if (!row) return null;
    return {
      userId: row.user_id,
      username: row.username,
      identityType: row.identity_type,
      walletAddress: row.wallet_address,
      createdAt: row.created_at,
    };
  }

  public setLeaderboardProfile(
    userId: string,
    input: {
      mode: LeaderboardIdentityMode;
      username?: string;
      walletAddress?: string | null;
    }
  ): { ok: boolean; profile?: LeaderboardProfile; error?: string } {
    const existing = this.getLeaderboardProfile(userId);
    if (existing) {
      return {
        ok: false,
        error: 'Your permanent leaderboard identity is already locked and cannot be changed.',
      };
    }

    const now = Date.now();
    // Ensure guest-public user record exists even if no wallet was connected first
    if (userId === 'guest-public') {
      const existingUser = this.db
        .prepare('SELECT id FROM users WHERE id = ?')
        .get('guest-public') as { id: string } | undefined;
      if (!existingUser) {
        this.db
          .prepare(
            'INSERT INTO users (id, email, display_name, password_hash, role, wallet_address, created_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(
            'guest-public',
            'wallet@arbitragepro.local',
            'Public Wallet Session',
            'wallet-session',
            'user',
            input.walletAddress || null,
            now,
            now
          );
        this.ensureUserAuxiliaryRows('guest-public');
      }
    }

    let finalUsername = '';
    let walletAddr: string | null = input.walletAddress?.trim() || null;

    if (input.mode === 'custom') {
      const trimmed = (input.username || '').trim();
      if (trimmed.length < 3 || trimmed.length > 24) {
        return {
          ok: false,
          error: 'Username must be between 3 and 24 characters.',
        };
      }
      if (!/^[A-Za-z0-9 _-]+$/.test(trimmed)) {
        return {
          ok: false,
          error: 'Username may only contain letters, numbers, spaces, underscores, or hyphens.',
        };
      }
      finalUsername = trimmed;
    } else {
      if (!walletAddr || walletAddr.length < 10) {
        return {
          ok: false,
          error: 'Connect a wallet first to generate your wallet username.',
        };
      }
      finalUsername = `${walletAddr.slice(0, 6)}...${walletAddr.slice(-4)}`;
      const conflictWallet = this.db
        .prepare('SELECT user_id FROM leaderboard_profiles WHERE username_lower = ?')
        .get(finalUsername.toLowerCase()) as { user_id: string } | undefined;
      if (conflictWallet) {
        finalUsername = `${walletAddr.slice(0, 8)}...${walletAddr.slice(-6)}`;
      }
    }

    const lower = finalUsername.toLowerCase();
    const conflict = this.db
      .prepare('SELECT user_id FROM leaderboard_profiles WHERE username_lower = ?')
      .get(lower) as { user_id: string } | undefined;
    if (conflict) {
      return {
        ok: false,
        error: 'That leaderboard username is already taken. Choose another one.',
      };
    }

    this.db
      .prepare(
        'INSERT INTO leaderboard_profiles (user_id, username, username_lower, identity_type, wallet_address, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(userId, finalUsername, lower, input.mode, walletAddr, now);

    return {
      ok: true,
      profile: {
        userId,
        username: finalUsername,
        identityType: input.mode,
        walletAddress: walletAddr,
        createdAt: now,
      },
    };
  }

  private static getTodayStartUtcMs(now = Date.now()): number {
    const d = new Date(now);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0);
  }

  public getLeaderboardSnapshot(
    currentUserId?: string,
    limit = 50
  ): {
    leaderboard: LeaderboardEntry[];
    currentUserRank: LeaderboardUserRankSummary | null;
    allRankedUsers: AdminLeaderboardUserRow[];
  } {
    const now = Date.now();
    const todayStartMs = ArbitrageDatabase.getTodayStartUtcMs(now);
    const completedRows = this.db
      .prepare("SELECT user_id, executed_at, data_json FROM trades WHERE status = 'Completed'")
      .all() as Array<{ user_id: string; executed_at: number; data_json: string }>;

    const statsByUser = new Map<
      string,
      {
        dailyProfitUsd: number;
        totalProfitUsd: number;
        successfulTradesToday: number;
        successfulTrades: number;
        lastTradeAt: number | null;
      }
    >();

    for (const row of completedRows) {
      try {
        const t = JSON.parse(row.data_json) as TradeRecord;
        const curr = statsByUser.get(row.user_id) || {
          dailyProfitUsd: 0,
          totalProfitUsd: 0,
          successfulTradesToday: 0,
          successfulTrades: 0,
          lastTradeAt: null,
        };
        const profit = Number(t.realizedProfitUsd || 0);
        const execAt = t.executedAt || row.executed_at;
        curr.totalProfitUsd += profit;
        curr.successfulTrades += 1;
        if (execAt >= todayStartMs) {
          curr.dailyProfitUsd += profit;
          curr.successfulTradesToday += 1;
        }
        if (curr.lastTradeAt === null || execAt > curr.lastTradeAt) {
          curr.lastTradeAt = execAt;
        }
        statsByUser.set(row.user_id, curr);
      } catch {
        // ignore
      }
    }

    const profileRows = this.db
      .prepare('SELECT user_id, username, identity_type, created_at FROM leaderboard_profiles')
      .all() as Array<{
      user_id: string;
      username: string;
      identity_type: LeaderboardIdentityMode;
      created_at: number;
    }>;
    const profileMap = new Map(profileRows.map((p) => [p.user_id, p]));

    const userRows = this.db
      .prepare('SELECT id, email, display_name, role, wallet_address, created_at FROM users')
      .all() as Array<{
      id: string;
      email: string;
      display_name: string;
      role: UserRole;
      wallet_address: string | null;
      created_at: number;
    }>;
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    const candidateIds = new Set<string>([
      ...profileMap.keys(),
      ...statsByUser.keys(),
    ]);
    if (currentUserId === 'admin-root') {
      candidateIds.add('admin-root');
    }

    const entries: Array<Omit<LeaderboardEntry, 'rank'> & { createdAt: number }> = [];

    for (const uid of candidateIds) {
      const profile = profileMap.get(uid);
      const stats = statsByUser.get(uid) || {
        dailyProfitUsd: 0,
        totalProfitUsd: 0,
        successfulTradesToday: 0,
        successfulTrades: 0,
        lastTradeAt: null,
      };
      const user = userMap.get(uid);
      const isAdminAccount = user?.role === 'admin' || uid === 'admin-root';

      if (!profile && stats.successfulTrades === 0 && !(isAdminAccount && currentUserId === 'admin-root')) {
        continue;
      }

      const sub = this.getSubscription(uid);
      const planName = isAdminAccount
        ? 'Unlimited Access'
        : sub.status === 'Active'
          ? sub.planName
          : sub.planId
            ? `${sub.planName} (${sub.status})`
            : 'No Plan';

      const fallbackName = isAdminAccount
        ? 'Administrator'
        : user?.wallet_address
          ? `${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}`
          : user?.display_name || `Trader ${uid.slice(0, 6)}`;

      entries.push({
        userId: uid,
        username: profile ? profile.username : fallbackName,
        identityType: profile ? profile.identity_type : 'account',
        dailyProfitUsd: Number(stats.dailyProfitUsd.toFixed(4)),
        totalProfitUsd: Number(stats.totalProfitUsd.toFixed(4)),
        planName,
        successfulTradesToday: stats.successfulTradesToday,
        successfulTrades: stats.successfulTrades,
        isCurrentUser: currentUserId ? uid === currentUserId : false,
        createdAt: profile?.created_at ?? user?.created_at ?? 0,
      });
    }

    entries.sort((a, b) => {
      if (b.dailyProfitUsd !== a.dailyProfitUsd) return b.dailyProfitUsd - a.dailyProfitUsd;
      if (b.totalProfitUsd !== a.totalProfitUsd) return b.totalProfitUsd - a.totalProfitUsd;
      if (b.successfulTradesToday !== a.successfulTradesToday) {
        return b.successfulTradesToday - a.successfulTradesToday;
      }
      if (b.successfulTrades !== a.successfulTrades) return b.successfulTrades - a.successfulTrades;
      return a.createdAt - b.createdAt;
    });

    const rankByUserId = new Map<string, number>();
    const fullRanked: LeaderboardEntry[] = entries.map(
      ({ createdAt: _createdAt, ...rest }, idx) => {
        const rank = idx + 1;
        rankByUserId.set(rest.userId, rank);
        return {
          ...rest,
          rank,
        };
      }
    );

    const matchedCurrent = currentUserId
      ? fullRanked.find((e) => e.userId === currentUserId) || null
      : null;

    const currentUserRank: LeaderboardUserRankSummary | null = matchedCurrent
      ? {
          rank: matchedCurrent.rank,
          userId: matchedCurrent.userId,
          username: matchedCurrent.username,
          planName: matchedCurrent.planName,
          dailyProfitUsd: matchedCurrent.dailyProfitUsd,
          totalProfitUsd: matchedCurrent.totalProfitUsd,
          successfulTradesToday: matchedCurrent.successfulTradesToday,
          successfulTrades: matchedCurrent.successfulTrades,
          inTop50: matchedCurrent.rank <= 50,
        }
      : null;

    const allUserIds = new Set<string>([
      ...userMap.keys(),
      ...profileMap.keys(),
      ...statsByUser.keys(),
    ]);

    const allRankedUsers: AdminLeaderboardUserRow[] = Array.from(allUserIds).map((uid) => {
      const profile = profileMap.get(uid);
      const user = userMap.get(uid);
      const stats = statsByUser.get(uid) || {
        dailyProfitUsd: 0,
        totalProfitUsd: 0,
        successfulTradesToday: 0,
        successfulTrades: 0,
        lastTradeAt: null,
      };
      const isAdminAccount = user?.role === 'admin' || uid === 'admin-root';
      const sub = this.getSubscription(uid);
      const planName = isAdminAccount
        ? 'Unlimited Access'
        : sub.status === 'Active'
          ? sub.planName
          : sub.planId
            ? `${sub.planName} (${sub.status})`
            : 'No Plan';

      const fallbackName = isAdminAccount
        ? 'Administrator'
        : user?.wallet_address
          ? `${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}`
          : user?.display_name || `Trader ${uid.slice(0, 6)}`;

      return {
        rank: rankByUserId.get(uid) ?? null,
        userId: uid,
        username: profile ? profile.username : fallbackName,
        email: user?.email || 'guest@arbitragepro.local',
        role: isAdminAccount ? 'admin' : user?.role || 'user',
        planName,
        dailyProfitUsd: Number(stats.dailyProfitUsd.toFixed(4)),
        totalProfitUsd: Number(stats.totalProfitUsd.toFixed(4)),
        successfulTradesToday: stats.successfulTradesToday,
        successfulTrades: stats.successfulTrades,
        lastTradeAt: stats.lastTradeAt,
      };
    });

    allRankedUsers.sort((a, b) => {
      if (b.dailyProfitUsd !== a.dailyProfitUsd) return b.dailyProfitUsd - a.dailyProfitUsd;
      if (b.totalProfitUsd !== a.totalProfitUsd) return b.totalProfitUsd - a.totalProfitUsd;
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
      if (a.rank !== null) return -1;
      if (b.rank !== null) return 1;
      return a.username.localeCompare(b.username);
    });

    return {
      leaderboard: fullRanked.slice(0, limit),
      currentUserRank,
      allRankedUsers,
    };
  }

  public getTopLeaderboard(currentUserId?: string, limit = 50): LeaderboardEntry[] {
    return this.getLeaderboardSnapshot(currentUserId, limit).leaderboard;
  }

  public getUserProfitHistory(userId: string): UserProfitHistoryPayload | null {
    const user = this.getUserById(userId);
    const profile = this.getLeaderboardProfile(userId);
    if (!user && !profile) return null;

    const trades = this.getCompletedTrades(userId);
    const todayStartMs = ArbitrageDatabase.getTodayStartUtcMs(Date.now());
    const isAdminAccount = user?.role === 'admin' || userId === 'admin-root';
    const sub = this.getSubscription(userId);
    const planName = isAdminAccount
      ? 'Unlimited Access'
      : sub.status === 'Active'
        ? sub.planName
        : sub.planId
          ? `${sub.planName} (${sub.status})`
          : 'No Plan';

    let dailyProfitUsd = 0;
    let totalProfitUsd = 0;
    let successfulTradesToday = 0;
    const dayMap = new Map<string, { profitUsd: number; tradesCount: number }>();

    for (const t of trades) {
      const profit = Number(t.realizedProfitUsd || 0);
      totalProfitUsd += profit;
      if ((t.executedAt || 0) >= todayStartMs) {
        dailyProfitUsd += profit;
        successfulTradesToday += 1;
      }
      const d = new Date(t.executedAt || Date.now());
      const dateKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}`;
      const prev = dayMap.get(dateKey) || { profitUsd: 0, tradesCount: 0 };
      prev.profitUsd = Number((prev.profitUsd + profit).toFixed(4));
      prev.tradesCount += 1;
      dayMap.set(dateKey, prev);
    }

    const dailyBreakdown = Array.from(dayMap.entries())
      .map(([dateKey, val]) => ({ dateKey, ...val }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    return {
      userId,
      username:
        profile?.username ||
        (isAdminAccount ? 'Administrator' : user?.displayName || `Trader ${userId.slice(0, 6)}`),
      planName,
      dailyProfitUsd: Number(dailyProfitUsd.toFixed(4)),
      totalProfitUsd: Number(totalProfitUsd.toFixed(4)),
      successfulTradesToday,
      successfulTrades: trades.length,
      dailyBreakdown,
      recentCompletedTrades: [...trades].reverse().slice(0, 50),
    };
  }

  public getDashboardState(userId: string, role: UserRole): DashboardStatePayload {
    this.ensureUserAuxiliaryRows(userId);
    const { currentPeriod, periodHistory } = this.getCurrentAndPastPeriods(userId);
    const totalProfit = this.getTotalProfitSummary(userId);
    const monthlyProfit = this.getMonthlyProfitSummary(userId);
    const leaderboardProfile = this.getLeaderboardProfile(userId);
    const { leaderboard, currentUserRank } = this.getLeaderboardSnapshot(userId, 50);
    const trades = this.getTradesForUser(userId);
    const paperBalances = this.getPaperBalances(userId);
    const activeSubscription = this.getSubscription(userId);
    const settings = this.getSettings();
    const limits = this.getLimitsSummary(userId, role);
    const user = userId === 'guest-public' ? null : this.getUserById(userId);

    return {
      user: user ? { ...user, role } : role === 'admin' ? {
        id: 'admin-root',
        email: 'admin@arbitragepro.local',
        displayName: 'Administrator',
        role: 'admin',
        walletAddress: null,
        createdAt: Date.now(),
        lastActiveAt: Date.now(),
      } : null,
      currentPeriod,
      periodHistory,
      totalProfit,
      monthlyProfit,
      leaderboardProfile,
      leaderboard,
      currentUserRank,
      trades,
      paperBalances,
      activeSubscription,
      settings,
      limits,
      receivingWalletAddress: this.getReceivingWalletAddress(),
      solanaPaymentNetwork: this.getSolanaPaymentNetwork(),
      serverTime: Date.now(),
    };
  }

  // --- Admin Dashboard Aggregations & Management ---

  public getAdminDashboardPayload(opportunities: ArbitrageOpportunity[]): AdminDashboardPayload {
    const now = Date.now();
    const usersRows = this.db
      .prepare(
        'SELECT id, email, display_name, role, wallet_address, created_at, last_active_at FROM users ORDER BY created_at DESC'
      )
      .all() as Array<{
      id: string;
      email: string;
      display_name: string;
      role: UserRole;
      wallet_address: string | null;
      created_at: number;
      last_active_at: number;
    }>;

    let activeSubscribers = 0;
    let expiredSubscribers = 0;

    const users: AdminUserRow[] = usersRows.map((u) => {
      const sub = this.getSubscription(u.id);
      if (sub.status === 'Active') activeSubscribers++;
      if (sub.status === 'Expired') expiredSubscribers++;
      const cntRow = this.db
        .prepare('SELECT COUNT(*) as cnt FROM trades WHERE user_id = ?')
        .get(u.id) as { cnt: number };
      return {
        id: u.id,
        email: u.email,
        displayName: u.display_name,
        role: u.role,
        walletAddress: u.wallet_address,
        planId: sub.planId,
        subscriptionStatus: sub.status,
        subscriptionExpiresAt: sub.expiresAt,
        tradesCount: cntRow?.cnt || 0,
        createdAt: u.created_at,
        lastActiveAt: u.last_active_at,
      };
    });

    const paymentRows = this.db
      .prepare('SELECT * FROM payment_verifications ORDER BY payment_date DESC LIMIT 200')
      .all() as Array<{
      id: string;
      user_id: string;
      user_account_label: string;
      plan_id: SubscriptionTierId;
      plan_name: string;
      tx_hash: string;
      payment_amount: number;
      payment_amount_usd: number;
      payment_token: 'SOL' | 'USDT';
      receiving_wallet: string;
      network: string;
      verification_status: 'Verified' | 'Failed';
      failure_reason: string | null;
      payment_date: number;
      subscription_activation_status: 'Activated' | 'Rejected';
    }>;

    const paymentRecords: PaymentVerificationRecord[] = paymentRows.map((p) => ({
      id: p.id,
      userId: p.user_id,
      userAccountLabel: p.user_account_label,
      planId: p.plan_id,
      planName: p.plan_name,
      txHash: p.tx_hash,
      paymentAmount: p.payment_amount,
      paymentAmountUsd: p.payment_amount_usd,
      paymentToken: p.payment_token,
      receivingWallet: p.receiving_wallet,
      network: p.network,
      verificationStatus: p.verification_status,
      failureReason: p.failure_reason,
      paymentDate: p.payment_date,
      subscriptionActivationStatus: p.subscription_activation_status,
    }));

    const totalRevenueRow = this.db
      .prepare(
        "SELECT COALESCE(SUM(payment_amount_usd), 0) as rev FROM payment_verifications WHERE verification_status = 'Verified'"
      )
      .get() as { rev: number };

    const totalTradesRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM trades')
      .get() as { cnt: number };
    const successTradesRow = this.db
      .prepare("SELECT COUNT(*) as cnt FROM trades WHERE status = 'Completed'")
      .get() as { cnt: number };
    const failedTradesRow = this.db
      .prepare("SELECT COUNT(*) as cnt FROM trades WHERE status = 'Failed'")
      .get() as { cnt: number };

    const recentTradeRows = this.db
      .prepare('SELECT data_json FROM trades ORDER BY executed_at DESC LIMIT 40')
      .all() as Array<{ data_json: string }>;

    const lbSnapshot = this.getLeaderboardSnapshot('admin-root', 50);

    return {
      metrics: {
        totalRegisteredUsers: users.length,
        activeSubscribers,
        expiredSubscribers,
        totalSubscriptionRevenueUsd: Number((totalRevenueRow?.rev || 0).toFixed(2)),
        totalExecutedTrades: totalTradesRow?.cnt || 0,
        successfulTrades: successTradesRow?.cnt || 0,
        failedTrades: failedTradesRow?.cnt || 0,
        availableArbitrageOpportunities: opportunities.length,
      },
      platformTotalProfit: this.getTotalProfitSummary(null),
      platformTodaysProfit: this.getPlatformTodaysProfit(),
      platformMonthlyProfit: this.getMonthlyProfitSummary(null),
      leaderboard: lbSnapshot.leaderboard,
      allRankedUsers: lbSnapshot.allRankedUsers,
      receivingWalletAddress: this.getReceivingWalletAddress(),
      solanaPaymentNetwork: this.getSolanaPaymentNetwork(),
      opportunities,
      paymentRecords,
      users,
      recentTrades: recentTradeRows.map((r) => JSON.parse(r.data_json) as TradeRecord),
      serverTime: now,
    };
  }

  public setUserRole(userId: string, role: UserRole): boolean {
    if (userId === 'admin-root') return false;
    const res = this.db
      .prepare('UPDATE users SET role = ? WHERE id = ?')
      .run(role, userId);
    return Number(res.changes) > 0;
  }
}

export const arbitrageDb = new ArbitrageDatabase();
