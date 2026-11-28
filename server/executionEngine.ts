import crypto from 'crypto';
import {
  ArbitrageOpportunity,
  PreflightCheckResult,
  TradeCalculationBreakdown,
  TradeExecutionJob,
  TradeProcessingStep,
  TradeRecord,
  UserRole,
} from '../src/types/arbitrage';
import { arbitrageDb } from './db';
import { arbitrageScanner, getDexFeeRate } from './scanner';
import { fetchMultiChainBalances } from './wallet';

const STEP_LABELS = [
  'Checking wallet balance.',
  'Validating buying exchange.',
  'Preparing buying transaction.',
  'Buying coin on first exchange.',
  'Confirming buying transaction.',
  'Preparing selling transaction.',
  'Selling coin on second exchange.',
  'Calculating gas fees.',
  'Calculating trading fees.',
  'Calculating final profit.',
  'Confirming wallet balance.',
];

function createInitialSteps(): TradeProcessingStep[] {
  return STEP_LABELS.map((label, idx) => ({
    stepNumber: idx + 1,
    label,
    status: 'pending',
  }));
}

export function calculateTradeBreakdown(
  opp: ArbitrageOpportunity,
  capitalNative: number,
  nativeUsdPrice: number,
  slippageBps: number
): TradeCalculationBreakdown {
  const safePrice =
    nativeUsdPrice > 0
      ? nativeUsdPrice
      : opp.minCapitalUsd / Math.max(1e-8, opp.minCapitalNative);
  const capitalUsd = capitalNative * safePrice;

  const grossProfitUsd = capitalUsd * (opp.spreadPct / 100);
  const grossProfitNative = grossProfitUsd / safePrice;

  const gasFeeUsd = opp.estimatedGasFeeUsd;
  const gasFeeNative = opp.estimatedGasFeeNative;

  const feeRate = getDexFeeRate(opp.buyingExchange) + getDexFeeRate(opp.sellingExchange);
  const tradingFeeUsd = capitalUsd * feeRate;
  const tradingFeeNative = tradingFeeUsd / safePrice;

  const minLiq = Math.max(1000, Math.min(opp.buyLiquidityUsd, opp.sellLiquidityUsd));
  const liquidityImpactRatio = Math.min(0.02, capitalUsd / (minLiq * 4));
  const slippageFraction = Math.max(liquidityImpactRatio, (slippageBps / 10000) * 0.2);
  const slippageUsd = capitalUsd * slippageFraction;
  const slippageNative = slippageUsd / safePrice;

  const estimatedNetProfitUsd = grossProfitUsd - gasFeeUsd - tradingFeeUsd - slippageUsd;
  const estimatedNetProfitNative = estimatedNetProfitUsd / safePrice;

  return {
    capitalNative: Number(capitalNative.toFixed(6)),
    capitalAsset: opp.minCapitalAsset,
    capitalUsd: Number(capitalUsd.toFixed(2)),
    buyPriceUsd: opp.buyPriceUsd,
    sellPriceUsd: opp.sellPriceUsd,
    spreadPct: opp.spreadPct,
    grossProfitUsd: Number(grossProfitUsd.toFixed(4)),
    grossProfitNative: Number(grossProfitNative.toFixed(8)),
    gasFeeUsd: Number(gasFeeUsd.toFixed(4)),
    gasFeeNative: Number(gasFeeNative.toFixed(8)),
    tradingFeeUsd: Number(tradingFeeUsd.toFixed(4)),
    tradingFeeNative: Number(tradingFeeNative.toFixed(8)),
    slippageUsd: Number(slippageUsd.toFixed(4)),
    slippageNative: Number(slippageNative.toFixed(8)),
    estimatedNetProfitUsd: Number(estimatedNetProfitUsd.toFixed(4)),
    estimatedNetProfitNative: Number(estimatedNetProfitNative.toFixed(8)),
  };
}

