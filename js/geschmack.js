// Geschmacksrichtungen (ab 3.2) – gleiche Werte, Farben und Symbole wie in der Weinkeller-App (ab v5.1).
// Feld `rezepte.geschmack` (text[]): 1. Eintrag = Hauptrichtung, danach höchstens zwei Nebenrichtungen.
export const GESCHMACK = {
  frisch: { label: "Frisch & roh", hint: "Salate, Gazpacho, Apéro", color: "#1D9E75", icon: "<path d='M4 11h16a1 1 0 0 1 1 1v.5c0 1.5 -2.517 5.573 -4 6.5v1a1 1 0 0 1 -1 1h-8a1 1 0 0 1 -1 -1v-1c-1.687 -1.054 -4 -5 -4 -6.5v-.5a1 1 0 0 1 1 -1z' /><path d='M18.5 11c.351 -1.017 .426 -2.236 .5 -3.714v-1.286h-2.256c-2.83 0 -4.616 .804 -5.64 2.076' /><path d='M5.255 11.008a12.204 12.204 0 0 1 -.255 -2.008v-1h1.755c.98 0 1.801 .124 2.479 .35' /><path d='M8 8l1 -4l4 2.5' /><path d='M13 11v-.5a2.5 2.5 0 1 0 -5 0v.5' />" },
  gruen: { label: "Grün & kräuterig", hint: "Spargel, Bärlauch, Salbei", color: "#639922", icon: "<path d='M5 21c.5 -4.5 2.5 -8 7 -10' /><path d='M9 18c6.218 0 10.5 -3.288 11 -12v-2h-4.014c-9 0 -11.986 4 -12 9c0 1 0 3 2 5h3z' />" },
  cremig: { label: "Cremig & nussig", hint: "Rahm, Käse, Nussbutter", color: "#D9A520", icon: "<path d='M4.519 20.008l16.481 -.008v-3.5a2 2 0 1 1 0 -4v-3.5h-16.722' /><path d='M21 9l-9.385 -4.992c-2.512 .12 -4.758 1.42 -6.327 3.425c-1.423 1.82 -2.288 4.221 -2.288 6.854c0 2.117 .56 4.085 1.519 5.721' /><path d='M15 13v.01' /><path d='M8 13v.01' /><path d='M11 16v.01' />" },
  erdig: { label: "Erdig & umami", hint: "Pilze, Trüffel, Linsen", color: "#8A6242", icon: "<path d='M20 11.1c0 -4.474 -3.582 -8.1 -8 -8.1s-8 3.626 -8 8.1a.9 .9 0 0 0 .9 .9h14.2a.9 .9 0 0 0 .9 -.9z' /><path d='M10 12v7a2 2 0 1 0 4 0v-7' />" },
  roestig: { label: "Röstig & rauchig", hint: "Grillgemüse, Auberginen", color: "#6F7480", icon: "<path d='M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.621 -2.333 5.588c0 3.704 3.134 6.706 7 6.706s7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235' />" },
  tomatig: { label: "Tomatig & säuerlich", hint: "Sugo, Parmigiana, Ratatouille", color: "#D13B3B", icon: "<path d='M4 11h16a1 1 0 0 1 1 1v.5c0 1.5 -2.517 5.573 -4 6.5v1a1 1 0 0 1 -1 1h-8a1 1 0 0 1 -1 -1v-1c-1.687 -1.054 -4 -5 -4 -6.5v-.5a1 1 0 0 1 1 -1z' /><path d='M8 7c1.657 0 3 -.895 3 -2s-1.343 -2 -3 -2s-3 .895 -3 2s1.343 2 3 2' /><path d='M11 5h9' />" },
  suesslich: { label: "Süsslich & wurzelig", hint: "Kürbis, Randen, Rüebli", color: "#E07B2A", icon: "<path d='M3 21s9.834 -3.489 12.684 -6.34a4.487 4.487 0 0 0 0 -6.344a4.483 4.483 0 0 0 -6.342 0c-2.86 2.861 -6.347 12.689 -6.347 12.689z' /><path d='M9 13l-1.5 -1.5' /><path d='M16 14l-2 -2' /><path d='M22 8s-1.14 -2 -3 -2c-1.406 0 -3 2 -3 2s1.14 2 3 2s3 -2 3 -2z' /><path d='M16 2s-2 1.14 -2 3s2 3 2 3s2 -1.577 2 -3c0 -1.86 -2 -3 -2 -3z' />" },
  scharf: { label: "Scharf & exotisch", hint: "Curry, Ingwer, Marokkogewürz", color: "#C2417C", icon: "<path d='M13 11c0 2.21 -2.239 4 -5 4s-5 -1.79 -5 -4a8 8 0 1 0 16 0a3 3 0 0 0 -6 0' /><path d='M16 8c0 -2 2 -4 4 -4' />" },
  dessert: { label: "Dessert & Blaukäse", hint: "Süssspeisen, eingemachte Früchte, Blauschimmelkäse", color: "#7F77DD", icon: "<path d='M3 20h18v-8a3 3 0 0 0 -3 -3h-12a3 3 0 0 0 -3 3v8z' /><path d='M3 14.803c.312 .135 .654 .204 1 .197a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1c.35 .007 .692 -.062 1 -.197' /><path d='M12 4l1.465 1.638a2 2 0 1 1 -3.015 .099l1.55 -1.737z' />" },
};
export const GESCHMACK_KEYS = Object.keys(GESCHMACK);
export const GESCHMACK_MAX = 3;

