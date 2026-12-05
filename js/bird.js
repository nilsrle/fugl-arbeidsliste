// Fuglen er den samme som i logoen (icons/logo-staende.png), tegnet som vektor.
// Kroppen er sporet fra logoen i et felt på 200 x 140 og flyttet 10 til høyre og 44 ned i 220 x 200.
// Fargene står i docs/designprofil.md. Antrekkene ligger oppå i samme rutenett.
const PETROL = "#073F3C";
const ORANGE = "#F5A623";
const ORANGE_DEEP = "#C97F0A";
const CREAM = "#FAF8F2";
const BODY = "M143.5 0.1C144.2 0.1 146.2 -0 147.5 -0C148.8 0 150.1 0.2 151.3 0.4C152.4 0.6 153.3 0.8 154.5 1.1C155.8 1.5 157.5 2 158.8 2.6C160.2 3.1 161.4 3.8 162.6 4.5C163.8 5.2 165.1 6.1 166.1 6.8C167 7.5 167.3 7.7 168.2 8.6C169.2 9.5 170.7 11.2 171.7 12.4C172.7 13.5 173.4 14.6 174 15.6C174.6 16.6 174.9 17 175.4 18.3C176 19.6 177 22.1 177.4 23.4C177.8 24.8 177.9 25.3 178 26.4C178.2 27.5 178.4 28.4 178.5 29.9C178.5 31.4 178.4 33.9 178.2 35.5C178 37.1 177.7 38.3 177.4 39.6C177 40.8 176.8 41.7 176.1 43C175.3 44.4 174.5 45.7 173 47.6C171.5 49.6 168.5 52.6 166.9 54.6C165.3 56.7 164.7 57.7 163.5 60C162.2 62.3 161.5 64 159.5 68.4C157.6 72.8 153.6 82.4 151.8 86.4C150 90.4 149.8 90.5 148.8 92.3C147.8 94.1 147.4 95 146 97.2C144.6 99.3 142.4 102.7 140.4 105.2C138.4 107.8 136.1 110.3 134.1 112.5C132 114.7 129.7 116.7 127.9 118.3C126 119.9 124.9 120.8 123 122.1C121.2 123.5 119 125 116.8 126.3C114.6 127.7 112.3 129 109.8 130.2C107.4 131.4 104.4 132.7 102 133.6C99.6 134.6 97.7 135.2 95.3 135.9C92.9 136.7 89.9 137.4 87.5 137.9C85.1 138.5 83.2 138.8 80.8 139.1C78.3 139.4 74.9 139.7 72.9 139.7C71 139.7 70.1 139.5 68.9 139.3C67.7 139.1 66.8 138.9 65.7 138.6C64.6 138.2 63.3 137.7 62.2 137.2C61.1 136.7 59.8 136 59 135.5C58.1 134.9 57.9 134.8 56.8 133.9C55.7 133 59.9 138.1 52.6 130C45.3 122 21.4 94.9 13.1 85.6C4.9 76.3 5.3 76.7 3.2 74C1.2 71.4 1.5 70.8 1 69.7C0.5 68.6 0.6 68.4 0.4 67.6C0.2 66.7 -0 65.8 0 64.6C0 63.4 0.2 61.7 0.6 60.3C0.9 58.9 1.6 57.4 2.1 56.3C2.6 55.1 3 54.6 3.7 53.6C4.5 52.5 5.8 51 6.7 50.1C7.7 49.1 8.3 48.7 9.4 47.9C10.6 47.1 12.4 46 13.7 45.4C15 44.8 16 44.5 17.2 44.2C18.5 43.9 19.9 43.7 21.3 43.6C22.7 43.5 24.2 43.6 25.6 43.8C27 44 28.3 44.3 29.6 44.7C30.9 45 32.1 45.5 33.4 46.1C34.6 46.7 35.8 47.3 37.1 48.1C38.5 48.9 40.2 50 41.5 50.9C42.8 51.8 43 51.9 45 53.7C46.9 55.5 51 59.3 53.3 61.6C55.6 64 56.8 65.4 58.8 67.6C60.7 69.8 63.8 73.5 64.9 74.8C66.1 76.1 65.4 75.3 65.6 75.4C65.9 75.5 66.1 75.5 66.4 75.4C66.6 75.3 64.3 78.6 67 74.8C69.7 71 78.5 58 82.4 52.5C86.2 47 87.1 45.8 90.2 41.7C93.3 37.7 97.6 32.1 100.9 28.3C104.2 24.4 106.9 21.5 109.8 18.6C112.8 15.7 116.3 12.8 118.7 10.8C121.1 8.9 122.8 7.9 124.4 6.9C125.9 5.9 126.6 5.5 127.9 4.9C129.1 4.3 130.3 3.7 131.6 3.1C132.9 2.6 134.2 2.1 135.7 1.6C137.1 1.2 139.3 0.7 140.5 0.4C141.8 0.2 142.7 0.2 143.2 0.1C143.7 0.1 142.8 0.1 143.5 0.1Z";
const BEAK = "174.7,16.2 197.6,26.6 200,29.1 198.7,33.1 176,43.6 178.5,36.6 178.7,28.8";

