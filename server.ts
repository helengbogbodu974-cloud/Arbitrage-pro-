import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { arbitrageDb, SUBSCRIPTION_PLANS_CONFIG } from './server/db';
import {
  getTradeJob,
  runPreflightValidation,
  startTradeExecutionJob,
} from './server/executionEngine';
import { arbitrageScanner } from './server/scanner';
import {
  buildConnectedWalletSolanaTx,
  verifyConnectedWalletSolanaPayment,
  verifySolanaSubscriptionPayment,
} from './server/solanaPaymentVerifier';
import {
  fetchMultiChainBalances,
  isValidBitcoinAddress,
  isValidEvmAddress,
  isValidSolanaAddress,
} from './server/wallet';
import {
  AppSettings,
  LeaderboardIdentityMode,
  NativeCapitalAsset,
  PaymentTokenType,
  SolanaPaymentNetwork,
  SubscriptionTierId,
  TradeRecord,
  UserRole,
} from './src/types/arbitrage';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function extractBearerToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Start the continuous 5-second live DEX arbitrage scanner
  arbitrageScanner.start();

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTime: Date.now() });
  });

  // Live Arbitrage Scanner snapshot
  app.get('/api/scanner/opportunities', (_req, res) => {
    const settings = arbitrageDb.getSettings();
    const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
    res.json(snapshot);
  });

  // Fetch real on-chain wallet balances across Solana, Ethereum, BSC, Polygon, and Bitcoin
  app.post('/api/wallet/balances', async (req, res) => {
    try {
      const { solana, evm, bitcoin } = (req.body || {}) as {
        solana?: unknown;
        evm?: unknown;
        bitcoin?: unknown;
      };

      const safeSol = typeof solana === 'string' && isValidSolanaAddress(solana) ? solana.trim() : undefined;
      const safeEvm = typeof evm === 'string' && isValidEvmAddress(evm) ? evm.trim() : undefined;
      const safeBtc = typeof bitcoin === 'string' && isValidBitcoinAddress(bitcoin) ? bitcoin.trim() : undefined;

      if (!safeSol && !safeEvm && !safeBtc) {
        return res.status(400).json({
          error: 'Provide at least one valid public wallet address (Solana, EVM 0x..., or Bitcoin).',
        });
      }

      const balances = await fetchMultiChainBalances({
        solana: safeSol,
        evm: safeEvm,
        bitcoin: safeBtc,
      });

      return res.json(balances);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to retrieve blockchain balances.',
      });
    }
  });

  // --- Wallet Sync & Admin Authentication ---

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    arbitrageDb.logoutSession(token);
    return res.json({ state: arbitrageDb.getDashboardState('guest-public', 'user') });
  });

  app.post('/api/auth/wallet-sync', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const { walletAddress } = (req.body || {}) as { walletAddress?: string | null };
    arbitrageDb.syncUserWalletAddress(
      session.userId,
      typeof walletAddress === 'string' && walletAddress.trim() ? walletAddress.trim() : null
    );
    return res.json({ state: arbitrageDb.getDashboardState(session.userId, session.role) });
  });

  app.post('/api/admin/auth', (req, res) => {
    const existingToken = extractBearerToken(req);
    const existingSession = arbitrageDb.resolveSession(existingToken);
    const { passcode } = (req.body || {}) as { passcode?: string };
    if (typeof passcode !== 'string') {
      return res.status(400).json({ error: 'Administrator access code is required.' });
    }
    const result = arbitrageDb.authenticateAdmin(
      passcode,
      existingSession.userId !== 'guest-public' ? existingSession.userId : null
    );
    if (!result.ok || !result.token || !result.user) {
      return res.status(401).json({ error: result.error || 'Authentication failed.' });
    }
    return res.json({
      token: result.token,
      state: arbitrageDb.getDashboardState(result.user.id, 'admin'),
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    arbitrageDb.logoutSession(token);
    return res.json({ state: arbitrageDb.getDashboardState('guest-public', 'user') });
  });

  // --- Dashboard State & Settings ---

  app.get('/api/dashboard/state', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    res.json(arbitrageDb.getDashboardState(session.userId, session.role));
  });

  app.post('/api/settings', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const body = (req.body || {}) as Partial<AppSettings>;
    const sanitized: Partial<AppSettings> = { executionMode: 'live_wallet_check' };

    if (typeof body.autoRefresh === 'boolean') {
      sanitized.autoRefresh = body.autoRefresh;
    }
    if (typeof body.refreshIntervalSec === 'number' && body.refreshIntervalSec >= 5 && body.refreshIntervalSec <= 60) {
      sanitized.refreshIntervalSec = Math.round(body.refreshIntervalSec);
    }
    if (typeof body.slippageBps === 'number' && body.slippageBps >= 10 && body.slippageBps <= 500) {
      sanitized.slippageBps = Math.round(body.slippageBps);
    }
    if (body.gasPriority === 'standard' || body.gasPriority === 'fast' || body.gasPriority === 'turbo') {
      sanitized.gasPriority = body.gasPriority;
    }
    if (typeof body.minLiquidityUsd === 'number' && body.minLiquidityUsd >= 1000 && body.minLiquidityUsd <= 500000) {
      sanitized.minLiquidityUsd = Math.round(body.minLiquidityUsd);
    }

    const updated = arbitrageDb.updateSettings(sanitized);
    return res.json({
      settings: updated,
      state: arbitrageDb.getDashboardState(session.userId, session.role),
    });
  });

  app.post('/api/period/archive', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    arbitrageDb.archiveAndResetPeriod(session.userId);
    return res.json(arbitrageDb.getDashboardState(session.userId, session.role));
  });

  // --- Leaderboard Identity & Top 50 Rankings ---

  app.get('/api/leaderboard', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const snap = arbitrageDb.getLeaderboardSnapshot(session.userId, 50);
    return res.json({
      leaderboardProfile: arbitrageDb.getLeaderboardProfile(session.userId),
      leaderboard: snap.leaderboard,
      currentUserRank: snap.currentUserRank,
    });
  });

  app.post('/api/leaderboard/identity', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const { mode, username, walletAddress } = (req.body || {}) as {
      mode?: LeaderboardIdentityMode;
      username?: string;
      walletAddress?: string | null;
    };

    if (mode !== 'custom' && mode !== 'wallet') {
      return res.status(400).json({ error: 'Choose either Add Username or Use Wallet Username.' });
    }

    const result = arbitrageDb.setLeaderboardProfile(session.userId, {
      mode,
      username: typeof username === 'string' ? username : undefined,
      walletAddress: typeof walletAddress === 'string' ? walletAddress : session.user?.walletAddress || null,
    });

    if (!result.ok) {
      const status = result.error?.includes('already locked') ? 409 : 400;
      return res.status(status).json({ error: result.error || 'Unable to set leaderboard identity.' });
    }

    return res.json({
      ok: true,
      profile: result.profile,
      state: arbitrageDb.getDashboardState(session.userId, session.role),
    });
  });

  // --- Part 3: Subscription Payment Preparation & Solana Blockchain Verification ---

  app.post('/api/payments/prepare', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const { planId, paymentToken } = (req.body || {}) as {
      planId?: SubscriptionTierId;
      paymentToken?: PaymentTokenType;
    };

    if (!planId || !SUBSCRIPTION_PLANS_CONFIG[planId]) {
      return res.status(400).json({ error: 'Select a valid plan (Free, Bronze, Silver, or Diamond).' });
    }

    const currentSub = arbitrageDb.getSubscription(session.userId);
    if (currentSub.status === 'Active' && currentSub.expiresAt && currentSub.expiresAt > Date.now()) {
      return res.status(409).json({
        error:
          'You Already Have an Active Plan. Please wait for your current plan to expire before purchasing or renewing another one.',
      });
    }

    const plan = SUBSCRIPTION_PLANS_CONFIG[planId];
    const selectedToken: PaymentTokenType = paymentToken === 'USDT' ? 'USDT' : 'SOL';
    const settings = arbitrageDb.getSettings();
    const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
    const liveSolUsdPrice = snapshot.nativeUsdPrices.SOL || 71;

    const amountToken =
      selectedToken === 'USDT'
        ? plan.priceMonthlyUsd
        : Number((plan.priceMonthlyUsd / liveSolUsdPrice).toFixed(6));

    return res.json({
      plan,
      paymentToken: selectedToken,
      amountToken,
      amountUsd: plan.priceMonthlyUsd,
      liveSolUsdPrice,
      receivingWallet: arbitrageDb.getReceivingWalletAddress(),
      solanaNetwork: arbitrageDb.getSolanaPaymentNetwork() === 'devnet' ? 'Solana Devnet' : 'Solana Mainnet',
    });
  });

  app.post('/api/payments/verify', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const session = arbitrageDb.resolveSession(token);
      const { planId, paymentToken, txHash, expectedSolAmount, walletAddress } = (req.body ||
        {}) as {
        planId?: SubscriptionTierId;
        paymentToken?: PaymentTokenType;
        txHash?: string;
        expectedSolAmount?: number;
        walletAddress?: string;
      };

      if (!planId || !SUBSCRIPTION_PLANS_CONFIG[planId]) {
        return res.status(400).json({ error: 'Invalid subscription plan.' });
      }

      const currentSub = arbitrageDb.getSubscription(session.userId);
      if (
        currentSub.status === 'Active' &&
        currentSub.expiresAt &&
        currentSub.expiresAt > Date.now()
      ) {
        return res.status(409).json({
          ok: false,
          message:
            'You Already Have an Active Plan. Please wait for your current plan to expire before purchasing or renewing another one.',
        });
      }

      const settings = arbitrageDb.getSettings();
      const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
      const liveSolUsdPrice = snapshot.nativeUsdPrices.SOL || 71;

      const userLabel =
        session.user?.email ||
        (walletAddress ? `Wallet ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : 'Guest Session');

      const outcome = await verifySolanaSubscriptionPayment({
        userId: session.userId,
        userAccountLabel: userLabel,
        planId,
        paymentToken: paymentToken === 'USDT' ? 'USDT' : 'SOL',
        txHash: typeof txHash === 'string' ? txHash : '',
        expectedSolAmount:
          typeof expectedSolAmount === 'number' && Number.isFinite(expectedSolAmount)
            ? expectedSolAmount
            : undefined,
        liveSolUsdPrice,
      });

      const nextState = arbitrageDb.getDashboardState(session.userId, session.role);
      return res.status(outcome.ok ? 200 : 400).json({
        ...outcome,
        state: nextState,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason: err instanceof Error ? err.message : 'Verification error',
      });
    }
  });

  app.post('/api/payments/prepare-solana-tx', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const session = arbitrageDb.resolveSession(token);
      const { planId, paymentToken, fromPubkey } = (req.body || {}) as {
        planId?: SubscriptionTierId;
        paymentToken?: PaymentTokenType;
        fromPubkey?: string;
      };

      if (!planId || !SUBSCRIPTION_PLANS_CONFIG[planId]) {
        return res.status(400).json({ error: 'Invalid subscription plan.' });
      }
      const currentSub = arbitrageDb.getSubscription(session.userId);
      if (
        currentSub.status === 'Active' &&
        currentSub.expiresAt &&
        currentSub.expiresAt > Date.now()
      ) {
        return res.status(409).json({
          error:
            'You Already Have an Active Plan. Please wait for your current plan to expire before purchasing or renewing another one.',
        });
      }
      if (!fromPubkey || typeof fromPubkey !== 'string') {
        return res.status(400).json({ error: 'Connected Solana wallet address is required.' });
      }

      const settings = arbitrageDb.getSettings();
      const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
      const liveSolUsdPrice = snapshot.nativeUsdPrices.SOL || 71;

      const built = await buildConnectedWalletSolanaTx({
        planId,
        paymentToken: paymentToken === 'USDT' ? 'USDT' : 'SOL',
        fromPubkey,
        liveSolUsdPrice,
      });
      if (!built.ok) {
        return res.status(400).json({ error: built.error || 'Unable to build wallet transaction.' });
      }
      return res.json(built);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to construct Solana transaction.',
      });
    }
  });

  app.post('/api/payments/verify-connected', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const session = arbitrageDb.resolveSession(token);
      const { planId, paymentToken, walletAddress, txSignature, expectedSolAmount } = (req.body ||
        {}) as {
        planId?: SubscriptionTierId;
        paymentToken?: PaymentTokenType;
        walletAddress?: string;
        txSignature?: string;
        expectedSolAmount?: number;
      };

      if (!planId || !SUBSCRIPTION_PLANS_CONFIG[planId]) {
        return res.status(400).json({ error: 'Invalid subscription plan.' });
      }
      const currentSub = arbitrageDb.getSubscription(session.userId);
      if (
        currentSub.status === 'Active' &&
        currentSub.expiresAt &&
        currentSub.expiresAt > Date.now()
      ) {
        return res.status(409).json({
          ok: false,
          message:
            'You Already Have an Active Plan. Please wait for your current plan to expire before purchasing or renewing another one.',
        });
      }
      if (!walletAddress || typeof walletAddress !== 'string') {
        return res.status(400).json({
          ok: false,
          message: 'Connect a Solana wallet before verifying payment.',
        });
      }

      const settings = arbitrageDb.getSettings();
      const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
      const liveSolUsdPrice = snapshot.nativeUsdPrices.SOL || 71;

      const userLabel =
        session.user?.email || `Wallet ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;

      const outcome = await verifyConnectedWalletSolanaPayment({
        userId: session.userId,
        userAccountLabel: userLabel,
        planId,
        paymentToken: paymentToken === 'USDT' ? 'USDT' : 'SOL',
        walletAddress,
        txSignature: typeof txSignature === 'string' ? txSignature : undefined,
        expectedSolAmount:
          typeof expectedSolAmount === 'number' && Number.isFinite(expectedSolAmount)
            ? expectedSolAmount
            : undefined,
        liveSolUsdPrice,
      });

      const nextState = arbitrageDb.getDashboardState(session.userId, session.role);
      return res.status(outcome.ok ? 200 : 400).json({
        ...outcome,
        state: nextState,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        message: 'WALLET PAYMENT COULD NOT BE VERIFIED ON-CHAIN.',
        reason: err instanceof Error ? err.message : 'Verification error',
      });
    }
  });

  // --- Part 2 Trade Session, Cancellation, Preflight & 11-Step Execution ---

  app.get('/api/trades/session', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    res.json({ session: arbitrageDb.getPendingSession(session.userId) });
  });

  app.post('/api/trades/session', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const { opportunityId, reservedNative, reservedAsset } = (req.body || {}) as {
      opportunityId?: string;
      reservedNative?: number;
      reservedAsset?: NativeCapitalAsset;
    };
    if (!opportunityId || typeof opportunityId !== 'string') {
      return res.status(400).json({ error: 'Missing opportunityId.' });
    }
    const pending = arbitrageDb.startPendingSession(
      session.userId,
      opportunityId,
      typeof reservedNative === 'number' && Number.isFinite(reservedNative) ? reservedNative : 0,
      reservedAsset || 'SOL'
    );
    return res.json({ session: pending });
  });

  app.post('/api/trades/cancel', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const {
      opportunityId,
      capitalNative,
      walletProvider,
      walletAddress,
      reason,
      recordCancelled,
    } = (req.body || {}) as {
      opportunityId?: string;
      capitalNative?: number;
      walletProvider?: string;
      walletAddress?: string;
      reason?: string;
      recordCancelled?: boolean;
    };

    arbitrageDb.cancelPendingSession(session.userId);

    if (recordCancelled && opportunityId) {
      const settings = arbitrageDb.getSettings();
      const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
      const opp = snapshot.opportunities.find((o) => o.id === opportunityId);
      if (opp) {
        const cap =
          typeof capitalNative === 'number' && Number.isFinite(capitalNative) && capitalNative > 0
            ? capitalNative
            : opp.minCapitalNative;
        const nativePrice = snapshot.nativeUsdPrices[opp.minCapitalAsset] || 1;
        const cancelledRecord: TradeRecord = {
          id: `trd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: session.userId,
          opportunityId: opp.id,
          executedAt: Date.now(),
          tokenSymbol: opp.tokenSymbol,
          tokenName: opp.tokenName,
          pairLabel: opp.pairLabel,
          network: opp.network,
          networkLabel: opp.networkLabel,
          buyingExchange: opp.buyingExchange,
          sellingExchange: opp.sellingExchange,
          capitalAsset: opp.minCapitalAsset,
          capitalUsedNative: Number(cap.toFixed(6)),
          capitalUsedUsd: Number((cap * nativePrice).toFixed(2)),
          buyPriceUsd: opp.buyPriceUsd,
          sellPriceUsd: opp.sellPriceUsd,
          spreadPct: opp.spreadPct,
          grossProfitUsd: 0,
          grossProfitNative: 0,
          gasFeeUsd: 0,
          gasFeeNative: 0,
          tradingFeeUsd: 0,
          tradingFeeNative: 0,
          slippageUsd: 0,
          realizedProfitNative: 0,
          realizedProfitUsd: 0,
          executionMode: settings.executionMode,
          walletProvider: walletProvider || 'Connected Wallet',
          walletAddress: walletAddress || 'Not Connected',
          txReference: 'cancelled-by-user',
          buyTxRef: 'cancelled',
          sellTxRef: 'cancelled',
          finalWalletBalanceNative: 0,
          failureReason: reason || 'Cancelled after 50-second quote window expiry',
          status: 'Cancelled',
        };
        const state = arbitrageDb.recordTrade(
          session.userId,
          session.role,
          cancelledRecord,
          false
        );
        return res.json({ cancelled: true, message: 'Trade Cancelled Successfully', state });
      }
    }

    return res.json({
      cancelled: true,
      message: 'Trade Cancelled Successfully',
      state: arbitrageDb.getDashboardState(session.userId, session.role),
    });
  });

  app.post('/api/trades/preflight', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const session = arbitrageDb.resolveSession(token);
      const { opportunityId, capitalNative, addresses } = (req.body || {}) as {
        opportunityId?: string;
        capitalNative?: number;
        addresses?: { solana?: string; evm?: string; bitcoin?: string };
      };

      if (!opportunityId || typeof opportunityId !== 'string') {
        return res.status(400).json({ error: 'Missing opportunityId.' });
      }
      if (typeof capitalNative !== 'number' || !Number.isFinite(capitalNative) || capitalNative <= 0) {
        return res.status(400).json({ error: 'Enter a valid positive capital amount.' });
      }

      const result = await runPreflightValidation({
        userId: session.userId,
        role: session.role,
        opportunityId,
        capitalNative,
        addresses: addresses || {},
      });

      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Preflight check failed.',
      });
    }
  });

  app.post('/api/trades/execute-job', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const session = arbitrageDb.resolveSession(token);
      const {
        opportunityId,
        capitalNative,
        walletProvider,
        walletAddress,
        addresses,
        explicitApprovalConfirmed,
      } = (req.body || {}) as {
        opportunityId?: string;
        capitalNative?: number;
        walletProvider?: string;
        walletAddress?: string;
        addresses?: { solana?: string; evm?: string; bitcoin?: string };
        explicitApprovalConfirmed?: boolean;
      };

      if (!opportunityId || typeof opportunityId !== 'string') {
        return res.status(400).json({ error: 'Missing opportunityId.' });
      }
      if (!walletAddress || typeof walletAddress !== 'string') {
        return res.status(400).json({ error: 'Connect a wallet before executing.' });
      }
      if (!explicitApprovalConfirmed) {
        return res.status(400).json({ error: 'Explicit wallet confirmation is required.' });
      }
      if (typeof capitalNative !== 'number' || !Number.isFinite(capitalNative) || capitalNative <= 0) {
        return res.status(400).json({ error: 'Enter a valid capital amount.' });
      }

      const job = await startTradeExecutionJob({
        userId: session.userId,
        role: session.role,
        opportunityId,
        capitalNative,
        walletProvider: walletProvider || 'Connected Wallet',
        walletAddress,
        addresses: addresses || {},
        explicitApprovalConfirmed: true,
      });

      return res.json({ job });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to start trade execution.',
      });
    }
  });

  app.get('/api/trades/job/:jobId', (req, res) => {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    const job = getTradeJob(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Trade job not found.' });
    }
    return res.json({
      job,
      state: arbitrageDb.getDashboardState(session.userId, session.role),
    });
  });

  // --- Part 3: Secure Admin Dashboard Routes (Enforced Role === 'admin') ---

  function requireAdmin(req: express.Request, res: express.Response): boolean {
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    if (session.role !== 'admin') {
      res.status(403).json({ error: 'Administrator authentication required.' });
      return false;
    }
    return true;
  }

  app.get('/api/admin/overview', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const settings = arbitrageDb.getSettings();
    const snap = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
    res.json(arbitrageDb.getAdminDashboardPayload(snap.opportunities));
  });

  app.post('/api/admin/period/archive', (req, res) => {
    if (!requireAdmin(req, res)) return;
    arbitrageDb.archiveAndResetPlatformPeriod();
    const settings = arbitrageDb.getSettings();
    const snap = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
    res.json(arbitrageDb.getAdminDashboardPayload(snap.opportunities));
  });

  app.post('/api/admin/receiving-wallet', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { receivingWalletAddress } = (req.body || {}) as { receivingWalletAddress?: string };
    if (typeof receivingWalletAddress !== 'string' || !isValidSolanaAddress(receivingWalletAddress)) {
      return res.status(400).json({ error: 'Enter a valid Solana receiving wallet address.' });
    }
    const updated = arbitrageDb.setReceivingWalletAddress(receivingWalletAddress.trim());
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    return res.json({
      receivingWalletAddress: updated,
      state: arbitrageDb.getDashboardState(session.userId, session.role),
    });
  });

  app.post('/api/admin/payment-network', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { solanaPaymentNetwork } = (req.body || {}) as {
      solanaPaymentNetwork?: SolanaPaymentNetwork;
    };
    if (solanaPaymentNetwork !== 'mainnet-beta' && solanaPaymentNetwork !== 'devnet') {
      return res.status(400).json({ error: 'Invalid Solana network.' });
    }
    const updated = arbitrageDb.setSolanaPaymentNetwork(solanaPaymentNetwork);
    const token = extractBearerToken(req);
    const session = arbitrageDb.resolveSession(token);
    return res.json({
      solanaPaymentNetwork: updated,
      state: arbitrageDb.getDashboardState(session.userId, session.role),
    });
  });

  app.post('/api/admin/access-code', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { newPasscode } = (req.body || {}) as { newPasscode?: string };
    if (typeof newPasscode !== 'string') {
      return res.status(400).json({ error: 'Passcode is required.' });
    }
    const out = arbitrageDb.updateAdminAccessCode(newPasscode);
    if (!out.ok) return res.status(400).json({ error: out.error });
    return res.json({ ok: true });
  });

  app.post('/api/admin/users/:userId/manage', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { userId } = req.params;
    const { action, planId, role } = (req.body || {}) as {
      action?: 'grant_plan' | 'expire_plan' | 'set_role';
      planId?: SubscriptionTierId;
      role?: UserRole;
    };

    if (action === 'grant_plan' && planId && SUBSCRIPTION_PLANS_CONFIG[planId]) {
      arbitrageDb.activateSubscription(userId, planId, 30);
    } else if (action === 'expire_plan') {
      arbitrageDb.expireSubscriptionImmediately(userId);
    } else if (action === 'set_role' && (role === 'user' || role === 'admin')) {
      arbitrageDb.setUserRole(userId, role);
    } else {
      return res.status(400).json({ error: 'Invalid user management action.' });
    }

    const settings = arbitrageDb.getSettings();
    const snap = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
    return res.json(arbitrageDb.getAdminDashboardPayload(snap.opportunities));
  });

  app.get('/api/admin/users/:userId/profit-history', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const { userId } = req.params;
    const history = arbitrageDb.getUserProfitHistory(userId);
    if (!history) {
      return res.status(404).json({ error: 'User account not found.' });
    }
    return res.json(history);
  });

  // Mount Vite dev middleware or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ARBITRAGE PRO server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
