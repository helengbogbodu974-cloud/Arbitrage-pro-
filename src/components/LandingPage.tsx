import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  Clock,
  Globe,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { ScannerSnapshot } from '../types/arbitrage';
import { SUBSCRIPTION_PLANS } from './PaymentPlansSection';

interface LandingPageProps {
  scanner: ScannerSnapshot | null;
  onLaunchApp: (initialSection?: 'home' | 'plans') => void;
}

const EDUCATIONAL_MODULES = [
  {
    number: '01.',
    tag: 'How Arbitrage Spreads Form',
    title: 'Buying Lower on One DEX, Selling Higher on Another',
    image: '/src/assets/images/edu_navy_cross_dex_1795819505121.jpg',
    alt: 'Educational diagram illustrating price differences between two decentralized exchange liquidity pools',
    explanation:
      'Decentralized exchanges price tokens independently inside their own liquidity pools. When a large swap moves the price on one exchange before another catches up, a temporary price gap appears—ARBITRAGE PRO spots spreads above 3% automatically.',
    takeaway: 'Every card shows the exact Buy Exchange, Sell Exchange, and live spread percentage.',
  },
  {
    number: '02.',
    tag: 'Fee & Liquidity Protection',
    title: 'Net Profit Calculated After Gas, Fees & Slippage',
    image: '/src/assets/images/edu_navy_multichain_1795819504614.jpg',
    alt: 'Illustration of five synchronized blockchain networks feeding real-time liquidity and gas metrics',
    explanation:
      'A wide price gap only matters if it remains profitable after network gas fees, DEX trading fees, and pool slippage. Before you confirm any trade, the terminal refreshes live pool depth across all 5 chains and shows exact estimated net profit.',
    takeaway: '5-second continuous refresh across Solana, Bitcoin, Ethereum, BNB Chain, and Polygon.',
  },
  {
    number: '03.',
    tag: 'Non-Custodial Wallet Safety',
    title: 'Your Funds Stay in Your Connected Wallet',
    image: '/src/assets/images/edu_navy_noncustodial_1795819505683.jpg',
    alt: 'Illustration of a hardware wallet protected by a layered blue and green security shield',
    explanation:
      'ARBITRAGE PRO never holds private keys or deposits. You authenticate directly through Phantom, Solflare, MetaMask, Trust Wallet, OKX Wallet, Jupiter, or WalletConnect, and every execution requires your explicit approval.',
    takeaway: '50-second price-protection timer warns you before stale quotes are ever submitted.',
  },
];

