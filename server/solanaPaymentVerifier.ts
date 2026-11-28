import crypto from 'crypto';
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import {
  PaymentTokenType,
  PaymentVerificationRecord,
  SolanaPaymentNetwork,
  SubscriptionTierId,
} from '../src/types/arbitrage';
import { arbitrageDb, SUBSCRIPTION_PLANS_CONFIG } from './db';
import { fetchMultiChainBalances, isValidSolanaAddress } from './wallet';

const SOL_USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const SPL_TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

function getSolanaRpcUrl(network: SolanaPaymentNetwork): string {
  return network === 'devnet'
    ? 'https://api.devnet.solana.com'
    : 'https://api.mainnet-beta.solana.com';
}

export function isValidSolanaSignature(sig: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig.trim());
}

interface SolanaParsedTxResult {
  slot?: number;
  blockTime?: number | null;
  meta?: {
    err: unknown;
    preBalances?: number[];
    postBalances?: number[];
    preTokenBalances?: Array<{
      accountIndex: number;
      mint: string;
      owner?: string;
      uiTokenAmount?: { uiAmount?: number | null; uiAmountString?: string };
    }>;
    postTokenBalances?: Array<{
      accountIndex: number;
      mint: string;
      owner?: string;
      uiTokenAmount?: { uiAmount?: number | null; uiAmountString?: string };
    }>;
  } | null;
  transaction?: {
    message?: {
      accountKeys?: Array<string | { pubkey: string }>;
    };
  };
}

interface SignatureStatusResult {
  value?: Array<{
    slot: number;
    confirmations: number | null;
    err: unknown;
    confirmationStatus?: 'processed' | 'confirmed' | 'finalized';
  } | null>;
}

async function solanaRpc<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
    const json = (await res.json()) as { result?: T; error?: { message?: string } };
    if (json.error) throw new Error(json.error.message || 'Solana RPC error');
    return json.result as T;
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface VerifyPaymentInput {
  userId: string;
  userAccountLabel: string;
  planId: SubscriptionTierId;
  paymentToken: PaymentTokenType;
  txHash: string;
  expectedSolAmount?: number;
  liveSolUsdPrice: number;
}

export interface VerifyPaymentOutcome {
  ok: boolean;
  message: string;
  reason?: string;
  record: PaymentVerificationRecord;
}

