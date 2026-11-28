import React from 'react';
import { CheckCircle2, TrendingUp } from 'lucide-react';
import { TotalProfitSummary } from '../types/arbitrage';
import { formatDateTime, formatNativeAmount, formatSignedUsd } from '../utils/formatters';

interface TotalProfitSectionProps {
  totalProfit: TotalProfitSummary;
  isPlatformScope?: boolean;
}

const NATIVE_ASSETS = ['SOL', 'BTC', 'ETH', 'BNB', 'POL', 'USDT', 'USDC'] as const;

export const TotalProfitSection: React.FC<TotalProfitSectionProps> = ({
  totalProfit,
  isPlatformScope = false,
}) => {
  const pnlPositive = totalProfit.totalProfitUsd >= 0;
  const winRate =
    totalProfit.completedTrades > 0
      ? ((totalProfit.winningTrades / totalProfit.completedTrades) * 100).toFixed(1)
      : '0.0';

  return (
    <section
      id="total-profit"
      className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#172F52]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <TrendingUp className="h-4 w-4 text-[#00C781] shrink-0" />
            <h2 className="font-display text-sm font-semibold tracking-wider text-[#FFFFFF] uppercase">
              {isPlatformScope ? 'PLATFORM TOTAL PROFIT' : 'TOTAL PROFIT'}
            </h2>
            <span className="text-xs text-[#AAB6C5]">·</span>
            <span className="text-xs text-[#AAB6C5]">
              {isPlatformScope
                ? 'Cumulative Completed Trade Profit Across All Platform Users'
                : 'Cumulative Profit Since Starting ARBITRAGE PRO'}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-baseline gap-4">
            <span
              className={`font-mono text-3xl sm:text-4xl font-bold tabular-nums ${
                totalProfit.totalProfitUsd === 0
                  ? 'text-[#FFFFFF]'
                  : pnlPositive
                    ? 'text-[#00C781]'
                    : 'text-[#FF4D5A]'
              }`}
            >
              {formatSignedUsd(totalProfit.totalProfitUsd)}
            </span>
            <span className="text-xs text-[#AAB6C5] tabular-nums">
              {totalProfit.completedTrades} completed{' '}
              {totalProfit.completedTrades === 1 ? 'trade' : 'trades'}
              {totalProfit.completedTrades > 0
                ? ` · ${totalProfit.winningTrades} profitable (${winRate}% win rate)`
                : ''}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
          <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5">
            <div className="text-[11px] text-[#AAB6C5]">Completed Trades</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#FFFFFF] tabular-nums">
              {totalProfit.completedTrades}
            </div>
          </div>
          <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5">
            <div className="text-[11px] text-[#AAB6C5]">Profitable Trades</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#00C781] tabular-nums">
              {totalProfit.winningTrades}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5">
            <div className="text-[11px] text-[#AAB6C5]">Tracking Since</div>
            <div className="mt-1 font-mono text-xs font-medium text-[#FFFFFF] tabular-nums">
              {totalProfit.startedAt ? formatDateTime(totalProfit.startedAt) : 'Active Session'}
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-[#AAB6C5]">
            Cumulative Native Crypto Profit Breakdown
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#AAB6C5]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#00C781]" />
            <span>Verified Completed Trades Only</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {NATIVE_ASSETS.map((sym) => {
            const val = totalProfit.nativeProfits[sym] || 0;
            return (
              <div
                key={sym}
                className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <span className="font-mono text-xs text-[#AAB6C5]">{sym}</span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums truncate ${
                    val > 0 ? 'text-[#00C781]' : val < 0 ? 'text-[#FF4D5A]' : 'text-[#FFFFFF]'
                  }`}
                >
                  {val === 0
                    ? '0'
                    : `${val > 0 ? '+' : ''}${formatNativeAmount(val, sym).replace(` ${sym}`, '')}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
