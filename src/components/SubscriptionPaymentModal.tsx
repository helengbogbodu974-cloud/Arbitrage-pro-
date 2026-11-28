import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import {
  ConnectedWalletState,
  DashboardStatePayload,
  PaymentMethodType,
  PaymentTokenType,
  SolanaPaymentNetwork,
  SubscriptionPlan,
} from '../types/arbitrage';
import { shortenAddress } from '../utils/formatters';
import {
  hasInjectedSolanaSigner,
  signAndSendSolanaTransactionBase64,
} from '../utils/walletProviders';

export const IMPORTANT_PAYMENT_NOTICE =
  'IMPORTANT PAYMENT NOTICE: USDT payments are only accepted on the Solana network. Make sure you select Solana when sending USDT. Payments made through other networks will not be accepted or automatically activated.';

interface SubscriptionPaymentModalProps {
  plan: SubscriptionPlan;
  receivingWallet: string;
  solanaPaymentNetwork: SolanaPaymentNetwork;
  liveSolUsdPrice: number;
  wallet: ConnectedWalletState;
  sessionToken: string | null;
  onClose: () => void;
  onActivated: (nextState: DashboardStatePayload) => void;
  onOpenConnectWallet: () => void;
}

export const SubscriptionPaymentModal: React.FC<SubscriptionPaymentModalProps> = ({
  plan,
  receivingWallet,
  solanaPaymentNetwork,
  liveSolUsdPrice,
  wallet,
  sessionToken,
  onClose,
  onActivated,
  onOpenConnectWallet,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('connected_wallet');
  const [paymentToken, setPaymentToken] = useState<PaymentTokenType>('SOL');
  const [step, setStep] = useState<'pay' | 'verify' | 'activated'>('pay');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [txHashInput, setTxHashInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [connectedError, setConnectedError] = useState<{
    message: string;
    reason?: string;
    requiresWallet?: boolean;
  } | null>(null);
  const [verifyError, setVerifyError] = useState<{ message: string; reason?: string } | null>(null);

  const safeSolPrice = liveSolUsdPrice > 0 ? liveSolUsdPrice : 71;
  const requiredSolAmount = Number((plan.priceMonthlyUsd / safeSolPrice).toFixed(6));
  const requiredUsdtAmount = plan.priceMonthlyUsd;
  const displayAmount = paymentToken === 'SOL' ? requiredSolAmount : requiredUsdtAmount;
  const tokenDisplayLabel = paymentToken === 'SOL' ? 'SOL' : 'SOL USDT';
  const networkDisplay = solanaPaymentNetwork === 'devnet' ? 'Solana Devnet' : 'Solana Mainnet';

  const connectedBalance =
    paymentToken === 'SOL' ? wallet.balances.SOL : wallet.balances.usdtBreakdown.solana;

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(receivingWallet, {
      width: 200,
      margin: 2,
      color: {
        dark: '#071426',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [receivingWallet]);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(receivingWallet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  useEffect(() => {
    if (wallet.connected && wallet.addresses.solana) {
      setConnectedError((prev) => (prev?.requiresWallet ? null : prev));
    }
  }, [wallet.connected, wallet.addresses.solana]);

  // Connected Wallet Flow: Deduct directly via connected wallet (or verify unclaimed on-chain transfer) with NO hash code input
  const handleVerifyConnectedWalletPayment = async () => {
    setConnectedError(null);
    const solAddress = wallet.addresses.solana;
    if (!wallet.connected || !solAddress) {
      setConnectedError({
        message: !wallet.connected
          ? "You don't have a connected wallet to pay from."
          : 'Your connected wallet does not include a Solana address for SOL / SOL USDT payment.',
        reason: 'Connect a supported wallet now to verify and pay directly from your wallet.',
        requiresWallet: true,
      });
      return;
    }

    setVerifying(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;

      let txSignature: string | undefined;

      // If browser wallet extension is connected, prepare & prompt direct on-chain transfer
      if (hasInjectedSolanaSigner(wallet.provider)) {
        const prepRes = await fetch('/api/payments/prepare-solana-tx', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            planId: plan.id,
            paymentToken,
            fromPubkey: solAddress,
          }),
        });
        const prepJson = (await prepRes.json()) as {
          ok?: boolean;
          txBase64?: string;
          error?: string;
        };
        if (!prepRes.ok || !prepJson.txBase64) {
          throw new Error(prepJson.error || 'Unable to prepare connected wallet transfer.');
        }

        const signedSig = await signAndSendSolanaTransactionBase64(
          wallet.provider,
          prepJson.txBase64
        );
        if (!signedSig) {
          throw new Error('Wallet payment approval was cancelled or did not return a signature.');
        }
        txSignature = signedSig;
      }

      const verifyRes = await fetch('/api/payments/verify-connected', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          planId: plan.id,
          paymentToken,
          walletAddress: solAddress,
          txSignature,
          expectedSolAmount: paymentToken === 'SOL' ? requiredSolAmount : undefined,
        }),
      });

      const data = (await verifyRes.json()) as {
        ok?: boolean;
        message?: string;
        reason?: string;
        state?: DashboardStatePayload;
      };

      if (!verifyRes.ok || !data.ok) {
        setConnectedError({
          message: data.message || 'WALLET PAYMENT COULD NOT BE VERIFIED ON-CHAIN.',
          reason: data.reason,
        });
        return;
      }

      if (data.state) {
        onActivated(data.state);
      }
      setStep('activated');
    } catch (err) {
      setConnectedError({
        message: 'WALLET PAYMENT COULD NOT BE COMPLETED.',
        reason: err instanceof Error ? err.message : 'Unable to process connected wallet payment.',
      });
    } finally {
      setVerifying(false);
    }
  };

  // External Wallet Flow: User clicks "I HAVE MADE PAYMENT" then submits transaction hash
  const handleVerifyExternalTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    const trimmed = txHashInput.trim();
    if (!trimmed) {
      setVerifyError({
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason: 'Please enter a valid Solana transaction signature.',
      });
      return;
    }

    setVerifying(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;

      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          planId: plan.id,
          paymentToken,
          txHash: trimmed,
          expectedSolAmount: paymentToken === 'SOL' ? requiredSolAmount : undefined,
          walletAddress: wallet.addresses.solana || wallet.primaryAddress || undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        reason?: string;
        state?: DashboardStatePayload;
      };

      if (!res.ok || !data.ok) {
        setVerifyError({
          message:
            data.message || 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
          reason: data.reason,
        });
        return;
      }

      if (data.state) {
        onActivated(data.state);
      }
      setStep('activated');
    } catch (err) {
      setVerifyError({
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason: err instanceof Error ? err.message : 'Network error verifying Solana transaction.',
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040B16]/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#1A3358] bg-[#0C1D36] text-[#FFFFFF] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#172F52] bg-[#09182D] shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#FFFFFF]">
              {step === 'activated' ? 'PLAN ACTIVATED SUCCESSFULLY!' : `Subscribe · ${plan.name}`}
            </h2>
            <p className="text-xs text-[#AAB6C5]">
              ${plan.priceMonthlyUsd.toLocaleString()}
              {plan.id === 'free' ? ' to activate' : '/month'} · {plan.maxDailyPaperTrades} · 30 days
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#AAB6C5] hover:bg-[#1677FF]/15 hover:text-[#FFFFFF] cursor-pointer"
            aria-label="Close subscription payment modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {step === 'pay' && (
            <>
              {/* Payment Token Selection: SOL or SOL USDT */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#AAB6C5]">
                  Select Payment Token ({networkDisplay} Only)
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['SOL', 'USDT'] as PaymentTokenType[]).map((tok) => {
                    const active = paymentToken === tok;
                    return (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => {
                          setPaymentToken(tok);
                          setConnectedError(null);
                        }}
                        className={`rounded-lg border px-4 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1677FF] bg-[#1677FF]/15 text-[#FFFFFF]'
                            : 'border-[#1A3358] bg-[#09182D] text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#FFFFFF]">
                          {tok === 'SOL' ? 'SOL (Native Solana)' : 'USDT (SOL USDT)'}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[#1677FF] font-semibold tabular-nums">
                          {tok === 'SOL'
                            ? `${requiredSolAmount} SOL (~$${plan.priceMonthlyUsd})`
                            : `${requiredUsdtAmount.toFixed(2)} SOL USDT`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Method Tabs */}
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#1A3358] bg-[#09182D] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('connected_wallet');
                    setConnectedError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    paymentMethod === 'connected_wallet'
                      ? 'bg-[#1677FF] text-[#FFFFFF]'
                      : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>PAY FROM CONNECTED WALLET</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('external_transfer');
                    setConnectedError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    paymentMethod === 'external_transfer'
                      ? 'bg-[#1677FF] text-[#FFFFFF]'
                      : 'text-[#AAB6C5] hover:text-[#FFFFFF]'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>PAY FROM EXTERNAL WALLET</span>
                </button>
              </div>

              {/* Option 1: Pay From Connected Wallet (Direct deduction + Verify button ONLY, no hash code) */}
              {paymentMethod === 'connected_wallet' && (
                <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-4 space-y-3.5 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="text-[#AAB6C5]">Selected Plan</span>
                      <div className="font-semibold text-[#FFFFFF]">{plan.name}</div>
                    </div>
                    <div>
                      <span className="text-[#AAB6C5]">Payment Amount</span>
                      <div className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                        {displayAmount} {tokenDisplayLabel} (${plan.priceMonthlyUsd})
                      </div>
                    </div>
                    <div>
                      <span className="text-[#AAB6C5]">Connected Solana Wallet</span>
                      <div className="font-mono text-[#FFFFFF]">
                        {wallet.addresses.solana
                          ? shortenAddress(wallet.addresses.solana)
                          : 'Not Connected'}
                      </div>
                    </div>
                    <div>
                      <span className="text-[#AAB6C5]">Wallet {tokenDisplayLabel} Balance</span>
                      <div className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                        {wallet.addresses.solana
                          ? `${connectedBalance.toFixed(paymentToken === 'SOL' ? 4 : 2)} ${tokenDisplayLabel}`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#172F52] pt-2.5">
                    <div className="text-[#AAB6C5] mb-1">Receiving Wallet ({networkDisplay})</div>
                    <div className="font-mono text-[11px] text-[#FFFFFF] break-all rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2">
                      {receivingWallet}
                    </div>
                  </div>

                  {connectedError && (
                    <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[#FF4D5A]">{connectedError.message}</div>
                          {connectedError.reason && (
                            <div className="text-[11px] text-[#FFFFFF]">{connectedError.reason}</div>
                          )}
                        </div>
                      </div>
                      {connectedError.requiresWallet && (
                        <button
                          type="button"
                          onClick={onOpenConnectWallet}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1677FF] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          <span>Connect Wallet</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Option 2: External Wallet Transfer (QR + Address + I Have Made Payment -> Hash Code Verification) */}
              {paymentMethod === 'external_transfer' && (
                <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-4 space-y-4 text-xs">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {qrDataUrl && (
                      <div className="rounded-xl border border-[#1A3358] bg-[#FFFFFF] p-2 shrink-0">
                        <img
                          src={qrDataUrl}
                          alt="Solana receiving wallet QR code"
                          className="h-32 w-32"
                        />
                      </div>
                    )}
                    <div className="space-y-2 flex-1 min-w-0">
                      <div>
                        <div className="text-[#AAB6C5]">Required Amount</div>
                        <div className="font-mono text-base font-bold text-[#FFFFFF] tabular-nums">
                          {displayAmount} {tokenDisplayLabel}{' '}
                          <span className="text-xs font-normal text-[#AAB6C5]">
                            (${plan.priceMonthlyUsd.toLocaleString()})
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[#AAB6C5]">Network</div>
                        <div className="font-semibold text-[#1677FF]">{networkDisplay}</div>
                      </div>
                      <div>
                        <div className="text-[#AAB6C5]">Payment Token</div>
                        <div className="font-semibold text-[#FFFFFF]">
                          {paymentToken === 'SOL' ? 'SOL' : 'SOL USDT (Solana)'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-[#AAB6C5] mb-1">Solana Receiving Wallet Address</div>
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3 py-2">
                      <span className="font-mono text-[11px] text-[#FFFFFF] break-all">
                        {receivingWallet}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAddress}
                        className="inline-flex items-center gap-1 rounded-md border border-[#1A3358] bg-[#09182D] px-2.5 py-1 text-[11px] font-medium text-[#1677FF] hover:border-[#1677FF] shrink-0 cursor-pointer"
                      >
                        {copied ? <Check className="h-3 w-3 text-[#00C781]" /> : <Copy className="h-3 w-3" />}
                        <span>{copied ? 'Copied Address' : 'Copy Address'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Important Notice */}
              <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-3.5 flex items-start gap-2.5 text-xs text-[#FFFFFF] leading-relaxed">
                <ShieldAlert className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
                <span>{IMPORTANT_PAYMENT_NOTICE}</span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2.5 text-xs font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
                >
                  Cancel
                </button>

                {paymentMethod === 'connected_wallet' ? (
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => void handleVerifyConnectedWalletPayment()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-60 cursor-pointer"
                  >
                    {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{verifying ? 'Verifying & Paying...' : 'VERIFY'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStep('verify')}
                    className="rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
                  >
                    I HAVE MADE PAYMENT
                  </button>
                )}
              </div>
            </>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifyExternalTransaction} className="space-y-4">
              <div className="rounded-xl border border-[#1A3358] bg-[#09182D] p-4 space-y-3">
                <div className="text-sm font-semibold text-[#FFFFFF]">
                  Paste your transaction hash below to verify your payment.
                </div>
                <p className="text-xs text-[#AAB6C5]">
                  We verify your transaction directly on the {networkDisplay} blockchain for{' '}
                  <span className="font-mono font-semibold text-[#FFFFFF]">
                    {displayAmount} {tokenDisplayLabel}
                  </span>{' '}
                  sent to <span className="font-mono text-[#FFFFFF]">{shortenAddress(receivingWallet)}</span>.
                </p>

                <input
                  type="text"
                  value={txHashInput}
                  onChange={(e) => setTxHashInput(e.target.value)}
                  placeholder="Paste Solana transaction hash / signature..."
                  className="w-full rounded-lg border border-[#1A3358] bg-[#0C1D36] px-3.5 py-2.5 font-mono text-xs text-[#FFFFFF] placeholder:text-[#AAB6C5]/70 focus:border-[#1677FF] focus:outline-none"
                />
              </div>

              {verifyError && (
                <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-3.5 flex items-start gap-2.5 text-xs">
                  <AlertCircle className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-[#FF4D5A]">{verifyError.message}</div>
                    {verifyError.reason && (
                      <div className="text-[11px] text-[#FFFFFF]">{verifyError.reason}</div>
                    )}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-[#FF4D5A]/45 bg-[#FF4D5A]/10 p-3 flex items-start gap-2 text-[11px] text-[#FFFFFF]">
                <ShieldAlert className="h-4 w-4 text-[#FF4D5A] shrink-0 mt-0.5" />
                <span>{IMPORTANT_PAYMENT_NOTICE}</span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => {
                    setVerifyError(null);
                    setStep('pay');
                  }}
                  className="rounded-lg border border-[#1A3358] bg-[#09182D] px-4 py-2.5 text-xs font-medium text-[#AAB6C5] hover:border-[#1677FF] hover:text-[#FFFFFF] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={verifying}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] disabled:opacity-60 cursor-pointer"
                >
                  {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{verifying ? 'Verifying Transaction...' : 'VERIFY TRANSACTION'}</span>
                </button>
              </div>
            </form>
          )}

          {step === 'activated' && (
            <div className="space-y-4 py-2">
              <div className="rounded-xl border border-[#00C781]/45 bg-[#00C781]/10 p-5 flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-[#00C781] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-base font-bold text-[#00C781]">
                    PLAN ACTIVATED SUCCESSFULLY!
                  </div>
                  <p className="text-xs text-[#FFFFFF]">
                    Your {plan.name} subscription is now active for 30 days ({plan.maxDailyPaperTrades}).
                    Trade execution is unlocked across all qualifying arbitrage opportunities.
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[#1677FF] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#3388FF] cursor-pointer"
                >
                  Start Trading
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