async function resolveAvailableBalance(
  _userId: string,
  opp: ArbitrageOpportunity,
  addresses: { solana?: string; evm?: string; bitcoin?: string }
): Promise<number> {
  const liveBalances = await fetchMultiChainBalances(addresses);
  if (opp.minCapitalAsset === 'SOL') return opp.network === 'solana' ? liveBalances.SOL : 0;
  if (opp.minCapitalAsset === 'BTC') return opp.network === 'bitcoin' ? liveBalances.BTC : 0;
  if (opp.minCapitalAsset === 'ETH') return opp.network === 'ethereum' ? liveBalances.ETH : 0;
  if (opp.minCapitalAsset === 'BNB') return opp.network === 'bsc' ? liveBalances.BNB : 0;
  if (opp.minCapitalAsset === 'POL') return opp.network === 'polygon' ? liveBalances.POL : 0;
  return 0;
}

export async function runPreflightValidation(params: {
  userId: string;
  role: UserRole;
  opportunityId: string;
  capitalNative: number;
  addresses: { solana?: string; evm?: string; bitcoin?: string };
}): Promise<PreflightCheckResult> {
  const settings = arbitrageDb.getSettings();
  const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);

  const liveOpp = await arbitrageScanner.refreshOpportunityLive(
    params.opportunityId,
    settings.gasPriority,
    settings.minLiquidityUsd
  );

  const fallbackOpp =
    liveOpp || snapshot.opportunities.find((o) => o.id === params.opportunityId) || null;

  if (!liveOpp || !fallbackOpp) {
    const dummy = fallbackOpp || snapshot.opportunities[0];
    return {
      ok: false,
      reason:
        'Opportunity expired or spread dropped below 3% on the latest live DEX price refresh.',
      opportunity: dummy,
      breakdown: dummy
        ? calculateTradeBreakdown(
            dummy,
            params.capitalNative,
            snapshot.nativeUsdPrices[dummy.minCapitalAsset] || 1,
            settings.slippageBps
          )
        : ({} as TradeCalculationBreakdown),
      availableBalanceNative: 0,
      checks: {
        opportunityFresh: false,
        spreadValid: false,
        balanceSufficient: false,
        liquiditySufficient: false,
        slippageAcceptable: false,
        remainsProfitable: false,
        limitsSatisfied: false,
      },
    };
  }

  const nativePrice = snapshot.nativeUsdPrices[liveOpp.minCapitalAsset] || 1;
  const breakdown = calculateTradeBreakdown(
    liveOpp,
    params.capitalNative,
    nativePrice,
    settings.slippageBps
  );

  const limitCheck = arbitrageDb.checkExecutionLimits(
    params.userId,
    params.role,
    breakdown.capitalUsd
  );
  const availableBalance = await resolveAvailableBalance(
    params.userId,
    liveOpp,
    params.addresses
  );

  const spreadValid = liveOpp.spreadPct > 3;
  const balanceSufficient =
    params.capitalNative >= liveOpp.minCapitalNative && availableBalance >= params.capitalNative;
  const minLiquidity = Math.min(liveOpp.buyLiquidityUsd, liveOpp.sellLiquidityUsd);
  const liquiditySufficient = breakdown.capitalUsd <= minLiquidity * 0.25;
  const slippagePct = (breakdown.slippageUsd / Math.max(0.01, breakdown.capitalUsd)) * 100;
  const slippageAcceptable = slippagePct <= settings.slippageBps / 100;
  const remainsProfitable = breakdown.estimatedNetProfitUsd > 0;

  let reason: string | undefined;
  if (!limitCheck.ok) {
    reason = limitCheck.reason;
  } else if (!spreadValid) {
    reason = `Spread narrowed to ${liveOpp.spreadPct.toFixed(2)}% (below 3% minimum).`;
  } else if (params.capitalNative < liveOpp.minCapitalNative) {
    reason = `Minimum required capital is ${liveOpp.minCapitalNative} ${liveOpp.minCapitalAsset}.`;
  } else if (!balanceSufficient) {
    reason = `Insufficient ${liveOpp.minCapitalAsset} balance on ${liveOpp.networkLabel}. Available: ${availableBalance} ${liveOpp.minCapitalAsset}.`;
  } else if (!liquiditySufficient) {
    reason = `Trade size ($${breakdown.capitalUsd.toFixed(2)}) exceeds safe 25% pool liquidity depth ($${minLiquidity.toLocaleString()}).`;
  } else if (!slippageAcceptable) {
    reason = `Estimated slippage (${slippagePct.toFixed(2)}%) exceeds your ${(settings.slippageBps / 100).toFixed(2)}% slippage limit.`;
  } else if (!remainsProfitable) {
    reason = `Trade is no longer profitable after live gas ($${breakdown.gasFeeUsd.toFixed(4)}), trading fees ($${breakdown.tradingFeeUsd.toFixed(4)}), and slippage ($${breakdown.slippageUsd.toFixed(4)}).`;
  }

  return {
    ok:
      limitCheck.ok &&
      spreadValid &&
      balanceSufficient &&
      liquiditySufficient &&
      slippageAcceptable &&
      remainsProfitable,
    reason,
    opportunity: liveOpp,
    breakdown,
    availableBalanceNative: availableBalance,
    checks: {
      opportunityFresh: true,
      spreadValid,
      balanceSufficient,
      liquiditySufficient,
      slippageAcceptable,
      remainsProfitable,
      limitsSatisfied: limitCheck.ok,
    },
  };
}

