import React, { useMemo, useState } from 'react';
import { ArrowRight, Receipt, RotateCcw } from 'lucide-react';
import { TradeRecord, TradeStatus } from '../types/arbitrage';
import {
  formatDateTime,
  formatNativeAmount,
  formatSignedUsd,
  formatUsdPrice,
} from '../utils/formatters';

interface TradeHistorySectionProps {
  trades: TradeRecord[];
}

type DateFilterOption = 'all' | 'today' | '7d' | 'custom';

export const TradeHistorySection: React.FC<TradeHistorySectionProps> = ({ trades }) => {
  const [coinFilter, setCoinFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TradeStatus>('ALL');
  const [dateFilter, setDateFilter] = useState<DateFilterOption>('all');
  const [customDate, setCustomDate] = useState<string>('');

  const availableCoins = useMemo(() => {
    const set = new Set<string>();
    for (const t of trades) {
      set.add(t.tokenSymbol);
    }
    return Array.from(set).sort();
  }, [trades]);

  const filteredTrades = useMemo(() => {
    const now = Date.now();
    return trades.filter((t) => {
      if (coinFilter !== 'ALL' && t.tokenSymbol !== coinFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;

      if (dateFilter === 'today') {
        if (now - t.executedAt > 24 * 60 * 60 * 1000) return false;
      } else if (dateFilter === '7d') {
        if (now - t.executedAt > 7 * 24 * 60 * 60 * 1000) return false;
      } else if (dateFilter === 'custom' && customDate) {
        const tradeDateStr = new Date(t.executedAt).toISOString().slice(0, 10);
        if (tradeDateStr !== customDate) return false;
      }
      return true;
    });
  }, [trades, coinFilter, statusFilter, dateFilter, customDate]);

  const hasActiveFilters =
    coinFilter !== 'ALL' || statusFilter !== 'ALL' || dateFilter !== 'all';

  const resetFilters = () => {
    setCoinFilter('ALL');
    setStatusFilter('ALL');
    setDateFilter('all');
    setCustomDate('');
  };

  return (
    <section
      id="trade-history"
      className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[#172F52]">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#FFFFFF]">Trade History</h2>
          <p className="text-xs text-[#AAB6C5]">
            Completed, failed, and cancelled arbitrage executions with live fill prices and fees
          </p>
        </div>

        {/* Filters: Coin, Date, Status */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter trade history by coin"
            value={coinFilter}
            onChange={(e) => setCoinFilter(e.target.value)}
            className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Coins</option>
            {availableCoins.map((coin) => (
              <option key={coin} value={coin}>
                {coin}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter trade history by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateFilterOption)}
            className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none cursor-pointer"
          >
            <option value="all">All Dates</option>
            <option value="today">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="custom">Specific Date</option>
          </select>

          {dateFilter === 'custom' && (
            <input
              type="date"
              aria-label="Select custom trade date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="rounded-lg border border-[#1A3358] bg-[#09182D] px-2.5 py-1.5 text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none"
            />
          )}

          <select
            aria-label="Filter trade history by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TradeStatus)}
            className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-1.5 text-xs text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1A3358] bg-[#09182D] px-2.5 py-1.5 text-xs text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}

          <span className="font-mono text-xs text-[#AAB6C5] tabular-nums ml-1">
            {filteredTrades.length}/{trades.length}
          </span>
        </div>
      </div>

      {filteredTrades.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-[#1A3358] bg-[#09182D] text-[#1677FF]">
            <Receipt className="h-5 w-5" />
          </div>
          <div className="text-sm font-medium text-[#FFFFFF]">
            {trades.length === 0 ? 'No Trades Executed Yet' : 'No Trades Match Active Filters'}
          </div>
          <p className="text-xs text-[#AAB6C5] max-w-md mx-auto">
            {trades.length === 0
              ? 'Connect your wallet and execute an arbitrage opportunity to view detailed settlement records here.'
              : 'Adjust the coin, date, or status filter to inspect other executed trades.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Date</th>
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Coin / Network</th>
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Buy → Sell Exchange</th>
                <th className="py-2.5 pr-4 font-medium text-right whitespace-nowrap">Capital</th>
                <th className="py-2.5 pr-4 font-medium text-right whitespace-nowrap">Buy Price</th>
                <th className="py-2.5 pr-4 font-medium text-right whitespace-nowrap">Sell Price</th>
                <th className="py-2.5 pr-4 font-medium text-right whitespace-nowrap">Gas Fees</th>
                <th className="py-2.5 pr-4 font-medium text-right whitespace-nowrap">Trading Fees</th>
                <th className="py-2.5 pr-4 font-medium text-right whitespace-nowrap">Net PnL</th>
                <th className="py-2.5 font-medium text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172F52]">
              {filteredTrades.map((trade) => {
                const positive = trade.realizedProfitUsd >= 0;
                const statusColor =
                  trade.status === 'Completed' ? 'text-[#00C781]' : 'text-[#FF4D5A]';

                return (
                  <tr key={trade.id} className="hover:bg-[#09182D] transition-colors">
                    <td className="py-3 pr-4 font-mono text-[#AAB6C5] tabular-nums whitespace-nowrap">
                      {formatDateTime(trade.executedAt)}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="font-semibold text-[#FFFFFF]">{trade.pairLabel}</div>
                      <div className="text-[11px] font-medium text-[#1677FF]">
                        {trade.networkLabel}
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-[#FFFFFF]">
                        <span>{trade.buyingExchange}</span>
                        <ArrowRight className="h-3 w-3 text-[#1677FF]" />
                        <span>{trade.sellingExchange}</span>
                      </div>
                      <div className="font-mono text-[10px] text-[#AAB6C5] truncate max-w-[200px]">
                        {trade.txReference}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#FFFFFF] tabular-nums whitespace-nowrap">
                      <div>{formatNativeAmount(trade.capitalUsedNative, trade.capitalAsset)}</div>
                      <div className="text-[11px] text-[#AAB6C5]">
                        {formatUsdPrice(trade.capitalUsedUsd)}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#FFFFFF] tabular-nums whitespace-nowrap">
                      {formatUsdPrice(trade.buyPriceUsd)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#FFFFFF] tabular-nums whitespace-nowrap">
                      {formatUsdPrice(trade.sellPriceUsd)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#AAB6C5] tabular-nums whitespace-nowrap">
                      {formatUsdPrice(trade.gasFeeUsd)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-[#AAB6C5] tabular-nums whitespace-nowrap">
                      {formatUsdPrice(trade.tradingFeeUsd)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {trade.status === 'Completed' ? (
                        <>
                          <div
                            className={`font-semibold ${
                              positive ? 'text-[#00C781]' : 'text-[#FF4D5A]'
                            }`}
                          >
                            {formatSignedUsd(trade.realizedProfitUsd)}
                          </div>
                          <div className="text-[11px] text-[#AAB6C5]">
                            {trade.realizedProfitNative >= 0 ? '+' : ''}
                            {formatNativeAmount(trade.realizedProfitNative, trade.capitalAsset)}
                          </div>
                        </>
                      ) : (
                        <span className="text-[#AAB6C5]">—</span>
                      )}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className={`font-semibold ${statusColor}`}>{trade.status}</div>
                      {trade.failureReason && (
                        <div
                          title={trade.failureReason}
                          className="text-[10px] text-[#AAB6C5] truncate max-w-[160px] ml-auto"
                        >
                          {trade.failureReason}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