export async function verifySolanaSubscriptionPayment(
  input: VerifyPaymentInput
): Promise<VerifyPaymentOutcome> {
  const txHash = input.txHash.trim();
  const plan = SUBSCRIPTION_PLANS_CONFIG[input.planId];
  const receivingWallet = arbitrageDb.getReceivingWalletAddress();
  const network = arbitrageDb.getSolanaPaymentNetwork();
  const rpcUrl = getSolanaRpcUrl(network);
  const now = Date.now();

  const requiredUsd = plan.priceMonthlyUsd;
  const requiredAmount =
    input.paymentToken === 'USDT'
      ? requiredUsd
      : Number(
          (
            input.expectedSolAmount && input.expectedSolAmount > 0
              ? input.expectedSolAmount
              : requiredUsd / Math.max(1, input.liveSolUsdPrice)
          ).toFixed(6)
        );

  const buildRecord = (
    status: 'Verified' | 'Failed',
    actualAmount: number,
    failureReason?: string
  ): PaymentVerificationRecord => ({
    id: `pay-${now}-${crypto.randomBytes(3).toString('hex')}`,
    userId: input.userId,
    userAccountLabel: input.userAccountLabel,
    planId: plan.id,
    planName: plan.name,
    txHash: txHash || 'empty',
    paymentAmount: Number(actualAmount.toFixed(6)),
    paymentAmountUsd:
      input.paymentToken === 'USDT'
        ? Number(actualAmount.toFixed(2))
        : Number((actualAmount * input.liveSolUsdPrice).toFixed(2)),
    paymentToken: input.paymentToken,
    receivingWallet,
    network: network === 'devnet' ? 'Solana Devnet' : 'Solana Mainnet',
    verificationStatus: status,
    failureReason: failureReason || null,
    paymentDate: now,
    subscriptionActivationStatus: status === 'Verified' ? 'Activated' : 'Rejected',
  });

  // 1. Validate format
  if (!isValidSolanaSignature(txHash)) {
    const rec = buildRecord('Failed', 0, 'Invalid Solana transaction signature format.');
    arbitrageDb.recordPaymentVerification(rec);
    return {
      ok: false,
      message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
      reason: rec.failureReason || undefined,
      record: rec,
    };
  }

  // 2. Duplicate hash prevention
  if (arbitrageDb.isTxHashAlreadyVerified(txHash)) {
    const rec = buildRecord('Failed', 0, 'Duplicate transaction hash has already been used.');
    arbitrageDb.recordPaymentVerification(rec);
    return {
      ok: false,
      message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
      reason: rec.failureReason || undefined,
      record: rec,
    };
  }

  // 3. Check actual Solana blockchain records (5s target, continues checking up to ~10s if pending finality)
  let txResult: SolanaParsedTxResult | null = null;
  let finalityConfirmed = false;
  let lastRpcError: string | null = null;

  const deadline = Date.now() + 9500;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [statusRes, txRes] = await Promise.all([
        solanaRpc<SignatureStatusResult>(rpcUrl, 'getSignatureStatuses', [
          [txHash],
          { searchTransactionHistory: true },
        ]),
        solanaRpc<SolanaParsedTxResult | null>(rpcUrl, 'getTransaction', [
          txHash,
          { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
        ]),
      ]);

      const sigStatus = statusRes?.value?.[0];
      if (txRes && sigStatus) {
        txResult = txRes;
        finalityConfirmed =
          sigStatus.confirmationStatus === 'confirmed' ||
          sigStatus.confirmationStatus === 'finalized';
        if (finalityConfirmed) break;
      } else if (txRes && txRes.slot && txRes.slot > 0) {
        txResult = txRes;
        finalityConfirmed = true;
        break;
      }
    } catch (err) {
      lastRpcError = err instanceof Error ? err.message : 'Solana RPC query failed';
    }

    if (Date.now() >= deadline) break;
    await sleep(1600);
  }

  if (!txResult || !txResult.meta) {
    const reason =
      lastRpcError || 'Transaction not found on the Solana blockchain.';
    const rec = buildRecord('Failed', 0, reason);
    arbitrageDb.recordPaymentVerification(rec);
    return {
      ok: false,
      message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
      reason,
      record: rec,
    };
  }

  // 4. Confirm successful execution
  if (txResult.meta.err !== null) {
    const reason = 'Transaction failed on-chain on Solana.';
    const rec = buildRecord('Failed', 0, reason);
    arbitrageDb.recordPaymentVerification(rec);
    return {
      ok: false,
      message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
      reason,
      record: rec,
    };
  }

  // 5. Confirm sufficient finality
  if (!finalityConfirmed) {
    const reason = 'Transaction has not reached confirmed/finalized Solana commitment yet.';
    const rec = buildRecord('Failed', 0, reason);
    arbitrageDb.recordPaymentVerification(rec);
    return {
      ok: false,
      message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
      reason,
      record: rec,
    };
  }

  // 6. Verify receiving wallet, token, and amount
  let receivedAmount = 0;

  if (input.paymentToken === 'SOL') {
    const keys = (txResult.transaction?.message?.accountKeys || []).map((k) =>
      typeof k === 'string' ? k : k.pubkey
    );
    const recvIndex = keys.findIndex((k) => k === receivingWallet);
    if (recvIndex < 0) {
      const reason = `Receiving wallet ${receivingWallet} was not credited in this SOL transaction.`;
      const rec = buildRecord('Failed', 0, reason);
      arbitrageDb.recordPaymentVerification(rec);
      return {
        ok: false,
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason,
        record: rec,
      };
    }

    const preLamports = txResult.meta.preBalances?.[recvIndex] || 0;
    const postLamports = txResult.meta.postBalances?.[recvIndex] || 0;
    receivedAmount = Math.max(0, (postLamports - preLamports) / 1e9);

    if (receivedAmount < requiredAmount * 0.985) {
      const reason = `Insufficient SOL received (${receivedAmount.toFixed(6)} SOL). Required: ${requiredAmount.toFixed(6)} SOL.`;
      const rec = buildRecord('Failed', receivedAmount, reason);
      arbitrageDb.recordPaymentVerification(rec);
      return {
        ok: false,
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason,
        record: rec,
      };
    }
  } else {
    // SPL USDT verification on Solana
    const preTokens = txResult.meta.preTokenBalances || [];
    const postTokens = txResult.meta.postTokenBalances || [];

    const matchingPost = postTokens.filter(
      (b) => b.mint === SOL_USDT_MINT && b.owner === receivingWallet
    );

    if (matchingPost.length === 0) {
      const reason = `No SPL USDT transfer to receiving wallet ${receivingWallet} found on Solana.`;
      const rec = buildRecord('Failed', 0, reason);
      arbitrageDb.recordPaymentVerification(rec);
      return {
        ok: false,
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason,
        record: rec,
      };
    }

    for (const postEntry of matchingPost) {
      const preEntry = preTokens.find(
        (p) => p.accountIndex === postEntry.accountIndex && p.mint === SOL_USDT_MINT
      );
      const postUi = Number(
        postEntry.uiTokenAmount?.uiAmount ?? postEntry.uiTokenAmount?.uiAmountString ?? 0
      );
      const preUi = Number(
        preEntry?.uiTokenAmount?.uiAmount ?? preEntry?.uiTokenAmount?.uiAmountString ?? 0
      );
      receivedAmount += Math.max(0, postUi - preUi);
    }

    if (receivedAmount < requiredAmount * 0.999) {
      const reason = `Insufficient SPL USDT received (${receivedAmount.toFixed(2)} USDT). Required: ${requiredAmount.toFixed(2)} USDT.`;
      const rec = buildRecord('Failed', receivedAmount, reason);
      arbitrageDb.recordPaymentVerification(rec);
      return {
        ok: false,
        message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
        reason,
        record: rec,
      };
    }
  }

  // All 10 checks passed! Record verified payment & activate 30-day subscription atomically
  const verifiedRecord = buildRecord('Verified', receivedAmount);
  try {
    arbitrageDb.recordPaymentVerification(verifiedRecord);
  } catch {
    // Handles race-condition duplicate tx_hash unique index violation
    return {
      ok: false,
      message: 'INVALID TRANSACTION. PLEASE MAKE A VALID PAYMENT AND TRY AGAIN.',
      reason: 'Duplicate transaction hash detected.',
      record: buildRecord('Failed', 0, 'Duplicate transaction hash detected.'),
    };
  }

  arbitrageDb.activateSubscription(input.userId, plan.id, 30);

  return {
    ok: true,
    message: 'PLAN ACTIVATED SUCCESSFULLY!',
    record: verifiedRecord,
  };
}

