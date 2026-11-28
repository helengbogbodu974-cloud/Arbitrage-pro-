import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { WalletProviderId } from '../types/arbitrage';
import {
  WALLET_PROVIDERS,
  WalletAuthError,
  WalletConnectResult,
  connectBrowserWallet,
  connectWithWalletConnect,
  detectInstalledWallets,
  getWalletMobileLinks,
  isMobileDevice,
} from '../utils/walletProviders';
import { WalletBrandIcon } from './WalletIcons';

interface ConnectWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: (result: WalletConnectResult) => void;
}

type ModalPhase = 'select' | 'connecting' | 'walletconnect_qr' | 'error';

export const ConnectWalletModal: React.FC<ConnectWalletModalProps> = ({
  isOpen,
  onClose,
  onConnect,
}) => {
  const [phase, setPhase] = useState<ModalPhase>('select');
  const [selectedProvider, setSelectedProvider] = useState<WalletProviderId | null>(null);
  const [installedMap, setInstalledMap] = useState<Record<WalletProviderId, boolean>>({
    phantom: false,
    solflare: false,
    metamask: false,
    trustwallet: false,
    okx: false,
    jupiter: false,
    walletconnect: true,
  });
  const [errorHeadline, setErrorHeadline] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<WalletAuthError['kind'] | null>(null);
  const [wcUri, setWcUri] = useState<string>('');
  const [wcQrDataUrl, setWcQrDataUrl] = useState<string>('');
  const [connectedConfirmation, setConnectedConfirmation] = useState<WalletConnectResult | null>(
    null
  );

  const wcAbortRef = useRef<AbortController | null>(null);
  const mobile = isMobileDevice();

  useEffect(() => {
    if (!isOpen) {
      wcAbortRef.current?.abort();
      wcAbortRef.current = null;
      setPhase('select');
      setSelectedProvider(null);
      setErrorHeadline(null);
      setErrorDetail(null);
      setErrorKind(null);
      setWcUri('');
      setWcQrDataUrl('');
      setConnectedConfirmation(null);
      return;
    }

    setInstalledMap(detectInstalledWallets());
    const recheck = setTimeout(() => {
      setInstalledMap(detectInstalledWallets());
    }, 350);
    return () => clearTimeout(recheck);
  }, [isOpen]);

  useEffect(() => {
    if (!wcUri) {
      setWcQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(wcUri, {
      width: 220,
      margin: 2,
      color: { dark: '#071426', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setWcQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setWcQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [wcUri]);

  if (!isOpen) return null;

  const activeProviderMeta = WALLET_PROVIDERS.find((p) => p.id === selectedProvider) || null;

  const completeConnection = (result: WalletConnectResult) => {
    setConnectedConfirmation(result);
    onConnect(result);
    setTimeout(() => {
      onClose();
    }, 650);
  };

  const startWalletConnectFlow = async () => {
    wcAbortRef.current?.abort();
    const controller = new AbortController();
    wcAbortRef.current = controller;

    setSelectedProvider('walletconnect');
    setErrorHeadline(null);
    setErrorDetail(null);
    setErrorKind(null);
    setWcUri('');
    setPhase('walletconnect_qr');

    try {
      const result = await connectWithWalletConnect({
        onUri: (uri) => setWcUri(uri),
        abortSignal: controller.signal,
      });
      completeConnection(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof WalletAuthError) {
        setErrorKind(err.kind);
        setErrorHeadline(err.message);
        if (err.kind === 'config_required') {
          setErrorDetail(
            'WalletConnect relay QR requires VITE_WALLETCONNECT_PROJECT_ID, or tap any wallet below on mobile to open ARBITRAGE PRO inside that wallet app.'
          );
        } else if (err.kind === 'rejected') {
          setErrorDetail('You cancelled or declined the WalletConnect approval request.');
        } else {
          setErrorDetail('Could not complete WalletConnect pairing. Please try again.');
        }
      } else {
        setErrorKind('failed');
        setErrorHeadline('WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.');
        setErrorDetail(err instanceof Error ? err.message : 'WalletConnect connection failed.');
      }
      setPhase('error');
    }
  };

  const handleProviderClick = async (providerId: WalletProviderId) => {
    setSelectedProvider(providerId);
    setErrorHeadline(null);
    setErrorDetail(null);
    setErrorKind(null);

    if (providerId === 'walletconnect') {
      await startWalletConnectFlow();
      return;
    }

    setPhase('connecting');
    try {
      const result = await connectBrowserWallet(providerId);
      completeConnection(result);
    } catch (err) {
      if (err instanceof WalletAuthError) {
        setErrorKind(err.kind);
        setErrorHeadline(err.message);
        if (err.kind === 'rejected') {
          setErrorDetail('Connection approval was declined in your wallet.');
        } else if (err.kind === 'not_detected') {
          const providerName =
            WALLET_PROVIDERS.find((p) => p.id === providerId)?.name || providerId;
          setErrorDetail(
            mobile
              ? `${providerName} is not open in this mobile browser. Tap below to open ARBITRAGE PRO inside ${providerName}, or connect via WalletConnect.`
              : `${providerName} extension was not detected in this browser. Install ${providerName} or connect via WalletConnect QR.`
          );
        } else {
          setErrorDetail(err.message);
        }
      } else {
        setErrorKind('failed');
        setErrorHeadline('WALLET CONNECTION REJECTED.');
        setErrorDetail(err instanceof Error ? err.message : 'Wallet authentication failed.');
      }
      setPhase('error');
    }
  };

  const handleBackToSelect = () => {
    wcAbortRef.current?.abort();
    wcAbortRef.current = null;
    setPhase('select');
    setErrorHeadline(null);
    setErrorDetail(null);
    setErrorKind(null);
    setWcUri('');
  };

  const mobileLinks = selectedProvider ? getWalletMobileLinks(selectedProvider, wcUri || undefined) : null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#040B16]/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-wallet-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#1A3358] bg-[#0C1D36] text-[#FFFFFF] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#172F52] bg-[#09182D]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1677FF] text-[#FFFFFF] shadow-sm shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="connect-wallet-title" className="font-display text-lg font-bold tracking-tight text-[#FFFFFF]">
                {connectedConfirmation ? 'WALLET CONNECTED' : 'Connect Your Wallet'}
              </h2>
              <p className="text-xs text-[#AAB6C5]">
                Select an official multi-chain Web3 provider to authenticate
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1A3358] bg-[#0C1D36] text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            aria-label="Close wallet modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="flex items-start gap-3 rounded-xl border border-[#1677FF]/35 bg-[#1677FF]/10 px-4 py-3 text-xs text-[#FFFFFF]">
            <ShieldCheck className="h-4 w-4 text-[#1677FF] shrink-0 mt-0.5" />
            <span className="text-[#AAB6C5]">
              Non-custodial public authentication only. Connecting never transfers funds, requests
              transaction signatures, or asks for private keys or recovery phrases.
            </span>
          </div>

          {connectedConfirmation ? (
            <div className="rounded-xl border border-[#00C781]/45 bg-[#00C781]/10 p-5 space-y-2 text-center">
              <CheckCircle2 className="h-9 w-9 text-[#00C781] mx-auto" />
              <div className="font-display text-base font-bold text-[#00C781]">
                WALLET CONNECTED
              </div>
              <div className="text-xs text-[#FFFFFF] font-semibold">
                {connectedConfirmation.providerLabel} · {connectedConfirmation.activeNetworkLabel}
              </div>
              <div className="font-mono text-xs text-[#00C781] break-all">
                {connectedConfirmation.primaryAddress}
              </div>
            </div>
          ) : phase === 'select' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {WALLET_PROVIDERS.map((provider) => {
                const isDetected = installedMap[provider.id];
                const isWalletConnect = provider.id === 'walletconnect';
                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => void handleProviderClick(provider.id)}
                    className={`group flex items-center justify-between rounded-xl border border-[#1A3358] bg-[#09182D] px-4 py-3.5 text-left transition-all hover:border-[#1677FF] hover:bg-[#1677FF]/10 cursor-pointer ${
                      isWalletConnect ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <WalletBrandIcon
                        providerId={provider.id}
                        className="h-12 w-12"
                        iconClassName="h-8 w-8"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm sm:text-[15px] font-bold text-[#FFFFFF] truncate">
                            {provider.name}
                          </span>
                          {!isWalletConnect && isDetected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#00C781]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#00C781]" />
                              Ready
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#AAB6C5] truncate mt-0.5">
                          {provider.chainsLabel}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#AAB6C5] group-hover:text-[#1677FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : phase === 'connecting' ? (
            <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-6 text-center space-y-4">
              <div className="flex items-center justify-center gap-3">
                {selectedProvider && (
                  <WalletBrandIcon
                    providerId={selectedProvider}
                    className="h-14 w-14"
                    iconClassName="h-9 w-9"
                  />
                )}
                <Loader2 className="h-6 w-6 text-[#1677FF] animate-spin" />
              </div>
              <div className="space-y-1">
                <div className="font-mono text-sm font-bold tracking-wider text-[#1677FF]">
                  CONNECTING TO WALLET...
                </div>
                <p className="text-xs text-[#AAB6C5]">
                  Approve the connection request in{' '}
                  <span className="font-semibold text-[#FFFFFF]">
                    {activeProviderMeta?.name || 'your wallet'}
                  </span>{' '}
                  to authenticate your public address.
                </p>
              </div>
              <button
                type="button"
                onClick={handleBackToSelect}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3.5 py-2 text-xs font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Choose Another Wallet</span>
              </button>
            </div>
          ) : phase === 'walletconnect_qr' ? (
            <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <QrCode className="h-4 w-4 text-[#1677FF]" />
                  <span className="font-mono text-xs font-bold tracking-wider text-[#1677FF]">
                    CONNECTING TO WALLET...
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="inline-flex items-center gap-1 text-xs text-[#AAB6C5] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              </div>

              {wcQrDataUrl ? (
                <div className="flex flex-col items-center gap-3 py-2">
                  <div className="rounded-xl border border-[#1A3358] bg-[#FFFFFF] p-3">
                    <img src={wcQrDataUrl} alt="WalletConnect QR Code" className="h-48 w-48" />
                  </div>
                  <p className="text-xs text-[#AAB6C5] text-center max-w-sm">
                    Scan with MetaMask, Trust Wallet, Phantom, Solflare, OKX Wallet, or Jupiter
                    Mobile and approve the connection request.
                  </p>
                </div>
              ) : (
                <div className="py-8 flex flex-col items-center gap-2.5 text-xs text-[#AAB6C5]">
                  <Loader2 className="h-6 w-6 text-[#1677FF] animate-spin" />
                  <span>Initializing WalletConnect pairing session...</span>
                </div>
              )}

              {wcUri && (
                <div className="space-y-2 border-t border-[#172F52] pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#AAB6C5]">
                    <Smartphone className="h-3.5 w-3.5 text-[#1677FF]" />
                    <span>Compatible Mobile Wallets (Tap to Open App)</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(['metamask', 'trustwallet', 'phantom', 'solflare', 'okx', 'jupiter'] as WalletProviderId[]).map(
                      (pid) => {
                        const meta = WALLET_PROVIDERS.find((p) => p.id === pid)!;
                        const links = getWalletMobileLinks(pid, wcUri);
                        return (
                          <a
                            key={pid}
                            href={links.deepLinkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:border-[#1677FF]"
                          >
                            <WalletBrandIcon
                              providerId={pid}
                              className="h-8 w-8"
                              iconClassName="h-5 w-5"
                            />
                            <span className="truncate">{meta.name}</span>
                          </a>
                        );
                      }
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-4 space-y-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-mono font-bold text-[#FF4D5A]">
                      {errorHeadline ||
                        'WALLET NOT DETECTED. PLEASE INSTALL OR CONNECT A SUPPORTED WALLET.'}
                    </div>
                    {errorDetail && <p className="text-[#FFFFFF] leading-relaxed">{errorDetail}</p>}
                  </div>
                </div>
              </div>

              {(errorKind === 'not_detected' || errorKind === 'config_required') &&
                selectedProvider &&
                selectedProvider !== 'walletconnect' &&
                mobileLinks && (
                  <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-4 space-y-3 text-xs">
                    <div className="font-semibold text-[#FFFFFF]">
                      Connect {activeProviderMeta?.name}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={mobileLinks.deepLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1677FF] px-3.5 py-2 font-semibold text-[#FFFFFF] hover:bg-[#3388FF]"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>{mobileLinks.actionLabel}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href={mobileLinks.installUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3.5 py-2 font-medium text-[#1677FF] hover:border-[#1677FF]"
                      >
                        <span>Install {activeProviderMeta?.name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void startWalletConnectFlow()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3.5 py-2 font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5 text-[#1677FF]" />
                        <span>Use WalletConnect</span>
                      </button>
                    </div>
                  </div>
                )}

              {(errorKind === 'config_required' || errorKind === 'not_detected') &&
                selectedProvider === 'walletconnect' && (
                  <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-4 space-y-2.5 text-xs">
                    <div className="font-semibold text-[#FFFFFF]">
                      Open Directly in a Compatible Mobile Wallet Browser
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(
                        ['phantom', 'solflare', 'metamask', 'trustwallet', 'okx', 'jupiter'] as WalletProviderId[]
                      ).map((pid) => {
                        const meta = WALLET_PROVIDERS.find((p) => p.id === pid)!;
                        const links = getWalletMobileLinks(pid);
                        return (
                          <a
                            key={pid}
                            href={links.deepLinkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:border-[#1677FF]"
                          >
                            <WalletBrandIcon
                              providerId={pid}
                              className="h-8 w-8"
                              iconClassName="h-5 w-5"
                            />
                            <span className="truncate">{meta.name}</span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2 text-xs font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>All Wallets</span>
                </button>
                {selectedProvider && (
                  <button
                    type="button"
                    onClick={() => void handleProviderClick(selectedProvider)}
                    className="rounded-lg bg-[#1677FF] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
                  >
                    Try Again
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
