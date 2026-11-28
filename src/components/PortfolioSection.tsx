import React, { useMemo, useState } from 'react';
import { Filter, LineChart, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import {
  ConnectedWalletState,
  MonthlyProfitSummary,
  TotalProfitSummary,
  TradeRecord,
} from '../types/arbitrage';
import { formatNativeAmount, formatSignedUsd } from '../utils/formatters';

interface PortfolioSectionProps {
  totalProfit: TotalProfitSummary;
  monthlyProfit?: MonthlyProfitSummary;
  trades: TradeRecord[];
  wallet?: ConnectedWalletState;
  isPlatformScope?: boolean;
}

type PortfolioTimeframe = '1Y' | '6M' | '3M' | '1M' | '24h';

const TIMEFRAMES: Array<{ id: PortfolioTimeframe; label: string; windowMs: number }> = [
  { id: '1Y', label: '1Y', windowMs: 365 * 24 * 60 * 60 * 1000 },
  { id: '6M', label: '6M', windowMs: 180 * 24 * 60 * 60 * 1000 },
  { id: '3M', label: '3M', windowMs: 90 * 24 * 60 * 60 * 1000 },
  { id: '1M', label: '1M', windowMs: 30 * 24 * 60 * 60 * 1000 },
  { id: '24h', label: '24h', windowMs: 24 * 60 * 60 * 1000 },
];

const NATIVE_ASSETS = ['SOL', 'BTC', 'ETH', 'BNB', 'POL', 'USDT', 'USDC'] as const;
type AssetSym = (typeof NATIVE_ASSETS)[number];

interface EquityPoint {
  timestamp: number;
  valueUsd: number;
  deltaUsd: number;
  label: string;
  tradeAsset?: string;
}

function formatAxisUsd(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  if (abs >= 10) return `${sign}$${abs.toFixed(0)}`;
  return `${sign}$${abs.toFixed(2)}`;
}

function formatTooltipDate(ts: number, timeframe: PortfolioTimeframe): string {
  const d = new Date(ts);
  if (timeframe === '24h') {
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatXAxisTick(ts: number, timeframe: PortfolioTimeframe): string {
  const d = new Date(ts);
  if (timeframe === '24h') {
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  if (timeframe === '1M') {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export const PortfolioSection: React.FC<PortfolioSectionProps> = ({
  totalProfit,
  monthlyProfit,
  trades,
  wallet,
  isPlatformScope = false,
}) => {
  const [timeframe, setTimeframe] = useState<PortfolioTimeframe>('1M');
  const [assetFilter, setAssetFilter] = useState<'ALL' | AssetSym>('ALL');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const settledTrades = useMemo(() => {
    return [...trades]
      .filter((t) => t.status === 'Completed' || t.status === 'Failed')
      .sort((a, b) => a.executedAt - b.executedAt);
  }, [trades]);

  // Build real cumulative equity curve driven strictly by verified settled trades
  const chartModel = useMemo(() => {
    const now = Date.now();
    const tf = TIMEFRAMES.find((t) => t.id === timeframe) || TIMEFRAMES[3];
    const windowStart = now - tf.windowMs;

    let baselineUsd = 0;
    const windowTrades: TradeRecord[] = [];

    for (const t of settledTrades) {
      if (t.executedAt < windowStart) {
        baselineUsd += t.realizedProfitUsd;
      } else {
        windowTrades.push(t);
      }
    }

    // Align final point strictly with authoritative totalProfitUsd when unfiltered
    const points: EquityPoint[] = [
      {
        timestamp: windowStart,
        valueUsd: Number(baselineUsd.toFixed(4)),
        deltaUsd: 0,
        label: baselineUsd === 0 ? 'Starting Baseline' : 'Period Opening Balance',
      },
    ];

    let runningUsd = baselineUsd;
    for (const t of windowTrades) {
      runningUsd += t.realizedProfitUsd;
      points.push({
        timestamp: t.executedAt,
        valueUsd: Number(runningUsd.toFixed(4)),
        deltaUsd: t.realizedProfitUsd,
        label: `${t.tokenSymbol} · ${t.buyingExchange} -> ${t.sellingExchange}`,
        tradeAsset: t.capitalAsset,
      });
    }

    // Ensure final live timestamp node reflects current realized total profit
    const liveTotalUsd = totalProfit.totalProfitUsd;
    if (points.length === 1) {
      // Midpoint & live endpoint so baseline line spans smoothly across the chart
      points.push({
        timestamp: Math.round((windowStart + now) / 2),
        valueUsd: Number(liveTotalUsd.toFixed(4)),
        deltaUsd: 0,
        label: 'Live Portfolio State',
      });
    }
    points.push({
      timestamp: now,
      valueUsd: Number(liveTotalUsd.toFixed(4)),
      deltaUsd:
        windowTrades.length > 0 ? windowTrades[windowTrades.length - 1].realizedProfitUsd : 0,
      label: 'Current Portfolio Profit',
    });

    const values = points.map((p) => p.valueUsd);
    let minVal = Math.min(...values, 0);
    let maxVal = Math.max(...values, 0);

    if (Math.abs(maxVal - minVal) < 0.01) {
      minVal = minVal - 1;
      maxVal = maxVal + 10;
    } else {
      const pad = (maxVal - minVal) * 0.16;
      minVal = minVal - pad * 0.35;
      maxVal = maxVal + pad;
    }

    const svgW = 760;
    const svgH = 260;
    const padL = 12;
    const padR = 12;
    const padT = 26;
    const padB = 14;
    const innerW = svgW - padL - padR;
    const innerH = svgH - padT - padB;
    const timeSpan = Math.max(1, now - windowStart);

    const coords = points.map((pt, idx) => {
      const ratioX =
        points.length === 2
          ? idx
          : Math.max(0, Math.min(1, (pt.timestamp - windowStart) / timeSpan));
      const ratioY = (pt.valueUsd - minVal) / Math.max(0.0001, maxVal - minVal);
      const x = padL + ratioX * innerW;
      const y = padT + (1 - ratioY) * innerH;
      return { ...pt, x, y };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
      .join(' ');
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(padT + innerH).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(padT + innerH).toFixed(2)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
      const v = minVal + frac * (maxVal - minVal);
      const y = padT + (1 - frac) * innerH;
      return { value: v, y, text: formatAxisUsd(v) };
    });

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
      const ts = windowStart + frac * timeSpan;
      return {
        ts,
        text: formatXAxisTick(ts, timeframe),
      };
    });

    const periodChangeUsd = liveTotalUsd - baselineUsd;

    return {
      svgW,
      svgH,
      padT,
      innerH,
      coords,
      linePath,
      areaPath,
      yTicks,
      xTicks,
      periodChangeUsd,
      windowTradesCount: windowTrades.length,
    };
  }, [settledTrades, timeframe, totalProfit.totalProfitUsd]);

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < chartModel.coords.length
      ? hoverIdx
      : chartModel.coords.length - 1;
  const activePoint = chartModel.coords[activeIdx];

  const isPositiveNet = totalProfit.totalProfitUsd > 0;
  const isNegativeNet = totalProfit.totalProfitUsd < 0;
  const strokeColor = isNegativeNet ? '#FF4D5A' : isPositiveNet ? '#00C781' : '#FFFFFF';
  const dotFillColor = isNegativeNet ? '#FF4D5A' : isPositiveNet ? '#00C781' : '#1677FF';

  // Per-asset breakdown derived strictly from verified trades and real native profits
  const assetRows = useMemo(() => {
    return NATIVE_ASSETS.filter((sym) => assetFilter === 'ALL' || sym === assetFilter).map(
      (sym) => {
        const assetTrades = settledTrades.filter(
          (t) => t.capitalAsset === sym || t.tokenSymbol.toUpperCase() === sym
        );
        const completedCount = assetTrades.filter((t) => t.status === 'Completed').length;
        const winningCount = assetTrades.filter(
          (t) => t.status === 'Completed' && t.realizedProfitUsd > 0
        ).length;
        const realizedUsd = assetTrades.reduce((sum, t) => sum + t.realizedProfitUsd, 0);
        const capitalUsedUsd = assetTrades.reduce((sum, t) => sum + t.capitalUsedUsd, 0);
        const roiPct = capitalUsedUsd > 0 ? (realizedUsd / capitalUsedUsd) * 100 : 0;
        const winRatePct = completedCount > 0 ? (winningCount / completedCount) * 100 : 0;
        const nativeNet = totalProfit.nativeProfits[sym] || 0;
        const walletBalance = wallet?.connected ? wallet.balances[sym] : 0;

        return {
          sym,
          completedCount,
          winningCount,
          realizedUsd,
          roiPct,
          winRatePct,
          nativeNet,
          walletBalance,
        };
      }
    );
  }, [assetFilter, settledTrades, totalProfit.nativeProfits, wallet]);

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || chartModel.coords.length === 0) return;
    const clientX =
      'touches' in e && e.touches.length > 0
        ? e.touches[0].clientX
        : 'clientX' in e
          ? e.clientX
          : rect.right;
    const relX = ((clientX - rect.left) / rect.width) * chartModel.svgW;
    let bestIdx = 0;
    let bestDist = Infinity;
    chartModel.coords.forEach((pt, idx) => {
      const dist = Math.abs(pt.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    setHoverIdx(bestIdx);
  };

  // Tooltip horizontal anchor clamping so it never clips off left/right edges
  const tooltipLeftPct = activePoint
    ? Math.max(14, Math.min(82, (activePoint.x / chartModel.svgW) * 100))
    : 82;

  return (
    <section id="portfolio" className="space-y-5 min-w-0">
      {/* Main "My Portfolio" Hero Chart Card (Dark Navy + Electric Blue top-left glow + Continuous Equity Curve) */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[#1A3358] p-5 sm:p-6 shadow-xl"
        style={{
          background:
            'radial-gradient(circle at 14% 12%, rgba(22, 119, 255, 0.42) 0%, rgba(12, 29, 54, 0.96) 44%, #071426 100%)',
        }}
      >
        {/* Header Row: Title + Total Value + Timeframe Pill Bar */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <LineChart className="h-4 w-4 text-[#1677FF] shrink-0" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#FFFFFF] tracking-tight">
                {isPlatformScope ? 'Platform Portfolio' : 'My Portfolio'}
              </h2>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span
                className={`font-mono text-3xl sm:text-4xl font-extrabold tabular-nums ${
                  totalProfit.totalProfitUsd === 0
                    ? 'text-[#FFFFFF]'
                    : isPositiveNet
                      ? 'text-[#00C781]'
                      : 'text-[#FF4D5A]'
                }`}
              >
                {formatSignedUsd(totalProfit.totalProfitUsd)}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                  chartModel.periodChangeUsd > 0
                    ? 'border-[#00C781]/45 bg-[#00C781]/10 text-[#00C781]'
                    : chartModel.periodChangeUsd < 0
                      ? 'border-[#FF4D5A]/45 bg-[#FF4D5A]/10 text-[#FF4D5A]'
                      : 'border-[#1A3358] bg-[#09182D] text-[#AAB6C5]'
                }`}
              >
                {chartModel.periodChangeUsd >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                <span>
                  {formatSignedUsd(chartModel.periodChangeUsd)} ({timeframe})
                </span>
              </span>
            </div>

            <p className="text-xs text-[#AAB6C5]">
              Live cumulative growth curve updated automatically after every verified trade ·{' '}
              {totalProfit.completedTrades} completed{' '}
              {totalProfit.completedTrades === 1 ? 'trade' : 'trades'}
            </p>
          </div>

          {/* Timeframe Switcher (1Y | 6M | 3M | 1M | 24h) */}
          <div
            role="tablist"
            aria-label="Portfolio chart timeframe"
            className="inline-flex items-center rounded-xl border border-[#1A3358] bg-[#09182D]/90 p-1 self-start shrink-0"
          >
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTimeframe(tf.id);
                    setHoverIdx(null);
                  }}
                  className={`rounded-lg px-2.5 sm:px-3 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1677FF] text-[#FFFFFF] shadow-sm'
                      : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                  }`}
                >
                  {tf.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart Area with Left Y-Axis, Floating Tooltip Callout, Dashed Crosshair & Area/Line Curve */}
        <div className="relative mt-6 pt-12">
          {/* Floating Dark Glass Tooltip above the active dot */}
          {activePoint && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl border border-[#1677FF]/45 bg-[#09182D]/90 backdrop-blur-md px-3.5 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)] min-w-[148px]"
              style={{ left: `${tooltipLeftPct}%` }}
            >
              <div
                className={`font-mono text-sm sm:text-base font-bold tabular-nums ${
                  activePoint.valueUsd > 0
                    ? 'text-[#00C781]'
                    : activePoint.valueUsd < 0
                      ? 'text-[#FF4D5A]'
                      : 'text-[#FFFFFF]'
                }`}
              >
                {formatSignedUsd(activePoint.valueUsd)}
              </div>
              <div className="text-[10px] font-mono text-[#AAB6C5] whitespace-nowrap">
                {formatTooltipDate(activePoint.timestamp, timeframe)}
              </div>
            </div>
          )}

          <div className="flex items-stretch gap-2.5 sm:gap-3">
            {/* Left Y-Axis Scale */}
            <div className="flex flex-col-reverse justify-between py-2 text-right font-mono text-[10px] sm:text-[11px] text-[#AAB6C5] tabular-nums select-none shrink-0 w-12 sm:w-14">
              {chartModel.yTicks.map((tick, i) => (
                <span key={i}>{tick.text}</span>
              ))}
            </div>

            {/* Interactive SVG Growth Curve */}
            <div className="flex-1 min-w-0">
              <svg
                viewBox={`0 0 ${chartModel.svgW} ${chartModel.svgH}`}
                className="w-full h-52 sm:h-64 overflow-visible touch-pan-y select-none cursor-crosshair"
                onMouseMove={handlePointerMove}
                onTouchMove={handlePointerMove}
                onMouseLeave={() => setHoverIdx(null)}
                role="img"
                aria-label="Portfolio profit growth line chart"
              >
                <defs>
                  <linearGradient id="portfolioAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={isNegativeNet ? '#FF4D5A' : isPositiveNet ? '#00C781' : '#1677FF'}
                      stopOpacity="0.32"
                    />
                    <stop offset="100%" stopColor="#071426" stopOpacity="0.02" />
                  </linearGradient>
                  <filter id="dotGlow" x="-60%" y="-60%" width="220%" height="220%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Subtle Horizontal Grid Lines */}
                {chartModel.yTicks.map((tick, i) => (
                  <line
                    key={i}
                    x1={0}
                    x2={chartModel.svgW}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#1A3358"
                    strokeOpacity={0.5}
                    strokeWidth={1}
                  />
                ))}

                {/* Area Gradient Under Growth Curve */}
                {chartModel.areaPath && (
                  <path d={chartModel.areaPath} fill="url(#portfolioAreaGrad)" />
                )}

                {/* Continuous Growth Line */}
                {chartModel.linePath && (
                  <path
                    d={chartModel.linePath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Vertical Dashed Crosshair & Highlighted Active Point */}
                {activePoint && (
                  <g>
                    <line
                      x1={activePoint.x}
                      x2={activePoint.x}
                      y1={0}
                      y2={chartModel.padT + chartModel.innerH}
                      stroke="#AAB6C5"
                      strokeOpacity={0.55}
                      strokeWidth={1.25}
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx={activePoint.x}
                      cy={activePoint.y}
                      r={9}
                      fill="#1677FF"
                      fillOpacity={0.28}
                    />
                    <circle
                      cx={activePoint.x}
                      cy={activePoint.y}
                      r={5}
                      fill={dotFillColor}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      filter="url(#dotGlow)"
                    />
                  </g>
                )}
              </svg>

              {/* X-Axis Timestamps */}
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] sm:text-[11px] text-[#AAB6C5] tabular-nums">
                {chartModel.xTicks.map((xt, idx) => (
                  <span key={idx}>{xt.text}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Portfolio Performance & Asset Breakdown Card */}
      <div className="rounded-2xl border border-[#1A3358] bg-[#0C1D36] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#172F52]">
          <div>
            <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
              Portfolio Asset Performance &amp; Breakdown
            </h3>
            <p className="text-xs text-[#AAB6C5]">
              Verified profit growth and return metrics per supported asset
              {monthlyProfit
                ? ` · ${monthlyProfit.currentMonth.monthLabel}: ${formatSignedUsd(
                    monthlyProfit.currentMonth.realizedProfitUsd
                  )}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#AAB6C5]">
              <Filter className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>Asset</span>
            </span>
            <select
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value as 'ALL' | AssetSym)}
              className="rounded-lg border border-[#1A3358] bg-[#09182D] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] focus:border-[#1677FF] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Assets</option>
              {NATIVE_ASSETS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1A3358] text-[#AAB6C5]">
                <th className="py-2.5 pr-4 font-medium">Asset</th>
                <th className="py-2.5 pr-4 font-medium text-right">Win Rate</th>
                <th className="py-2.5 pr-4 font-medium text-right">Net ROI %</th>
                <th className="py-2.5 pr-4 font-medium text-right">Trades</th>
                <th className="py-2.5 pr-4 font-medium text-right">Realized Profit</th>
                {!isPlatformScope && (
                  <th className="py-2.5 font-medium text-right">Wallet Balance</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172F52]">
              {assetRows.map((row) => (
                <tr key={row.sym} className="hover:bg-[#09182D]">
                  <td className="py-3 pr-4 font-mono font-semibold text-[#FFFFFF]">{row.sym}</td>
                  <td className="py-3 pr-4 font-mono text-right tabular-nums">
                    <span
                      className={
                        row.completedCount === 0
                          ? 'text-[#AAB6C5]'
                          : row.winRatePct >= 50
                            ? 'text-[#00C781]'
                            : 'text-[#FF4D5A]'
                      }
                    >
                      {row.completedCount > 0 ? `${row.winRatePct.toFixed(1)}%` : '0.0%'}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono font-semibold text-right tabular-nums">
                    <span
                      className={
                        row.roiPct > 0
                          ? 'text-[#00C781]'
                          : row.roiPct < 0
                            ? 'text-[#FF4D5A]'
                            : 'text-[#AAB6C5]'
                      }
                    >
                      {row.roiPct > 0 ? '+' : ''}
                      {row.roiPct.toFixed(2)}%
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-right text-[#FFFFFF] tabular-nums">
                    {row.completedCount}
                  </td>
                  <td className="py-3 pr-4 font-mono text-right tabular-nums">
                    <div
                      className={`font-semibold ${
                        row.realizedUsd > 0
                          ? 'text-[#00C781]'
                          : row.realizedUsd < 0
                            ? 'text-[#FF4D5A]'
                            : 'text-[#FFFFFF]'
                      }`}
                    >
                      {formatSignedUsd(row.realizedUsd)}
                    </div>
                    {row.nativeNet !== 0 && (
                      <div className="text-[10px] text-[#AAB6C5]">
                        {row.nativeNet > 0 ? '+' : ''}
                        {formatNativeAmount(row.nativeNet, row.sym)}
                      </div>
                    )}
                  </td>
                  {!isPlatformScope && (
                    <td className="py-3 font-mono text-right text-[#FFFFFF] tabular-nums">
                      {wallet?.connected ? (
                        formatNativeAmount(row.walletBalance, row.sym)
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#AAB6C5]">
                          <Wallet className="h-3 w-3 text-[#1677FF]" />
                          <span>—</span>
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
