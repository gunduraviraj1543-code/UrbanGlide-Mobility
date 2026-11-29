import { motion, useReducedMotion } from 'framer-motion'
import { FiAward, FiStar, FiZap } from 'react-icons/fi'

export function DashboardAmbient() {
  const reduceMotion = useReducedMotion()

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_12%,rgba(0,212,255,0.055),transparent_35%),radial-gradient(ellipse_at_18%_72%,rgba(124,58,237,0.05),transparent_34%)]" />
      <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute bottom-0 right-0 h-[78%] w-full opacity-[0.12]">
        <path d="M470 700 760 0h110L640 700h-170Z" fill="#152B49" />
        <path d="m565 700 265-700" stroke="#00D4FF" strokeOpacity=".3" strokeWidth="2" strokeDasharray="12 14" />
        <path d="M0 568c195-70 313 71 480 14s268-180 410-119 208 36 310-2" stroke="#223A5D" strokeWidth="2" />
        <motion.path
          d="M0 568c195-70 313 71 480 14s268-180 410-119 208 36 310-2"
          stroke="#00D4FF"
          strokeOpacity=".8"
          strokeWidth="2"
          strokeDasharray="7 12"
          animate={reduceMotion ? undefined : { strokeDashoffset: [0, -76] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
        />
        {!reduceMotion && (
          <motion.circle
            r="5"
            fill="#67E8F9"
            animate={{ offsetDistance: ['0%', '100%'] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            style={{ offsetPath: 'path("M0 568c195-70 313 71 480 14s268-180 410-119 208 36 310-2")' }}
          />
        )}
      </svg>
      <motion.div
        className="absolute -right-20 top-1/4 h-64 w-64 rounded-full bg-cyan-400/[0.035] blur-3xl"
        animate={reduceMotion ? undefined : { y: [0, 24, 0], x: [0, -14, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  )
}

export function VehicleIllustration({ type }: { type: 'bike' | 'auto' | 'mini' | 'sedan' }) {
  const reduceMotion = useReducedMotion()
  const isBike = type === 'bike'
  const isAuto = type === 'auto'
  const isSedan = type === 'sedan'

  return (
    <motion.div
      aria-hidden="true"
      className="relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border"
      style={{ borderColor: isBike ? 'rgba(0,212,255,.2)' : isAuto ? 'rgba(245,158,11,.22)' : isSedan ? 'rgba(167,139,250,.22)' : 'rgba(16,185,129,.2)', background: 'linear-gradient(145deg, rgba(255,255,255,.045), rgba(4,10,20,.36))' }}
      animate={reduceMotion ? undefined : { y: [0, -2, 0] }}
      transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
    >
      <div className="absolute bottom-2 left-2 right-2 h-px bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent" />
      <svg viewBox="0 0 120 64" className="h-14 w-[5.5rem]" fill="none">
        {isBike ? (
          <g stroke="#67E8F9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="27" cy="45" r="11" strokeWidth="2.5" />
            <circle cx="91" cy="45" r="11" strokeWidth="2.5" />
            <path d="m27 45 18-21 17 21H27Zm18-21 15 1 11 20H45m17 0 13-21h16" strokeWidth="3" />
            <path d="M40 20h13m30 1h10m-1 0 6-7m-39 9-5-7" strokeWidth="3" />
            <path d="m56 22 17-2 8 4-10 4-13-2" fill="#0891B2" strokeWidth="1.5" />
            <circle cx="27" cy="45" r="3" fill="#CFFAFE" stroke="none" />
            <circle cx="91" cy="45" r="3" fill="#CFFAFE" stroke="none" />
          </g>
        ) : isAuto ? (
          <g stroke="#FBBF24" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="27" cy="48" r="8" strokeWidth="2.5" />
            <circle cx="88" cy="48" r="8" strokeWidth="2.5" />
            <circle cx="101" cy="48" r="6" strokeWidth="2.5" />
            <path d="M18 45V31l9-5 8-13h37l12 15 12 4 9 9v5H18Z" fill="#78350F" fillOpacity=".42" strokeWidth="2.5" />
            <path d="M39 15 33 27h23V15H39Zm21 0v12h21l-9-12H60Z" fill="#FDE68A" fillOpacity=".26" strokeWidth="1.5" />
            <path d="M37 33h50m-49 4h43" strokeWidth="2" />
            <path d="M19 36h7m73-3 7 3" strokeWidth="3" />
          </g>
        ) : (
          <g stroke={isSedan ? '#C4B5FD' : '#6EE7B7'} strokeLinecap="round" strokeLinejoin="round">
            <path d={isSedan ? 'M15 42v-9l10-4 14-14h39l17 14 10 4v9H15Z' : 'M21 42v-9l10-4 12-13h31l13 13 10 4v9H21Z'} fill={isSedan ? '#6D28D9' : '#047857'} fillOpacity=".35" strokeWidth="2.5" />
            {isSedan ? (
              <path d="m43 18-11 12h24V18H43Zm17 0v12h27L76 18H60Z" fill="#DDD6FE" fillOpacity=".3" strokeWidth="1.5" />
            ) : (
              <path d="M45 19 34 30h25V19H45Zm19 0v11h21L75 19H64Z" fill="#D1FAE5" fillOpacity=".3" strokeWidth="1.5" />
            )}
            <circle cx="34" cy="43" r="8" fill="#07101F" strokeWidth="2.5" />
            <circle cx="88" cy="43" r="8" fill="#07101F" strokeWidth="2.5" />
            <circle cx="34" cy="43" r="3" fill="#CBD5E1" stroke="none" />
            <circle cx="88" cy="43" r="3" fill="#CBD5E1" stroke="none" />
            <path d="M17 34h10m69 0h7" strokeWidth="3" />
          </g>
        )}
      </svg>
    </motion.div>
  )
}

export function PassIllustration({ name, index }: { name: string; index: number }) {
  const reduceMotion = useReducedMotion()
  const icons = [FiZap, FiStar, FiAward]
  const Icon = icons[Math.min(index, icons.length - 1)] ?? FiAward
  const colors = [
    { main: '#22D3EE', soft: 'rgba(34,211,238,.18)' },
    { main: '#A78BFA', soft: 'rgba(167,139,250,.2)' },
    { main: '#FBBF24', soft: 'rgba(251,191,36,.18)' },
  ]
  const color = colors[Math.min(index, colors.length - 1)] ?? colors[2]!

  return (
    <div className="relative mb-5 flex h-28 items-center justify-center overflow-hidden rounded-2xl border"
      style={{ borderColor: `${color.main}33`, background: `radial-gradient(ellipse at 50% 120%, ${color.soft}, transparent 72%), linear-gradient(135deg, rgba(15,27,48,.94), rgba(8,13,25,.96))` }}>
      <motion.div
        className="absolute h-20 w-20 rounded-full blur-2xl"
        style={{ background: color.soft }}
        animate={reduceMotion ? undefined : { scale: [0.85, 1.2, 0.85], opacity: [0.45, 0.9, 0.45] }}
        transition={{ duration: 3, repeat: Infinity, delay: index * 0.35 }}
      />
      <motion.div
        className="relative flex h-16 w-24 items-center justify-center rounded-xl border shadow-lg"
        style={{ borderColor: `${color.main}66`, background: `linear-gradient(135deg, ${color.soft}, rgba(8,13,25,.9))`, boxShadow: `0 8px 30px ${color.soft}` }}
        animate={reduceMotion ? undefined : { y: [0, -5, 0], rotate: [-2, 2, -2] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: index * 0.25 }}
      >
        <div className="absolute -left-1.5 h-3 w-3 rounded-full bg-[#080D19]" />
        <div className="absolute -right-1.5 h-3 w-3 rounded-full bg-[#080D19]" />
        <div className="flex flex-col items-center gap-1">
          <Icon className="h-5 w-5" style={{ color: color.main }} />
          <span className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: color.main }}>{name}</span>
        </div>
      </motion.div>
      {!reduceMotion && [0, 1, 2, 3].map((sparkle) => (
        <motion.span
          key={sparkle}
          className="absolute h-1 w-1 rounded-full"
          style={{ left: `${18 + sparkle * 20}%`, top: `${24 + (sparkle % 2) * 42}%`, background: color.main }}
          animate={{ opacity: [0.15, 0.9, 0.15], scale: [0.7, 1.4, 0.7] }}
          transition={{ duration: 2.1, repeat: Infinity, delay: sparkle * 0.4 }}
        />
      ))}
    </div>
  )
}
