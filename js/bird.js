function eyes(happy) {
  if (happy) {
    return `
      <path d="M78 78c8 8 20 8 28 0" fill="none" stroke="#5C3A1E" stroke-width="6" stroke-linecap="round"/>
      <path d="M122 78c8 8 20 8 28 0" fill="none" stroke="#5C3A1E" stroke-width="6" stroke-linecap="round"/>
    `;
  }
  return `
    <ellipse cx="90" cy="78" rx="16" ry="18" fill="#5C3A1E"/>
    <ellipse cx="138" cy="78" rx="16" ry="18" fill="#5C3A1E"/>
    <circle cx="96" cy="72" r="5" fill="#fff"/>
    <circle cx="144" cy="72" r="5" fill="#fff"/>
  `;
}

function accessory(id) {
  if (id === "bow") {
    return `<path d="M34 58c18-22 28-6 18 8-14 4-24 8-18 16 16 2 28-12 18-24z" fill="#FF8FA8"/><path d="M18 66c16-8 22 10 4 16-12-2-16-8-4-16z" fill="#FF7A96"/><circle cx="36" cy="70" r="5" fill="#F25C78"/>`;
  }
  if (id === "beanie") {
    return `<path d="M62 58c8-36 96-40 112-6 2 8-8 16-18 14-16-14-62-16-78 0-8 4-18-4-16-8z" fill="#7EBF6A"/><rect x="70" y="60" width="88" height="14" rx="7" fill="#F2C14E"/>`;
  }
  if (id === "scarf") {
    return `<path d="M58 112c20 10 90 12 112-2 4 14-8 24-24 22-18-2-28 10-40 8-16-2-22-16-18-28z" fill="#FF7455"/><path d="M148 118c16 20 8 36-6 32 4-14-2-24-10-28z" fill="#F25C3D"/>`;
  }
  if (id === "crown") {
    return `<path d="M70 36l16 18 18-24 18 24 16-18v28H70z" fill="#FFD35A" stroke="#E8A317" stroke-width="4" stroke-linejoin="round"/>`;
  }
  if (id === "stars") {
    return `<path d="M24 36l3 8 8 1-6 5 2 8-7-5-7 5 2-8-6-5 8-1z" fill="#FFD35A"/><path d="M176 28l2 6 6 1-5 4 2 6-5-4-5 4 1-6-4-4 6-1z" fill="#FFE38A"/>`;
  }
  return "";
}

const RANK = ["base", "bow", "beanie", "scarf", "crown", "stars"];

export function birdMarkup(unlockId = "base", mood = "calm", decorative = false) {
  const reached = Math.max(0, RANK.indexOf(unlockId));
  const extras = RANK.slice(1, reached + 1).map(accessory).join("");
  return `
    <svg class="bird ${mood}" viewBox="0 0 220 200" ${decorative ? `aria-hidden="true"` : `role="img" aria-label="Fuglen"`}>
      <ellipse cx="110" cy="176" rx="58" ry="10" fill="#F0C48A"/>
      <path d="M48 150c8 28 116 30 128-4-10 18-112 20-128 4z" fill="#FFB347"/>
      <ellipse cx="108" cy="112" rx="72" ry="68" fill="#FFD24A" stroke="#FF7A59" stroke-width="7"/>
      <path d="M78 46c6-18 14-24 18-8 4-18 16-20 18-2" fill="#FFD24A" stroke="#FF7A59" stroke-width="6" stroke-linejoin="round"/>
      <path d="M40 112c-18 8-24 34-6 42 16-6 22-24 18-40z" fill="#FF9A3C" stroke="#FF7A59" stroke-width="6"/>
      ${eyes(mood === "happy")}
      <path d="M100 96c6 8 16 8 22 0" fill="none" stroke="#E8892A" stroke-width="5" stroke-linecap="round"/>
      <path d="M104 98c4 10 14 10 18 0" fill="#FF8A3D"/>
      <ellipse cx="70" cy="100" rx="10" ry="7" fill="#FFB3C0"/>
      <ellipse cx="154" cy="100" rx="10" ry="7" fill="#FFB3C0"/>
      <path d="M78 168c8 10 10 16 4 16s-10-6-12-14" fill="none" stroke="#FF7A59" stroke-width="6" stroke-linecap="round"/>
      <path d="M128 168c8 10 12 16 4 16s-10-6-12-14" fill="none" stroke="#FF7A59" stroke-width="6" stroke-linecap="round"/>
      ${extras}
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
    <ellipse cx="${x}" cy="${y}" rx="11" ry="11" fill="${index % 2 ? "#FFE38A" : "#FFC83D"}" stroke="#E8A317" stroke-width="2"/>
    <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-family="Nunito, sans-serif" fill="#8A5A12">kr</text>
  `).join("");
  return `
    <svg class="nest" viewBox="0 0 220 110" aria-hidden="true">
      <ellipse cx="112" cy="78" rx="78" ry="22" fill="#E7B07A"/>
      <ellipse cx="112" cy="74" rx="64" ry="16" fill="#C9844A"/>
      <path d="M40 74c10 20 150 22 148-4-20 16-120 16-148 4z" fill="#A86B3C"/>
      ${coinSvg}
      ${coins === 0 ? `<text x="112" y="70" text-anchor="middle" font-size="13" font-family="Nunito, sans-serif" fill="#8A5A12">tomt reir</text>` : ""}
    </svg>
  `;
}

export function flameMarkup() {
  return `
    <svg class="flame" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 6c8 10 8 16 4 22 8-2 14 6 14 16a18 18 0 1 1-36 0c0-8 4-12 8-16 0 6 4 8 6 8-2-8 0-18 4-30z" fill="#FF8A3D"/>
      <path d="M32 28c4 6 4 10 2 14 4 0 8 4 8 8a10 10 0 1 1-20 0c0-4 2-6 4-8 0 3 2 4 3 4-1-4 1-10 3-18z" fill="#FFD35A"/>
    </svg>
  `;
}
