import React from 'react';
import { WalletProviderId } from '../types/arbitrage';

interface WalletBrandIconProps {
  providerId: WalletProviderId;
  className?: string;
  iconClassName?: string;
}

export const WalletBrandIcon: React.FC<WalletBrandIconProps> = ({
  providerId,
  className = 'h-11 w-11',
  iconClassName = 'h-7 w-7',
}) => {
  switch (providerId) {
    case 'phantom':
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#534BB1] to-[#AB9FF2] border border-[#C4BAFF]/50 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <path
              d="M18.6 6C10.9 6 6 11.7 6 19.3c0 5.4 2.7 9.4 5.9 10.7 1.3.5 2.2-.9 2.7-1.9.4-.8.9-1 1.5-.3.7.8 1.5 1.6 2.4 1.6 1 0 1.6-.8 2.2-1.6.5-.6 1-.5 1.4.4.6 1.1 1.4 2.2 2.7 1.7 3.1-1.3 5.2-5.6 5.2-11.2C30 11.3 25.4 6 18.6 6Z"
              fill="#FFFFFF"
            />
            <ellipse cx="15" cy="17.2" rx="1.9" ry="2.3" fill="#3B328A" />
            <ellipse cx="21.4" cy="17.2" rx="1.9" ry="2.3" fill="#3B328A" />
          </svg>
        </span>
      );

    case 'solflare':
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#FF5500] to-[#FFB800] border border-[#FFD166]/45 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <path
              d="M18 4.5l4.4 7.7 8.1 2.6-6.2 5.4 1.6 8.3L18 24.4l-7.9 4.1 1.6-8.3-6.2-5.4 8.1-2.6L18 4.5Z"
              fill="#FFFDF7"
            />
            <path
              d="M18 11.2l2.3 3.9 4.2 1.3-3.2 2.8.8 4.3-4.1-2.1-4.1 2.1.8-4.3-3.2-2.8 4.2-1.3 2.3-3.9Z"
              fill="#FF6B00"
            />
          </svg>
        </span>
      );

    case 'metamask':
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#2B1707] to-[#4A260A] border border-[#F6851B]/55 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <path d="M5.5 6.5l10 7.4-1.8-4.7-8.2-2.7Z" fill="#E2761B" />
            <path d="M30.5 6.5l-10.1 7.5 1.9-4.8 8.2-2.7Z" fill="#E4761B" />
            <path d="M9.4 25.3L6 29.7l6.6-.2.7-4.2H9.4Z" fill="#E4761B" />
            <path d="M26.6 25.3L30 29.7l-6.6-.2-.7-4.2h3.9Z" fill="#E4761B" />
            <path
              d="M13.3 15.6L9.7 13.7l5.8-1.5 2.5 6.5 2.5-6.5 5.8 1.5-3.6 1.9 2.1 6.7-5 3.1h-3.6l-5-3.1 2.1-6.7Z"
              fill="#F6851B"
            />
            <path d="M7 15.8l6.3-.2-2.1 6.7L7 15.8Z" fill="#F6851B" opacity="0.88" />
            <path d="M29 15.8l-6.3-.2 2.1 6.7L29 15.8Z" fill="#F6851B" opacity="0.88" />
            <path d="M13.6 25.6l4.4 2.9 4.4-2.9-1.2-2.6h-6.4l-1.2 2.6Z" fill="#D7C1B3" />
            <path d="M16.1 24.4h3.8l-1.9 1.6-1.9-1.6Z" fill="#161616" />
          </svg>
        </span>
      );

    case 'trustwallet':
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0500FF] to-[#0094FF] border border-[#38BDF8]/55 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <path
              d="M18 5.5L7.5 9.8v8.4c0 6.5 4.4 12.1 10.5 13.8 6.1-1.7 10.5-7.3 10.5-13.8V9.8L18 5.5Z"
              fill="#FFFFFF"
              fillOpacity="0.16"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M13.5 18.2l3.1 3.1 6.1-6.3"
              stroke="#FFFFFF"
              strokeWidth="2.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );

    case 'okx':
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-[#0A0A0A] border border-slate-500/60 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <rect x="6" y="6" width="7" height="7" rx="1.4" fill="#FFFFFF" />
            <rect x="23" y="6" width="7" height="7" rx="1.4" fill="#FFFFFF" />
            <rect x="14.5" y="14.5" width="7" height="7" rx="1.4" fill="#FFFFFF" />
            <rect x="6" y="23" width="7" height="7" rx="1.4" fill="#FFFFFF" />
            <rect x="23" y="23" width="7" height="7" rx="1.4" fill="#FFFFFF" />
          </svg>
        </span>
      );

    case 'jupiter':
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0F2A2E] to-[#133B34] border border-[#C7F284]/55 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <circle cx="18" cy="18" r="11.5" fill="#14B8A6" fillOpacity="0.22" stroke="#19D1A8" strokeWidth="2.2" />
            <path
              d="M7.8 14.5c6.2-3 14.3-2.5 20.4 1.6"
              stroke="#C7F284"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M8.6 19.6c5.6-2.3 12.6-1.8 18 1.5"
              stroke="#34D399"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M11.6 24.4c4-1.3 8.5-.9 12 .9"
              stroke="#C7F284"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
        </span>
      );

    case 'walletconnect':
    default:
      return (
        <span
          className={`inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#1C64F2] to-[#3B99FC] border border-[#93C5FD]/50 shadow-sm shrink-0 ${className}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 36 36" className={iconClassName} fill="none">
            <path
              d="M10.4 13.7c4.2-4.1 11-4.1 15.2 0l.5.5-2.2 2.2-.5-.5c-3-2.9-7.8-2.9-10.8 0l-.5.5-2.2-2.2.5-.5Zm18.7 3.5l2 2-6.2 6.1-4.5-4.4-4.5 4.4-6.2-6.1 2-2 4.2 4.1 4.5-4.4 4.5 4.4 4.2-4.1Z"
              fill="#FFFFFF"
            />
          </svg>
        </span>
      );
  }
};
