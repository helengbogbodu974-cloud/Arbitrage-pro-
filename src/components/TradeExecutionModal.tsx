import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  ArbitrageOpportunity,
  DashboardStatePayload,
  ExecutionLimitsSummary,
  PreflightCheckResult,
  TradeExecutionJob,
  TradeRecord,
} from '../types/arbitrage';
import {
  formatNativeAmount,
  formatSignedUsd,
  formatUsdPrice,
} from '../utils/formatters';

type ModalStage =
  | 'calculator'
  | 'fifty_second_warning'
  | 'preflight_checking'
  | 'wallet_approval'
  | 'processing'
  | 'result';

interface TradeExecutionModalProps {
  opportunity: ArbitrageOpportunity | null;
  availableBalance: number;
  slippageBps: number;
  nativeUsdPrice: number;
  limits?: ExecutionLimitsSummary;
  walletProvider: string | null;
  walletAddress: string | null;
  addresses: { solana?: string; evm?: string; bitcoin?: string };
  adminToken: string | null;
  sessionStartedAt: number;
  onClose: () => void;
  onStopTrade: (opportunityId: string, capitalNative: number) => Promise<void>;
  onStateUpdated: (nextState: DashboardStatePayload) => void;
  onRefreshWalletBalances: () => void;
}

function getDexFeeRateClient(dexName: string): number {
  const lower = dexName.toLowerCase();
  if (lower.includes('meteora') || lower.includes('jupiter')) return 0.002;
  if (lower.includes('raydium') || lower.includes('orca') || lower.includes('pancakeswap')) return 0.0025;
  if (lower.includes('thorchain') || lower.includes('maya')) return 0.003;
  return 0.003;
}

