import type { ReactNode } from 'react'

/**
 * Cover drawings, one per subject (`art` in shared/catalog.json).
 * A drawing lives in a 300 x 330 box; its planes take the colours of the cover through the classes
 * a, b and c, `l` is a line and `x` is lettering in the text colour (see .cover in index.css).
 */
type Art = {
  /** Cover, text and lines, then the three planes. */
  colors: [bg: string, ink: string, a: string, b: string, c: string]
  drawing: ReactNode
}

const WHITE = '#ffffff'
const INK = '#17150f'
const SUN = '#ffc933'

export const ART: Record<string, Art> = {
  algebra: {
    colors: ['#2647e8', WHITE, '#5f7bff', SUN, '#ff6b4a'],
    drawing: (
      <>
        <path className="l" d="M8 250H292" />
        <path className="a" d="M30 30C80 384 220 384 270 30Z" />
        <path className="l" d="M150 6V322M30 30C80 384 220 384 270 30" />
        <circle className="b" cx="83" cy="250" r="15" />
        <circle className="b" cx="217" cy="250" r="15" />
        <circle className="c" cx="150" cy="295" r="15" />
      </>
    ),
  },
  geometry: {
    colors: ['#6b3fd4', WHITE, '#b79bff', SUN, '#ff6b9d'],
    drawing: (
      <>
        <path className="a" d="M24 300L150 34L276 300Z" />
        <circle className="b" cx="150" cy="221" r="79" />
        <path className="c" d="M94 165H206V277H94Z" />
        <path className="l" d="M150 34V300M24 300L206 165" />
      </>
    ),
  },
  math: {
    colors: ['#ece6d3', INK, '#2647e8', '#ff5a36', SUN],
    drawing: (
      <>
        <circle className="a" cx="150" cy="168" r="128" />
        <path className="b" d="M150 168V40A128 128 0 0 1 261 232Z" />
        <path className="c" d="M150 168L261 232A128 128 0 0 1 150 296Z" />
        <path className="l" d="M150 40V296M39 104L261 232M39 232L261 104" />
      </>
    ),
  },
  informatics: {
    colors: ['#151d3b', WHITE, '#ff5a8a', '#45d6c9', '#3b52c4'],
    drawing: (
      <>
        <path className="l" d="M150 58V98M150 206V240M234 152H270V276H216M150 302V326" />
        <rect className="b" x="86" y="12" width="128" height="50" rx="25" />
        <path className="a" d="M150 92L238 152L150 212L62 152Z" />
        <rect className="c" x="82" y="240" width="136" height="66" />
        <path className="l" d="M104 264H196M104 284H160" />
      </>
    ),
  },
  physics: {
    colors: ['#ff5a36', '#1d0d06', '#ffd9c9', '#1d0d06', '#ffb13b'],
    drawing: (
      <>
        <path className="c" d="M20 20H280V48H20Z" />
        <path className="l" d="M114 48V226M164 48V226M214 48V226M264 48V226M58 48L14 180M72 184A130 130 0 0 1 64 232" />
        <circle className="a" cx="114" cy="248" r="25" />
        <circle className="a" cx="164" cy="248" r="25" />
        <circle className="a" cx="214" cy="248" r="25" />
        <circle className="a" cx="264" cy="248" r="25" />
        <circle className="b" cx="24" cy="206" r="25" />
      </>
    ),
  },
  chemistry: {
    colors: ['#d5f05a', '#1b2a05', WHITE, '#19a37c', '#ff5a36'],
    drawing: (
      <>
        <path className="a" d="M120 26H180V128L258 280Q266 310 234 310H66Q34 310 42 280L120 128Z" />
        <path className="b" d="M82 202H218L258 280Q266 310 234 310H66Q34 310 42 280Z" />
        <path className="l" d="M104 26H196M120 26V128L42 280Q34 310 66 310H234Q266 310 258 280L180 128V26" />
        <circle className="c" cx="124" cy="256" r="16" />
        <circle className="c" cx="178" cy="234" r="11" />
        <circle className="c" cx="194" cy="276" r="9" />
        <circle className="c" cx="150" cy="170" r="9" />
      </>
    ),
  },
  biology: {
    colors: ['#0b7a4c', WHITE, '#8fe0a8', '#ffd34d', '#0a5f3d'],
    drawing: (
      <>
        <path className="a" d="M58 78C110 0 240 20 270 110S250 300 160 310 0 210 58 78Z" />
        <path className="l" d="M74 92C120 26 226 38 252 118S234 284 160 292 24 204 74 92Z" />
        <circle className="b" cx="172" cy="156" r="54" />
        <circle className="c" cx="186" cy="146" r="20" />
        <rect className="c" x="76" y="126" width="58" height="26" rx="13" transform="rotate(-50 105 139)" />
        <rect className="c" x="120" y="236" width="62" height="26" rx="13" transform="rotate(14 150 250)" />
        <circle className="b" cx="222" cy="242" r="12" />
        <circle className="b" cx="84" cy="208" r="9" />
        <circle className="b" cx="132" cy="70" r="9" />
      </>
    ),
  },
  geography: {
    colors: ['#0c6a86', WHITE, '#8ed8ec', '#2fa7c7', '#ffd34d'],
    drawing: (
      <>
        <circle className="a" cx="150" cy="168" r="132" />
        <path className="b" d="M32 108H268A132 132 0 0 1 268 228H32A132 132 0 0 1 32 108Z" />
        <path className="c" d="M82 138C108 96 170 114 176 152S150 212 132 252 68 190 82 138ZM206 132C236 126 252 160 240 190S200 176 206 132Z" />
        <path className="l" d="M18 168H282M150 36V300M150 36C68 106 68 230 150 300M150 36C232 106 232 230 150 300" />
      </>
    ),
  },
  kzHistory: {
    colors: ['#e9a23b', '#2c1703', '#a8431f', '#1e7d8c', '#fbe3b5'],
    drawing: (
      <>
        <path className="c" d="M96 72Q150 -10 204 72V106H96Z" />
        <path className="a" d="M34 98H266V312H34Z" />
        <path className="b" d="M84 312V184Q92 138 150 120Q208 138 216 184V312Z" />
        <path className="c" d="M116 312V224Q150 180 184 224V312Z" />
        <path className="l" d="M34 98H266M50 120V312M250 120V312M20 312H280" />
      </>
    ),
  },
  worldHistory: {
    colors: ['#f1d7c4', '#2b1410', '#d9603b', WHITE, '#7c2f22'],
    drawing: (
      <>
        <path className="a" d="M22 106L150 24L278 106Z" />
        <circle className="b" cx="150" cy="76" r="17" />
        <path className="c" d="M30 106H270V130H30ZM30 276H270V310H30Z" />
        <path className="b" d="M48 130H84V276H48ZM108 130H144V276H108ZM156 130H192V276H156ZM216 130H252V276H216Z" />
        <path className="l" d="M60 142V264M72 142V264M120 142V264M132 142V264M168 142V264M180 142V264M228 142V264M240 142V264" />
      </>
    ),
  },
  law: {
    colors: ['#22405c', WHITE, '#f0b544', '#7fb2d9', '#f0b544'],
    drawing: (
      <>
        <path className="l" d="M150 30V286M44 84H256M66 84L22 196M66 84L110 196M234 84L190 196M234 84L278 196" />
        <path className="a" d="M14 196H118A52 52 0 0 1 14 196ZM182 196H286A52 52 0 0 1 182 196Z" />
        <circle className="b" cx="150" cy="42" r="21" />
        <path className="c" d="M84 286H216V312H84Z" />
      </>
    ),
  },
  society: {
    colors: ['#ffd9e0', '#3b0d22', '#e0345f', '#2a5bd7', '#ffb020'],
    drawing: (
      <>
        <circle className="b" cx="74" cy="112" r="40" />
        <path className="b" d="M4 292V246A70 70 0 0 1 144 246V292Z" />
        <circle className="c" cx="226" cy="112" r="40" />
        <path className="c" d="M156 292V246A70 70 0 0 1 296 246V292Z" />
        <circle className="a" cx="150" cy="128" r="48" />
        <path className="a" d="M66 312V284A84 84 0 0 1 234 284V312Z" />
      </>
    ),
  },
  russian: {
    colors: ['#c4213c', WHITE, WHITE, '#ff8a7a', WHITE],
    drawing: (
      <>
        <circle className="b" cx="212" cy="96" r="82" />
        <text className="a" x="14" y="304" fontSize="352">{'\u042A'}</text>
      </>
    ),
  },
  ruLiterature: {
    colors: ['#f4e9d8', '#2a1a12', '#1f4d46', '#e05a33', WHITE],
    drawing: (
      <>
        <path className="a" d="M20 226Q86 190 150 226Q214 190 280 226V308Q214 276 150 308Q86 276 20 308Z" />
        <path className="c" d="M36 208Q92 180 150 212V290Q92 260 36 286ZM264 208Q208 180 150 212V290Q208 260 264 286Z" />
        <path className="b" d="M256 12C168 20 112 90 104 186C176 174 246 112 256 12Z" />
        <path className="l" d="M236 40C176 82 128 140 100 218M150 212V290" />
      </>
    ),
  },
  kazakh: {
    colors: ['#1fa9cc', '#04222b', '#fff2a8', '#0a7391', '#ffe14d'],
    drawing: (
      <>
        <path className="b" d="M6 318C40 176 104 176 150 246S262 312 294 170V318Z" />
        <text className="a" x="34" y="250" fontSize="290">{'\u049A'}</text>
      </>
    ),
  },
  kzLiterature: {
    colors: ['#37b3e6', '#08293a', WHITE, '#ffd34d', '#63d29a'],
    drawing: (
      <>
        <circle className="b" cx="210" cy="84" r="62" />
        <path className="c" d="M-60 250C50 164 150 200 360 130V330H-60Z" />
        <path className="a" d="M46 306V232C56 176 186 176 196 232V306Z" />
        <path className="l" d="M46 238H196M68 238L98 306M110 238L80 306M134 238L164 306M178 238L148 306M100 192Q121 176 142 192" />
        <path className="b" d="M110 306V256H138V306Z" />
      </>
    ),
  },
  english: {
    colors: ['#f7b6d2', '#3a0f2c', WHITE, '#ff7ab0', WHITE],
    drawing: (
      <>
        <path className="a" d="M18 34H214V166H104L58 212V166H18Z" />
        <path className="b" d="M90 184H286V302H252V330L206 302H90Z" />
        <text className="x" x="48" y="124" fontSize="66">do</text>
        <text className="x" x="108" y="260" fontSize="54">doing</text>
      </>
    ),
  },
  german: {
    colors: ['#ffce3a', INK, '#e2372b', WHITE, INK],
    drawing: (
      <>
        <path className="a" d="M18 62H282V296H18Z" />
        <circle className="c" cx="92" cy="40" r="22" />
        <circle className="c" cx="208" cy="40" r="22" />
        <text className="b" x="68" y="276" fontSize="270">{'\u00DF'}</text>
      </>
    ),
  },
  french: {
    colors: ['#f2efe6', '#14213f', '#2f55d4', '#e8413c', WHITE],
    drawing: (
      <>
        <path className="a" d="M150 10L204 190L262 314H218Q206 246 150 246T82 314H38L96 190Z" />
        <path className="b" d="M84 186H216V208H84ZM112 108H188V126H112Z" />
        <path className="l" d="M150 10V-4M104 208L196 246M196 208L104 246" />
      </>
    ),
  },
  reading: {
    colors: ['#ffdf6b', '#2b2205', '#ff6a3d', WHITE, '#2aa39b'],
    drawing: (
      <>
        <rect className="a" x="26" y="26" width="112" height="112" rx="12" />
        <rect className="c" x="162" y="26" width="112" height="112" rx="12" />
        <text className="b" x="48" y="112" fontSize="86">{'\u0410'}</text>
        <text className="b" x="188" y="112" fontSize="86">{'\u0411'}</text>
        <path className="b" d="M20 186Q90 158 150 192Q210 158 280 186V300Q210 272 150 306Q90 272 20 300Z" />
        <path className="l" d="M150 192V306M48 210Q90 200 124 214M48 240Q90 230 124 244M252 210Q210 200 176 214M252 240Q210 230 176 244" />
      </>
    ),
  },
  music: {
    colors: ['#3a1d6e', WHITE, '#ff9a3c', '#ff5d8f', '#ffd34d'],
    drawing: (
      <>
        <path className="l" d="M6 90H294M6 132H294M6 174H294M6 216H294M6 258H294" />
        <path className="a" d="M104 58L244 30V72L104 100Z" />
        <path className="a" d="M104 58H118V250H104ZM230 36H244V218H230Z" />
        <ellipse className="b" cx="84" cy="250" rx="36" ry="27" transform="rotate(-18 84 250)" />
        <ellipse className="c" cx="210" cy="218" rx="36" ry="27" transform="rotate(-18 210 218)" />
      </>
    ),
  },
  visualArts: {
    colors: ['#1d1b1a', WHITE, '#f3e3c8', '#ff5a36', '#3fb6f0'],
    drawing: (
      <>
        <path className="a" d="M150 36C240 36 290 96 286 168S236 236 204 232 168 268 176 290 150 314 118 306C40 288 10 226 16 160S76 36 150 36Z" />
        <circle className="b" cx="88" cy="120" r="25" />
        <circle className="c" cx="160" cy="86" r="25" />
        <circle fill="#ffc933" cx="230" cy="126" r="25" />
        <circle fill="#19a37c" cx="72" cy="198" r="25" />
        <circle fill="#1d1b1a" cx="134" cy="244" r="19" />
      </>
    ),
  },
  crafts: {
    colors: ['#f08a24', '#2a1302', '#2a1302', '#ffe0ad', '#ffe0ad'],
    drawing: (
      <>
        <g className="a">
          {[0, 45, 90, 135].map((r) => (
            <rect key={r} x="126" y="26" width="48" height="276" rx="6" transform={`rotate(${r} 150 164)`} />
          ))}
        </g>
        <circle className="a" cx="150" cy="164" r="104" />
        <circle className="b" cx="150" cy="164" r="68" />
        <path className="a" d="M150 124L185 144V184L150 204L115 184V144Z" />
      </>
    ),
  },
  sport: {
    colors: ['#1a7d55', WHITE, '#ff8a3d', WHITE, '#146b48'],
    drawing: (
      <>
        <path className="c" d="M-60 226H360V460H-60Z" />
        <path className="l" d="M-60 226H360" />
        <circle className="a" cx="150" cy="156" r="122" />
        <path className="l" d="M150 34V278M28 156H272M62 70C118 116 118 196 62 242M238 70C182 116 182 196 238 242" />
      </>
    ),
  },
  safety: {
    colors: ['#ffffff', '#5a0f10', '#e5322d', '#f6c9c4', '#e5322d'],
    drawing: (
      <>
        <circle className="a" cx="150" cy="164" r="134" />
        <path className="b" d="M124 30H176V298H124ZM16 138H284V190H16Z" />
        <circle fill="#ffffff" cx="150" cy="164" r="66" />
        <path className="c" d="M134 122H166V148H192V180H166V206H134V180H108V148H134Z" />
      </>
    ),
  },
  selfKnowledge: {
    colors: ['#ffb7a1', '#41140d', '#7a2b6b', '#ffe27a', '#ff6f52'],
    drawing: (
      <>
        <path className="a" d="M90 314V250C36 214 22 138 62 84S176 16 232 66C262 94 262 126 262 142L286 192H260V232Q258 256 226 254H206V314Z" />
        <circle className="b" cx="150" cy="140" r="58" />
        <path className="c" d="M150 178C104 148 110 112 132 110Q146 110 150 124Q154 110 168 110C190 112 196 148 150 178Z" />
      </>
    ),
  },
  astronomy: {
    colors: ['#0e1030', WHITE, '#ff8f4a', '#8c6bff', '#ffd34d'],
    drawing: (
      <>
        <circle className="a" cx="150" cy="168" r="84" />
        <path className="b" d="M72 136H228A84 84 0 0 1 233 180H67A84 84 0 0 1 72 136Z" />
        <path className="l" d="M232 130C300 120 300 158 214 196S16 266 12 226 44 184 66 176" />
        <circle className="c" cx="46" cy="54" r="10" />
        <circle className="c" cx="246" cy="42" r="15" />
        <circle className="c" cx="262" cy="286" r="8" />
        <circle className="c" cx="110" cy="302" r="6" />
      </>
    ),
  },
  /** For a subject that is not in the catalogue. */
  other: {
    colors: ['#e6e0cd', INK, '#c9c0a4', WHITE, SUN],
    drawing: (
      <>
        <path className="a" d="M60 20H188L250 82V310H60Z" />
        <path className="b" d="M188 20L250 82H188Z" />
        <path className="l" d="M94 130H216M94 168H216M94 206H216M94 244H160" />
      </>
    ),
  },
}