export function geschmackOf(r) {
  return Array.isArray(r.geschmack) ? r.geschmack.filter((k) => GESCHMACK[k]) : [];
}

// Kleines Rad: Hauptrichtung am grössten, Nebenrichtungen kleiner und heller, Dessert in der Mitte
export function geschmackRad(keys) {
  const p = (r, a) => `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  const segs = GESCHMACK_KEYS.filter((k) => k !== "dessert").map((k, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 4, b = a + Math.PI / 4, n = keys.indexOf(k);
    const r = n === 0 ? 48 : n > 0 ? 40 : 34;
    return `<path d="M${p(17, a)}L${p(r, a)}A${r} ${r} 0 0 1 ${p(r, b)}L${p(17, b)}A17 17 0 0 0 ${p(17, a)}Z" fill="${n >= 0 ? GESCHMACK[k].color : "var(--surface-2)"}" fill-opacity="${n > 0 ? 0.55 : 1}" stroke="var(--surface)" stroke-width="2"/>`;
  }).join("");
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${segs}<circle cx="50" cy="50" r="13" fill="${keys.includes("dessert") ? GESCHMACK.dessert.color : "var(--surface-2)"}"/></svg>`;
}

// Rosette für die Startseite (ab 3.4, wie Weinkeller-App ab v5.2): acht Felder, Dessert in der Mitte.
// counts: { schlüssel: [Haupt, Neben] }; Klick/Taste wird in app.js über data-k angebunden.
export function geschmackRosette(counts) {
  const P = (r, a) => `${(180 + r * Math.cos(a)).toFixed(1)} ${(180 + r * Math.sin(a)).toFixed(1)}`;
  const ring = (r1, r2, a, b) => `M${P(r1, a)}L${P(r2, a)}A${r2} ${r2} 0 0 1 ${P(r2, b)}L${P(r1, b)}A${r1} ${r1} 0 0 0 ${P(r1, a)}Z`;
  const feld = (k, i) => {
    const m = GESCHMACK[k], [h, n] = counts[k] || [0, 0], [a1, b1] = m.label.split(" & ");
    let x = 180, y = 180, form = `<circle class="ro-f" cx="180" cy="180" r="51" fill="${m.color}"/>`;
    if (k !== "dessert") {
      const a = -Math.PI / 2 + i * Math.PI / 4, b = a + Math.PI / 4, c = a + Math.PI / 8;
      x = 180 + 118 * Math.cos(c); y = 180 + 116 * Math.sin(c);
      form = `<path class="ro-f" d="${ring(55, 166, a, b)}" fill="${m.color}"/><path class="ro-b" d="${ring(166, 178, a, b)}" fill="${m.color}"/>`;
    }
    const t = (dy, cls, txt) => `<text class="${cls}" x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle">${txt}</text>`;
    return `<g role="button" tabindex="0" data-k="${k}" aria-label="${a1} &amp; ${b1}: ${h} Rezepte als Hauptrichtung, ${n} als Nebenrichtung">${form}<svg x="${(x - 12).toFixed(1)}" y="${(y - 38).toFixed(1)}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${m.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m.icon}</svg>${t(2, "ro-a", a1)}${t(16, "ro-n", `&amp; ${b1}`)}${t(31, "ro-n", `${h} + ${n}`)}</g>`;
  };
  return `<svg class="ro" viewBox="0 0 360 360" role="group" aria-label="Nach Geschmack">${GESCHMACK_KEYS.map(feld).join("")}</svg><div class="ro-leg">Anzahl Rezepte: Haupt- + Nebenrichtung</div>`;
}