async function deriveAssociatedTokenAddress(owner: PublicKey, mint: PublicKey): Promise<PublicKey> {
  const [ata] = await PublicKey.findProgramAddress(
    [owner.toBytes(), SPL_TOKEN_PROGRAM_ID.toBytes(), mint.toBytes()],
    ASSOCIATED_TOKEN_PROGRAM_ID
  );
  return ata;
}

export async function buildConnectedWalletSolanaTx(params: {
  planId: SubscriptionTierId;
  paymentToken: PaymentTokenType;
  fromPubkey: string;
  liveSolUsdPrice: number;
}): Promise<{
  ok: boolean;
  txBase64?: string;
  amountToken?: number;
  receivingWallet?: string;
  error?: string;
}> {
  if (!isValidSolanaAddress(params.fromPubkey)) {
    return { ok: false, error: 'Invalid connected Solana wallet address.' };
  }

  const plan = SUBSCRIPTION_PLANS_CONFIG[params.planId];
  const receivingWallet = arbitrageDb.getReceivingWalletAddress();
  const network = arbitrageDb.getSolanaPaymentNetwork();
  const rpcUrl = getSolanaRpcUrl(network);

  const fromKey = new PublicKey(params.fromPubkey.trim());
  const toKey = new PublicKey(receivingWallet);
  const requiredUsd = plan.priceMonthlyUsd;
  const amountToken =
    params.paymentToken === 'USDT'
      ? requiredUsd
      : Number((requiredUsd / Math.max(1, params.liveSolUsdPrice)).toFixed(6));

  // Verify live on-chain balance before constructing transaction
  const liveBal = await fetchMultiChainBalances({ solana: params.fromPubkey.trim() });
  if (params.paymentToken === 'SOL' && liveBal.SOL < amountToken) {
    return {
      ok: false,
      error: `Insufficient SOL balance (${liveBal.SOL.toFixed(4)} SOL). Required: ${amountToken} SOL.`,
    };
  }
  if (params.paymentToken === 'USDT' && liveBal.usdtBreakdown.solana < amountToken) {
    return {
      ok: false,
      error: `Insufficient SOL USDT balance (${liveBal.usdtBreakdown.solana.toFixed(2)} USDT). Required: ${amountToken.toFixed(2)} USDT.`,
    };
  }

  const connection = new Connection(rpcUrl, 'confirmed');
  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({
    feePayer: fromKey,
    recentBlockhash: blockhash,
  });

  if (params.paymentToken === 'SOL') {
    const lamports = Math.max(1, Math.ceil(amountToken * 1e9));
    tx.add(
      SystemProgram.transfer({
        fromPubkey: fromKey,
        toPubkey: toKey,
        lamports,
      })
    );
  } else {
    const mintKey = new PublicKey(SOL_USDT_MINT);
    const fromAta = await deriveAssociatedTokenAddress(fromKey, mintKey);
    const toAta = await deriveAssociatedTokenAddress(toKey, mintKey);

    // Ensure receiver's USDT ATA exists (idempotent instruction)
    tx.add(
      new TransactionInstruction({
        programId: ASSOCIATED_TOKEN_PROGRAM_ID,
        keys: [
          { pubkey: fromKey, isSigner: true, isWritable: true },
          { pubkey: toAta, isSigner: false, isWritable: true },
          { pubkey: toKey, isSigner: false, isWritable: false },
          { pubkey: mintKey, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: SPL_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
        ],
        data: Buffer.from([1]), // CreateIdempotent
      })
    );

    // SPL Token Transfer instruction (index 3 + u64 little-endian micro-USDT)
    const rawUnits = BigInt(Math.round(amountToken * 1_000_000));
    const data = Buffer.alloc(9);
    data.writeUInt8(3, 0);
    data.writeBigUInt64LE(rawUnits, 1);

    tx.add(
      new TransactionInstruction({
        programId: SPL_TOKEN_PROGRAM_ID,
        keys: [
          { pubkey: fromAta, isSigner: false, isWritable: true },
          { pubkey: toAta, isSigner: false, isWritable: true },
          { pubkey: fromKey, isSigner: true, isWritable: false },
        ],
        data,
      })
    );
  }

  const serialized = await tx.serialize({ requireAllSignatures: false, verifySignatures: false });
  return {
    ok: true,
    txBase64: Buffer.from(serialized).toString('base64'),
    amountToken,
    receivingWallet,
  };
}

export async function verifyConnectedWalletSolanaPayment(input: {
  userId: string;
  userAccountLabel: string;
  planId: SubscriptionTierId;
  paymentToken: PaymentTokenType;
  walletAddress: string;
  txSignature?: string;
  expectedSolAmount?: number;
  liveSolUsdPrice: number;
}): Promise<VerifyPaymentOutcome> {
  // If browser wallet extension already signed & sent transaction, verify its real signature directly
  if (input.txSignature && input.txSignature.trim()) {
    return verifySolanaSubscriptionPayment({
      userId: input.userId,
      userAccountLabel: input.userAccountLabel,
      planId: input.planId,
      paymentToken: input.paymentToken,
      txHash: input.txSignature.trim(),
      expectedSolAmount: input.expectedSolAmount,
      liveSolUsdPrice: input.liveSolUsdPrice,
    });
  }

  const plan = SUBSCRIPTION_PLANS_CONFIG[input.planId];
  const receivingWallet = arbitrageDb.getReceivingWalletAddress();
  const network = arbitrageDb.getSolanaPaymentNetwork();
  const rpcUrl = getSolanaRpcUrl(network);
  const senderAddr = input.walletAddress.trim();
  const now = Date.now();

  const requiredUsd = plan.priceMonthlyUsd;
  const requiredAmount =
    input.paymentToken === 'USDT'
      ? requiredUsd
      : Number(
          (
            input.expectedSolAmount && input.expectedSolAmount > 0
              ? input.expectedSolAmount
              : requiredUsd / Math.max(1, input.liveSolUsdPrice)
          ).toFixed(6)
        );

  const buildFailedOutcome = (reason: string): VerifyPaymentOutcome => {
    const rec: PaymentVerificationRecord = {
      id: `pay-${now}-${crypto.randomBytes(3).toString('hex')}`,
      userId: input.userId,
      userAccountLabel: input.userAccountLabel,
      planId: plan.id,
      planName: plan.name,
      txHash: 'connected-wallet-check',
      paymentAmount: 0,
      paymentAmountUsd: 0,
      paymentToken: input.paymentToken,
      receivingWallet,
      network: network === 'devnet' ? 'Solana Devnet' : 'Solana Mainnet',
      verificationStatus: 'Failed',
      failureReason: reason,
      paymentDate: now,
      subscriptionActivationStatus: 'Rejected',
    };
    return {
      ok: false,
      message: 'WALLET PAYMENT COULD NOT BE VERIFIED ON-CHAIN.',
      reason,
      record: rec,
    };
  };

  if (!isValidSolanaAddress(senderAddr)) {
    return buildFailedOutcome('Connect a valid Solana wallet address before verifying payment.');
  }

  // 1. Check live on-chain balance on connected wallet first
  try {
    const liveBal = await fetchMultiChainBalances({ solana: senderAddr });
    if (input.paymentToken === 'SOL' && liveBal.SOL < requiredAmount) {
      return buildFailedOutcome(
        `Connected wallet holds ${liveBal.SOL.toFixed(4)} SOL, below required ${requiredAmount} SOL.`
      );
    }
    if (input.paymentToken === 'USDT' && liveBal.usdtBreakdown.solana < requiredAmount) {
      return buildFailedOutcome(
        `Connected wallet holds ${liveBal.usdtBreakdown.solana.toFixed(2)} SOL USDT, below required ${requiredAmount.toFixed(2)} USDT.`
      );
    }
  } catch {
    // Proceed to check receiving wallet recent transfers if balance lookup timed out
  }

  // 2. Scan recent confirmed transactions on the receiving wallet from this connected wallet (no hash input needed)
  try {
    const recentSigs = await solanaRpc<Array<{ signature: string; blockTime?: number | null; err?: unknown }>>(
      rpcUrl,
      'getSignaturesForAddress',
      [receivingWallet, { limit: 18 }]
    );

    const fifteenMinutesAgoSec = Math.floor(now / 1000) - 900;
    for (const item of recentSigs || []) {
      if (item.err) continue;
      if (item.blockTime && item.blockTime < fifteenMinutesAgoSec) continue;
      if (arbitrageDb.isTxHashAlreadyVerified(item.signature)) continue;

      const txRes = await solanaRpc<SolanaParsedTxResult | null>(rpcUrl, 'getTransaction', [
        item.signature,
        { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
      ]).catch(() => null);

      if (!txRes?.meta || txRes.meta.err !== null) continue;
      const keys = (txRes.transaction?.message?.accountKeys || []).map((k) =>
        typeof k === 'string' ? k : k.pubkey
      );
      if (!keys.includes(senderAddr)) continue;

      const outcome = await verifySolanaSubscriptionPayment({
        userId: input.userId,
        userAccountLabel: input.userAccountLabel,
        planId: input.planId,
        paymentToken: input.paymentToken,
        txHash: item.signature,
        expectedSolAmount: input.expectedSolAmount,
        liveSolUsdPrice: input.liveSolUsdPrice,
      });
      if (outcome.ok) return outcome;
    }
  } catch {
    // Ignore RPC scan error and report accurate authorization requirement
  }

  return buildFailedOutcome(
    'No browser wallet extension signature or confirmed on-chain transfer from your connected wallet was detected yet. Approve the transaction prompt in Phantom/Solflare, or use Transfer From Another Wallet.'
  );
}
