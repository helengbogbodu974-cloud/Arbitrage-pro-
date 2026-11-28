import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Clock, CreditCard, ShieldAlert } from 'lucide-react';
import {
  ActiveSubscriptionState,
  ExecutionLimitsSummary,
  SubscriptionPlan,
} from '../types/arbitrage';
import { formatDateTime, formatDuration30Days } from '../utils/formatters';
import { IMPORTANT_PAYMENT_NOTICE } from './SubscriptionPaymentModal';

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'FREE PLAN',
    audience: 'Starter $1 activation tier to begin live arbitrage execution',
    priceMonthlyUsd: 1,
    scanIntervalLabel: '5-second real-time DEX refresh',
    maxDailyPaperTrades: '10 executions per day',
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
  {
    id: 'bronze',
    name: 'BRONZE PLAN',
    audience: 'For active cross-DEX traders scaling daily volume',
    priceMonthlyUsd: 10,
    scanIntervalLabel: '5-second real-time DEX refresh',
    maxDailyPaperTrades: '100 executions per day',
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
      'Duration: 30 days',
    ],
  },
  {
    id: 'silver',
    name: 'SILVER PLAN',
    audience: 'For high-volume multi-chain arbitrage desks',
    priceMonthlyUsd: 100,
    scanIntervalLabel: '5-second real-time DEX refresh',
    maxDailyPaperTrades: '1,000 executions per day',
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
      'Duration: 30 days',
    ],
  },
  {
    id: 'diamond',
    name: 'DIAMOND PLAN',
    audience: 'For institutional desks & maximum capital throughput',
    priceMonthlyUsd: 1000,
    scanIntervalLabel: '5-second priority DEX refresh',
    maxDailyPaperTrades: '10,000 executions per day',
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
      'Duration: 30 days',
    ],
  },
];

interface PaymentPlansSectionProps {
  activeSubscription: ActiveSubscriptionState;
  limits?: ExecutionLimitsSummary;
  onStartPurchasePlan: (plan: SubscriptionPlan) => void;
}