export const TradeExecutionModal: React.FC<TradeExecutionModalProps> = ({
  opportunity,
  availableBalance,
  slippageBps,
  nativeUsdPrice,
  limits,
  walletProvider,
  walletAddress,
  addresses,
  adminToken,
  sessionStartedAt,
  onClose,
  onStopTrade,
  onStateUpdated,
  onRefreshWalletBalances,
}) => {
  const [stage, setStage] = useState<ModalStage>('calculator');
  const [capitalInput, setCapitalInput] = useState<string>(
    opportunity ? String(opportunity.minCapitalNative) : ''
  );
  const [now, setNow] = useState(() => Date.now());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preflightResult, setPreflightResult] = useState<PreflightCheckResult | null>(null);
  const [activeJob, setActiveJob] = useState<TradeExecutionJob | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isSigning, setIsSigning] = useState(false);

  // Live 1-second tick for persistent 50-second window countdown
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  // Poll 11-step processing job until completed or failed
  useEffect(() => {
    if (stage !== 'processing' || !activeJob?.jobId) return;
    if (activeJob.status === 'completed' || activeJob.status === 'failed') {
      setStage('result');
      return;
    }

    const poller = setInterval(async () => {
      try {
        const headers: Record<string, string> = {};
        if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
        const res = await fetch(`/api/trades/job/${encodeURIComponent(activeJob.jobId)}`, {
          headers,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          job: TradeExecutionJob;
          state: DashboardStatePayload;
        };
        setActiveJob(data.job);
        onStateUpdated(data.state);
        if (data.job.status === 'completed' || data.job.status === 'failed') {
          onRefreshWalletBalances();
          setStage('result');
        }
      } catch {
        // Keep polling on transient glitch
      }
    }, 350);

    return () => clearInterval(poller);
  }, [stage, activeJob?.jobId, activeJob?.status, adminToken, onStateUpdated, onRefreshWalletBalances]);

  const activeOpportunity = preflightResult?.opportunity || opportunity;

  const liveCalc = useMemo(() => {
    if (!activeOpportunity) return null;
    const rawNum = Number(capitalInput);
    const capNative = Number.isFinite(rawNum) && rawNum > 0 ? rawNum : 0;
    const price = nativeUsdPrice > 0 ? nativeUsdPrice : 1;
    const capitalUsd = capNative * price;
    const grossProfitUsd = capitalUsd * (activeOpportunity.spreadPct / 100);
    const grossProfitNative = grossProfitUsd / price;
    const gasFeeUsd = activeOpportunity.estimatedGasFeeUsd;
    const gasFeeNative = activeOpportunity.estimatedGasFeeNative;
    const feeRate =
      getDexFeeRateClient(activeOpportunity.buyingExchange) +
      getDexFeeRateClient(activeOpportunity.sellingExchange);
    const tradingFeeUsd = capitalUsd * feeRate;
    const tradingFeeNative = tradingFeeUsd / price;

    const minLiq = Math.max(
      1000,
      Math.min(activeOpportunity.buyLiquidityUsd, activeOpportunity.sellLiquidityUsd)
    );
    const liqImpactRatio = Math.min(0.02, capitalUsd / (minLiq * 4));
    const slippageFraction = Math.max(liqImpactRatio, (slippageBps / 10000) * 0.2);
    const slippageUsd = capitalUsd * slippageFraction;
    const slippageNative = slippageUsd / price;

    const estimatedNetProfitUsd = grossProfitUsd - gasFeeUsd - tradingFeeUsd - slippageUsd;
    const estimatedNetProfitNative = estimatedNetProfitUsd / price;

    return {
      capNative,
      capitalUsd,
      grossProfitUsd,
      grossProfitNative,
      gasFeeUsd,
      gasFeeNative,
      tradingFeeUsd,
      tradingFeeNative,
      slippageUsd,
      slippageNative,
      estimatedNetProfitUsd,
      estimatedNetProfitNative,
    };
  }, [activeOpportunity, capitalInput, nativeUsdPrice, slippageBps]);

  if (!activeOpportunity || !liveCalc) return null;

  const elapsedSec = Math.max(0, Math.floor((now - sessionStartedAt) / 1000));
  const remainingSec = Math.max(0, 50 - elapsedSec);
  const windowExpired = elapsedSec > 50;

  const parsedCap = Number(capitalInput);
  const isCapValid =
    Number.isFinite(parsedCap) &&
    parsedCap >= activeOpportunity.minCapitalNative &&
    parsedCap <= availableBalance;

  const runLivePreflight = async () => {
    setErrorMsg(null);
    setStage('preflight_checking');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;

      const res = await fetch('/api/trades/preflight', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          opportunityId: activeOpportunity.id,
          capitalNative: parsedCap,
          addresses,
        }),
      });
      const result = (await res.json()) as PreflightCheckResult & { error?: string };
      if (!res.ok) {
        throw new Error(result.error || 'Preflight validation failed.');
      }

      setPreflightResult(result);
      if (!result.ok) {
        setErrorMsg(result.reason || 'Opportunity failed pre-execution profitability checks.');
        setStage('calculator');
        return;
      }
      setStage('wallet_approval');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to validate live opportunity.');
      setStage('calculator');
    }
  };

  const handleSecondExecuteClick = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!Number.isFinite(parsedCap) || parsedCap <= 0) {
      setErrorMsg(`Enter a valid capital amount in ${activeOpportunity.minCapitalAsset}.`);
      return;
    }
    if (parsedCap < activeOpportunity.minCapitalNative) {
      setErrorMsg(
        `Capital must be at least ${activeOpportunity.minCapitalNative} ${activeOpportunity.minCapitalAsset}.`
      );
      return;
    }
    if (parsedCap > availableBalance) {
      setErrorMsg(
        `Insufficient balance. Available: ${formatNativeAmount(availableBalance, activeOpportunity.minCapitalAsset)}.`
      );
      return;
    }

    if (windowExpired) {
      setStage('fifty_second_warning');
      return;
    }

    await runLivePreflight();
  };

  const handleStopTrade = async () => {
    setIsCancelling(true);
    try {
      await onStopTrade(activeOpportunity.id, parsedCap > 0 ? parsedCap : activeOpportunity.minCapitalNative);
    } finally {
      setIsCancelling(false);
    }
  };

  const handleContinueTrade = async () => {
    await runLivePreflight();
  };

  const handleExplicitApproveAndExecute = async () => {
    if (!walletAddress) {
      setErrorMsg('Wallet address missing.');
      return;
    }
    setErrorMsg(null);
    setIsSigning(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;

      const res = await fetch('/api/trades/execute-job', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          opportunityId: activeOpportunity.id,
          capitalNative: parsedCap,
          walletProvider: walletProvider || 'Connected Wallet',
          walletAddress,
          addresses,
          explicitApprovalConfirmed: true,
        }),
      });
      const data = (await res.json()) as { job?: TradeExecutionJob; error?: string };
      if (!res.ok || !data.job) {
        throw new Error(data.error || 'Failed to launch execution engine.');
      }
      setActiveJob(data.job);
      setStage('processing');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Execution rejected.');
      setStage('calculator');
    } finally {
      setIsSigning(false);
    }
  };

  const completedTrade: TradeRecord | undefined = activeJob?.trade;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B16]/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#1A3358] bg-[#0C1D36] text-[#FFFFFF] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#172F52] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#FFFFFF] truncate">
              {stage === 'processing'
                ? 'PROCESSING TRADE'
                : stage === 'result'
                  ? completedTrade?.status === 'Completed'
                    ? 'TRADE SUCCESSFULLY COMPLETED.'
                    : 'TRADE EXECUTION FAILED'
                  : stage === 'fifty_second_warning'
                    ? '50-Second Price Protection Warning'
                    : stage === 'wallet_approval'
                      ? 'Confirm Wallet Transaction Signature'
                      : `Execute Arbitrage · ${activeOpportunity.tokenSymbol}`}
            </h2>
            <p className="text-xs text-[#AAB6C5] truncate">
              {activeOpportunity.tokenName} ({activeOpportunity.pairLabel}) ·{' '}
              {activeOpportunity.networkLabel}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {stage !== 'processing' && stage !== 'result' && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                  windowExpired
                    ? 'border-[#FF4D5A]/45 bg-[#FF4D5A]/10 text-[#FF4D5A]'
                    : 'border-[#1677FF]/45 bg-[#1677FF]/10 text-[#1677FF]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>{windowExpired ? 'Expired (>50s)' : `${remainingSec}s window`}</span>
              </div>
            )}

            {stage !== 'processing' && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#AAB6C5] hover:bg-[#09182D] hover:text-[#FFFFFF] transition-colors cursor-pointer"
                aria-label="Close execution interface"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* STAGE 1: CAPITAL INPUT & LIVE PROFIT CALCULATOR */}
          {stage === 'calculator' && (
            <form onSubmit={handleSecondExecuteClick} className="space-y-5">
              {/* Selected Opportunity Details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-[#1A3358] bg-[#09182D] p-4 text-xs">
                <div>
                  <div className="text-[#AAB6C5]">Selected Coin</div>
                  <div className="mt-0.5 font-semibold text-[#FFFFFF]">
                    {activeOpportunity.tokenName} ({activeOpportunity.tokenSymbol})
                  </div>
                </div>
                <div>
                  <div className="text-[#AAB6C5]">Blockchain</div>
                  <div className="mt-0.5 font-semibold text-[#1677FF]">
                    {activeOpportunity.networkLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[#AAB6C5]">Buying Exchange</div>
                  <div className="mt-0.5 font-semibold text-[#FFFFFF]">
                    {activeOpportunity.buyingExchange}
                  </div>
                  <div className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                    {formatUsdPrice(activeOpportunity.buyPriceUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-[#AAB6C5]">Selling Exchange</div>
                  <div className="mt-0.5 font-semibold text-[#FFFFFF]">
                    {activeOpportunity.sellingExchange}
                  </div>
                  <div className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                    {formatUsdPrice(activeOpportunity.sellPriceUsd)}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#172F52]">
                  <div className="text-[#AAB6C5]">Spread</div>
                  <div className="mt-0.5 font-mono font-bold text-[#00C781] tabular-nums">
                    +{activeOpportunity.spreadPct.toFixed(2)}%
                  </div>
                </div>
                <div className="pt-2 border-t border-[#172F52]">
                  <div className="text-[#AAB6C5]">Minimum Capital</div>
                  <div className="mt-0.5 font-mono font-medium text-[#FFFFFF] tabular-nums">
                    {formatNativeAmount(
                      activeOpportunity.minCapitalNative,
                      activeOpportunity.minCapitalAsset
                    )}
                  </div>
                </div>
                <div className="pt-2 border-t border-[#172F52] col-span-2">
                  <div className="text-[#AAB6C5]">
                    Available Wallet Balance (On-Chain)
                  </div>
                  <div className="mt-0.5 font-mono font-semibold text-[#FFFFFF] tabular-nums">
                    {formatNativeAmount(availableBalance, activeOpportunity.minCapitalAsset)}{' '}
                    <span className="text-[#AAB6C5] font-normal">
                      ({formatUsdPrice(availableBalance * nativeUsdPrice)})
                    </span>
                  </div>
                </div>
              </div>

              {/* Native Asset Only Capital Input */}
              <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="native-capital-input" className="text-xs font-semibold text-[#FFFFFF]">
                    Trade Capital ({activeOpportunity.minCapitalAsset} Only)
                  </label>
                  <span className="font-mono text-xs font-semibold text-[#1677FF] tabular-nums">
                    USD Equivalent: {formatUsdPrice(liveCalc.capitalUsd)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      id="native-capital-input"
                      type="number"
                      step="any"
                      min={activeOpportunity.minCapitalNative}
                      value={capitalInput}
                      onChange={(e) => setCapitalInput(e.target.value)}
                      placeholder={`Enter ${activeOpportunity.minCapitalAsset} amount`}
                      className="w-full rounded-lg border border-[#1A3358] bg-[#0C1D36] pl-3.5 pr-16 py-2.5 font-mono text-sm text-[#FFFFFF] placeholder:text-[#AAB6C5]/70 focus:border-[#1677FF] focus:outline-none tabular-nums"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#1677FF] select-none">
                      {activeOpportunity.minCapitalAsset}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCapitalInput(String(activeOpportunity.minCapitalNative))}
                    className="rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2.5 text-xs font-medium text-[#FFFFFF] hover:border-[#1677FF] cursor-pointer"
                  >
                    Min
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCapitalInput(String(Number((availableBalance * 0.25).toFixed(6))))
                    }
                    className="rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2.5 text-xs font-medium text-[#FFFFFF] hover:border-[#1677FF] cursor-pointer"
                  >
                    25%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCapitalInput(String(Number((availableBalance * 0.5).toFixed(6))))
                    }
                    className="rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2.5 text-xs font-medium text-[#FFFFFF] hover:border-[#1677FF] cursor-pointer"
                  >
                    50%
                  </button>
                </div>

                {limits && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#AAB6C5]">
                    <span>
                      Plan Limits (
                      {limits.isAdminExempt
                        ? 'Admin Exempt'
                        : limits.planId
                          ? limits.planId.toUpperCase()
                          : 'NO PLAN'}
                      ):{' '}
                      {limits.isAdminExempt
                        ? 'Unlimited daily trades · No min/max cap'
                        : `${limits.dailyTradesUsed}/${limits.dailyAllowance ?? '∞'} daily · Min $${limits.minTradeUsd.toFixed(2)} · Max ${limits.maxTradeUsd ? `$${limits.maxTradeUsd.toLocaleString()}` : 'Unlimited'}`}
                    </span>
                    <span className="font-mono text-[#AAB6C5]">
                      1 {activeOpportunity.minCapitalAsset} = {formatUsdPrice(nativeUsdPrice)}
                    </span>
                  </div>
                )}
              </div>

              {/* Automatic Live Profit Calculator */}
              <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#172F52]">
                  <span className="text-xs font-semibold text-[#FFFFFF]">
                    Estimated Profit Calculator (Live Market Simulation)
                  </span>
                  <span className="text-[11px] font-medium text-[#FF4D5A]">
                    Estimated Only · Not Realized Until Settled
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Capital Used</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatNativeAmount(liveCalc.capNative, activeOpportunity.minCapitalAsset)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">USD Equivalent</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatUsdPrice(liveCalc.capitalUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Buy Price ({activeOpportunity.buyingExchange})</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatUsdPrice(activeOpportunity.buyPriceUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Sell Price ({activeOpportunity.sellingExchange})</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatUsdPrice(activeOpportunity.sellPriceUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Gross Profit</span>
                    <span className="font-mono font-semibold text-[#00C781] tabular-nums">
                      +{formatUsdPrice(liveCalc.grossProfitUsd)} ({formatNativeAmount(liveCalc.grossProfitNative, activeOpportunity.minCapitalAsset)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Gas Fees</span>
                    <span className="font-mono text-[#AAB6C5] tabular-nums">
                      -{formatUsdPrice(liveCalc.gasFeeUsd)} ({formatNativeAmount(liveCalc.gasFeeNative, activeOpportunity.estimatedGasFeeAsset)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Trading Fees</span>
                    <span className="font-mono text-[#AAB6C5] tabular-nums">
                      -{formatUsdPrice(liveCalc.tradingFeeUsd)} ({formatNativeAmount(liveCalc.tradingFeeNative, activeOpportunity.minCapitalAsset)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Est. Slippage ({(slippageBps / 100).toFixed(2)}% max)</span>
                    <span className="font-mono text-[#AAB6C5] tabular-nums">
                      -{formatUsdPrice(liveCalc.slippageUsd)} ({formatNativeAmount(liveCalc.slippageNative, activeOpportunity.minCapitalAsset)})
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#172F52] text-sm font-semibold">
                  <span className="text-[#FFFFFF]">Estimated Net Profit</span>
                  <div className="text-right font-mono tabular-nums">
                    <span
                      className={
                        liveCalc.estimatedNetProfitUsd > 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                      }
                    >
                      {formatSignedUsd(liveCalc.estimatedNetProfitUsd)}
                    </span>
                    <span className="ml-2 text-xs text-[#AAB6C5] font-normal">
                      ({liveCalc.estimatedNetProfitNative >= 0 ? '+' : ''}
                      {formatNativeAmount(
                        liveCalc.estimatedNetProfitNative,
                        activeOpportunity.minCapitalAsset
                      )})
                    </span>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-3.5 py-2.5 text-xs text-[#FFFFFF]">
                  <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleStopTrade}
                  disabled={isCancelling}
                  className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2.5 text-xs font-medium text-[#AAB6C5] hover:border-[#FF4D5A]/60 hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  {isCancelling ? 'Cancelling...' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={!isCapValid}
                  className="rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  CONFIRM &amp; EXECUTE
                </button>
              </div>
            </form>
          )}

          {/* STAGE 2: 50-SECOND WARNING SYSTEM */}
          {stage === 'fifty_second_warning' && (
            <div className="space-y-5 py-2">
              <div className="rounded-xl border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-6 w-6 text-[#FF4D5A] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-xs font-semibold tracking-wider text-[#FF4D5A]">
                      QUOTE WINDOW EXCEEDED ({elapsedSec}s ELAPSED)
                    </div>
                    <p className="text-sm font-medium text-[#FFFFFF] leading-relaxed">
                      Hi Rex, you may lose some money because the opportunity could have changed or
                      expired. Do you still want to continue?
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleStopTrade}
                  disabled={isCancelling}
                  className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-5 py-2.5 text-xs font-semibold text-[#FF4D5A] hover:bg-[#FF4D5A]/20 transition-colors cursor-pointer"
                >
                  {isCancelling ? 'Stopping Trade...' : 'STOP TRADE'}
                </button>
                <button
                  type="button"
                  onClick={handleContinueTrade}
                  className="rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] transition-colors cursor-pointer"
                >
                  CONTINUE TRADE
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: LIVE PREFLIGHT VERIFICATION LOADING */}
          {stage === 'preflight_checking' && (
            <div className="py-12 text-center space-y-3">
              <Loader2 className="h-8 w-8 text-[#1677FF] animate-spin mx-auto" />
              <div className="text-sm font-semibold text-[#FFFFFF]">
                Refreshing Live Prices &amp; Verifying Profitability...
              </div>
              <p className="text-xs text-[#AAB6C5] max-w-md mx-auto">
                Checking latest exchange quotes, spread percentage, wallet balance, network gas
                fees, liquidity depth, slippage, and execution limits.
              </p>
            </div>
          )}

          {/* STAGE 4: EXPLICIT USER WALLET APPROVAL */}
          {stage === 'wallet_approval' && preflightResult && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-[#00C781]/45 bg-[#00C781]/10 p-4 text-xs text-[#FFFFFF]">
                <ShieldCheck className="h-5 w-5 text-[#00C781] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#00C781]">
                    Live Preflight Passed — Explicit Wallet Approval Required
                  </div>
                  <p className="mt-0.5 text-[#AAB6C5]">
                    All market prices, liquidity, gas fees, and balance checks passed. Confirm
                    below to sign and submit this verified arbitrage trade.
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#AAB6C5]">Refreshed DEX Route</span>
                  <span className="font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5">
                    <span>{preflightResult.opportunity.buyingExchange}</span>
                    <ArrowRight className="h-3 w-3 text-[#1677FF]" />
                    <span>{preflightResult.opportunity.sellingExchange}</span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#AAB6C5]">Refreshed Spread</span>
                  <span className="font-mono font-bold text-[#00C781] tabular-nums">
                    +{preflightResult.opportunity.spreadPct.toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#AAB6C5]">Capital Committed</span>
                  <span className="font-mono text-[#FFFFFF] tabular-nums">
                    {formatNativeAmount(
                      preflightResult.breakdown.capitalNative,
                      preflightResult.breakdown.capitalAsset
                    )}{' '}
                    ({formatUsdPrice(preflightResult.breakdown.capitalUsd)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#AAB6C5]">Network + Trading + Slippage Fees</span>
                  <span className="font-mono text-[#AAB6C5] tabular-nums">
                    -
                    {formatUsdPrice(
                      preflightResult.breakdown.gasFeeUsd +
                        preflightResult.breakdown.tradingFeeUsd +
                        preflightResult.breakdown.slippageUsd
                    )}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#172F52] font-semibold">
                  <span className="text-[#FFFFFF]">Expected Net Profit</span>
                  <span className="font-mono text-[#00C781] tabular-nums">
                    {formatSignedUsd(preflightResult.breakdown.estimatedNetProfitUsd)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStage('calculator')}
                  className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2 text-xs font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={isSigning}
                  onClick={handleExplicitApproveAndExecute}
                  className="rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-50 cursor-pointer"
                >
                  {isSigning ? 'Authorizing...' : 'Approve & Sign Execution'}
                </button>
              </div>
            </div>
          )}

          {/* STAGE 5: PROCESSING TRADE (11-STEP PIPELINE) */}
          {stage === 'processing' && activeJob && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#AAB6C5]">
                <span>
                  Executing {activeOpportunity.pairLabel} on {activeOpportunity.networkLabel}
                </span>
                <span className="font-mono font-semibold text-[#1677FF] tabular-nums">
                  Step {activeJob.currentStep} of 11
                </span>
              </div>

              <div className="divide-y divide-[#172F52] rounded-lg border border-[#1A3358] bg-[#09182D]">
                {activeJob.steps.map((step) => {
                  const isDone = step.status === 'completed';
                  const isRunning = step.status === 'in_progress';
                  const isFailed = step.status === 'failed';
                  return (
                    <div
                      key={step.stepNumber}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-5 h-5 flex items-center justify-center shrink-0">
                          {isDone ? (
                            <CheckCircle2 className="h-4 w-4 text-[#00C781]" />
                          ) : isRunning ? (
                            <Loader2 className="h-4 w-4 text-[#1677FF] animate-spin" />
                          ) : isFailed ? (
                            <XCircle className="h-4 w-4 text-[#FF4D5A]" />
                          ) : (
                            <span className="font-mono text-[11px] text-[#AAB6C5]">
                              {step.stepNumber}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`font-medium ${
                              isDone
                                ? 'text-[#FFFFFF]'
                                : isRunning
                                  ? 'text-[#1677FF] font-semibold'
                                  : isFailed
                                    ? 'text-[#FF4D5A]'
                                    : 'text-[#AAB6C5]'
                            }`}
                          >
                            {step.stepNumber}. {step.label}
                          </div>
                          {step.detail && (
                            <div className="text-[11px] font-mono text-[#AAB6C5] truncate">
                              {step.detail}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono shrink-0 text-[#AAB6C5]">
                        {isDone ? 'Confirmed' : isRunning ? 'Active' : isFailed ? 'Failed' : 'Queued'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STAGE 6: TRADE RESULT (SUCCESS OR ACTUAL FAILURE) */}
          {stage === 'result' && activeJob && (
            <div className="space-y-4">
              {completedTrade?.status === 'Completed' ? (
                <div className="rounded-lg border border-[#00C781]/45 bg-[#00C781]/10 p-4 flex items-start gap-3">
                  <Check className="h-5 w-5 text-[#00C781] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-[#00C781]">
                      TRADE SUCCESSFULLY COMPLETED.
                    </div>
                    <p className="text-xs text-[#AAB6C5] mt-0.5">
                      Actual profit has been settled and credited to your connected trading wallet
                      balance and Today&apos;s Profit ledger.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-4 flex items-start gap-3">
                  <XCircle className="h-5 w-5 text-[#FF4D5A] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-[#FF4D5A]">TRADE EXECUTION FAILED</div>
                    <p className="text-xs text-[#FFFFFF] mt-0.5">
                      {activeJob.error || completedTrade?.failureReason || 'Transaction reverted.'}
                    </p>
                  </div>
                </div>
              )}

              {completedTrade && (
                <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Coin Traded</span>
                    <span className="font-semibold text-[#FFFFFF]">
                      {completedTrade.tokenName} ({completedTrade.pairLabel})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Capital Used</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatNativeAmount(
                        completedTrade.capitalUsedNative,
                        completedTrade.capitalAsset
                      )}{' '}
                      ({formatUsdPrice(completedTrade.capitalUsedUsd)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Buying Exchange</span>
                    <span className="font-medium text-[#FFFFFF]">{completedTrade.buyingExchange}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Selling Exchange</span>
                    <span className="font-medium text-[#FFFFFF]">{completedTrade.sellingExchange}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Buying Price</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatUsdPrice(completedTrade.buyPriceUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Selling Price</span>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
                      {formatUsdPrice(completedTrade.sellPriceUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Gross Profit</span>
                    <span className="font-mono font-semibold text-[#00C781] tabular-nums">
                      {formatSignedUsd(completedTrade.grossProfitUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Network Fees</span>
                    <span className="font-mono text-[#AAB6C5] tabular-nums">
                      -{formatUsdPrice(completedTrade.gasFeeUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Trading Fees</span>
                    <span className="font-mono text-[#AAB6C5] tabular-nums">
                      -{formatUsdPrice(completedTrade.tradingFeeUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#AAB6C5]">Actual Net Profit / Loss</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        completedTrade.realizedProfitUsd >= 0
                          ? 'text-[#00C781]'
                          : 'text-[#FF4D5A]'
                      }`}
                    >
                      {formatSignedUsd(completedTrade.realizedProfitUsd)} (
                      {completedTrade.realizedProfitNative >= 0 ? '+' : ''}
                      {formatNativeAmount(
                        completedTrade.realizedProfitNative,
                        completedTrade.capitalAsset
                      )}
                      )
                    </span>
                  </div>
                  <div className="flex justify-between sm:col-span-2 pt-2 border-t border-[#172F52]">
                    <span className="text-[#AAB6C5]">Transaction References</span>
                    <span className="font-mono text-[#AAB6C5] truncate max-w-[300px]">
                      {completedTrade.buyTxRef} · {completedTrade.sellTxRef}
                    </span>
                  </div>
                  <div className="flex justify-between sm:col-span-2">
                    <span className="text-[#AAB6C5]">Final Wallet Balance</span>
                    <span className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                      {formatNativeAmount(
                        completedTrade.finalWalletBalanceNative,
                        completedTrade.capitalAsset
                      )}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