function eye(happy) {
  if (happy) {
    return `<path d="M144 34c3-7 13-7 16 0" fill="none" stroke="${CREAM}" stroke-width="4.5" stroke-linecap="round"/>`;
  }
  return `<circle cx="152.3" cy="29.9" r="9.5" fill="${CREAM}"/>`;
}

function star(x, y, r, fill) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(angle) * radius).toFixed(1)},${(y + Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${points}" fill="${fill}" stroke="${fill}" stroke-width="2" stroke-linejoin="round"/>`;
}

// Antrekkene i fuglens eget rutenett (200 x 140). Halen er til venstre, hodet øverst til høyre.
function accessory(id) {
  if (id === "bow") {
    return `<g transform="rotate(-20 20 56)"><path d="M20 56 2 44c-4 8-4 16 0 24zM20 56l18-12c4 8 4 16 0 24z" fill="${ORANGE}" stroke="${ORANGE_DEEP}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="20" cy="56" r="5" fill="${ORANGE_DEEP}"/></g>`;
  }
  if (id === "beanie") {
    return `<path d="M118 8c6-22 50-26 62 2l-4 9c-14-14-40-14-54-2z" fill="${ORANGE}"/><path d="M116 10c20-12 46-11 64 2l-4 10c-16-11-40-11-56-1z" fill="${CREAM}" stroke="${ORANGE_DEEP}" stroke-width="2" stroke-linejoin="round"/>`;
  }
  if (id === "scarf") {
    return `<path d="M93 30c18 18 42 30 72 32l-3 14c-32-2-58-16-78-36z" fill="${ORANGE}" stroke="${ORANGE_DEEP}" stroke-width="2" stroke-linejoin="round"/><path d="M134 64l10 32 13-4-8-28z" fill="${ORANGE}" stroke="${ORANGE_DEEP}" stroke-width="2" stroke-linejoin="round"/><path d="M106 40l-6 10M122 50l-4 11M140 57l-2 12" stroke="${CREAM}" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (id === "crown") {
    return `<path d="M126 -12l8 12 13-18 13 18 9-12v20h-43z" fill="${ORANGE}" stroke="${ORANGE_DEEP}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  if (id === "stars") {
    return `${star(36, 14, 10, ORANGE)}${star(70, -14, 7, ORANGE)}${star(196, -12, 8, ORANGE)}`;
  }
  return "";
}

const RANK = ["base", "bow", "beanie", "scarf", "crown", "stars"];

export function birdMarkup(unlockId = "base", mood = "calm", decorative = false) {
  const reached = Math.max(0, RANK.indexOf(unlockId));
  const extras = RANK.slice(1, reached + 1).map(accessory).join("");
  return `
    <svg class="bird ${mood}" viewBox="0 0 220 200" ${decorative ? `aria-hidden="true"` : `role="img" aria-label="Fuglen"`}>
      <ellipse cx="128" cy="188" rx="52" ry="7" fill="#E9E4D6"/>
      <g transform="translate(10 44)">
        <polygon points="${BEAK}" fill="${ORANGE}" stroke="${ORANGE}" stroke-width="3" stroke-linejoin="round"/>
        <path d="${BODY}" fill="${PETROL}"/>
        ${eye(mood === "happy")}
        ${extras}
      </g>
    </svg>
  `;
}

export function nestMarkup(coins) {
  const spots = [
    [70, 58], [92, 50], [114, 46], [136, 50], [156, 60],
    [80, 40], [102, 34], [126, 34], [148, 42],
    [96, 24], [120, 22], [140, 30],
  ];
  const coinSvg = spots.slice(0, coins).map(([x, y], index) => `
    <ellipse cx="${x}" cy="${y}" rx="11" ry="11" fill="${index % 2 ? "#FBC96B" : ORANGE}" stroke="${ORANGE_DEEP}" stroke-width="2"/>
    <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="700" font-family="'DM Sans', system-ui, sans-serif" fill="#172E2D">kr</text>
  `).join("");
  return `
    <svg class="nest" viewBox="0 0 220 110" aria-hidden="true">
      <ellipse cx="112" cy="78" rx="78" ry="22" fill="#D8C29A"/>
      <ellipse cx="112" cy="74" rx="64" ry="16" fill="#A8834F"/>
      <path d="M40 74c10 20 150 22 148-4-20 16-120 16-148 4z" fill="#8A6A3C"/>
      ${coinSvg}
    </svg>
  `;
}

export function flameMarkup() {
  return `
    <svg class="flame" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 6c8 10 8 16 4 22 8-2 14 6 14 16a18 18 0 1 1-36 0c0-8 4-12 8-16 0 6 4 8 6 8-2-8 0-18 4-30z" fill="${ORANGE}"/>
      <path d="M32 28c4 6 4 10 2 14 4 0 8 4 8 8a10 10 0 1 1-20 0c0-4 2-6 4-8 0 3 2 4 3 4-1-4 1-10 3-18z" fill="#FCE9C4"/>
    </svg>
  `;
}
