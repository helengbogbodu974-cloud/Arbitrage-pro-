import type UniversalProvider from '@walletconnect/universal-provider';
import { WalletProviderId } from '../types/arbitrage';

export class WalletAuthError extends Error {
  kind: 'rejected' | 'not_detected' | 'config_required' | 'failed';
  constructor(
    kind: 'rejected' | 'not_detected' | 'config_required' | 'failed',
    message: string
  ) {
    super(message);
    this.kind = kind;
  }
}

interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isOkxWallet?: boolean;
  isTrust?: boolean;
  isJupiter?: boolean;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey?: { toString: () => string } }>;
  disconnect?: () => Promise<void>;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
  signAndSendTransaction?: (
    transaction: unknown
  ) => Promise<{ signature?: string } | string>;
  publicKey?: { toString: () => string };
}

interface Eip1193Provider {
  isMetaMask?: boolean;
  isTrust?: boolean;
  isTrustWallet?: boolean;
  isOkxWallet?: boolean;
  isPhantom?: boolean;
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
}

interface BitcoinProvider {
  requestAccounts?: () => Promise<Array<{ address: string; publicKey?: string; addressType?: string }>>;
  connect?: () => Promise<{ address?: string; publicKey?: string }>;
}

interface WalletStandardAccount {
  address: string;
  chains?: string[];
  features?: string[];
}

interface WalletStandardWallet {
  name: string;
  icon?: string;
  chains?: string[];
  accounts?: WalletStandardAccount[];
  features?: Record<
    string,
    {
      connect?: (input?: { silent?: boolean }) => Promise<{ accounts?: WalletStandardAccount[] }>;
      disconnect?: () => Promise<void>;
      on?: (event: string, cb: (...args: unknown[]) => void) => () => void;
      signAndSendTransaction?: (...inputs: unknown[]) => Promise<Array<{ signature: Uint8Array }>>;
    }
  >;
}

interface Eip6963ProviderDetail {
  info: {
    uuid: string;
    name: string;
    icon: string;
    rdns: string;
  };
  provider: Eip1193Provider;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    phantom?: {
      solana?: SolanaProvider;
      ethereum?: Eip1193Provider;
      bitcoin?: BitcoinProvider;
    };
    solflare?: SolanaProvider;
    jupiter?: { solana?: SolanaProvider } | SolanaProvider;
    ethereum?: Eip1193Provider & { providers?: Eip1193Provider[] };
    trustwallet?: Eip1193Provider & { solana?: SolanaProvider };
    okxwallet?: Eip1193Provider & {
      solana?: SolanaProvider;
      bitcoin?: BitcoinProvider;
    };
    unisat?: {
      requestAccounts?: () => Promise<string[]>;
    };
  }
}

export interface WalletConnectResult {
  provider: WalletProviderId;
  providerLabel: string;
  primaryAddress: string;
  activeNetworkLabel: string;
  evmChainId?: number | null;
  addresses: {
    solana?: string;
    evm?: string;
    bitcoin?: string;
  };
  usedExtension: boolean;
}

const eip6963Providers = new Map<string, Eip6963ProviderDetail>();
const standardWallets = new Map<string, WalletStandardWallet>();
let listenersInitialized = false;
let activeWcProvider: UniversalProvider | null = null;
let activeStandardWallet: WalletStandardWallet | null = null;

