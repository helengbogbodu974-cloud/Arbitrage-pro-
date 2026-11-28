import React, { useEffect, useState } from 'react';
import { Clock, History, RotateCcw } from 'lucide-react';
import { ProfitPeriodSummary } from '../types/arbitrage';
import {
  formatCountdown,
  formatDateTime,
  formatNativeAmount,
  formatSignedUsd,
} from '../utils/formatters';

interface TodaysProfitSectionProps {
  currentPeriod: ProfitPeriodSummary;
  periodHistory: ProfitPeriodSummary[];
  onArchivePeriod: () => Promise<void>;
  isPlatformScope?: boolean;
}

export const TodaysProfitSection: React.FC<TodaysProfitSectionProps> = ({
  currentPeriod,
  periodHistory,
  onArchivePeriod,
  isPlatformScope = false,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [showHistory, setShowHistory] = useState(false);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const msRemaining = Math.max(0, currentPeriod.endsAt - now);
  const elapsedPct = Math.min(
    100,
    Math.max(
      0,
      ((now - currentPeriod.startedAt) /
        Math.max(1, currentPeriod.endsAt - currentPeriod.startedAt)) *
        100
    )
  );

  const nonZeroNatives = (
    Object.entries(currentPeriod.nativeProfits) as Array<
      [keyof ProfitPeriodSummary['nativeProfits'], number]
    >
  ).filter(([, amt]) => Math.abs(amt) > 0);

  const pnlPositive = currentPeriod.realizedProfitUsd >= 0;

  const handleManualArchive = async () => {
    setArchiving(true);
    try {
      await onArchivePeriod();
    } finally {
      setArchiving(false);
    }
  };

  return (
    <section
      id="todays-profit"
      className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#172F52]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-sm font-semibold tracking-wider text-[#FFFFFF] uppercase">
              {isPlatformScope ? "PLATFORM TODAY'S PROFIT" : "TODAY'S PROFIT"}
            </h2>
            <span className="text-xs text-[#AAB6C5]">·</span>
            <span className="text-xs text-[#AAB6C5]">
              {isPlatformScope
                ? 'Platform-Wide Completed Trade PnL (10-Hour Reporting Period)'
                : 'Actual Completed Trade PnL (10-Hour Reporting Period)'}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-4">
            <span
              className={`font-mono text-3xl sm:text-4xl font-bold tabular-nums ${
                currentPeriod.realizedProfitUsd === 0
                  ? 'text-[#FFFFFF]'
                  : pnlPositive
                    ? 'text-[#00C781]'
                    : 'text-[#FF4D5A]'
              }`}
            >
              {formatSignedUsd(currentPeriod.realizedProfitUsd)}
            </span>
            <span className="text-xs text-[#AAB6C5] tabular-nums">
              {currentPeriod.tradesCount} completed{' '}
              {currentPeriod.tradesCount === 1 ? 'trade' : 'trades'}
              {currentPeriod.tradesCount > 0
                ? ` · ${currentPeriod.winningTrades} profitable`
                : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2.5 min-w-[190px]">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#AAB6C5]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#1677FF]" />
                <span>Period Countdown</span>
              </span>
              <span className="font-mono text-[10px] text-[#AAB6C5]">10H Window</span>
            </div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#FFFFFF] tabular-nums">
              {formatCountdown(msRemaining)}
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#142A4A] overflow-hidden">
              <div
                className="h-full bg-[#1677FF] transition-all duration-500"
                style={{ width: `${elapsedPct.toFixed(1)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#09182D] px-3.5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:border-[#1677FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <History className="h-4 w-4 text-[#1677FF]" />
            <span>Past Periods ({periodHistory.length})</span>
          </button>

          <button
            type="button"
            disabled={archiving || currentPeriod.tradesCount === 0}
            onClick={handleManualArchive}
            title="Archive current 10-hour period and start a new reporting window"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1677FF] px-3.5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Close Period</span>
          </button>
        </div>
      </div>

      {/* Native Asset Breakdown */}
      <div className="pt-4">
        <div className="text-xs font-medium text-[#AAB6C5] mb-2.5">
          Native Asset Cumulative Profit
        </div>
        {nonZeroNatives.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {(['SOL', 'BTC', 'ETH', 'BNB', 'POL', 'USDT', 'USDC'] as const).map((sym) => (
              <div
                key={sym}
                className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-2 flex items-center justify-between"
              >
                <span className="font-mono text-xs text-[#AAB6C5]">{sym}</span>
                <span className="font-mono text-xs text-[#FFFFFF] tabular-nums">0</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {(['SOL', 'BTC', 'ETH', 'BNB', 'POL', 'USDT', 'USDC'] as const).map((sym) => {
              const val = currentPeriod.nativeProfits[sym] || 0;
              return (
                <div
                  key={sym}
                  className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-2 flex items-center justify-between gap-2"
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
        )}
      </div>

      {/* Archived 10-Hour Reporting Periods */}
      {showHistory && (
        <div className="mt-5 pt-4 border-t border-[#172F52]">
          <div className="text-xs font-semibold text-[#FFFFFF] mb-3">
            Archived 10-Hour Reporting Periods
          </div>
          {periodHistory.length === 0 ? (
            <div className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-4 text-xs text-[#AAB6C5]">
              No completed 10-hour reporting periods archived yet. Historical snapshots are saved
              automatically when the 10-hour timer resets.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                    <th className="py-2 pr-4 font-medium">Window Start</th>
                    <th className="py-2 pr-4 font-medium">Window Closed</th>
                    <th className="py-2 pr-4 font-medium text-right">Trades</th>
                    <th className="py-2 font-medium text-right">Realized USD PnL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172F52]">
                  {periodHistory.map((p) => (
                    <tr key={p.id} className="hover:bg-[#09182D]">
                      <td className="py-2.5 pr-4 font-mono text-[#FFFFFF] tabular-nums">
                        {formatDateTime(p.startedAt)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#AAB6C5] tabular-nums">
                        {formatDateTime(p.closedAt || p.endsAt)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-right text-[#FFFFFF] tabular-nums">
                        {p.tradesCount}
                      </td>
                      <td
                        className={`py-2.5 font-mono text-right font-semibold tabular-nums ${
                          p.realizedProfitUsd >= 0 ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                        }`}
                      >
                        {formatSignedUsd(p.realizedProfitUsd)}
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