const SUPPORTED_CHAINS = [
  {
    name: 'Solana',
    dexes: 'Raydium · Orca · Meteora · Jupiter',
    symbol: 'SOL' as const,
  },
  {
    name: 'Bitcoin',
    dexes: 'THORChain · Maya Protocol',
    symbol: 'BTC' as const,
  },
  {
    name: 'Ethereum',
    dexes: 'Uniswap V3 · SushiSwap',
    symbol: 'ETH' as const,
  },
  {
    name: 'BNB Smart Chain',
    dexes: 'PancakeSwap · Biswap',
    symbol: 'BNB' as const,
  },
  {
    name: 'Polygon',
    dexes: 'QuickSwap · Uniswap Polygon',
    symbol: 'POL' as const,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ scanner, onLaunchApp }) => {
  const [logoFailed, setLogoFailed] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [eduImgFailed, setEduImgFailed] = useState<Record<string, boolean>>({});

  const topLiveOpportunities = (scanner?.opportunities || []).slice(0, 3);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#071426] text-[#FFFFFF] flex flex-col">
      {/* Top Bar: Clean 3-Zone Header with Launch App CTA */}
      <header className="sticky top-0 z-40 border-b border-[#1A3358] bg-[#071426]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#hero"
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus:outline-none"
          >
            {!logoFailed ? (
              <img
                src="/src/assets/images/arbitrage_pro_navy_emblem_1795819502986.jpg"
                alt="ARBITRAGE PRO emblem"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-9 w-9 rounded-lg object-cover border border-[#1A3358]"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1677FF] text-[#FFFFFF] font-display font-bold text-sm">
                AP
              </span>
            )}
            <span className="font-display text-lg font-bold tracking-tight text-[#FFFFFF]">
              ARBITRAGE PRO
            </span>
          </a>

          <nav
            aria-label="Overview sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#AAB6C5]"
          >
            <a
              href="#learn-arbitrage"
              className="hover:text-[#1677FF] transition-colors whitespace-nowrap shrink-0"
            >
              How Arbitrage Works
            </a>
            <a
              href="#networks"
              className="hover:text-[#1677FF] transition-colors whitespace-nowrap shrink-0"
            >
              Supported Chains
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#1677FF] transition-colors whitespace-nowrap shrink-0"
            >
              Getting Started
            </a>
            <a
              href="#plans-overview"
              className="hover:text-[#1677FF] transition-colors whitespace-nowrap shrink-0"
            >
              Plans
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onLaunchApp('home')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1677FF] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FFFFFF] hover:bg-[#3388FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF]"
            >
              <span>Launch App</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="hero"
          className="mx-auto max-w-[1440px] px-4 sm:px-6 py-10 sm:py-14 lg:py-18"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Value Proposition */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1677FF]">
                <span>Multi-Chain DEX Arbitrage Terminal</span>
                <span aria-hidden="true" className="text-[#AAB6C5]/60">
                  ·
                </span>
                <span className="text-[#AAB6C5]">5-Second Live Scanner</span>
                <span aria-hidden="true" className="text-[#AAB6C5]/60">
                  ·
                </span>
                <span className="text-[#AAB6C5]">Non-Custodial Wallets</span>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-[#FFFFFF] leading-[1.08]"
                style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)', textWrap: 'balance' }}
              >
                Spot Verified Cross-DEX Price Spreads Across Five Chains.
              </h1>

              <p className="text-sm sm:text-base text-[#AAB6C5] leading-relaxed max-w-2xl">
                ARBITRAGE PRO continuously scans decentralized exchanges on Solana, Bitcoin,
                Ethereum, BNB Smart Chain, and Polygon every 5 seconds. It isolates genuine spreads
                above 3%, calculates gas, trading fees, and pool depth upfront, and keeps custody
                strictly inside your connected wallet.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onLaunchApp('home')}
                  className="inline-flex items-center gap-2.5 rounded-lg bg-[#1677FF] px-6 py-3 text-sm font-semibold text-[#FFFFFF] hover:bg-[#3388FF] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Zap className="h-4 w-4 shrink-0" />
                  <span>Launch App</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchApp('plans')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-5 py-3 text-sm font-semibold text-[#FFFFFF] hover:border-[#1677FF] hover:bg-[#09182D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>View Plans (From $1)</span>
                </button>
              </div>

              {/* Concrete Trust Facts */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#1A3358] max-w-xl">
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#FFFFFF] tabular-nums">
                    5s
                  </div>
                  <div className="text-xs text-[#AAB6C5]">Live DEX refresh cycle</div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#1677FF] tabular-nums">
                    5 Chains
                  </div>
                  <div className="text-xs text-[#AAB6C5]">SOL · BTC · ETH · BNB · POL</div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#00C781] tabular-nums">
                    &gt;3%
                  </div>
                  <div className="text-xs text-[#AAB6C5]">Minimum spread filter</div>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase + Live Market Snapshot */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="rounded-2xl border border-[#1A3358] bg-[#0C1D36] overflow-hidden shadow-lg">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/landing_hero_navy_desk_1795819504435.jpg"
                    alt="ARBITRAGE PRO multi-chain liquidity routing architecture"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full aspect-[16/9] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[16/9] bg-[#09182D] flex items-center justify-center p-6 text-center">
                    <div className="space-y-2">
                      <Activity className="h-10 w-10 text-[#1677FF] mx-auto" />
                      <div className="font-display font-bold text-[#FFFFFF]">
                        Multi-Chain Liquidity &amp; Spread Routing
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#172F52]">
                  <div>
                    <h2 className="font-display text-sm sm:text-base font-semibold text-[#FFFFFF]">
                      Live Scanner Snapshot
                    </h2>
                    <p className="text-xs text-[#AAB6C5]">
                      Real spreads currently detected across decentralized exchanges
                    </p>
                  </div>
                  <RefreshCw className="h-4 w-4 text-[#1677FF] shrink-0" />
                </div>

                <div className="space-y-2.5">
                  {topLiveOpportunities.length > 0 ? (
                    topLiveOpportunities.map((opp) => (
                      <div
                        key={opp.id}
                        className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-[#FFFFFF] truncate">
                              {opp.pairLabel}
                            </span>
                            <span className="text-[11px] font-semibold text-[#1677FF] shrink-0">
                              {opp.networkLabel}
                            </span>
                          </div>
                          <div className="text-xs text-[#AAB6C5] mt-0.5 truncate">
                            {opp.buyingExchange} -&gt; {opp.sellingExchange}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-bold text-[#00C781] tabular-nums">
                            +{opp.spreadPct.toFixed(2)}%
                          </div>
                          <div className="font-mono text-[11px] text-[#00C781] tabular-nums">
                            Est. +${opp.estimatedNetProfitUsd.toFixed(4)}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-lg border border-[#1A3358] bg-[#09182D] p-4 text-xs text-[#AAB6C5]">
                      Launch the terminal to inspect live cross-DEX spreads, connect your wallet,
                      and track verified earnings.
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#172F52] flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-[#AAB6C5] tabular-nums">
                    {scanner
                      ? `${scanner.opportunities.length} active spreads · ${scanner.totalPoolsEvaluated} pools scanned`
                      : 'Multi-chain scanner active'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onLaunchApp('home')}
                    className="font-semibold text-[#1677FF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Terminal -&gt;
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Educational Visual Guide: Learn How DEX Arbitrage Works */}
        <section
          id="learn-arbitrage"
          className="border-t border-[#1A3358] bg-[#09182D] py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-semibold tracking-wider text-[#1677FF] uppercase">
                Visual Arbitrage Guide
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">
                Understand Cross-DEX Arbitrage Before You Trade
              </h2>
              <p className="text-sm text-[#AAB6C5]">
                Clear, transparent mechanics built into every opportunity card so both new and
                experienced traders see exactly where spreads come from and how fees are deducted.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {EDUCATIONAL_MODULES.map((mod) => (
                <article
                  key={mod.number}
                  className="rounded-2xl border border-[#1A3358] bg-[#0C1D36] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="border-b border-[#172F52] bg-[#071426]">
                      {!eduImgFailed[mod.number] ? (
                        <img
                          src={mod.image}
                          alt={mod.alt}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setEduImgFailed((prev) => ({ ...prev, [mod.number]: true }))
                          }
                          className="w-full aspect-[4/3] object-cover"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-[#09182D] flex items-center justify-center p-6">
                          <BarChart3 className="h-10 w-10 text-[#1677FF]" />
                        </div>
                      )}
                    </div>

                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-[#1677FF]">{mod.number}</span>
                        <span className="font-medium text-[#AAB6C5]">{mod.tag}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#FFFFFF] leading-snug">
                        {mod.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#AAB6C5] leading-relaxed">
                        {mod.explanation}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-[#172F52] text-xs font-medium text-[#00C781]">
                    {mod.takeaway}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Supported Networks & Wallets */}
        <section id="networks" className="mx-auto max-w-[1440px] px-4 sm:px-6 py-14 sm:py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold tracking-wider text-[#1677FF] uppercase">
                Cross-Chain Coverage
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">
                Five Major Blockchains, One Unified Scanner
              </h2>
              <p className="text-sm text-[#AAB6C5]">
                Filter opportunities by network or token pair and verify real wallet balances across
                Phantom, Solflare, MetaMask, Trust Wallet, OKX Wallet, Jupiter, and WalletConnect.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchApp('home')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-4 py-2 text-xs font-semibold text-[#1677FF] hover:border-[#1677FF] whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>Explore Live Scanner</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {SUPPORTED_CHAINS.map((chain) => {
              const livePrice = scanner?.nativeUsdPrices[chain.symbol];
              return (
                <div
                  key={chain.name}
                  className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-semibold text-[#FFFFFF]">
                      {chain.name}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#1677FF]">
                      {chain.symbol}
                    </span>
                  </div>
                  <div className="text-xs text-[#AAB6C5] leading-relaxed">{chain.dexes}</div>
                  {typeof livePrice === 'number' && livePrice > 0 && (
                    <div className="pt-2 border-t border-[#172F52] font-mono text-xs font-medium text-[#FFFFFF] tabular-nums">
                      Live: ${livePrice.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Getting Started Workflow */}
        <section
          id="how-it-works"
          className="border-t border-[#1A3358] bg-[#09182D] py-14 sm:py-16"
        >
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-semibold tracking-wider text-[#1677FF] uppercase">
                Simple Workflow
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">
                Get Started in Three Straightforward Steps
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1677FF]/15 text-[#1677FF]">
                  <Wallet className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                  1. Connect Your Wallet
                </h3>
                <p className="text-xs sm:text-sm text-[#AAB6C5] leading-relaxed">
                  Approve a read-only connection using Phantom, Solflare, MetaMask, Trust Wallet,
                  OKX Wallet, Jupiter, or WalletConnect with zero manual address typing.
                </p>
              </div>

              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1677FF]/15 text-[#1677FF]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                  2. Pick a Plan That Fits
                </h3>
                <p className="text-xs sm:text-sm text-[#AAB6C5] leading-relaxed">
                  Start with the $1 starter plan (10 executions/day) or scale up to Bronze, Silver,
                  or Diamond using direct connected-wallet verification or Solana hash verification.
                </p>
              </div>

              <div className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1677FF]/15 text-[#1677FF]">
                  <BarChart3 className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                  3. Execute &amp; Track Portfolio Growth
                </h3>
                <p className="text-xs sm:text-sm text-[#AAB6C5] leading-relaxed">
                  Review preflight liquidity, gas, and net profit checks before confirming any
                  trade, then watch your Portfolio curve, Today’s Profit, and Total Profit grow.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Plans Overview */}
        <section id="plans-overview" className="mx-auto max-w-[1440px] px-4 sm:px-6 py-14 sm:py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold tracking-wider text-[#1677FF] uppercase">
                Transparent Access Tiers
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">
                Plans Starting From Just $1 for 30 Days
              </h2>
              <p className="text-sm text-[#AAB6C5]">
                Every plan includes full 5-second multi-chain scanning across all five networks and
                on-chain Solana payment verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchApp('plans')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#FFFFFF] hover:bg-[#3388FF] whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
            >
              <span>Launch App &amp; Choose Plan</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SUBSCRIPTION_PLANS.map((plan) => (
              <div
                key={plan.id}
                className="rounded-xl border border-[#1A3358] bg-[#0C1D36] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="text-xs font-semibold tracking-wider text-[#1677FF]">
                    {plan.name}
                  </div>
                  <div className="font-mono text-2xl font-bold text-[#FFFFFF] tabular-nums">
                    ${plan.priceMonthlyUsd.toLocaleString('en-US')}
                    <span className="text-xs font-normal text-[#AAB6C5]"> / 30 days</span>
                  </div>
                  <p className="text-xs text-[#AAB6C5]">{plan.audience}</p>
                </div>

                <ul className="space-y-2 border-t border-[#172F52] pt-3 text-xs text-[#AAB6C5]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-[#00C781] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Closing Call to Action */}
          <div
            className="rounded-2xl border border-[#1677FF]/45 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 text-[#FFFFFF] shadow-lg"
            style={{
              background:
                'linear-gradient(120deg, #0C1D36 0%, #0E2B57 60%, #1677FF 145%)',
            }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#1677FF]">
                <Lock className="h-3.5 w-3.5" />
                <span>Non-Custodial · Live Multi-Chain Data · 5s Auto-Refresh</span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#FFFFFF]">
                Ready to Start Scanning Live Arbitrage Spreads?
              </h3>
              <p className="text-xs sm:text-sm text-[#AAB6C5]">
                Open the live terminal to inspect opportunities right away or connect your wallet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchApp('home')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1677FF] px-6 py-3 text-sm font-bold text-[#FFFFFF] hover:bg-[#3388FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Launch App</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1A3358] bg-[#071426] py-6 px-4 sm:px-6 text-xs text-[#AAB6C5]">
        <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <span className="font-semibold text-[#FFFFFF]">ARBITRAGE PRO</span>
            <span className="hidden sm:inline text-[#1A3358]">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>Multi-Chain DEX Arbitrage Terminal</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>5-Second Live Feeds</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[#00C781]" />
              <span>Non-Custodial</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
