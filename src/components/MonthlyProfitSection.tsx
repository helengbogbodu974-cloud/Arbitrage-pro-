import React, { useState } from 'react';
import { Calendar, History } from 'lucide-react';
import { MonthlyProfitSummary } from '../types/arbitrage';
import { formatNativeAmount, formatSignedUsd } from '../utils/formatters';

interface MonthlyProfitSectionProps {
  monthlyProfit: MonthlyProfitSummary;
  isPlatformScope?: boolean;
}

const NATIVE_ASSETS = ['SOL', 'BTC', 'ETH', 'BNB', 'POL', 'USDT', 'USDC'] as const;

export const MonthlyProfitSection: React.FC<MonthlyProfitSectionProps> = ({
  monthlyProfit,
  isPlatformScope = false,
}) => {
  const [showHistory, setShowHistory] = useState(false);
  const { currentMonth, monthlyHistory } = monthlyProfit;
  const pnlPositive = currentMonth.realizedProfitUsd >= 0;

  return (
    <section
      id="monthly-profit"
      className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#172F52]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Calendar className="h-4 w-4 text-[#1677FF] shrink-0" />
            <h2 className="font-display text-sm font-semibold tracking-wider text-[#FFFFFF] uppercase">
              {isPlatformScope ? 'PLATFORM MONTHLY PROFIT' : 'MONTHLY PROFIT'}
            </h2>
            <span className="text-xs text-[#AAB6C5]">·</span>
            <span className="text-xs text-[#AAB6C5]">
              {currentMonth.monthLabel} (Calendar Month Cycle)
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-baseline gap-4">
            <span
              className={`font-mono text-3xl sm:text-4xl font-bold tabular-nums ${
                currentMonth.realizedProfitUsd === 0
                  ? 'text-[#FFFFFF]'
                  : pnlPositive
                    ? 'text-[#00C781]'
                    : 'text-[#FF4D5A]'
              }`}
            >
              {formatSignedUsd(currentMonth.realizedProfitUsd)}
            </span>
            <span className="text-xs text-[#AAB6C5] tabular-nums">
              {currentMonth.completedTrades} completed{' '}
              {currentMonth.completedTrades === 1 ? 'trade' : 'trades'} this month
              {currentMonth.completedTrades > 0
                ? ` · ${currentMonth.winningTrades} profitable`
                : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2.5">
            <div className="text-[11px] text-[#AAB6C5]">Monthly Period</div>
            <div className="mt-1 font-mono text-sm font-semibold text-[#FFFFFF]">
              {currentMonth.monthLabel}
            </div>
            <div className="mt-0.5 text-[11px] text-[#1677FF] font-medium">
              Auto-resets on the 1st of every month
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:border-[#1677FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <History className="h-4 w-4 text-[#1677FF]" />
            <span>Monthly History ({monthlyHistory.length})</span>
          </button>
        </div>
      </div>

      <div>
        <div className="text-xs font-medium text-[#AAB6C5] mb-2.5">
          {currentMonth.monthLabel} Native Crypto Profit
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {NATIVE_ASSETS.map((sym) => {
            const val = currentMonth.nativeProfits[sym] || 0;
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

      {showHistory && (
        <div className="pt-4 border-t border-[#172F52]">
          <div className="text-xs font-semibold text-[#FFFFFF] mb-3">
            Previous Calendar Months
          </div>
          {monthlyHistory.length === 0 ? (
            <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-4 text-xs text-[#AAB6C5]">
              No prior calendar months recorded yet. When a new calendar month begins on the 1st,
              previous month totals are preserved here automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                    <th className="py-2 pr-4 font-medium">Calendar Month</th>
                    <th className="py-2 pr-4 font-medium text-right">Completed Trades</th>
                    <th className="py-2 pr-4 font-medium text-right">Profitable</th>
                    <th className="py-2 font-medium text-right">Monthly USD PnL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172F52]">
                  {monthlyHistory.map((m) => (
                    <tr key={m.monthKey} className="hover:bg-[#09182D]">
                      <td className="py-2.5 pr-4 font-medium text-[#FFFFFF]">{m.monthLabel}</td>
                      <td className="py-2.5 pr-4 font-mono text-right text-[#FFFFFF] tabular-nums">
                        {m.completedTrades}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-right text-[#00C781] tabular-nums">
                        {m.winningTrades}
                      </td>
                      <td
                        className={`py-2.5 font-mono text-right font-semibold tabular-nums ${
                          m.realizedProfitUsd >= 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                        }`}
                      >
                        {formatSignedUsd(m.realizedProfitUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
