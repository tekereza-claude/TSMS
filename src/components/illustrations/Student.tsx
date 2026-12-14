"use client"

import { useId, type ComponentType, type SVGProps } from "react"

// Decorative pieces shared by the landing page hero and the auth pages.

type Icon = ComponentType<SVGProps<SVGSVGElement>>

const BUBBLE_SIZES = {
  sm: { box: "h-10 w-10", icon: "h-5 w-5" },
  md: { box: "h-14 w-14", icon: "h-6 w-6" },
  lg: { box: "h-[4.5rem] w-[4.5rem]", icon: "h-8 w-8" },
} as const

// A glossy, sphere-like icon bubble: a lit radial gradient plus inner shadows.
export function GlossyBubble({
  icon: BIcon,
  className,
  delay,
  size = "md",
  tone = "blue",
}: {
  icon: Icon
  className: string
  delay: string
  size?: keyof typeof BUBBLE_SIZES
  tone?: "blue" | "white"
}) {
  const blue = tone === "blue"
  return (
    <span
      className={`absolute flex items-center justify-center rounded-full motion-safe:animate-float ${BUBBLE_SIZES[size].box} ${
        blue ? "text-white" : "text-blue-600"
      } ${className}`}
      style={{
        animationDelay: delay,
        background: blue
          ? "radial-gradient(circle at 32% 26%, #b9d5ff 0%, #4f8bff 28%, #1d4ed8 62%, #142f8f 100%)"
          : "radial-gradient(circle at 32% 26%, #ffffff 0%, #f1f6ff 45%, #c9dbff 100%)",
        boxShadow: blue
          ? "0 14px 28px rgba(20, 47, 143, 0.35), inset 0 -6px 12px rgba(8, 20, 80, 0.35), inset 0 6px 10px rgba(255, 255, 255, 0.35)"
          : "0 14px 28px rgba(20, 47, 143, 0.2), inset 0 -6px 12px rgba(80, 120, 200, 0.25)",
      }}
    >
      <BIcon className={`${BUBBLE_SIZES[size].icon} drop-shadow`} />
    </span>
  )
}

// Flat illustration of a student with headphones holding a tablet (decorative).
export function StudentIllustration({ className }: { className?: string }) {
  const skin = "#f3c7a3"
  const skinShade = "#e2ab84"
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const sweater = `sweater-${uid}`
  const screen = `screen-${uid}`
  return (
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" className={className}>
      <defs>
        <linearGradient id={sweater} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id={screen} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#67e8f9" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>

      {/* Body */}
      <path d="M38 200 C40 152 68 134 100 134 C132 134 160 152 162 200 Z" fill={`url(#${sweater})`} />
      <rect x="91" y="110" width="18" height="28" rx="8" fill={skinShade} />
      <path d="M82 135 Q100 156 118 135 L113 131 Q100 146 87 131 Z" fill="#dbeafe" />

      {/* Head */}
      <ellipse cx="100" cy="88" rx="26" ry="29" fill={skin} />
      {/* Hair */}
      <path d="M72 86 C66 56 84 46 102 47 C122 48 136 60 129 88 C127 76 120 68 108 66 C96 72 84 70 76 74 C74 78 73 82 72 86 Z" fill="#1e293b" />
      {/* Face */}
      <ellipse cx="90" cy="91" rx="2.6" ry="3.3" fill="#1e293b" />
      <ellipse cx="110" cy="91" rx="2.6" ry="3.3" fill="#1e293b" />
      <path d="M85 83 Q90 80 95 83" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M105 83 Q110 80 115 83" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <circle cx="84" cy="100" r="4" fill="#f9a8a8" opacity="0.55" />
      <circle cx="116" cy="100" r="4" fill="#f9a8a8" opacity="0.55" />
      <path d="M93 103 Q100 109 107 103" stroke="#9a3412" strokeWidth="2" fill="none" strokeLinecap="round" />

      {/* Headphones */}
      <path d="M69 92 C64 48 136 48 131 92" stroke="#1e3a8a" strokeWidth="6" fill="none" strokeLinecap="round" />
      <rect x="61" y="80" width="15" height="27" rx="7.5" fill="#1d4ed8" />
      <rect x="124" y="80" width="15" height="27" rx="7.5" fill="#1d4ed8" />
      <rect x="64" y="85" width="4" height="16" rx="2" fill="#67e8f9" />
      <rect x="132" y="85" width="4" height="16" rx="2" fill="#67e8f9" />
      <path d="M69 105 Q72 119 88 118" stroke="#1e3a8a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="90" cy="118" r="3.2" fill="#1e3a8a" />

      {/* Arms and tablet */}
      <path d="M50 196 Q56 172 72 170" stroke={`url(#${sweater})`} strokeWidth="16" fill="none" strokeLinecap="round" />
      <path d="M150 196 Q146 170 130 164" stroke={`url(#${sweater})`} strokeWidth="16" fill="none" strokeLinecap="round" />
      <g transform="rotate(-8 100 172)">
        <rect x="68" y="150" width="66" height="46" rx="7" fill="#0f172a" />
        <rect x="72" y="154" width="58" height="38" rx="4" fill={`url(#${screen})`} />
        <rect x="78" y="160" width="24" height="4" rx="2" fill="#ffffff" opacity="0.85" />
        <rect x="78" y="168" width="40" height="3" rx="1.5" fill="#ffffff" opacity="0.55" />
        <rect x="78" y="175" width="32" height="3" rx="1.5" fill="#ffffff" opacity="0.55" />
        <circle cx="121" cy="182" r="5" fill="#ffffff" opacity="0.8" />
      </g>
      <circle cx="72" cy="172" r="7.5" fill={skin} />
      <circle cx="131" cy="165" r="7.5" fill={skin} />
    </svg>
  )
}
