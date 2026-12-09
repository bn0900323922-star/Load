export type SvgProductMotif =
  | 'bento'
  | 'ramen'
  | 'bakery'
  | 'fruit'
  | 'snack_bag'
  | 'chocolate'
  | 'drink_can'
  | 'tea_cup'
  | 'wine_bottle'
  | 'liquor_glass'
  | 'lighter'
  | 'cig_case'
  | 'tissue'
  | 'cleaning'
  | 'bath_care'
  | 'storage_box'
  | 'umbrella'
  | 'stationery'
  | 'appliance_pot'
  | 'appliance_fan'
  | 'appliance_lamp'
  | 'appliance_humid'
  | 'game_controller'
  | 'game_disc'
  | 'game_keyboard'
  | 'figurine_stand'
  | 'blind_box'
  | 'plush_doll'
  | 'furniture_chair'
  | 'furniture_desk'
  | 'furniture_sofa'
  | 'furniture_bed'
  | 'cosmetic_jar'
  | 'lipstick'
  | 'apparel_coat'
  | 'bag_tote'
  | 'shoe_pair'
  | 'watch_dial'
  | 'headphone'
  | 'camera';

export interface SvgArtSpec {
  idNum: number;
  title: string;
  badge: string;
  motif: SvgProductMotif;
  c1: string;
  c2: string;
  bg1: string;
  bg2: string;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderBackdropPattern(spec: SvgArtSpec): string {
  const variant = spec.idNum % 8;
  const cx = 152 + ((spec.idNum * 17) % 24) - 12;
  const cy = 148 + ((spec.idNum * 13) % 20) - 10;

  switch (variant) {
    case 0:
      return `<ellipse cx="160" cy="242" rx="138" ry="44" fill="${spec.c2}" opacity="0.22"/>
              <circle cx="${cx}" cy="${cy - 18}" r="94" fill="#ffffff" opacity="0.52"/>`;
    case 1:
      return `<rect x="0" y="218" width="320" height="102" fill="${spec.c1}" opacity="0.09"/>
              <path d="M52 222 Q160 66 268 222 Z" fill="#ffffff" opacity="0.56"/>`;
    case 2:
      return `<polygon points="0,0 186,0 92,320 0,320" fill="#ffffff" opacity="0.28"/>
              <circle cx="${cx + 12}" cy="${cy - 10}" r="88" fill="${spec.c2}" opacity="0.18"/>`;
    case 3:
      return `<rect x="24" y="24" width="272" height="272" rx="28" fill="#ffffff" opacity="0.34"/>
              <rect x="0" y="226" width="320" height="94" fill="${spec.c2}" opacity="0.18"/>`;
    case 4:
      return `<circle cx="72" cy="76" r="56" fill="#ffffff" opacity="0.45"/>
              <circle cx="248" cy="236" r="76" fill="${spec.c2}" opacity="0.22"/>`;
    case 5:
      return `<line x1="0" y1="214" x2="320" y2="214" stroke="${spec.c1}" stroke-opacity="0.16" stroke-width="2"/>
              <rect x="0" y="214" width="320" height="106" fill="${spec.c1}" opacity="0.08"/>
              <circle cx="160" cy="140" r="88" fill="#ffffff" opacity="0.48"/>`;
    case 6:
      return `<path d="M0 92 Q160 34 320 92 L320 320 L0 320 Z" fill="#ffffff" opacity="0.26"/>
              <circle cx="${cx}" cy="146" r="82" fill="${spec.c1}" opacity="0.09"/>`;
    default:
      return `<rect x="0" y="0" width="320" height="320" fill="url(#diag_${spec.idNum})" opacity="0.28"/>
              <circle cx="160" cy="150" r="96" fill="#ffffff" opacity="0.52"/>`;
  }
}

function renderMotifArt(spec: SvgArtSpec): string {
  const { motif, c1, c2 } = spec;
  const shift = ((spec.idNum % 5) - 2) * 2;
  switch (motif) {
    case 'bento':
      return `<g transform="translate(0,${shift})">
        <rect x="66" y="92" width="188" height="134" rx="24" fill="${c1}"/>
        <rect x="76" y="102" width="168" height="114" rx="18" fill="#fffaf3"/>
        <line x1="158" y1="102" x2="158" y2="216" stroke="${c1}" stroke-width="4" stroke-opacity="0.28"/>
        <circle cx="116" cy="158" r="30" fill="#fef3c7" stroke="${c2}" stroke-width="4"/>
        <ellipse cx="204" cy="136" rx="28" ry="18" fill="${c2}"/>
        <ellipse cx="204" cy="182" rx="26" ry="18" fill="${c1}" opacity="0.82"/>
        <circle cx="110" cy="152" r="5" fill="${c1}"/><circle cx="122" cy="164" r="4" fill="#ef4444"/>
      </g>`;
    case 'ramen':
      return `<g transform="translate(0,${shift})">
        <path d="M92 84 Q102 68 92 54 M156 76 Q168 60 156 46 M216 84 Q226 68 216 54" stroke="${c2}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.65"/>
        <ellipse cx="160" cy="128" rx="92" ry="26" fill="#fff7ed" stroke="${c1}" stroke-width="5"/>
        <path d="M68 128 C72 208 110 236 160 236 C210 236 248 208 252 128 Z" fill="${c1}"/>
        <ellipse cx="160" cy="128" rx="78" ry="18" fill="${c2}" opacity="0.88"/>
        <ellipse cx="134" cy="125" rx="16" ry="11" fill="#ffffff"/>
        <circle cx="134" cy="125" r="6" fill="#f59e0b"/>
        <rect x="174" y="114" width="32" height="18" rx="6" fill="#fca5a5"/>
        <line x1="184" y1="78" x2="256" y2="112" stroke="#78350f" stroke-width="5" stroke-linecap="round"/>
      </g>`;
    case 'bakery':
      return `<g transform="translate(0,${shift})">
        <ellipse cx="160" cy="216" rx="96" ry="18" fill="#ffffff" stroke="${c1}" stroke-opacity="0.28" stroke-width="3"/>
        <path d="M84 186 C84 120 120 92 160 92 C200 92 236 120 236 186 Z" fill="${c2}"/>
        <path d="M84 176 L236 176 L228 208 L92 208 Z" fill="${c1}"/>
        <path d="M98 148 Q160 122 222 148" stroke="#fff7ed" stroke-width="10" fill="none" stroke-linecap="round"/>
        <circle cx="160" cy="100" r="14" fill="#ef4444"/>
      </g>`;
    case 'fruit':
      return `<g transform="translate(0,${shift})">
        <path d="M82 178 L238 178 L220 232 L100 232 Z" fill="${c1}" opacity="0.9"/>
        <circle cx="132" cy="146" r="38" fill="${c2}"/>
        <circle cx="188" cy="142" r="36" fill="#f59e0b"/>
        <circle cx="160" cy="166" r="32" fill="#ef4444"/>
        <path d="M132 108 Q144 86 164 96 Q152 114 132 108 Z" fill="#16a34a"/>
      </g>`;
    case 'snack_bag':
      return `<g transform="translate(0,${shift})">
        <rect x="92" y="72" width="136" height="176" rx="18" fill="${c1}"/>
        <path d="M92 72 L228 72 L218 86 L102 86 Z" fill="${c2}"/>
        <path d="M92 248 L228 248 L218 234 L102 234 Z" fill="${c2}"/>
        <rect x="108" y="108" width="104" height="94" rx="14" fill="#ffffff" opacity="0.94"/>
        <circle cx="160" cy="148" r="24" fill="${c2}"/>
        <rect x="122" y="182" width="76" height="10" rx="5" fill="${c1}" opacity="0.35"/>
      </g>`;
    case 'chocolate':
      return `<g transform="translate(0,${shift})">
        <rect x="96" y="76" width="128" height="168" rx="14" fill="#5c2d16"/>
        <rect x="106" y="88" width="50" height="44" rx="6" fill="#7c3e1e"/>
        <rect x="164" y="88" width="50" height="44" rx="6" fill="#7c3e1e"/>
        <rect x="106" y="140" width="50" height="44" rx="6" fill="#7c3e1e"/>
        <rect x="164" y="140" width="50" height="44" rx="6" fill="#7c3e1e"/>
        <path d="M94 176 L226 156 L226 244 L94 244 Z" fill="${c1}"/>
        <rect x="116" y="196" width="88" height="22" rx="8" fill="${c2}" opacity="0.92"/>
      </g>`;
    case 'drink_can':
      return `<g transform="translate(0,${shift})">
        <rect x="112" y="78" width="96" height="164" rx="22" fill="${c1}"/>
        <ellipse cx="160" cy="84" rx="44" ry="10" fill="#e2e8f0"/>
        <ellipse cx="160" cy="84" rx="24" ry="5" fill="#94a3b8"/>
        <rect x="112" y="114" width="96" height="86" fill="${c2}" opacity="0.88"/>
        <circle cx="160" cy="156" r="26" fill="#ffffff" opacity="0.92"/>
        <path d="M148 158 Q160 138 172 158 Q160 176 148 158 Z" fill="${c1}"/>
      </g>`;
    case 'tea_cup':
      return `<g transform="translate(0,${shift})">
        <ellipse cx="160" cy="222" rx="82" ry="14" fill="#ffffff" stroke="${c1}" stroke-width="4" stroke-opacity="0.35"/>
        <path d="M104 128 L216 128 L202 214 Q160 226 118 214 Z" fill="#ffffff" stroke="${c1}" stroke-width="5"/>
        <path d="M214 146 C242 146 242 186 210 186" fill="none" stroke="${c1}" stroke-width="7" stroke-linecap="round"/>
        <ellipse cx="160" cy="128" rx="56" ry="12" fill="${c2}"/>
        <path d="M140 94 Q146 76 138 62 M176 92 Q184 74 176 60" stroke="${c1}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.5"/>
      </g>`;
    case 'wine_bottle':
      return `<g transform="translate(0,${shift})">
        <rect x="145" y="56" width="30" height="58" rx="6" fill="${c1}"/>
        <rect x="142" y="52" width="36" height="16" rx="4" fill="${c2}"/>
        <path d="M145 108 C122 124 114 146 114 176 L114 242 Q160 250 206 242 L206 176 C206 146 198 124 175 108 Z" fill="${c1}"/>
        <rect x="124" y="148" width="72" height="66" rx="6" fill="#fffaf0"/>
        <rect x="134" y="162" width="52" height="10" rx="3" fill="${c2}"/>
        <rect x="134" y="182" width="52" height="6" rx="3" fill="${c1}" opacity="0.35"/>
      </g>`;
    case 'liquor_glass':
      return `<g transform="translate(0,${shift})">
        <path d="M108 108 L212 108 L198 236 L122 236 Z" fill="#ffffff" fill-opacity="0.72" stroke="${c1}" stroke-width="5"/>
        <path d="M116 154 L204 154 L196 226 L124 226 Z" fill="${c2}" opacity="0.88"/>
        <rect x="132" y="162" width="26" height="26" rx="5" fill="#ffffff" opacity="0.55" transform="rotate(-12 145 175)"/>
        <rect x="166" y="170" width="24" height="24" rx="5" fill="#ffffff" opacity="0.45" transform="rotate(14 178 182)"/>
      </g>`;
    case 'lighter':
      return `<g transform="translate(0,${shift})">
        <path d="M158 66 C144 88 148 106 160 110 C172 106 176 88 158 66 Z" fill="#f59e0b"/>
        <path d="M158 80 C150 94 153 104 160 107 C167 104 170 94 158 80 Z" fill="#fef08a"/>
        <rect x="114" y="114" width="92" height="132" rx="14" fill="${c1}"/>
        <rect x="114" y="114" width="92" height="32" rx="8" fill="${c2}"/>
        <circle cx="160" cy="190" r="18" fill="#ffffff" opacity="0.2"/>
      </g>`;
    case 'cig_case':
      return `<g transform="translate(0,${shift})">
        <rect x="98" y="84" width="124" height="162" rx="14" fill="${c1}"/>
        <rect x="108" y="106" width="104" height="46" rx="8" fill="${c2}"/>
        <rect x="108" y="164" width="104" height="66" rx="8" fill="#ffffff" opacity="0.9"/>
        <line x1="124" y1="184" x2="196" y2="184" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>
        <line x1="124" y1="204" x2="178" y2="204" stroke="${c2}" stroke-width="5" stroke-linecap="round"/>
      </g>`;
    case 'tissue':
      return `<g transform="translate(0,${shift})">
        <path d="M126 106 Q160 66 198 104 L188 134 L134 134 Z" fill="#ffffff" stroke="${c1}" stroke-width="3" stroke-opacity="0.25"/>
        <rect x="74" y="128" width="172" height="102" rx="20" fill="${c1}"/>
        <ellipse cx="160" cy="134" rx="46" ry="8" fill="${c2}"/>
        <rect x="100" y="162" width="120" height="38" rx="10" fill="#ffffff" opacity="0.9"/>
      </g>`;
    case 'cleaning':
      return `<g transform="translate(0,${shift})">
        <rect x="114" y="104" width="92" height="140" rx="22" fill="${c1}"/>
        <rect x="136" y="72" width="48" height="34" rx="8" fill="${c2}"/>
        <path d="M122 86 L94 96 L94 110 L136 104 Z" fill="${c2}"/>
        <rect x="128" y="142" width="64" height="72" rx="12" fill="#ffffff" opacity="0.92"/>
        <circle cx="160" cy="178" r="16" fill="${c2}"/>
      </g>`;
    case 'bath_care':
      return `<g transform="translate(0,${shift})">
        <rect x="134" y="64" width="52" height="16" rx="6" fill="${c2}"/>
        <rect x="150" y="78" width="20" height="22" fill="${c2}"/>
        <rect x="108" y="98" width="104" height="144" rx="24" fill="${c1}"/>
        <rect x="124" y="132" width="72" height="82" rx="12" fill="#ffffff" opacity="0.92"/>
        <path d="M160 150 C148 166 146 184 160 190 C174 184 172 166 160 150 Z" fill="${c2}"/>
      </g>`;
    case 'storage_box':
      return `<g transform="translate(0,${shift})">
        <rect x="76" y="116" width="168" height="114" rx="18" fill="${c1}"/>
        <rect x="68" y="96" width="184" height="28" rx="10" fill="${c2}"/>
        <rect x="130" y="146" width="60" height="16" rx="8" fill="#ffffff" opacity="0.88"/>
        <rect x="116" y="182" width="88" height="26" rx="8" fill="#ffffff" opacity="0.4"/>
      </g>`;
    case 'umbrella':
      return `<g transform="translate(0,${shift})">
        <path d="M70 156 C70 100 112 72 160 72 C208 72 250 100 250 156 Z" fill="${c1}"/>
        <path d="M114 156 C122 104 140 76 160 72 C180 76 198 104 206 156 Z" fill="${c2}" opacity="0.72"/>
        <line x1="160" y1="62" x2="160" y2="226" stroke="#334155" stroke-width="6" stroke-linecap="round"/>
        <path d="M160 224 C160 246 186 246 186 226" fill="none" stroke="#78350f" stroke-width="7" stroke-linecap="round"/>
      </g>`;
    case 'stationery':
      return `<g transform="translate(0,${shift})">
        <rect x="92" y="76" width="116" height="164" rx="14" fill="${c1}"/>
        <rect x="110" y="76" width="12" height="164" fill="${c2}"/>
        <rect x="136" y="114" width="52" height="44" rx="8" fill="#ffffff" opacity="0.92"/>
        <rect x="218" y="88" width="14" height="140" rx="5" fill="${c2}"/>
        <polygon points="218,228 232,228 225,244" fill="#334155"/>
      </g>`;
    case 'appliance_pot':
      return `<g transform="translate(0,${shift})">
        <path d="M138 90 L182 90 L176 106 L144 106 Z" fill="${c2}"/>
        <path d="M84 128 Q160 94 236 128 Z" fill="#e2e8f0"/>
        <rect x="82" y="128" width="156" height="94" rx="28" fill="${c1}"/>
        <rect x="64" y="142" width="18" height="32" rx="8" fill="${c2}"/>
        <rect x="238" y="142" width="18" height="32" rx="8" fill="${c2}"/>
        <circle cx="160" cy="182" r="18" fill="#ffffff" opacity="0.9"/>
        <circle cx="160" cy="182" r="8" fill="${c2}"/>
      </g>`;
    case 'appliance_fan':
      return `<g transform="translate(0,${shift})">
        <rect x="148" y="176" width="24" height="46" rx="8" fill="${c2}"/>
        <ellipse cx="160" cy="228" rx="56" ry="14" fill="${c1}"/>
        <circle cx="160" cy="134" r="64" fill="#ffffff" stroke="${c1}" stroke-width="8"/>
        <ellipse cx="160" cy="108" rx="14" ry="26" fill="${c2}"/>
        <ellipse cx="136" cy="148" rx="26" ry="14" transform="rotate(-25 136 148)" fill="${c2}"/>
        <ellipse cx="184" cy="148" rx="26" ry="14" transform="rotate(25 184 148)" fill="${c2}"/>
        <circle cx="160" cy="134" r="14" fill="${c1}"/>
      </g>`;
    case 'appliance_lamp':
      return `<g transform="translate(0,${shift})">
        <path d="M108 134 L212 134 L188 76 L132 76 Z" fill="${c1}"/>
        <line x1="160" y1="134" x2="160" y2="218" stroke="${c2}" stroke-width="10"/>
        <rect x="116" y="216" width="88" height="18" rx="9" fill="${c1}"/>
        <ellipse cx="160" cy="154" rx="44" ry="18" fill="#fef08a" opacity="0.65"/>
      </g>`;
    case 'appliance_humid':
      return `<g transform="translate(0,${shift})">
        <path d="M150 72 Q162 56 172 72 Q182 86 160 88 Q140 86 150 72 Z" fill="#bae6fd"/>
        <rect x="104" y="102" width="112" height="134" rx="34" fill="${c1}"/>
        <rect x="122" y="122" width="76" height="62" rx="18" fill="#ffffff" opacity="0.88"/>
        <circle cx="160" cy="206" r="10" fill="${c2}"/>
      </g>`;
    case 'game_controller':
      return `<g transform="translate(0,${shift})">
        <path d="M90 138 C76 138 66 176 74 202 C82 222 104 218 118 190 L202 190 C216 218 238 222 246 202 C254 176 244 138 230 138 L206 120 L114 120 Z" fill="${c1}"/>
        <rect x="102" y="148" width="28" height="10" rx="4" fill="#ffffff"/>
        <rect x="111" y="139" width="10" height="28" rx="4" fill="#ffffff"/>
        <circle cx="204" cy="144" r="7" fill="${c2}"/>
        <circle cx="220" cy="156" r="7" fill="#38bdf8"/>
        <circle cx="190" cy="156" r="7" fill="#fb7185"/>
        <circle cx="204" cy="168" r="7" fill="#4ade80"/>
      </g>`;
    case 'game_disc':
      return `<g transform="translate(0,${shift})">
        <rect x="92" y="72" width="136" height="176" rx="16" fill="${c1}"/>
        <rect x="104" y="88" width="112" height="144" rx="10" fill="#ffffff" opacity="0.94"/>
        <circle cx="160" cy="154" r="38" fill="${c2}"/>
        <circle cx="160" cy="154" r="14" fill="#ffffff"/>
        <rect x="118" y="96" width="84" height="12" rx="5" fill="${c1}"/>
      </g>`;
    case 'game_keyboard':
      return `<g transform="translate(0,${shift})">
        <rect x="64" y="114" width="192" height="94" rx="14" fill="${c1}"/>
        <rect x="76" y="128" width="168" height="66" rx="8" fill="${c2}" opacity="0.28"/>
        <rect x="82" y="134" width="22" height="14" rx="3" fill="#ffffff"/>
        <rect x="110" y="134" width="22" height="14" rx="3" fill="#ffffff"/>
        <rect x="138" y="134" width="22" height="14" rx="3" fill="#ffffff"/>
        <rect x="166" y="134" width="22" height="14" rx="3" fill="#ffffff"/>
        <rect x="194" y="134" width="42" height="14" rx="3" fill="${c2}"/>
        <rect x="82" y="156" width="28" height="14" rx="3" fill="#ffffff"/>
        <rect x="116" y="156" width="80" height="14" rx="3" fill="#ffffff"/>
        <rect x="202" y="156" width="34" height="14" rx="3" fill="${c2}"/>
        <rect x="108" y="176" width="104" height="12" rx="4" fill="#ffffff"/>
      </g>`;
    case 'figurine_stand':
      return `<g transform="translate(0,${shift})">
        <ellipse cx="160" cy="230" rx="64" ry="14" fill="${c1}"/>
        <rect x="136" y="154" width="48" height="68" rx="14" fill="${c2}"/>
        <circle cx="160" cy="116" r="32" fill="#fde68a" stroke="${c1}" stroke-width="5"/>
        <path d="M126 112 C126 84 194 84 194 112" fill="${c1}"/>
        <circle cx="150" cy="118" r="3.5" fill="#18181b"/><circle cx="170" cy="118" r="3.5" fill="#18181b"/>
      </g>`;
    case 'blind_box':
      return `<g transform="translate(0,${shift})">
        <rect x="88" y="102" width="144" height="136" rx="16" fill="${c1}"/>
        <rect x="82" y="88" width="156" height="32" rx="10" fill="${c2}"/>
        <circle cx="160" cy="172" r="34" fill="#ffffff" opacity="0.94"/>
        <text x="160" y="185" text-anchor="middle" font-size="38" font-weight="800" fill="${c1}">?</text>
      </g>`;
    case 'plush_doll':
      return `<g transform="translate(0,${shift})">
        <circle cx="122" cy="96" r="22" fill="${c1}"/><circle cx="198" cy="96" r="22" fill="${c1}"/>
        <circle cx="160" cy="128" r="44" fill="${c1}"/>
        <ellipse cx="160" cy="196" rx="48" ry="44" fill="${c2}"/>
        <circle cx="144" cy="124" r="5" fill="#18181b"/><circle cx="176" cy="124" r="5" fill="#18181b"/>
        <ellipse cx="160" cy="138" rx="14" ry="10" fill="#ffffff" opacity="0.9"/>
      </g>`;
    case 'furniture_chair':
      return `<g transform="translate(0,${shift})">
        <rect x="114" y="72" width="92" height="84" rx="22" fill="${c1}"/>
        <rect x="104" y="160" width="112" height="24" rx="10" fill="${c2}"/>
        <line x1="160" y1="184" x2="160" y2="226" stroke="#334155" stroke-width="10"/>
        <line x1="112" y1="228" x2="208" y2="228" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
      </g>`;
    case 'furniture_desk':
      return `<g transform="translate(0,${shift})">
        <rect x="66" y="126" width="188" height="22" rx="8" fill="${c1}"/>
        <rect x="82" y="148" width="14" height="84" rx="5" fill="${c2}"/>
        <rect x="224" y="148" width="14" height="84" rx="5" fill="${c2}"/>
        <rect x="118" y="90" width="84" height="36" rx="6" fill="#ffffff" stroke="${c2}" stroke-width="4"/>
      </g>`;
    case 'furniture_sofa':
      return `<g transform="translate(0,${shift})">
        <rect x="74" y="122" width="172" height="64" rx="22" fill="${c1}"/>
        <rect x="64" y="150" width="32" height="58" rx="14" fill="${c2}"/>
        <rect x="224" y="150" width="32" height="58" rx="14" fill="${c2}"/>
        <rect x="92" y="170" width="136" height="38" rx="10" fill="${c2}"/>
        <line x1="88" y1="208" x2="88" y2="226" stroke="#57534e" stroke-width="8" stroke-linecap="round"/>
        <line x1="232" y1="208" x2="232" y2="226" stroke="#57534e" stroke-width="8" stroke-linecap="round"/>
      </g>`;
    case 'furniture_bed':
      return `<g transform="translate(0,${shift})">
        <rect x="76" y="96" width="168" height="54" rx="14" fill="${c2}"/>
        <rect x="70" y="138" width="180" height="82" rx="16" fill="${c1}"/>
        <rect x="94" y="122" width="56" height="28" rx="10" fill="#ffffff"/>
        <rect x="170" y="122" width="56" height="28" rx="10" fill="#ffffff"/>
        <rect x="70" y="172" width="180" height="48" rx="14" fill="#ffffff" opacity="0.72"/>
      </g>`;
    case 'cosmetic_jar':
      return `<g transform="translate(0,${shift})">
        <rect x="96" y="130" width="128" height="96" rx="24" fill="${c1}"/>
        <rect x="108" y="102" width="104" height="34" rx="10" fill="${c2}"/>
        <rect x="116" y="156" width="88" height="44" rx="10" fill="#ffffff" opacity="0.92"/>
      </g>`;
    case 'lipstick':
      return `<g transform="translate(0,${shift})">
        <polygon points="146,112 174,90 174,142 146,142" fill="${c2}"/>
        <rect x="134" y="140" width="52" height="34" rx="6" fill="#d4d4d8"/>
        <rect x="128" y="172" width="64" height="72" rx="10" fill="${c1}"/>
      </g>`;
    case 'apparel_coat':
      return `<g transform="translate(0,${shift})">
        <path d="M126 84 L194 84 L236 122 L220 226 L186 226 L186 142 L134 142 L134 226 L100 226 L84 122 Z" fill="${c1}"/>
        <polygon points="136,84 160,126 184,84" fill="${c2}"/>
      </g>`;
    case 'bag_tote':
      return `<g transform="translate(0,${shift})">
        <path d="M126 120 C126 78 194 78 194 120" fill="none" stroke="${c2}" stroke-width="10" stroke-linecap="round"/>
        <rect x="92" y="118" width="136" height="118" rx="18" fill="${c1}"/>
        <rect x="114" y="156" width="92" height="44" rx="10" fill="#ffffff" opacity="0.32"/>
      </g>`;
    case 'shoe_pair':
      return `<g transform="translate(0,${shift})">
        <path d="M74 176 L112 132 L152 152 L226 164 C242 168 248 198 228 206 L74 206 Z" fill="${c1}"/>
        <rect x="72" y="198" width="166" height="16" rx="8" fill="${c2}"/>
      </g>`;
    case 'watch_dial':
      return `<g transform="translate(0,${shift})">
        <rect x="136" y="64" width="48" height="192" rx="14" fill="${c1}"/>
        <circle cx="160" cy="160" r="52" fill="${c2}" stroke="#ffffff" stroke-width="5"/>
        <circle cx="160" cy="160" r="40" fill="#ffffff"/>
        <line x1="160" y1="160" x2="160" y2="132" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>
        <line x1="160" y1="160" x2="182" y2="168" stroke="${c2}" stroke-width="4" stroke-linecap="round"/>
      </g>`;
    case 'headphone':
      return `<g transform="translate(0,${shift})">
        <path d="M92 162 C92 92 228 92 228 162" fill="none" stroke="${c1}" stroke-width="14" stroke-linecap="round"/>
        <rect x="76" y="148" width="34" height="68" rx="16" fill="${c2}"/>
        <rect x="210" y="148" width="34" height="68" rx="16" fill="${c2}"/>
      </g>`;
    case 'camera':
      return `<g transform="translate(0,${shift})">
        <rect x="76" y="106" width="168" height="114" rx="22" fill="${c1}"/>
        <rect x="112" y="88" width="54" height="22" rx="8" fill="${c2}"/>
        <circle cx="160" cy="164" r="36" fill="#ffffff"/>
        <circle cx="160" cy="164" r="24" fill="${c2}"/>
        <circle cx="160" cy="164" r="10" fill="${c1}"/>
        <circle cx="212" cy="128" r="8" fill="#fbbf24"/>
      </g>`;
  }
}

export function buildShopProductSvgUrl(spec: SvgArtSpec): string {
  const shortTitle = escapeXml(spec.title.slice(0, 12));
  const safeBadge = escapeXml(spec.badge.slice(0, 8));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
    <defs>
      <linearGradient id="bg_${spec.idNum}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${spec.bg1}"/>
        <stop offset="100%" stop-color="${spec.bg2}"/>
      </linearGradient>
      <linearGradient id="diag_${spec.idNum}" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0%" stop-color="${spec.c2}"/>
        <stop offset="100%" stop-color="#ffffff"/>
      </linearGradient>
    </defs>
    <rect width="320" height="320" fill="url(#bg_${spec.idNum})"/>
    ${renderBackdropPattern(spec)}
    <ellipse cx="160" cy="242" rx="68" ry="12" fill="${spec.c1}" opacity="0.14"/>
    ${renderMotifArt(spec)}
    <rect x="18" y="18" width="92" height="24" rx="12" fill="#ffffff" fill-opacity="0.9"/>
    <text x="64" y="34" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="700" fill="${spec.c1}">${safeBadge}</text>
    <rect x="18" y="274" width="284" height="28" rx="10" fill="#ffffff" fill-opacity="0.88"/>
    <text x="160" y="292" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="800" fill="#18181b">${shortTitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
