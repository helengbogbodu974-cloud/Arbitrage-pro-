import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  LogOut,
  RefreshCw,
  Repeat,
  Wallet,
} from 'lucide-react';
import { ConnectedWalletState } from '../types/arbitrage';
import { formatNativeAmount, shortenAddress } from '../utils/formatters';
import { evmChainIdToNetworkLabel } from '../utils/walletProviders';
import { WalletBrandIcon } from './WalletIcons';

interface WalletMenuDropdownProps {
  wallet: ConnectedWalletState;
  onOpenConnectModal: () => void;
  onRefreshBalances: () => void;
  onSwitchEvmNetwork: (network: 'ethereum' | 'bsc' | 'polygon') => Promise<void>;
  onDisconnect: () => void;
}

export const WalletMenuDropdown: React.FC<WalletMenuDropdownProps> = ({
  wallet,
  onOpenConnectModal,
  onRefreshBalances,
  onSwitchEvmNetwork,
  onDisconnect,
}) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [switchingNet, setSwitchingNet] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!wallet.connected || !wallet.primaryAddress) {
    return (
      <button
        type="button"
        onClick={onOpenConnectModal}
        className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-[#1677FF] px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Wallet className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
        <span>Connect Wallet</span>
      </button>
    );
  }

  const handleCopyAddress = async () => {
    if (!wallet.primaryAddress) return;
    try {
      await navigator.clipboard.writeText(wallet.primaryAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleNetworkSwitch = async (target: 'ethereum' | 'bsc' | 'polygon') => {
    setSwitchingNet(target);
    try {
      await onSwitchEvmNetwork(target);
    } finally {
      setSwitchingNet(null);
    }
  };

  const connectedNetworkDisplay =
    wallet.activeNetworkLabel ||
    [
      wallet.addresses.solana ? 'Solana' : null,
      wallet.addresses.evm ? evmChainIdToNetworkLabel(wallet.evmChainId) : null,
      wallet.addresses.bitcoin ? 'Bitcoin' : null,
    ]
      .filter(Boolean)
      .join(' · ') ||
    'Multi-Chain';

  const assetRows: Array<{
    symbol: 'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL' | 'USDT' | 'USDC';
    name: string;
    onChain: number;
    subtext?: string;
  }> = [
    { symbol: 'SOL', name: 'Solana', onChain: wallet.balances.SOL },
    { symbol: 'BTC', name: 'Bitcoin', onChain: wallet.balances.BTC },
    { symbol: 'ETH', name: 'Ethereum', onChain: wallet.balances.ETH },
    { symbol: 'BNB', name: 'BNB Smart Chain', onChain: wallet.balances.BNB },
    { symbol: 'POL', name: 'Polygon', onChain: wallet.balances.POL },
    {
      symbol: 'USDT',
      name: 'Tether USD',
      onChain: wallet.balances.USDT,
      subtext: `SOL ${wallet.balances.usdtBreakdown.solana.toFixed(2)} · ETH ${wallet.balances.usdtBreakdown.ethereum.toFixed(2)} · BSC ${wallet.balances.usdtBreakdown.bsc.toFixed(2)} · POL ${wallet.balances.usdtBreakdown.polygon.toFixed(2)}`,
    },
    {
      symbol: 'USDC',
      name: 'USD Coin',
      onChain: wallet.balances.USDC,
      subtext: `SOL ${wallet.balances.usdcBreakdown.solana.toFixed(2)} · ETH ${wallet.balances.usdcBreakdown.ethereum.toFixed(2)} · BSC ${wallet.balances.usdcBreakdown.bsc.toFixed(2)} · POL ${wallet.balances.usdcBreakdown.polygon.toFixed(2)}`,
    },
  ];

  return (
    <div ref={containerRef} className="relative shrink-0 min-w-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-2.5 sm:px-3 py-1.5 text-left hover:border-[#1677FF] transition-colors whitespace-nowrap shrink-0 max-w-[155px] sm:max-w-none cursor-pointer"
      >
        {wallet.provider && (
          <WalletBrandIcon
            providerId={wallet.provider}
            className="h-7 w-7 sm:h-8 sm:w-8"
            iconClassName="h-4.5 w-4.5 sm:h-5 sm:w-5"
          />
        )}
        <div className="flex flex-col leading-tight min-w-0">
          <span className="text-[9px] sm:text-[10px] font-bold tracking-wider text-[#00C781] truncate">
            CONNECTED
          </span>
          <span className="font-mono text-[11px] sm:text-xs text-[#FFFFFF] tabular-nums truncate">
            {shortenAddress(wallet.primaryAddress)}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#AAB6C5] transition-transform duration-150 shrink-0 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] sm:w-96 max-w-[384px] rounded-xl border border-[#1A3358] bg-[#0C1D36] shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[#172F52] bg-[#09182D] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {wallet.provider && (
                  <WalletBrandIcon
                    providerId={wallet.provider}
                    className="h-9 w-9"
                    iconClassName="h-6 w-6"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#FFFFFF] truncate">
                    {wallet.providerLabel || 'Connected Wallet'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#00C781]">
                    WALLET CONNECTED · {connectedNetworkDisplay}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onRefreshBalances}
                disabled={wallet.isLoadingBalances}
                className="inline-flex items-center gap-1 rounded-md border border-[#1A3358] bg-[#0C1D36] px-2.5 py-1 text-[11px] font-semibold text-[#1677FF] hover:border-[#1677FF] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`h-3 w-3 ${wallet.isLoadingBalances ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            <div className="rounded-lg border border-[#1A3358] bg-[#0C1D36] px-2.5 py-2 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#FFFFFF] break-all">
                {wallet.primaryAddress}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyAddress()}
                className="inline-flex items-center gap-1 rounded border border-[#1A3358] bg-[#09182D] px-2 py-1 text-[10px] font-semibold text-[#1677FF] hover:border-[#1677FF] shrink-0 cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3 text-[#00C781]" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy Address'}</span>
              </button>
            </div>

            {wallet.addresses.evm && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-semibold text-[#AAB6C5] mr-1">Network:</span>
                {(
                  [
                    { id: 'ethereum', label: 'Ethereum', chainId: 1 },
                    { id: 'bsc', label: 'BNB Chain', chainId: 56 },
                    { id: 'polygon', label: 'Polygon', chainId: 137 },
                  ] as const
                ).map((net) => {
                  const active = wallet.evmChainId === net.chainId;
                  return (
                    <button
                      key={net.id}
                      type="button"
                      disabled={switchingNet !== null}
                      onClick={() => void handleNetworkSwitch(net.id)}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1677FF] bg-[#1677FF] text-[#FFFFFF]'
                          : 'border-[#1A3358] bg-[#0C1D36] text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {switchingNet === net.id ? '...' : net.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="divide-y divide-[#172F52] max-h-72 overflow-y-auto">
            {assetRows.map((row) => (
              <div key={row.symbol} className="px-4 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#FFFFFF]">
                      {row.symbol}
                    </span>
                    <span className="text-xs text-[#AAB6C5] truncate">{row.name}</span>
                  </div>
                  {row.subtext && (
                    <div className="text-[10px] text-[#AAB6C5] font-mono truncate mt-0.5">
                      {row.subtext}
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0 font-mono tabular-nums">
                  <div className="text-xs font-semibold text-[#FFFFFF]">
                    {row.onChain === 0
                      ? `0.00 ${row.symbol}`
                      : formatNativeAmount(row.onChain, row.symbol)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 border-t border-[#172F52] bg-[#09182D] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenConnectModal();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1A3358] bg-[#0C1D36] px-2.5 py-1.5 text-xs font-medium text-[#FFFFFF] hover:border-[#1677FF] transition-colors cursor-pointer"
            >
              <Repeat className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>Switch Wallet</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onDisconnect();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 px-2.5 py-1.5 text-xs font-medium text-[#FF4D5A] hover:bg-[#FF4D5A]/20 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Disconnect Wallet</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