function ensureDiscoveryListeners(): void {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;

  // EIP-6963 Multi-Injected Provider Discovery
  window.addEventListener('eip6963:announceProvider', (event: Event) => {
    const detail = (event as CustomEvent<Eip6963ProviderDetail>).detail;
    if (detail?.info?.rdns && detail.provider) {
      eip6963Providers.set(detail.info.rdns.toLowerCase(), detail);
    }
  });
  try {
    window.dispatchEvent(new Event('eip6963:requestProvider'));
  } catch {
    // ignore
  }

  // Solana Wallet Standard Registration
  const registerWallet = (wallet: WalletStandardWallet) => {
    if (wallet?.name) {
      standardWallets.set(wallet.name.toLowerCase(), wallet);
    }
  };

  try {
    const navWallets = (navigator as unknown as { wallets?: Array<{ register?: (...w: WalletStandardWallet[]) => void }> }).wallets;
    if (Array.isArray(navWallets)) {
      navWallets.push({ register: (...ws: WalletStandardWallet[]) => ws.forEach(registerWallet) });
    }
  } catch {
    // ignore
  }

  window.addEventListener('wallet-standard:register-wallet', (event: Event) => {
    const detail = (event as CustomEvent<(api: { register: (...w: WalletStandardWallet[]) => void }) => void>).detail;
    if (typeof detail === 'function') {
      try {
        detail({ register: (...ws: WalletStandardWallet[]) => ws.forEach(registerWallet) });
      } catch {
        // ignore
      }
    }
  });

  try {
    window.dispatchEvent(
      new CustomEvent('wallet-standard:app-ready', {
        detail: {
          register: (...ws: WalletStandardWallet[]) => ws.forEach(registerWallet),
        },
      })
    );
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  ensureDiscoveryListeners();
}

function isUserRejection(err: unknown): boolean {
  const anyErr = err as { code?: number; message?: string; name?: string } | undefined;
  if (anyErr?.code === 4001 || anyErr?.code === -32000) {
    if (anyErr.code === 4001) return true;
  }
  const msg = String(anyErr?.message || err || '').toLowerCase();
  return (
    msg.includes('reject') ||
    msg.includes('denied') ||
    msg.includes('declined') ||
    msg.includes('cancel') ||
    msg.includes('user closed') ||
    msg.includes('disapproved')
  );
}

function getStandardWallet(matchers: string[]): WalletStandardWallet | null {
  ensureDiscoveryListeners();
  try {
    window.dispatchEvent(
      new CustomEvent('wallet-standard:app-ready', {
        detail: {
          register: (...ws: WalletStandardWallet[]) =>
            ws.forEach((w) => {
              if (w?.name) standardWallets.set(w.name.toLowerCase(), w);
            }),
        },
      })
    );
  } catch {
    // ignore
  }
  for (const [key, wallet] of standardWallets.entries()) {
    if (matchers.some((m) => key.includes(m))) {
      return wallet;
    }
  }
  return null;
}

function getEip6963Provider(rdnsCandidates: string[], nameKeyword: string): Eip1193Provider | null {
  ensureDiscoveryListeners();
  try {
    window.dispatchEvent(new Event('eip6963:requestProvider'));
  } catch {
    // ignore
  }
  for (const rdns of rdnsCandidates) {
    const match = eip6963Providers.get(rdns.toLowerCase());
    if (match?.provider) return match.provider;
  }
  for (const detail of eip6963Providers.values()) {
    if (detail.info.name.toLowerCase().includes(nameKeyword)) {
      return detail.provider;
    }
  }
  return null;
}

function getInjectedEvmProvider(
  preferred: 'metamask' | 'trustwallet' | 'okx' | 'phantom'
): Eip1193Provider | null {
  if (typeof window === 'undefined') return null;

  if (preferred === 'metamask') {
    const from6963 = getEip6963Provider(
      ['io.metamask', 'io.metamask.flask', 'io.metamask.mobile'],
      'metamask'
    );
    if (from6963) return from6963;
    const providers = window.ethereum?.providers || (window.ethereum ? [window.ethereum] : []);
    return (
      providers.find(
        (p) => p.isMetaMask && !p.isTrust && !p.isTrustWallet && !p.isOkxWallet && !p.isPhantom
      ) || null
    );
  }

  if (preferred === 'trustwallet') {
    const from6963 = getEip6963Provider(['com.trustwallet.app'], 'trust');
    if (from6963) return from6963;
    if (window.trustwallet?.request) return window.trustwallet;
    const providers = window.ethereum?.providers || (window.ethereum ? [window.ethereum] : []);
    return providers.find((p) => p.isTrust || p.isTrustWallet) || null;
  }

  if (preferred === 'okx') {
    const from6963 = getEip6963Provider(['com.okex.wallet'], 'okx');
    if (from6963) return from6963;
    if (window.okxwallet?.request) return window.okxwallet;
    const providers = window.ethereum?.providers || (window.ethereum ? [window.ethereum] : []);
    return providers.find((p) => p.isOkxWallet) || null;
  }

  if (preferred === 'phantom') {
    const from6963 = getEip6963Provider(['app.phantom'], 'phantom');
    if (from6963) return from6963;
    return window.phantom?.ethereum || null;
  }

  return null;
}

function getInjectedSolanaProvider(
  preferred: 'phantom' | 'solflare' | 'okx' | 'trustwallet' | 'jupiter'
): SolanaProvider | null {
  if (typeof window === 'undefined') return null;

  if (preferred === 'phantom') {
    return window.phantom?.solana || (window.solana?.isPhantom ? window.solana : null);
  }
  if (preferred === 'solflare') {
    return window.solflare || (window.solana?.isSolflare ? window.solana : null);
  }
  if (preferred === 'okx') {
    return window.okxwallet?.solana || (window.solana?.isOkxWallet ? window.solana : null);
  }
  if (preferred === 'trustwallet') {
    return window.trustwallet?.solana || (window.solana?.isTrust ? window.solana : null);
  }
  if (preferred === 'jupiter') {
    const jupNested =
      window.jupiter && 'solana' in window.jupiter ? window.jupiter.solana : undefined;
    const jupDirect =
      window.jupiter && 'connect' in window.jupiter ? (window.jupiter as SolanaProvider) : undefined;
    const candidate =
      jupNested ||
      jupDirect ||
      (window.solana?.isJupiter ? window.solana : null);
    if (candidate && !candidate.isPhantom && !candidate.isSolflare) {
      return candidate;
    }
    return null;
  }
  return null;
}

function resolveActualProviderFromStandardName(
  walletName: string,
  fallbackId: WalletProviderId
): { id: WalletProviderId; label: string } {
  const lower = walletName.toLowerCase();
  if (lower.includes('phantom')) return { id: 'phantom', label: 'Phantom' };
  if (lower.includes('solflare')) return { id: 'solflare', label: 'Solflare' };
  if (lower.includes('jupiter')) return { id: 'jupiter', label: 'Jupiter' };
  if (lower.includes('okx')) return { id: 'okx', label: 'OKX Wallet' };
  if (lower.includes('trust')) return { id: 'trustwallet', label: 'Trust Wallet' };
  if (lower.includes('metamask')) return { id: 'metamask', label: 'MetaMask' };
  const labelMap: Record<WalletProviderId, string> = {
    phantom: 'Phantom',
    solflare: 'Solflare',
    metamask: 'MetaMask',
    trustwallet: 'Trust Wallet',
    okx: 'OKX Wallet',
    jupiter: 'Jupiter',
    walletconnect: 'WalletConnect',
  };
  return { id: fallbackId, label: walletName || labelMap[fallbackId] };
}

function resolveActualProviderFromSolanaObject(
  provider: SolanaProvider,
  fallbackId: WalletProviderId
): { id: WalletProviderId; label: string } {
  if (provider.isPhantom) return { id: 'phantom', label: 'Phantom' };
  if (provider.isSolflare) return { id: 'solflare', label: 'Solflare' };
  if (provider.isJupiter) return { id: 'jupiter', label: 'Jupiter' };
  if (provider.isOkxWallet) return { id: 'okx', label: 'OKX Wallet' };
  if (provider.isTrust) return { id: 'trustwallet', label: 'Trust Wallet' };
  const labelMap: Record<WalletProviderId, string> = {
    phantom: 'Phantom',
    solflare: 'Solflare',
    metamask: 'MetaMask',
    trustwallet: 'Trust Wallet',
    okx: 'OKX Wallet',
    jupiter: 'Jupiter',
    walletconnect: 'WalletConnect',
  };
  return { id: fallbackId, label: labelMap[fallbackId] };
}

export function evmChainIdToNetworkLabel(chainIdHexOrNum?: string | number | null): string {
  const id =
    typeof chainIdHexOrNum === 'string'
      ? Number.parseInt(chainIdHexOrNum, chainIdHexOrNum.startsWith('0x') ? 16 : 10)
      : chainIdHexOrNum;
  if (id === 1) return 'Ethereum';
  if (id === 56) return 'BNB Smart Chain';
  if (id === 137) return 'Polygon';
  return 'Ethereum · BNB · Polygon';
}

function buildActiveNetworkLabel(
  addresses: { solana?: string; evm?: string; bitcoin?: string },
  evmChainId?: number | null
): string {
  const parts: string[] = [];
  if (addresses.solana) parts.push('Solana');
  if (addresses.evm) parts.push(evmChainIdToNetworkLabel(evmChainId));
  if (addresses.bitcoin) parts.push('Bitcoin');
  return parts.join(' · ') || 'Multi-Chain';
}

export function detectInstalledWallets(): Record<WalletProviderId, boolean> {
  if (typeof window === 'undefined') {
    return {
      phantom: false,
      solflare: false,
      metamask: false,
      trustwallet: false,
      okx: false,
      jupiter: false,
      walletconnect: true,
    };
  }
  return {
    phantom: Boolean(
      getInjectedSolanaProvider('phantom') ||
        getInjectedEvmProvider('phantom') ||
        getStandardWallet(['phantom'])
    ),
    solflare: Boolean(getInjectedSolanaProvider('solflare') || getStandardWallet(['solflare'])),
    metamask: Boolean(getInjectedEvmProvider('metamask')),
    trustwallet: Boolean(
      getInjectedEvmProvider('trustwallet') ||
        getInjectedSolanaProvider('trustwallet') ||
        getStandardWallet(['trust'])
    ),
    okx: Boolean(
      getInjectedEvmProvider('okx') ||
        getInjectedSolanaProvider('okx') ||
        getStandardWallet(['okx'])
    ),
    jupiter: Boolean(getInjectedSolanaProvider('jupiter') || getStandardWallet(['jupiter'])),
    walletconnect: true,
  };
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function getWalletMobileLinks(
  providerId: WalletProviderId,
  wcUri?: string
): {
  deepLinkUrl: string;
  actionLabel: string;
  installUrl: string;
} {
  const currentUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://arbitragepro.app';
  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://arbitragepro.app';
  const hostAndPath = currentUrl.replace(/^https?:\/\//, '');

  if (wcUri) {
    const encodedWc = encodeURIComponent(wcUri);
    switch (providerId) {
      case 'metamask':
        return {
          deepLinkUrl: `https://metamask.app.link/wc?uri=${encodedWc}`,
          actionLabel: 'Open MetaMask App',
          installUrl: 'https://metamask.io/download/',
        };
      case 'trustwallet':
        return {
          deepLinkUrl: `https://link.trustwallet.com/wc?uri=${encodedWc}`,
          actionLabel: 'Open Trust Wallet App',
          installUrl: 'https://trustwallet.com/download',
        };
      case 'phantom':
        return {
          deepLinkUrl: `https://phantom.app/ul/wc?uri=${encodedWc}`,
          actionLabel: 'Open Phantom App',
          installUrl: 'https://phantom.app/download',
        };
      case 'solflare':
        return {
          deepLinkUrl: `https://solflare.com/ul/v1/wc?uri=${encodedWc}`,
          actionLabel: 'Open Solflare App',
          installUrl: 'https://solflare.com/download',
        };
      case 'okx':
        return {
          deepLinkUrl: `okx://wallet/wc?uri=${encodedWc}`,
          actionLabel: 'Open OKX Wallet App',
          installUrl: 'https://www.okx.com/web3',
        };
      case 'jupiter':
        return {
          deepLinkUrl: wcUri,
          actionLabel: 'Open Jupiter Mobile',
          installUrl: 'https://jup.ag/mobile',
        };
      default:
        return {
          deepLinkUrl: wcUri,
          actionLabel: 'Open Wallet App',
          installUrl: 'https://walletconnect.com/explorer',
        };
    }
  }

  switch (providerId) {
    case 'phantom':
      return {
        deepLinkUrl: `https://phantom.app/ul/browse/${encodeURIComponent(currentUrl)}?ref=${encodeURIComponent(currentOrigin)}`,
        actionLabel: 'Open in Phantom App',
        installUrl: 'https://phantom.app/download',
      };
    case 'solflare':
      return {
        deepLinkUrl: `https://solflare.com/ul/v1/browse/${encodeURIComponent(currentUrl)}?ref=${encodeURIComponent(currentOrigin)}`,
        actionLabel: 'Open in Solflare App',
        installUrl: 'https://solflare.com/download',
      };
    case 'metamask':
      return {
        deepLinkUrl: `https://metamask.app.link/dapp/${hostAndPath}`,
        actionLabel: 'Open in MetaMask App',
        installUrl: 'https://metamask.io/download/',
      };
    case 'trustwallet':
      return {
        deepLinkUrl: `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(currentUrl)}`,
        actionLabel: 'Open in Trust Wallet App',
        installUrl: 'https://trustwallet.com/download',
      };
    case 'okx':
      return {
        deepLinkUrl: `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodeURIComponent(currentUrl)}`)}`,
        actionLabel: 'Open in OKX Wallet App',
        installUrl: 'https://www.okx.com/web3',
      };
    case 'jupiter':
      return {
        deepLinkUrl: 'https://jup.ag/mobile',
        actionLabel: 'Get Jupiter Wallet / Mobile',
        installUrl: 'https://jup.ag/mobile',
      };
    case 'walletconnect':
    default:
      return {
        deepLinkUrl: 'https://walletconnect.com/explorer',
        actionLabel: 'Compatible Wallets',
        installUrl: 'https://walletconnect.com/explorer',
      };
  }
}

async function connectViaSolanaStandard(
  wallet: WalletStandardWallet,
  fallbackId: WalletProviderId
): Promise<WalletConnectResult | null> {
  const connectFeature = wallet.features?.['standard:connect'];
  if (!connectFeature?.connect) return null;
  const res = await connectFeature.connect();
  const solAccount =
    res?.accounts?.find((a) => !a.chains?.length || a.chains.some((c) => c.startsWith('solana:'))) ||
    res?.accounts?.[0] ||
    wallet.accounts?.[0];

  if (!solAccount?.address) {
    throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
  }

  activeStandardWallet = wallet;
  const resolved = resolveActualProviderFromStandardName(wallet.name, fallbackId);
  const addresses = { solana: solAccount.address };
  return {
    provider: resolved.id,
    providerLabel: resolved.label,
    primaryAddress: solAccount.address,
    activeNetworkLabel: 'Solana',
    addresses,
    usedExtension: true,
  };
}

export async function connectBrowserWallet(
  providerId: WalletProviderId
): Promise<WalletConnectResult> {
  if (typeof window === 'undefined') {
    throw new WalletAuthError(
      'not_detected',
      'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
    );
  }

  try {
    // 1. PHANTOM (Solana + optional Phantom EVM & Phantom Bitcoin read-only accounts)
    if (providerId === 'phantom') {
      const solProvider = getInjectedSolanaProvider('phantom');
      if (solProvider) {
        const resp = await solProvider.connect();
        const solAddr = resp?.publicKey?.toString() || solProvider.publicKey?.toString();
        if (!solAddr) throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');

        const resolved = resolveActualProviderFromSolanaObject(solProvider, 'phantom');
        let evmAddr: string | undefined;
        let evmChainId: number | null = null;
        let btcAddr: string | undefined;

        const evmProvider = getInjectedEvmProvider('phantom');
        if (evmProvider) {
          try {
            const accounts = (await evmProvider.request({
              method: 'eth_requestAccounts',
            })) as string[];
            if (accounts?.[0]) {
              evmAddr = accounts[0];
              const hexChain = (await evmProvider.request({ method: 'eth_chainId' })) as string;
              evmChainId = Number.parseInt(hexChain, 16) || 1;
            }
          } catch {
            // Optional EVM authorization declined/unavailable
          }
        }

        if (window.phantom?.bitcoin?.requestAccounts) {
          try {
            const btcAccounts = await window.phantom.bitcoin.requestAccounts();
            btcAddr = btcAccounts?.[0]?.address;
          } catch {
            // Optional Bitcoin authorization declined/unavailable
          }
        }

        const addresses = { solana: solAddr, evm: evmAddr, bitcoin: btcAddr };
        return {
          provider: resolved.id,
          providerLabel: resolved.label,
          primaryAddress: solAddr,
          activeNetworkLabel: buildActiveNetworkLabel(addresses, evmChainId),
          evmChainId,
          addresses,
          usedExtension: true,
        };
      }

      const stdPhantom = getStandardWallet(['phantom']);
      if (stdPhantom) {
        const res = await connectViaSolanaStandard(stdPhantom, 'phantom');
        if (res) return res;
      }

      throw new WalletAuthError(
        'not_detected',
        'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
      );
    }

    // 2. SOLFLARE (Official Solana integration)
    if (providerId === 'solflare') {
      const solflare = getInjectedSolanaProvider('solflare');
      if (solflare) {
        const resp = await solflare.connect();
        const solAddr = resp?.publicKey?.toString() || solflare.publicKey?.toString();
        if (!solAddr) throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
        const resolved = resolveActualProviderFromSolanaObject(solflare, 'solflare');
        return {
          provider: resolved.id,
          providerLabel: resolved.label,
          primaryAddress: solAddr,
          activeNetworkLabel: 'Solana',
          addresses: { solana: solAddr },
          usedExtension: true,
        };
      }

      const stdSolflare = getStandardWallet(['solflare']);
      if (stdSolflare) {
        const res = await connectViaSolanaStandard(stdSolflare, 'solflare');
        if (res) return res;
      }

      throw new WalletAuthError(
        'not_detected',
        'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
      );
    }

    // 3. JUPITER WALLET (Official Wallet Standard / Jupiter Wallet auth ONLY — never swap API)
    if (providerId === 'jupiter') {
      const stdJupiter = getStandardWallet(['jupiter']);
      if (stdJupiter) {
        const res = await connectViaSolanaStandard(stdJupiter, 'jupiter');
        if (res) return res;
      }

      const jupProvider = getInjectedSolanaProvider('jupiter');
      if (jupProvider) {
        const resp = await jupProvider.connect();
        const solAddr = resp?.publicKey?.toString() || jupProvider.publicKey?.toString();
        if (!solAddr) throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
        const resolved = resolveActualProviderFromSolanaObject(jupProvider, 'jupiter');
        return {
          provider: resolved.id,
          providerLabel: resolved.label,
          primaryAddress: solAddr,
          activeNetworkLabel: 'Solana',
          addresses: { solana: solAddr },
          usedExtension: true,
        };
      }

      throw new WalletAuthError(
        'not_detected',
        'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
      );
    }

    // 4. METAMASK / TRUST WALLET / OKX WALLET (EIP-6963 + EIP-1193 + multi-chain Solana/Bitcoin where supported)
    if (providerId === 'metamask' || providerId === 'trustwallet' || providerId === 'okx') {
      const labelMap: Record<'metamask' | 'trustwallet' | 'okx', string> = {
        metamask: 'MetaMask',
        trustwallet: 'Trust Wallet',
        okx: 'OKX Wallet',
      };

      const evmProvider = getInjectedEvmProvider(providerId);
      let evmAddr: string | undefined;
      let evmChainId: number | null = null;
      let solAddr: string | undefined;
      let btcAddr: string | undefined;

      if (evmProvider) {
        const accounts = (await evmProvider.request({
          method: 'eth_requestAccounts',
        })) as string[];
        evmAddr = accounts?.[0];
        if (evmAddr) {
          try {
            const hexChain = (await evmProvider.request({ method: 'eth_chainId' })) as string;
            evmChainId = Number.parseInt(hexChain, 16) || 1;
          } catch {
            evmChainId = 1;
          }
        }
      }

      if (providerId === 'okx') {
        const okxSol = getInjectedSolanaProvider('okx');
        if (okxSol) {
          try {
            const solResp = await okxSol.connect();
            solAddr = solResp?.publicKey?.toString() || okxSol.publicKey?.toString();
          } catch (err) {
            if (!evmAddr && isUserRejection(err)) {
              throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
            }
          }
        }
        if (window.okxwallet?.bitcoin?.connect) {
          try {
            const btcResp = await window.okxwallet.bitcoin.connect();
            if (btcResp?.address) btcAddr = btcResp.address;
          } catch {
            // Optional Bitcoin authorization
          }
        }
      }

      if (providerId === 'trustwallet') {
        const trustSol = getInjectedSolanaProvider('trustwallet') || getStandardWallet(['trust']);
        if (trustSol && 'connect' in trustSol) {
          try {
            const solResp = await trustSol.connect();
            solAddr = solResp?.publicKey?.toString() || trustSol.publicKey?.toString();
          } catch {
            // Optional Solana leg in Trust Wallet
          }
        } else if (trustSol && 'features' in trustSol) {
          try {
            const stdRes = await connectViaSolanaStandard(trustSol, 'trustwallet');
            if (stdRes?.addresses.solana) solAddr = stdRes.addresses.solana;
          } catch {
            // ignore
          }
        }
      }

      if (!evmProvider && !solAddr && !btcAddr) {
        throw new WalletAuthError(
          'not_detected',
          'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
        );
      }

      if (!evmAddr && !solAddr && !btcAddr) {
        throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
      }

      const addresses = { evm: evmAddr, solana: solAddr, bitcoin: btcAddr };
      return {
        provider: providerId,
        providerLabel: labelMap[providerId],
        primaryAddress: evmAddr || solAddr || btcAddr!,
        activeNetworkLabel: buildActiveNetworkLabel(addresses, evmChainId),
        evmChainId,
        addresses,
        usedExtension: true,
      };
    }

    throw new WalletAuthError(
      'not_detected',
      'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
    );
  } catch (err) {
    if (err instanceof WalletAuthError) throw err;
    if (isUserRejection(err)) {
      throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
    }
    throw new WalletAuthError(
      'failed',
      err instanceof Error ? err.message : 'Unable to authenticate wallet.'
    );
  }
}

export async function connectWithWalletConnect(options: {
  onUri: (uri: string) => void;
  abortSignal?: AbortSignal;
}): Promise<WalletConnectResult> {
  const projectId = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || '').trim();
  if (!projectId) {
    throw new WalletAuthError(
      'config_required',
      'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'
    );
  }

  const { default: UniversalProvider } = await import('@walletconnect/universal-provider');

  if (activeWcProvider) {
    try {
      await activeWcProvider.disconnect();
    } catch {
      // ignore stale session cleanup
    }
    activeWcProvider = null;
  }

  const provider = await UniversalProvider.init({
    projectId,
    metadata: {
      name: 'ARBITRAGE PRO',
      description: 'Multi-Chain Decentralized Exchange Arbitrage Terminal',
      url: typeof window !== 'undefined' ? window.location.origin : 'https://arbitragepro.app',
      icons: [],
    },
  });

  activeWcProvider = provider;

  const handleDisplayUri = (uri: string) => {
    options.onUri(uri);
  };
  provider.on('display_uri', handleDisplayUri);

  try {
    const abortPromise = new Promise<never>((_, reject) => {
      if (options.abortSignal) {
        if (options.abortSignal.aborted) {
          reject(new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.'));
        }
        options.abortSignal.addEventListener(
          'abort',
          () => reject(new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.')),
          { once: true }
        );
      }
    });

    const connectPromise = provider.connect({
      optionalNamespaces: {
        eip155: {
          methods: ['eth_sendTransaction', 'personal_sign', 'eth_chainId'],
          chains: ['eip155:1', 'eip155:56', 'eip155:137'],
          events: ['chainChanged', 'accountsChanged'],
        },
        solana: {
          methods: ['solana_signTransaction', 'solana_signMessage'],
          chains: ['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'],
          events: ['accountChanged'],
        },
      },
    });

    const session = await Promise.race([connectPromise, abortPromise]);
    if (!session) {
      throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
    }

    const evmAccRaw = session.namespaces?.eip155?.accounts?.[0];
    const solAccRaw = session.namespaces?.solana?.accounts?.[0];

    let evmAddr: string | undefined;
    let evmChainId: number | null = null;
    if (evmAccRaw) {
      const parts = evmAccRaw.split(':');
      evmChainId = Number.parseInt(parts[1] || '1', 10) || 1;
      evmAddr = parts[2];
    }

    let solAddr: string | undefined;
    if (solAccRaw) {
      const parts = solAccRaw.split(':');
      solAddr = parts[2];
    }

    if (!evmAddr && !solAddr) {
      throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
    }

    const peerName = session.peer?.metadata?.name?.trim();
    const resolved = peerName
      ? resolveActualProviderFromStandardName(peerName, 'walletconnect')
      : { id: 'walletconnect' as WalletProviderId, label: 'WalletConnect' };

    const addresses = { solana: solAddr, evm: evmAddr };
    return {
      provider: resolved.id,
      providerLabel: peerName ? `${peerName} (WalletConnect)` : 'WalletConnect',
      primaryAddress: solAddr || evmAddr!,
      activeNetworkLabel: buildActiveNetworkLabel(addresses, evmChainId),
      evmChainId,
      addresses,
      usedExtension: false,
    };
  } catch (err) {
    if (err instanceof WalletAuthError) throw err;
    if (isUserRejection(err)) {
      throw new WalletAuthError('rejected', 'WALLET CONNECTION REJECTED.');
    }
    throw new WalletAuthError(
      'failed',
      err instanceof Error ? err.message : 'WalletConnect pairing failed.'
    );
  } finally {
    provider.removeListener?.('display_uri', handleDisplayUri);
  }
}

export async function switchWalletEvmChain(
  providerId: WalletProviderId | null,
  target: 'ethereum' | 'bsc' | 'polygon'
): Promise<number | null> {
  if (!providerId) return null;
  const evmTargetMap: Record<
    'ethereum' | 'bsc' | 'polygon',
    { chainIdHex: string; chainIdNum: number; name: string; rpc: string; symbol: string }
  > = {
    ethereum: {
      chainIdHex: '0x1',
      chainIdNum: 1,
      name: 'Ethereum Mainnet',
      rpc: 'https://ethereum-rpc.publicnode.com',
      symbol: 'ETH',
    },
    bsc: {
      chainIdHex: '0x38',
      chainIdNum: 56,
      name: 'BNB Smart Chain',
      rpc: 'https://bsc-rpc.publicnode.com',
      symbol: 'BNB',
    },
    polygon: {
      chainIdHex: '0x89',
      chainIdNum: 137,
      name: 'Polygon Mainnet',
      rpc: 'https://polygon-bor-rpc.publicnode.com',
      symbol: 'POL',
    },
  };

  const spec = evmTargetMap[target];
  const evmProvider =
    providerId === 'metamask' ||
    providerId === 'trustwallet' ||
    providerId === 'okx' ||
    providerId === 'phantom'
      ? getInjectedEvmProvider(providerId)
      : activeWcProvider;

  if (!evmProvider || typeof evmProvider.request !== 'function') {
    return null;
  }

  try {
    await evmProvider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: spec.chainIdHex }],
    });
    return spec.chainIdNum;
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 4902) {
      await evmProvider.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: spec.chainIdHex,
            chainName: spec.name,
            nativeCurrency: { name: spec.symbol, symbol: spec.symbol, decimals: 18 },
            rpcUrls: [spec.rpc],
          },
        ],
      });
      return spec.chainIdNum;
    }
    throw err;
  }
}

export async function disconnectBrowserWallet(providerId: WalletProviderId | null): Promise<void> {
  try {
    if (activeWcProvider) {
      await activeWcProvider.disconnect();
      activeWcProvider = null;
    }
  } catch {
    activeWcProvider = null;
  }

  try {
    const disc = activeStandardWallet?.features?.['standard:disconnect'];
    if (disc?.disconnect) {
      await disc.disconnect();
    }
    activeStandardWallet = null;
  } catch {
    activeStandardWallet = null;
  }

  if (typeof window === 'undefined' || !providerId) return;
  try {
    if (providerId === 'phantom') {
      await getInjectedSolanaProvider('phantom')?.disconnect?.();
    } else if (providerId === 'solflare') {
      await getInjectedSolanaProvider('solflare')?.disconnect?.();
    } else if (providerId === 'okx') {
      await getInjectedSolanaProvider('okx')?.disconnect?.();
    } else if (providerId === 'jupiter') {
      await getInjectedSolanaProvider('jupiter')?.disconnect?.();
    } else if (providerId === 'trustwallet') {
      await getInjectedSolanaProvider('trustwallet')?.disconnect?.();
    }
  } catch {
    // Some providers reject disconnect; local session still clears cleanly
  }
}

export function subscribeToWalletProviderEvents(
  providerId: WalletProviderId | null,
  handlers: {
    onEvmAccountsChanged: (accounts: string[]) => void;
    onEvmChainChanged: (chainIdNum: number) => void;
    onSolanaAccountChanged: (newPubkey: string | null) => void;
    onDisconnect: () => void;
  }
): () => void {
  if (typeof window === 'undefined' || !providerId) return () => {};

  const cleanups: Array<() => void> = [];

  // EVM Listeners
  const evmProvider =
    providerId === 'metamask' ||
    providerId === 'trustwallet' ||
    providerId === 'okx' ||
    providerId === 'phantom'
      ? getInjectedEvmProvider(providerId)
      : null;

  if (evmProvider?.on) {
    const onAccounts = (accs: unknown) => {
      const list = Array.isArray(accs) ? (accs as string[]) : [];
      handlers.onEvmAccountsChanged(list);
    };
    const onChain = (hex: unknown) => {
      const parsed =
        typeof hex === 'string'
          ? Number.parseInt(hex, hex.startsWith('0x') ? 16 : 10)
          : typeof hex === 'number'
            ? hex
            : 1;
      handlers.onEvmChainChanged(parsed || 1);
    };
    evmProvider.on('accountsChanged', onAccounts);
    evmProvider.on('chainChanged', onChain);
    cleanups.push(() => {
      evmProvider.removeListener?.('accountsChanged', onAccounts);
      evmProvider.removeListener?.('chainChanged', onChain);
    });
  }

  // Solana Listeners
  const solProvider =
    providerId === 'phantom' ||
    providerId === 'solflare' ||
    providerId === 'okx' ||
    providerId === 'trustwallet' ||
    providerId === 'jupiter'
      ? getInjectedSolanaProvider(providerId)
      : null;

  if (solProvider?.on) {
    const onAccount = (pk: unknown) => {
      const next = (pk as { toString?: () => string } | null)?.toString?.() || null;
      handlers.onSolanaAccountChanged(next);
    };
    const onDisc = () => {
      handlers.onDisconnect();
    };
    solProvider.on('accountChanged', onAccount);
    solProvider.on('disconnect', onDisc);
    cleanups.push(() => {
      solProvider.removeListener?.('accountChanged', onAccount);
      solProvider.removeListener?.('disconnect', onDisc);
    });
  }

  // WalletConnect Listeners
  if (activeWcProvider) {
    const wc = activeWcProvider;
    const onWcDelete = () => handlers.onDisconnect();
    wc.on('session_delete', onWcDelete);
    cleanups.push(() => {
      wc.removeListener?.('session_delete', onWcDelete);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export const WALLET_PROVIDERS: Array<{
  id: WalletProviderId;
  name: string;
  chainsLabel: string;
  shortTag: string;
}> = [
  { id: 'phantom', name: 'Phantom', chainsLabel: 'Solana · Ethereum · Bitcoin', shortTag: 'PH' },
  { id: 'solflare', name: 'Solflare', chainsLabel: 'Solana', shortTag: 'SF' },
  { id: 'metamask', name: 'MetaMask', chainsLabel: 'Ethereum · BNB · Polygon', shortTag: 'MM' },
  { id: 'trustwallet', name: 'Trust Wallet', chainsLabel: 'Ethereum · BNB · Polygon · Solana', shortTag: 'TW' },
  { id: 'okx', name: 'OKX Wallet', chainsLabel: 'EVM · Solana · Bitcoin', shortTag: 'OKX' },
  { id: 'jupiter', name: 'Jupiter', chainsLabel: 'Solana (SOL · USDT · USDC)', shortTag: 'JUP' },
  { id: 'walletconnect', name: 'WalletConnect', chainsLabel: 'QR & Mobile Multi-Chain', shortTag: 'WC' },
];

export function hasInjectedSolanaSigner(providerId: WalletProviderId | null): boolean {
  if (typeof window === 'undefined' || !providerId) return false;
  if (providerId === 'jupiter') {
    const std = getStandardWallet(['jupiter']);
    if (std?.features?.['solana:signAndSendTransaction']) return true;
    return typeof getInjectedSolanaProvider('jupiter')?.signAndSendTransaction === 'function';
  }
  const provider =
    providerId === 'solflare'
      ? getInjectedSolanaProvider('solflare')
      : providerId === 'okx'
        ? getInjectedSolanaProvider('okx')
        : providerId === 'trustwallet'
          ? getInjectedSolanaProvider('trustwallet')
          : getInjectedSolanaProvider('phantom');
  return typeof provider?.signAndSendTransaction === 'function';
}

export async function signAndSendSolanaTransactionBase64(
  providerId: WalletProviderId | null,
  txBase64: string
): Promise<string | null> {
  if (typeof window === 'undefined' || !providerId) return null;

  const { Transaction } = await import('@solana/web3.js');
  const binary = atob(txBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  if (providerId === 'jupiter') {
    const std = getStandardWallet(['jupiter']);
    const stdSignAndSend = std?.features?.['solana:signAndSendTransaction']?.signAndSendTransaction;
    const account = std?.accounts?.[0];
    if (stdSignAndSend && account) {
      const results = await stdSignAndSend({
        account,
        transaction: bytes,
        chain: 'solana:mainnet',
      });
      const sigBytes = results?.[0]?.signature;
      if (sigBytes) {
        const bs58Chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
        let num = BigInt(0);
        for (const b of sigBytes) num = num * 256n + BigInt(b);
        let encoded = '';
        while (num > 0n) {
          encoded = bs58Chars[Number(num % 58n)] + encoded;
          num /= 58n;
        }
        for (const b of sigBytes) {
          if (b === 0) encoded = '1' + encoded;
          else break;
        }
        return encoded;
      }
    }
  }

  const provider =
    providerId === 'solflare'
      ? getInjectedSolanaProvider('solflare')
      : providerId === 'okx'
        ? getInjectedSolanaProvider('okx')
        : providerId === 'trustwallet'
          ? getInjectedSolanaProvider('trustwallet')
          : providerId === 'jupiter'
            ? getInjectedSolanaProvider('jupiter')
            : getInjectedSolanaProvider('phantom');

  if (!provider || typeof provider.signAndSendTransaction !== 'function') {
    return null;
  }

  try {
    await provider.connect();
  } catch {
    // Provider may already be connected
  }

  const tx = Transaction.from(bytes);
  const res = await provider.signAndSendTransaction(tx);
  const signature = typeof res === 'string' ? res : res?.signature;
  return signature || null;
}
