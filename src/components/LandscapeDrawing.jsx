/** Drawn fields of Casal do Muxarro (from mockups/round-1/opcao-a-cartaz.html), used behind the hero. */
function LandscapeDrawing({ className }) {
  return (
    <svg className={className} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="land-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f6f9e" /><stop offset=".55" stopColor="#9fbad0" /><stop offset="1" stopColor="#d5d9c6" /></linearGradient>
        <linearGradient id="land-g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f7a45" /><stop offset="1" stopColor="#4a5a2c" /></linearGradient>
        <linearGradient id="land-g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#58682f" /><stop offset="1" stopColor="#2f3b1b" /></linearGradient>
        <linearGradient id="land-g3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a6a3a" /><stop offset="1" stopColor="#2a2a14" /></linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#land-sky)" />
      <path d="M0 470 C200 430 380 450 560 430 S920 400 1100 420 S1420 440 1600 410 V1000 H0Z" fill="#8a9466" opacity=".75" />
      <path d="M0 540 C220 490 420 520 640 490 S1000 450 1220 480 S1480 520 1600 500 V1000 H0Z" fill="url(#land-g1)" />
      <path d="M0 520 q30 -30 60 0 q30 -26 60 0 q24 -34 60 -2 q30 -24 56 2 V560 H0Z" fill="#2f3b1b" />
      <path d="M1100 480 q30 -36 64 -4 q28 -30 60 0 q36 -28 70 4 V520 H1100Z" fill="#2f3b1b" />
      <path d="M0 650 C260 600 520 640 800 610 S1300 590 1600 630 V1000 H0Z" fill="url(#land-g2)" />
      <path d="M0 780 C300 740 600 770 900 750 S1400 730 1600 770 V1000 H0Z" fill="url(#land-g3)" />
      <g stroke="#a79a62" strokeWidth="3" opacity=".55">
        <path d="M80 1000 L90 760 M130 1000 L150 740 M210 1000 L200 770 M1380 1000 L1400 750 M1450 1000 L1440 770 M1520 1000 L1545 740" />
      </g>
    </svg>
  )
}

export default LandscapeDrawing
