import React from 'react';
import { ArrowRight, ExternalLink, Lock, Play } from 'lucide-react';
import { ArbitrageOpportunity } from '../types/arbitrage';
import {
  formatLiquidity,
  formatNativeAmount,
  formatUsdPrice,
} from '../utils/formatters';

interface OpportunityCardProps {
  opportunity: ArbitrageOpportunity;
  canExecute: boolean;
  disabledReason: string | null;
  availableBalance: number;
  onExecuteClick: (opp: ArbitrageOpportunity) => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  canExecute,
  disabledReason,
  availableBalance,
  onExecuteClick,
}) => {
  const netPositive = opportunity.estimatedNetProfitUsd > 0;

  return (
    <article className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 flex flex-col justify-between gap-4 hover:border-[#1677FF]/80 transition-colors">
      {/* Top Row: Coin Name + Network + Spread */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-[#FFFFFF] truncate">
            {opportunity.tokenName}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#AAB6C5]">
            <span className="font-mono font-medium text-[#FFFFFF]">{opportunity.pairLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#1677FF] font-semibold">{opportunity.networkLabel}</span>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono text-lg font-bold text-[#00C781] tabular-nums">
            +{opportunity.spreadPct.toFixed(2)}%
          </div>
          <div className="text-[11px] text-[#AAB6C5]">Live Spread</div>
        </div>
      </div>

      {/* Buying Exchange -> Selling Exchange + Live Prices */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-[#1A3358] bg-[#09182D] p-3">
        <div className="min-w-0">
          <div className="text-[11px] text-[#AAB6C5]">Buy Exchange</div>
          <div className="text-xs font-semibold text-[#FFFFFF] truncate flex items-center gap-1">
            <span className="truncate">{opportunity.buyingExchange}</span>
            {opportunity.buyPairUrl && (
              <a
                href={opportunity.buyPairUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#AAB6C5] hover:text-[#1677FF] shrink-0"
                title="Inspect live buy pool"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <div className="mt-1 font-mono text-xs font-semibold text-[#FFFFFF] tabular-nums">
            {formatUsdPrice(opportunity.buyPriceUsd)}
          </div>
        </div>

        <div className="flex items-center justify-center px-1 text-[#1677FF]">
          <ArrowRight className="h-4 w-4" />
        </div>

        <div className="min-w-0 text-right">
          <div className="text-[11px] text-[#AAB6C5]">Sell Exchange</div>
          <div className="text-xs font-semibold text-[#FFFFFF] truncate flex items-center justify-end gap-1">
            {opportunity.sellPairUrl && (
              <a
                href={opportunity.sellPairUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#AAB6C5] hover:text-[#1677FF] shrink-0"
                title="Inspect live sell pool"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <span className="truncate">{opportunity.sellingExchange}</span>
          </div>
          <div className="mt-1 font-mono text-xs font-semibold text-[#00C781] tabular-nums">
            {formatUsdPrice(opportunity.sellPriceUsd)}
          </div>
        </div>
      </div>

      {/* Capital, Gas, Trading Fees & Estimated Net Profit */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs border-t border-[#172F52] pt-3">
        <div>
          <div className="text-[#AAB6C5]">Minimum Capital</div>
          <div className="mt-0.5 font-mono font-semibold text-[#FFFFFF] tabular-nums">
            {formatNativeAmount(opportunity.minCapitalNative, opportunity.minCapitalAsset)}
          </div>
          <div className="font-mono text-[11px] text-[#AAB6C5] tabular-nums">
            {formatUsdPrice(opportunity.minCapitalUsd)}
          </div>
        </div>

        <div className="text-right">
          <div className="text-[#AAB6C5]">Estimated Net Profit</div>
          <div
            className={`mt-0.5 font-mono font-bold tabular-nums ${
              netPositive ? 'text-[#00C781]' : 'text-[#FF4D5A]'
            }`}
          >
            {opportunity.estimatedNetProfitUsd >= 0 ? '+' : ''}
            {formatUsdPrice(opportunity.estimatedNetProfitUsd)}
          </div>
          <div className="font-mono text-[11px] text-[#AAB6C5] tabular-nums">
            {opportunity.estimatedNetProfitNative >= 0 ? '+' : ''}
            {formatNativeAmount(
              opportunity.estimatedNetProfitNative,
              opportunity.minCapitalAsset
            )}
          </div>
        </div>

        <div>
          <div className="text-[#AAB6C5]">Est. Gas Fee</div>
          <div className="mt-0.5 font-mono text-[#FFFFFF] tabular-nums">
            {formatUsdPrice(opportunity.estimatedGasFeeUsd)}
          </div>
          <div className="font-mono text-[10px] text-[#AAB6C5] tabular-nums">
            {formatNativeAmount(
              opportunity.estimatedGasFeeNative,
              opportunity.estimatedGasFeeAsset
            )}
          </div>
        </div>

        <div className="text-right">
          <div className="text-[#AAB6C5]">Est. Trading Fees</div>
          <div className="mt-0.5 font-mono text-[#FFFFFF] tabular-nums">
            {formatUsdPrice(opportunity.estimatedTradingFeeUsd)}
          </div>
          <div className="font-mono text-[10px] text-[#AAB6C5] tabular-nums">
            {formatNativeAmount(
              opportunity.estimatedTradingFeeNative,
              opportunity.minCapitalAsset
            )}
          </div>
        </div>
      </div>

      {/* Footer: Liquidity & Execute Action */}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#172F52]">
        <div className="text-[11px] text-[#AAB6C5] font-mono tabular-nums truncate">
          Liq {formatLiquidity(opportunity.buyLiquidityUsd)} /{' '}
          {formatLiquidity(opportunity.sellLiquidityUsd)}
        </div>

        <button
          type="button"
          disabled={!canExecute}
          onClick={() => onExecuteClick(opportunity)}
          title={
            canExecute
              ? `Available: ${formatNativeAmount(availableBalance, opportunity.minCapitalAsset)}`
              : disabledReason || 'Insufficient funds'
          }
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            canExecute
              ? 'bg-[#1677FF] text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer'
              : 'bg-[#09182D] text-[#AAB6C5] border border-[#1A3358] cursor-not-allowed'
          }`}
        >
          {canExecute ? (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Execute</span>
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5 text-[#FF4D5A]" />
              <span>{disabledReason || 'Locked'}</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
};
