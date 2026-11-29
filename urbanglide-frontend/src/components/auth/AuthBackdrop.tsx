import { motion, useReducedMotion } from 'framer-motion'

export default function AuthBackdrop() {
  const reduceMotion = useReducedMotion()

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_10%,rgba(16,54,94,0.55),transparent_60%),linear-gradient(180deg,#07101f_0%,#080d19_70%,#050914_100%)]" />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full opacity-70"
        fill="none"
      >
        <defs>
          <linearGradient id="auth-city-sky" x1="720" y1="0" x2="720" y2="850" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0B1830" />
            <stop offset="1" stopColor="#080D19" />
          </linearGradient>
          <linearGradient id="auth-road-glow" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#00D4FF" stopOpacity="0" />
            <stop offset=".5" stopColor="#00D4FF" stopOpacity=".9" />
            <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="auth-light">
            <stop stopColor="#00D4FF" stopOpacity=".55" />
            <stop offset="1" stopColor="#00D4FF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path fill="url(#auth-city-sky)" d="M0 0h1440v900H0z" />
        <circle cx="1090" cy="210" r="220" fill="#7C3AED" fillOpacity=".08" />
        <circle cx="320" cy="310" r="250" fill="#00D4FF" fillOpacity=".07" />

        <g fill="#0B162B" stroke="#1D3151" strokeOpacity=".7">
          <path d="M35 458h130v342H35zM181 380h112v420H181zM310 497h90v303h-90z" />
          <path d="M424 335h145v465H424zM590 453h99v347h-99zM715 396h132v404H715z" />
          <path d="M872 470h105v330H872zM1000 345h142v455h-142zM1167 424h111v376h-111zM1301 374h104v426h-104z" />
        </g>
        <g fill="#00D4FF" fillOpacity=".25">
          <path d="M62 492h14v22H62zM100 492h14v22h-14zM62 545h14v22H62zM100 545h14v22h-14zM210 420h13v23h-13zM251 420h13v23h-13zM210 474h13v23h-13zM251 474h13v23h-13z" />
          <path d="M458 375h14v24h-14zM506 375h14v24h-14zM458 431h14v24h-14zM506 431h14v24h-14zM750 436h13v22h-13zM797 436h13v22h-13z" />
          <path d="M1034 390h14v24h-14zM1082 390h14v24h-14zM1034 446h14v24h-14zM1082 446h14v24h-14zM1200 468h13v22h-13zM1244 468h13v22h-13z" />
        </g>

        <path d="M0 732h1440v168H0z" fill="#070B14" />
        <path d="M0 729h1440" stroke="#253756" strokeWidth="4" />
        <path d="M0 824h1440" stroke="#15243D" strokeWidth="2" />
        <path d="M0 780h1440" stroke="#17304F" strokeDasharray="64 52" strokeWidth="4" />
        <motion.path
          d="M0 721c250-22 456 30 720 7 280-25 450-22 720 2"
          stroke="url(#auth-road-glow)"
          strokeWidth="3"
          strokeDasharray="14 12"
          animate={reduceMotion ? undefined : { strokeDashoffset: [0, -104] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
        />

        <motion.g
          initial={false}
          animate={reduceMotion ? { x: 900 } : { x: [-180, 1500] }}
          transition={reduceMotion ? undefined : { duration: 18, repeat: Infinity, ease: 'linear' }}
          transform="translate(0 0)"
        >
          <g transform="translate(0 670)">
            <path d="M12 30h104l17 28H0l12-28Z" fill="#122746" stroke="#00D4FF" strokeOpacity=".8" strokeWidth="2" />
            <path d="m31 29 15-20h43l17 20H31Z" fill="#1B3456" stroke="#00D4FF" strokeOpacity=".55" strokeWidth="2" />
            <path d="M49 13h18v14H39l10-14ZM73 13h14l12 14H73V13Z" fill="#00D4FF" fillOpacity=".45" />
            <path d="M119 37h15v8h-15z" fill="#00D4FF" />
            <path d="M0 38h9v8H0z" fill="#FB7185" />
            <circle cx="28" cy="59" r="10" fill="#050914" stroke="#395070" strokeWidth="4" />
            <circle cx="104" cy="59" r="10" fill="#050914" stroke="#395070" strokeWidth="4" />
          </g>
        </motion.g>

        {[160, 360, 610, 910, 1240].map((x, index) => (
          <motion.circle
            key={x}
            cx={x}
            cy={index % 2 === 0 ? 640 : 610}
            r="20"
            fill="url(#auth-light)"
            animate={reduceMotion ? undefined : { opacity: [0.35, 0.8, 0.35], scale: [0.8, 1.15, 0.8] }}
            transition={{ duration: 3 + index * 0.35, repeat: Infinity, delay: index * 0.3 }}
          />
        ))}
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-[#050914]/15 via-[#050914]/25 to-[#050914]/65" />
    </div>
  )
}
