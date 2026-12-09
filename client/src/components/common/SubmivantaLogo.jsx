import React from 'react';
import './SubmivantaLogo.css';

/**
 * Modern SVG brand icon for SUBMIVANTA
 * Symbolism:
 * - Left wing/fold: Student data collection & intake
 * - Right wing/node: Real-time tracking & telemetry
 * - Center chevron/peak: Verified completion & accuracy
 */
export const SubmivantaIcon = ({ size = 32, className = '' }) => {
  const idPrefix = React.useId().replace(/:/g, '');
  const gradIntake = `gradIntake_${idPrefix}`;
  const gradTrack = `gradTrack_${idPrefix}`;
  const gradComplete = `gradComplete_${idPrefix}`;
  const gradGlow = `gradGlow_${idPrefix}`;

  return (
    <div className={`submivanta-logo-mark ${className}`} style={{ width: size, height: size }}>
      <div className="submivanta-icon-glow" />
      <svg
        className="submivanta-svg"
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="SUBMIVANTA Icon"
      >
        <defs>
          {/* Intake fold: Deep Indigo to Royal Violet */}
          <linearGradient id={gradIntake} x1="4" y1="6" x2="20" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>

          {/* Tracking wing: Electric Cyan to Sky Blue */}
          <linearGradient id={gradTrack} x1="36" y1="6" x2="20" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>

          {/* Completion check / apex: Emerald Mint */}
          <linearGradient id={gradComplete} x1="14" y1="18" x2="26" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>

          {/* Center glow pulse */}
          <radialGradient id={gradGlow} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer Tech Shield / Base Polygon */}
        <path
          d="M20 3L6 9.5V21C6 28.5 12 35.2 20 37.5C28 35.2 34 28.5 34 21V9.5L20 3Z"
          fill="#0F172A"
          fillOpacity="0.4"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth="1.2"
        />

        {/* Left Wing - "Collect" Fold */}
        <path
          d="M20 5.5L8 11.2V20.5C8 26.5 13 32 20 34.5V18.5L12.5 14.5L20 5.5Z"
          fill={`url(#${gradIntake})`}
        />

        {/* Right Wing - "Track" Wing */}
        <path
          d="M20 5.5L32 11.2V20.5C32 26.5 27 32 20 34.5V18.5L27.5 14.5L20 5.5Z"
          fill={`url(#${gradTrack})`}
        />

        {/* Tracking Telemetry Nodes (Data Points) */}
        <circle cx="20" cy="18.5" r="2" fill="#FFFFFF" />
        <circle cx="28" cy="14" r="1.5" fill="#67E8F9" />
        <circle cx="12" cy="14" r="1.5" fill="#C4B5FD" />
        <path
          d="M12 14L20 18.5L28 14"
          stroke="rgba(255, 255, 255, 0.6)"
          strokeWidth="1"
          strokeDasharray="2 1.5"
        />

        {/* Central Completion Crest / Checkmark ("Complete") */}
        <path
          d="M15 22.5L18.5 26L25.5 18"
          stroke={`url(#${gradComplete})`}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/**
 * Reusable SUBMIVANTA Logo Component
 * Supports multiple variants:
 * - 'full': Logo mark + SUBMIVANTA title + "Collect. Track. Complete." tagline
 * - 'compact' or 'header': Logo mark + SUBMIVANTA title (no tagline)
 * - 'icon': Just the brand mark
 * - 'sidebar': Sidebar optimized (compact logo + responsive text)
 */
export const SubmivantaLogo = ({
  variant = 'compact',
  size = 'md',
  light = false,
  showTagline = false,
  className = '',
  customIconSize,
}) => {
  const iconSizes = {
    sm: 26,
    md: 32,
    lg: 42,
    xl: 52,
  };

  const actualIconSize = customIconSize || iconSizes[size] || 32;
  const isFull = variant === 'full' || showTagline;

  if (variant === 'icon') {
    return <SubmivantaIcon size={actualIconSize} className={className} />;
  }

  return (
    <div className={`submivanta-logo submivanta-${size} ${className}`}>
      <SubmivantaIcon size={actualIconSize} />
      <div className="submivanta-text-group">
        <span className={`submivanta-brand-name ${light ? 'submivanta-text-light' : ''}`}>
          <span className="submivanta-name-submi">SUBMI</span>
          <span className="submivanta-name-vanta">VANTA</span>
        </span>
        {isFull && (
          <span className={`submivanta-tagline ${light ? 'submivanta-tagline-light' : ''}`}>
            Collect. Track. Complete.
          </span>
        )}
      </div>
    </div>
  );
};

export default SubmivantaLogo;