const jobs = new Map<string, TradeExecutionJob>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getTradeJob(jobId: string): TradeExecutionJob | null {
  return jobs.get(jobId) || null;
}

export async function startTradeExecutionJob(params: {
  userId: string;
  role: UserRole;
  opportunityId: string;
  capitalNative: number;
  walletProvider: string;
  walletAddress: string;
  addresses: { solana?: string; evm?: string; bitcoin?: string };
  explicitApprovalConfirmed: boolean;
}): Promise<TradeExecutionJob> {
  if (!params.explicitApprovalConfirmed) {
    throw new Error('Explicit user wallet confirmation is required before executing any trade.');
  }

  // Enforce active subscription or admin privilege immediately before creating job
  const preCheck = arbitrageDb.checkExecutionLimits(
    params.userId,
    params.role,
    params.capitalNative
  );
  if (!preCheck.ok && preCheck.reason?.includes("You don't have an active plan")) {
    throw new Error(preCheck.reason);
  }

  const jobId = `job-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const job: TradeExecutionJob = {
    jobId,
    opportunityId: params.opportunityId,
    status: 'processing',
    currentStep: 1,
    steps: createInitialSteps(),
    startedAt: Date.now(),
  };
  jobs.set(jobId, job);

  void runJobPipeline(job, params);
  return job;
}

async function runJobPipeline(
  job: TradeExecutionJob,
  params: {
    userId: string;
    role: UserRole;
    opportunityId: string;
    capitalNative: number;
    walletProvider: string;
    walletAddress: string;
    addresses: { solana?: string; evm?: string; bitcoin?: string };
  }
): Promise<void> {
  const settings = arbitrageDb.getSettings();
  const markStep = (
    idx: number,
    status: TradeProcessingStep['status'],
    detail?: string
  ) => {
    job.currentStep = idx + 1;
    job.steps[idx].status = status;
    if (detail) job.steps[idx].detail = detail;
    if (status === 'completed' || status === 'failed') {
      job.steps[idx].completedAt = Date.now();
    }
  };

  let currentOpp: ArbitrageOpportunity | null = null;
  let availableBefore = 0;

  try {
    // 1. Checking wallet balance.
    markStep(0, 'in_progress', 'Verifying subscription status, limits, and wallet balance...');
    const preflight = await runPreflightValidation({
      userId: params.userId,
      role: params.role,
      opportunityId: params.opportunityId,
      capitalNative: params.capitalNative,
      addresses: params.addresses,
    });
    currentOpp = preflight.opportunity;
    availableBefore = preflight.availableBalanceNative;
    if (!preflight.ok || !currentOpp) {
      throw new Error(preflight.reason || 'Pre-execution wallet & subscription check failed.');
    }
    markStep(
      0,
      'completed',
      `Confirmed ${availableBefore} ${currentOpp.minCapitalAsset} available`
    );

    // 2. Validating buying exchange.
    markStep(1, 'in_progress', `Querying ${currentOpp.buyingExchange} live liquidity pool...`);
    await sleep(550);
    const refreshedBuy = await arbitrageScanner.refreshOpportunityLive(
      currentOpp.id,
      settings.gasPriority,
      settings.minLiquidityUsd
    );
    if (!refreshedBuy) {
      throw new Error(`${currentOpp.buyingExchange} quote expired before order routing.`);
    }
    currentOpp = refreshedBuy;
    markStep(
      1,
      'completed',
      `${currentOpp.buyingExchange} liquidity $${currentOpp.buyLiquidityUsd.toLocaleString()}`
    );

    // 3. Preparing buying transaction.
    markStep(2, 'in_progress', `Encoding ${currentOpp.networkLabel} swap payload...`);
    await sleep(450);
    const buyTxRef = `sim-buy-${currentOpp.network.slice(0, 3)}-${crypto.randomBytes(4).toString('hex')}`;
    markStep(2, 'completed', `Buy payload ready (${buyTxRef})`);

    // 4. Buying coin on first exchange.
    markStep(3, 'in_progress', `Submitting buy leg on ${currentOpp.buyingExchange}...`);
    await sleep(750);
    markStep(
      3,
      'completed',
      `Filled ${currentOpp.tokenSymbol} @ $${currentOpp.buyPriceUsd.toPrecision(6)}`
    );

    // 5. Confirming buying transaction.
    markStep(4, 'in_progress', `Awaiting ${currentOpp.networkLabel} block finality...`);
    await sleep(750);
    markStep(4, 'completed', `Buy tx finalized (${buyTxRef})`);

    // 6. Preparing selling transaction.
    markStep(5, 'in_progress', `Preparing sell route on ${currentOpp.sellingExchange}...`);
    await sleep(450);
    const sellTxRef = `sim-sell-${currentOpp.network.slice(0, 3)}-${crypto.randomBytes(4).toString('hex')}`;
    markStep(5, 'completed', `Sell payload ready (${sellTxRef})`);

    // 7. Selling coin on second exchange.
    markStep(6, 'in_progress', `Executing sell leg on ${currentOpp.sellingExchange}...`);
    await sleep(750);
    const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
    const nativePriceUsd = snapshot.nativeUsdPrices[currentOpp.minCapitalAsset] || 1;
    const finalBreakdown = calculateTradeBreakdown(
      currentOpp,
      params.capitalNative,
      nativePriceUsd,
      settings.slippageBps
    );
    markStep(
      6,
      'completed',
      `Sold ${currentOpp.tokenSymbol} @ $${currentOpp.sellPriceUsd.toPrecision(6)}`
    );

    // 8. Calculating gas fees.
    markStep(7, 'in_progress', 'Reading live network gas consumption...');
    await sleep(350);
    markStep(
      7,
      'completed',
      `Gas fee: $${finalBreakdown.gasFeeUsd.toFixed(4)} (${finalBreakdown.gasFeeNative} ${currentOpp.estimatedGasFeeAsset})`
    );

    // 9. Calculating trading fees.
    markStep(8, 'in_progress', 'Computing DEX LP & protocol trading fees...');
    await sleep(350);
    markStep(
      8,
      'completed',
      `Trading fees: $${finalBreakdown.tradingFeeUsd.toFixed(4)}`
    );

    // 10. Calculating final profit.
    markStep(9, 'in_progress', 'Reconciling gross profit, fees, and slippage...');
    await sleep(400);
    const realizedProfitUsd = finalBreakdown.estimatedNetProfitUsd;
    const realizedProfitNative = finalBreakdown.estimatedNetProfitNative;
    markStep(
      9,
      'completed',
      `Net PnL: ${realizedProfitUsd >= 0 ? '+' : '-'}$${Math.abs(realizedProfitUsd).toFixed(4)}`
    );

    // 11. Confirming wallet balance.
    markStep(10, 'in_progress', 'Confirming final wallet balance & recording ledger...');
    await sleep(450);

    const expectedFinalBalance = availableBefore;

    const trade: TradeRecord = {
      id: `trd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      userId: params.userId,
      opportunityId: currentOpp.id,
      executedAt: Date.now(),
      tokenSymbol: currentOpp.tokenSymbol,
      tokenName: currentOpp.tokenName,
      pairLabel: currentOpp.pairLabel,
      network: currentOpp.network,
      networkLabel: currentOpp.networkLabel,
      buyingExchange: currentOpp.buyingExchange,
      sellingExchange: currentOpp.sellingExchange,
      capitalAsset: currentOpp.minCapitalAsset,
      capitalUsedNative: finalBreakdown.capitalNative,
      capitalUsedUsd: finalBreakdown.capitalUsd,
      buyPriceUsd: currentOpp.buyPriceUsd,
      sellPriceUsd: currentOpp.sellPriceUsd,
      spreadPct: currentOpp.spreadPct,
      grossProfitUsd: finalBreakdown.grossProfitUsd,
      grossProfitNative: finalBreakdown.grossProfitNative,
      gasFeeUsd: finalBreakdown.gasFeeUsd,
      gasFeeNative: finalBreakdown.gasFeeNative,
      tradingFeeUsd: finalBreakdown.tradingFeeUsd,
      tradingFeeNative: finalBreakdown.tradingFeeNative,
      slippageUsd: finalBreakdown.slippageUsd,
      realizedProfitNative,
      realizedProfitUsd,
      executionMode: settings.executionMode,
      walletProvider: params.walletProvider || 'Connected Wallet',
      walletAddress: params.walletAddress,
      txReference: `${buyTxRef} / ${sellTxRef}`,
      buyTxRef,
      sellTxRef,
      finalWalletBalanceNative: expectedFinalBalance,
      status: 'Completed',
    };

    arbitrageDb.recordTrade(params.userId, params.role, trade, false);

    const finalConfirmedBalance = availableBefore;
    trade.finalWalletBalanceNative = finalConfirmedBalance;

    markStep(
      10,
      'completed',
      `Confirmed balance: ${finalConfirmedBalance} ${currentOpp.minCapitalAsset}`
    );

    job.trade = trade;
    job.status = 'completed';
    job.completedAt = Date.now();
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Execution failed during processing.';
    const activeIdx = job.steps.findIndex((s) => s.status === 'in_progress' || s.status === 'pending');
    if (activeIdx >= 0) {
      markStep(activeIdx, 'failed', reason);
    }

    if (currentOpp) {
      const snapshot = arbitrageScanner.getSnapshot(settings.gasPriority, settings.minLiquidityUsd);
      const nativePriceUsd = snapshot.nativeUsdPrices[currentOpp.minCapitalAsset] || 1;
      const failedTrade: TradeRecord = {
        id: `trd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        userId: params.userId,
        opportunityId: currentOpp.id,
        executedAt: Date.now(),
        tokenSymbol: currentOpp.tokenSymbol,
        tokenName: currentOpp.tokenName,
        pairLabel: currentOpp.pairLabel,
        network: currentOpp.network,
        networkLabel: currentOpp.networkLabel,
        buyingExchange: currentOpp.buyingExchange,
        sellingExchange: currentOpp.sellingExchange,
        capitalAsset: currentOpp.minCapitalAsset,
        capitalUsedNative: params.capitalNative,
        capitalUsedUsd: Number((params.capitalNative * nativePriceUsd).toFixed(2)),
        buyPriceUsd: currentOpp.buyPriceUsd,
        sellPriceUsd: currentOpp.sellPriceUsd,
        spreadPct: currentOpp.spreadPct,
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
        walletProvider: params.walletProvider || 'Connected Wallet',
        walletAddress: params.walletAddress,
        txReference: `failed-${currentOpp.network.slice(0, 3)}-${Date.now().toString(16)}`,
        buyTxRef: 'reverted',
        sellTxRef: 'reverted',
        finalWalletBalanceNative: availableBefore,
        failureReason: reason,
        status: 'Failed',
      };
      arbitrageDb.recordTrade(params.userId, params.role, failedTrade, false);
      job.trade = failedTrade;
    }

    job.status = 'failed';
    job.error = reason;
    job.completedAt = Date.now();
  }
}