export const PaymentPlansSection: React.FC<PaymentPlansSectionProps> = ({
  activeSubscription,
  limits,
  onStartPurchasePlan,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [activeBlockNotice, setActiveBlockNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const isCurrentlyActive =
    activeSubscription.status === 'Active' &&
    typeof activeSubscription.expiresAt === 'number' &&
    activeSubscription.expiresAt > now;

  const remainingMs =
    isCurrentlyActive && activeSubscription.expiresAt
      ? Math.max(0, activeSubscription.expiresAt - now)
      : 0;

  const activePlan = SUBSCRIPTION_PLANS.find((p) => p.id === activeSubscription.planId) || null;

  const handlePlanButtonClick = (plan: SubscriptionPlan) => {
    setActiveBlockNotice(null);
    if (isCurrentlyActive) {
      setActiveBlockNotice(
        'You Already Have an Active Plan. Please wait for your current plan to expire before purchasing or renewing another one.'
      );
      return;
    }
    onStartPurchasePlan(plan);
  };

  const formatPlanActionLabel = (plan: SubscriptionPlan, isCurrentPlan: boolean) => {
    if (isCurrentPlan && isCurrentlyActive) return 'Current Active Plan';
    if (activeSubscription.status === 'Expired') return `Renew with ${plan.name}`;
    return `Select ${plan.name}`;
  };

  return (
    <section id="payment-plans" className="space-y-4">
      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1677FF]/15 text-[#1677FF]">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-wider text-[#AAB6C5]">
              ACTIVE SUBSCRIPTION
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="font-display text-lg font-semibold text-[#FFFFFF]">
                {limits?.isAdminExempt
                  ? 'Administrator Access (Unrestricted)'
                  : activePlan
                    ? activePlan.name
                    : activeSubscription.planName || 'No Active Plan'}
              </span>
              <span aria-hidden="true" className="text-[#AAB6C5]">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  limits?.isAdminExempt
                    ? 'text-[#00C781]'
                    : isCurrentlyActive
                      ? 'text-[#00C781]'
                      : activeSubscription.status === 'Expired'
                        ? 'text-[#FF4D5A]'
                        : 'text-[#AAB6C5]'
                }`}
              >
                {limits?.isAdminExempt
                  ? 'Unrestricted Subscription Access'
                  : isCurrentlyActive
                    ? 'Active (30-Day Plan)'
                    : activeSubscription.status === 'Expired'
                      ? 'Expired — Ready for Renewal'
                      : 'Inactive — Subscribe to Execute Trades'}
              </span>
            </div>

            <div className="mt-1 text-xs text-[#AAB6C5]">
              {limits?.isAdminExempt ? (
                <span>
                  Daily usage: {limits.dailyTradesUsed} trades · Ordinary trade limits do not apply
                </span>
              ) : isCurrentlyActive && activeSubscription.expiresAt ? (
                <span>
                  Daily allowance: {limits?.dailyTradesUsed ?? 0}/{limits?.dailyAllowance ?? '∞'} ·
                  Range: $
                  {(limits?.minTradeUsd ?? 0.01) < 0.01
                    ? (limits?.minTradeUsd ?? 0.001).toFixed(3)
                    : (limits?.minTradeUsd ?? 0.01).toFixed(2)}{' '}
                  – ${(limits?.maxTradeUsd ?? 100).toLocaleString()} · Expires{' '}
                  <span className="font-mono text-[#FFFFFF]">
                    {formatDateTime(activeSubscription.expiresAt)}
                  </span>
                </span>
              ) : (
                <span>
                  Arbitrage scanning is open to all users. Activate Free ($1), Bronze, Silver, or
                  Diamond to execute trades.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          {isCurrentlyActive ? (
            <div className="inline-flex flex-col sm:items-end">
              <div className="inline-flex items-center gap-1.5 font-mono text-lg font-bold text-[#00C781] tabular-nums">
                <Clock className="h-4 w-4" />
                <span>{formatDuration30Days(remainingMs)}</span>
              </div>
              <div className="text-[11px] text-[#AAB6C5]">30-Day Countdown Remaining</div>
            </div>
          ) : (
            <div>
              <div className="font-mono text-xl font-bold text-[#FFFFFF] tabular-nums">
                {limits?.isAdminExempt
                  ? 'UNLIMITED'
                  : activePlan
                    ? `$${activePlan.priceMonthlyUsd.toLocaleString()}/mo`
                    : 'No Plan'}
              </div>
              <div className="text-[11px] text-[#AAB6C5]">
                {limits?.isAdminExempt ? 'Administrator Privilege' : 'Solana SOL / SOL USDT'}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-5">
        <div className="pb-4 border-b border-[#172F52] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#FFFFFF]">CHOOSE YOUR PLAN</h2>
            <p className="text-xs text-[#AAB6C5]">
              All subscription plans accept SOL or SOL USDT on the Solana network and activate for 30
              days upon on-chain verification
            </p>
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#1677FF] whitespace-nowrap">
            SOL &amp; SOL USDT · Solana Network
          </span>
        </div>

        {activeBlockNotice && (
          <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-3.5 flex items-start gap-2.5 text-xs text-[#FF4D5A]">
            <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
            <span className="font-medium">{activeBlockNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isActivePlan = isCurrentlyActive && plan.id === activeSubscription.planId;
            const minTradeLabel =
              plan.limits.minTradeUsd < 0.01
                ? plan.limits.minTradeUsd.toFixed(3)
                : plan.limits.minTradeUsd.toFixed(2);
            return (
              <div
                key={plan.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActivePlan
                    ? 'border-[#1677FF] bg-[#1677FF]/10'
                    : 'border-[#1A3358] bg-[#09182D] hover:border-[#1677FF]/80'
                }`}
              >
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                      {plan.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#AAB6C5]">{plan.audience}</p>
                  </div>

                  <div className="font-mono text-2xl font-bold text-[#FFFFFF] tabular-nums">
                    ${plan.priceMonthlyUsd.toLocaleString()}
                    <span className="text-xs font-normal text-[#AAB6C5]">
                      {plan.id === 'free' ? ' to activate' : '/month'}
                    </span>
                  </div>

                  <div className="space-y-1 border-t border-[#172F52] pt-3 text-xs text-[#FFFFFF]">
                    <div>
                      <span className="text-[#AAB6C5]">Daily Limit:</span> {plan.maxDailyPaperTrades}
                    </div>
                    <div>
                      <span className="text-[#AAB6C5]">Min Trade:</span> ${minTradeLabel} equivalent
                    </div>
                    <div>
                      <span className="text-[#AAB6C5]">Max Trade:</span> $
                      {(plan.limits.maxTradeUsd ?? 0).toLocaleString()} equivalent
                    </div>
                    <div>
                      <span className="text-[#AAB6C5]">Duration:</span> {plan.limits.durationDays}{' '}
                      days
                    </div>
                  </div>

                  <ul className="space-y-1.5 pt-1">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-[#AAB6C5]">
                        <Check className="h-3.5 w-3.5 text-[#00C781] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handlePlanButtonClick(plan)}
                  className={`w-full rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isActivePlan
                      ? 'border border-[#00C781]/50 bg-[#00C781]/15 text-[#00C781]'
                      : 'bg-[#1677FF] text-[#FFFFFF] hover:bg-[#3388FF]'
                  }`}
                >
                  {formatPlanActionLabel(plan, isActivePlan)}
                </button>
              </div>
            );
          })}
        </div>

        <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-4 flex items-start gap-3 text-xs text-[#FFFFFF] leading-relaxed">
          <ShieldAlert className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
          <span>{IMPORTANT_PAYMENT_NOTICE}</span>
        </div>
      </div>
    </section>
  );
};
