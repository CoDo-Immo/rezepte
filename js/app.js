import { supabase } from "./supabaseClient.js";
import { APP_VERSION } from "./config.js";
import { initAuth, onAuthChange, getSession, canEdit, signIn, signOut } from "./auth.js";
import { buildRecipePdf, loadImageForPdf } from "./pdf.js";
import { GESCHMACK, GESCHMACK_KEYS, GESCHMACK_MAX, geschmackOf, geschmackRad, geschmackRosette } from "./geschmack.js";

// ---------- Kategorien kommen dynamisch aus der Supabase-Tabelle `kategorien` ----------
const DEFAULT_ICON = '<path d="M5 4h14v16H5Z"/><path d="M9 9h6M9 13h6"/>';
const WINE_ICON = '<path d="M8 3h8l-1 7a3 3 0 0 1-6 0Z"/><path d="M12 12v6M9 20h6"/>';
const SCHWIERIGKEIT_OPTIONS = ["einfach", "mittel", "anspruchsvoll"];

function svg(paths, cls) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ${cls ? `class="${cls}"` : ""}>${paths}</svg>`;
}
// Kategorie-Icon in der Farbe aus `kategorien.farbe` (ab 3.5); ohne Farbe in der Akzentfarbe
function catIcon(icon, farbe) {
  const c = /^#[0-9a-f]{6}$/i.test(farbe || "") ? ` style="--c:${farbe}"` : "";
  return `<svg viewBox="0 0 24 24" class="cat-ico" aria-hidden="true"${c}>${icon || DEFAULT_ICON}</svg>`;
}
function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- state ----------
let RECIPES = [];
let CATEGORIES = []; // aktive Kategorien aus Tabelle `kategorien`, sortiert
let WINES_BY_ID = {};
let ALL_WINES = null;
let WINE_GROUPS = null; // Weine ohne Jahrgang (Name + Weingut) -> { name, weingut, typ, vintages }
let currentCategory = null;
let currentGeschmackAll = false; // «Alle» innerhalb einer Geschmacksrichtung gewählt
let currentGeschmack = null; // gewählte Geschmacks-Kachel, darin optional currentCategory
let listScroll = 0; // Scrollposition der Liste, für die Rückkehr aus einem Rezept
const filterGeschmack = new Set(); // Geschmacks-Auswahl im Filter
let currentSearchTerm = "";
let REBSORTEN = null;
const IMAGE_BUCKET = "rezeptbilder";
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// ---------- DOM refs ----------
const loginGate = document.getElementById("login-gate");
const appShell = document.getElementById("app-shell");
const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginError = document.getElementById("login-error");
const loginSubmit = document.getElementById("login-submit");
const viewHome = document.getElementById("view-home");
const viewList = document.getElementById("view-list");
const viewDetail = document.getElementById("view-detail");
const catGrid = document.getElementById("cat-grid");
const gmGrid = document.getElementById("gm-grid");
const gmCatGrid = document.getElementById("gm-cat-grid");
const flGeschmack = document.getElementById("fl-geschmack");
const listTitle = document.getElementById("list-title");
const listCount = document.getElementById("list-count");
const recipeList = document.getElementById("recipe-list");
const detailBody = document.getElementById("detail-body");
const detailActions = document.getElementById("detail-actions");
const shareBtn = document.getElementById("share-btn");
const search = document.getElementById("search");
const filterReset = document.getElementById("filter-reset");
const authBtn = document.getElementById("auth-btn");
const modalBackdrop = document.getElementById("modal-backdrop");
const modalBox = document.getElementById("modal-box");
const toastEl = document.getElementById("toast");
const footerEl = document.getElementById("app-footer");
const filterToggle = document.getElementById("filter-toggle");
const filterPanel = document.getElementById("filter-panel");
const filterBadge = document.getElementById("filter-badge");
const filterResult = document.getElementById("filter-result");
const FL = {
  nr: document.getElementById("fl-nr"),
  kategorie: document.getElementById("fl-kategorie"),
  bewertung: document.getElementById("fl-bewertung"),
  gmHaupt: document.getElementById("fl-gm-haupt"),
  portMin: document.getElementById("fl-port-min"), portMax: document.getElementById("fl-port-max"),
  zeitMin: document.getElementById("fl-zeit-min"), zeitMax: document.getElementById("fl-zeit-max"),
  waitMin: document.getElementById("fl-wait-min"), waitMax: document.getElementById("fl-wait-max"),
  wein: document.getElementById("fl-wein"), weinText: document.getElementById("fl-wein-text"),
  erfasstMode: document.getElementById("fl-erfasst-mode"), erfasstDate: document.getElementById("fl-erfasst-date"),
};

function setView(v) {
  viewHome.hidden = v !== "home";
  viewList.hidden = v !== "list";
  viewDetail.hidden = v !== "detail";
}

function showToast(msg, isError = false) {
  toastEl.textContent = msg;
  toastEl.classList.toggle("toast-error", isError);
  toastEl.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { toastEl.hidden = true; }, 3200);
}

function closeModal() {
  modalBackdrop.hidden = true;
  modalBox.className = "modal";
  modalBox.innerHTML = "";
}

// ---------- data loading ----------
async function loadRecipes() {
  recipeList.innerHTML = `<div class="loading-state">Lade Rezepte …</div>`;
  const { data, error } = await supabase
    .from("rezepte")
    .select("id, titel, kategorie, portionen, zubereitungszeit_min, wartezeit_min, schwierigkeit, bewertung, zutaten, zubereitung, notizen, quelle, bild_url, verknuepfte_rezepte_ids, erfasst_am, geschmack, rezept_weine(id, wein_name, weingut, begruendung)")
    .order("titel", { ascending: true });
  if (error) {
    showToast("Fehler beim Laden der Rezepte: " + error.message, true);
    RECIPES = [];
    return;
  }
  RECIPES = data || [];
  await loadCategories();
  renderCategoryFilter();
  renderCategoryGrid();
  renderGeschmackGrid();
  renderFilterGeschmack();
  renderFooter();
}

async function loadCategories() {
  const { data, error } = await supabase
    .from("kategorien")
    .select("id, name, icon, farbe, sortierung, aktiv")
    .eq("aktiv", true)
    .order("sortierung", { ascending: true })
    .order("name", { ascending: true });
  if (error) {
    showToast("Fehler beim Laden der Kategorien: " + error.message, true);
    CATEGORIES = [];
    return;
  }
  CATEGORIES = data || [];
}

// Kategorie-Pulldown im Filter aus der Tabelle `kategorien` befüllen (Auswahl bleibt erhalten)
function renderCategoryFilter() {
  const current = FL.kategorie.value;
  FL.kategorie.innerHTML = `<option value="">Alle</option>` + CATEGORIES.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");
  FL.kategorie.value = CATEGORIES.some((c) => c.name === current) ? current : "";
}

function renderFooter() {
  footerEl.innerHTML = "";
  const info = document.createElement("div");
  info.textContent = `${RECIPES.length} Rezepte · Version ${APP_VERSION}`;
  const hint = document.createElement("div");
  hint.className = "footer-hint";
  const link = document.createElement("a");
  link.href = "https://claude.ai/new?q=" + encodeURIComponent("Weine zuordnen: Weinzuordnung laufen lassen (Skill rezepte-weinzuordnung)");
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Weine mit Claude zuordnen";
  hint.append(link, document.createElement("br"), "Startet den Skill «rezepte-weinzuordnung» in Claude (Vorschläge prüfen, dann freigeben).");
  footerEl.append(info, hint);
}

// Lädt einmalig alle Weine (für Anzeige + Such-Auswahl in der Weinempfehlung).
async function ensureWinesLoaded() {
  if (ALL_WINES) return ALL_WINES;
  const { data, error } = await supabase.from("wines").select("id, name, weingut, jahr, typ, status").order("name", { ascending: true });
  ALL_WINES = error ? [] : (data || []);
  ALL_WINES.forEach((w) => { WINES_BY_ID[w.id] = w; });
  WINE_GROUPS = new Map();
  ALL_WINES.forEach((w) => {
    const k = wineKey(w.name, w.weingut);
    if (!WINE_GROUPS.has(k)) WINE_GROUPS.set(k, { key: k, name: w.name, weingut: w.weingut || "", typ: w.typ, vintages: [] });
    WINE_GROUPS.get(k).vintages.push(w);
  });
  WINE_GROUPS.forEach((g) => g.vintages.sort((a, b) => (a.jahr || 0) - (b.jahr || 0)));
  return ALL_WINES;
}

// ---------- Weinempfehlung pro Wein (Tabelle `rezept_weine`) ----------
// Eine Empfehlung gilt für einen Wein ohne Jahrgang (Name + Weingut). Die Jahrgänge
// werden beim Anzeigen aus `wines` aufgelöst (im Keller = Status Aktiv oder Bestellt).
const WINE_TYPE_ORDER = ["Rotwein", "Weisswein", "Schaumwein", "Süsswein", "Alkoholfrei"];
const IN_CELLAR = ["Aktiv", "Bestellt"];
function wineKey(name, weingut) { return `${name || ""}\u0000${weingut || ""}`; }
function typeRank(t) { const i = WINE_TYPE_ORDER.indexOf(t); return i < 0 ? 99 : i; }
function entryLabel(e) { return `${e.wein_name}${e.weingut ? " – " + e.weingut : ""}`; }
function sortWineEntries(list) {
  return list.sort((a, b) => typeRank(a.typ) - typeRank(b.typ) || String(a.wein_name).localeCompare(String(b.wein_name), "de"));
}
// Empfehlungen eines Rezepts, angereichert (Typ, Popup-Jahrgang, im Keller?) und sortiert nach Weinfarbe und Name.
// Setzt voraus, dass ensureWinesLoaded() gelaufen ist.
function recipeWines(r) {
  return sortWineEntries((r.rezept_weine || []).map((e) => enrichWineEntry(e)));
}
function enrichWineEntry(e) {
  const g = WINE_GROUPS && WINE_GROUPS.get(wineKey(e.wein_name, e.weingut));
  const inCellar = g ? g.vintages.filter((v) => IN_CELLAR.includes(v.status)) : [];
  const popup = inCellar.length ? inCellar[inCellar.length - 1] : (g ? g.vintages[g.vintages.length - 1] : null);
  return { ...e, typ: g ? g.typ : null, label: entryLabel(e), popupId: popup ? popup.id : null, inCellar: inCellar.length > 0 };
}

function wineLabel(w) {
  return `${w.name}${w.weingut ? " – " + w.weingut : ""}${w.jahr ? " " + w.jahr : ""}`;
}

// ---------- Bild-Upload ----------
async function uploadRecipeImage(file) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const rand = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const path = `${rand}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function storagePathFromUrl(url) {
  const marker = `/object/public/${IMAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

async function deleteRecipeImage(url) {
  const path = storagePathFromUrl(url);
  if (!path) return;
  try { await supabase.storage.from(IMAGE_BUCKET).remove([path]); } catch (_e) { /* best effort */ }
}

function totalCountForCategory(cat) {
  return RECIPES.filter((r) => r.kategorie === cat).length;
}

// ---------- home / category grid ----------
function renderCategoryGrid() {
  catGrid.innerHTML = "";
  if (!CATEGORIES.length) {
    catGrid.innerHTML = `<div class="empty-state">Keine Kategorien vorhanden.</div>`;
    return;
  }
  CATEGORIES.forEach(({ name: cat, icon, farbe }) => {
    const n = totalCountForCategory(cat);
    const btn = document.createElement("button");
    btn.className = "cat-tile";
    btn.innerHTML = `${catIcon(icon, farbe)}<span class="name">${esc(cat)}</span><span class="count">${n} Rezept${n === 1 ? "" : "e"}</span>`;
    btn.addEventListener("click", () => showList(cat));
    catGrid.appendChild(btn);
  });
}

// ---------- Geschmacksrichtungen ----------
function geschmackDot(k) { return `<span class="gm-dot" style="background:${GESCHMACK[k].color}"></span>`; }
function renderGeschmackGrid() {
  const counts = {};
  GESCHMACK_KEYS.forEach((k) => {
    const hits = RECIPES.filter((r) => geschmackOf(r).includes(k));
    const main = hits.filter((r) => geschmackOf(r)[0] === k).length;
    counts[k] = [main, hits.length - main];
  });
  gmGrid.innerHTML = geschmackRosette(counts);
  gmGrid.querySelectorAll("g[data-k]").forEach((g) => {
    const open = () => { openGeschmack(g.dataset.k); window.scrollTo(0, 0); };
    g.addEventListener("click", open);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
}
// Auswahl-Chips; mit numbered = true zeigen sie die Reihenfolge (1 = Hauptrichtung)
function renderGeschmackChips(container, selected, numbered, onPick) {
  container.innerHTML = GESCHMACK_KEYS.map((k) => {
    const i = selected.indexOf(k);
    return `<button type="button" class="gm-chip${i >= 0 ? " on" : ""}" data-k="${k}" aria-pressed="${i >= 0}">${numbered && i >= 0 ? `<b>${i + 1}</b>` : geschmackDot(k)}${esc(GESCHMACK[k].label)}</button>`;
  }).join("");
  container.querySelectorAll(".gm-chip").forEach((b) => b.addEventListener("click", () => {
    onPick(b.dataset.k);
    const again = container.querySelector(`[data-k="${b.dataset.k}"]`);
    if (again) again.focus();
  }));
}
function renderFilterGeschmack() {
  renderGeschmackChips(flGeschmack, [...filterGeschmack], false, (k) => {
    if (filterGeschmack.has(k)) filterGeschmack.delete(k); else filterGeschmack.add(k);
    renderFilterGeschmack();
    applyHomeState();
  });
}
function geschmackBoxHtml(r) {
  const ks = geschmackOf(r);
  if (!ks.length) return "";
  const rest = ks.slice(1).map((k) => esc(GESCHMACK[k].label)).join(", ");
  return `<div class="gm-box">${geschmackRad(ks)}<div><div class="gm-main">${esc(GESCHMACK[ks[0]].label)}</div><div class="gm-sub">${esc(GESCHMACK[ks[0]].hint)}</div>${rest ? `<div class="gm-sub">Auch: ${rest}</div>` : ""}</div></div>`;
}

// Rezeptkarte: Rad mit Haupt- und Nebenrichtungen (wie auf der Weinkarte)
function geschmackCardHtml(r) {
  const ks = geschmackOf(r);
  if (!ks.length) return "";
  const rest = ks.slice(1).map((k) => esc(GESCHMACK[k].label)).join(", ");
  return `<div class="gm-card">${geschmackRad(ks)}<div><div class="gm-main">${esc(GESCHMACK[ks[0]].label)}</div>${rest ? `<div class="gm-sub">Auch: ${rest}</div>` : ""}</div></div>`;
}

// ---------- star rating ----------
function starRow(n, clickable, onPick) {
  n = n || 0;
  const wrap = document.createElement("span");
  wrap.className = "stars" + (clickable ? " stars-clickable" : "");
  for (let i = 1; i <= 4; i++) {
    const s = document.createElement("span");
    s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" class="${i <= n ? "star-on" : "star-off"}"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7Z"/></svg>`;
    if (clickable) {
      s.style.cursor = "pointer";
      s.addEventListener("click", () => onPick(i));
    }
    wrap.appendChild(s);
  }
  return wrap;
}
function starRowHtml(n) {
  n = n || 0;
  let s = '<span class="stars">';
  for (let i = 1; i <= 4; i++) {
    s += `<svg viewBox="0 0 24 24" fill="currentColor" class="${i <= n ? "star-on" : "star-off"}"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7Z"/></svg>`;
  }
  return s + "</span>";
}

// ---------- list view ----------
// Mit geschmackKey: zuerst Rezepte mit dieser Hauptrichtung, danach jene mit ihr als Nebenrichtung
function renderRecipeCards(list, container, geschmackKey = null) {
  container.innerHTML = "";
  if (!list.length) {
    container.innerHTML = `<div class="empty-state">Keine Rezepte gefunden.</div>`;
    return;
  }
  if (geschmackKey) {
    const main = list.filter((r) => geschmackOf(r)[0] === geschmackKey);
    const side = list.filter((r) => geschmackOf(r)[0] !== geschmackKey);
    [["Hauptrichtung", main], ["Als Nebenrichtung", side]].forEach(([title, part]) => {
      if (!part.length) return;
      const head = document.createElement("div");
      head.className = "gm-split";
      head.textContent = `${title} (${part.length})`;
      container.appendChild(head);
      appendRecipeCards(part, container);
    });
    return;
  }
  appendRecipeCards(list, container);
}

function appendRecipeCards(list, container) {
  const hideCat = currentGeschmack && currentCategory; // Kategorie steht schon im Titel
  list.forEach((r) => {
    const card = document.createElement("button");
    card.className = "recipe-card";
    const metaBits = [];
    if (r.zubereitungszeit_min) metaBits.push(`<span class="mono">${r.zubereitungszeit_min} Min.</span>`);
    if (r.wartezeit_min) metaBits.push(`<span class="mono">+${r.wartezeit_min} Min. Ruhe/Gehzeit</span>`);
    if (r.schwierigkeit) metaBits.push(esc(r.schwierigkeit));
    card.innerHTML = `
      ${r.bild_url ? `<img class="rc-thumb" src="${esc(r.bild_url)}" alt="" loading="lazy">` : ""}
      <div class="rc-main">
        <div class="rc-title">${esc(r.titel)}</div>
        <div class="rc-meta">${metaBits.join(" · ") || (geschmackOf(r).length ? "" : "<span>Details in Kürze</span>")}</div>
        ${geschmackCardHtml(r)}
      </div>
      ${hideCat ? "" : `<span class="rc-cat">${esc(r.kategorie)}</span>`}
      ${starRowHtml(r.bewertung)}
    `;
    card.addEventListener("click", () => {
      listScroll = window.scrollY;
      showDetail(r).then(() => window.scrollTo(0, 0));
    });
    container.appendChild(card);
  });
}

// Rezepte einer Kategorie; mit gm nur jene mit dieser Geschmacksrichtung
function showList(cat, gm = null) {
  resetDetailHistory();
  currentCategory = cat;
  currentGeschmack = gm;
  currentGeschmackAll = false;
  currentSearchTerm = "";
  listTitle.textContent = gm ? `${GESCHMACK[gm].label} · ${cat}` : cat;
  const list = RECIPES.filter((r) => r.kategorie === cat && (!gm || geschmackOf(r).includes(gm)));
  setListCount(list.length);
  renderRecipeCards(list, recipeList, gm);
  showListBody("recipes");
}

// Kategorien, in denen es Rezepte dieser Geschmacksrichtung gibt
function geschmackCats(k) {
  return CATEGORIES.filter(({ name }) => RECIPES.some((r) => r.kategorie === name && geschmackOf(r).includes(k)));
}
// Klick in der Rosette: Kategorie-Kacheln, bei nur einer Kategorie direkt die Rezepte
function openGeschmack(k) {
  const cats = geschmackCats(k);
  if (cats.length !== 1) { showGeschmackCategories(k); return; }
  showList(cats[0].name, k);
  updateFilterUi(RECIPES.filter((r) => r.kategorie === cats[0].name && geschmackOf(r).includes(k)).length);
}
// Kachel «Alle»: alle Rezepte einer Geschmacksrichtung, über alle Kategorien
function showGeschmackAll(k) {
  resetDetailHistory();
  currentCategory = null;
  currentGeschmack = k;
  currentGeschmackAll = true;
  currentSearchTerm = "";
  listTitle.textContent = GESCHMACK[k].label;
  const list = RECIPES.filter((r) => geschmackOf(r).includes(k));
  setListCount(list.length);
  renderRecipeCards(list, recipeList, k);
  showListBody("recipes");
}

// Nach Wahl einer Geschmacksrichtung: «Alle» und Kategorie-Kacheln (nur Kategorien mit Treffern)
function showGeschmackCategories(k) {
  resetDetailHistory();
  currentCategory = null;
  currentGeschmack = k;
  currentGeschmackAll = false;
  currentSearchTerm = "";
  listTitle.innerHTML = `${geschmackDot(k)} ${esc(GESCHMACK[k].label)}`;
  const list = RECIPES.filter((r) => geschmackOf(r).includes(k));
  setListCount(list.length);
  gmCatGrid.innerHTML = "";
  const mainAll = list.filter((r) => geschmackOf(r)[0] === k).length;
  const all = document.createElement("button");
  all.className = "cat-tile";
  all.innerHTML = `${catIcon("<path d='M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01' />")}<span class="name">Alle</span><span class="count">${mainAll} Haupt <br>+ ${list.length - mainAll} Neben</span>`;
  all.addEventListener("click", () => { showGeschmackAll(k); updateFilterUi(list.length); window.scrollTo(0, 0); });
  gmCatGrid.appendChild(all);
  CATEGORIES.forEach(({ name: cat, icon, farbe }) => {
    const part = list.filter((r) => r.kategorie === cat);
    if (!part.length) return;
    const main = part.filter((r) => geschmackOf(r)[0] === k).length;
    const btn = document.createElement("button");
    btn.className = "cat-tile";
    btn.innerHTML = `${catIcon(icon, farbe)}<span class="name">${esc(cat)}</span><span class="count">${main} Haupt <br>+ ${part.length - main} Neben</span>`;
    btn.addEventListener("click", () => { showList(cat, k); updateFilterUi(part.length); window.scrollTo(0, 0); });
    gmCatGrid.appendChild(btn);
  });
  showListBody("tiles");
}

function setListCount(n) { listCount.textContent = `${n} Rezept${n === 1 ? "" : "e"}`; }
function showListBody(which) {
  gmCatGrid.hidden = which !== "tiles";
  recipeList.hidden = which !== "recipes";
  setView("list");
}
// Liste, Kacheln oder Startseite – je nach gewählter Kachel, ohne Suche und Filter
function showCurrentTile() {
  if (currentCategory) showList(currentCategory, currentGeschmack);
  else if (currentGeschmack && currentGeschmackAll) showGeschmackAll(currentGeschmack);
  else if (currentGeschmack) showGeschmackCategories(currentGeschmack);
  else setView("home");
}

// ---------- Filter ----------
function inRange(val, minEl, maxEl) {
  const min = numOrNull(minEl.value), max = numOrNull(maxEl.value);
  if (min === null && max === null) return true;
  if (val === null || val === undefined) return false;
  return (min === null || val >= min) && (max === null || val <= max);
}
// ---------- Datum (Erfassung) ----------
// erfasst_am ist ein reines Datum (YYYY-MM-DD); ISO-Strings lassen sich direkt vergleichen.
function todayIso() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function formatDateCH(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}
// Rezeptnummern: mehrere mit Komma, Semikolon oder Leerzeichen getrennt, z. B. "29, 37, 475"
function parseNrFilter() {
  return FL.nr.value.split(/[,;\s]+/).map((t) => parseInt(t, 10)).filter((n) => Number.isFinite(n));
}
function nrFilterActive() { return parseNrFilter().length > 0; }
function erfasstFilterActive() { return !!FL.erfasstMode.value && !!FL.erfasstDate.value; }

function activeFilterCount() {
  let n = 0;
  if (nrFilterActive()) n++;
  if (FL.kategorie.value) n++;
  if (filterGeschmack.size) n++;
  if (Number(FL.bewertung.value) > 0) n++;
  if (FL.portMin.value !== "" || FL.portMax.value !== "") n++;
  if (FL.zeitMin.value !== "" || FL.zeitMax.value !== "") n++;
  if (FL.waitMin.value !== "" || FL.waitMax.value !== "") n++;
  if (erfasstFilterActive()) n++;
  if (FL.wein.value || FL.weinText.value.trim()) n++;
  return n;
}
function filtersActive() { return activeFilterCount() > 0; }
function matchesFilters(r) {
  const nrs = parseNrFilter();
  if (nrs.length && !nrs.includes(Number(r.id))) return false;
  if (FL.kategorie.value && r.kategorie !== FL.kategorie.value) return false;
  if (filterGeschmack.size) {
    const ks = geschmackOf(r);
    if (!(FL.gmHaupt.value ? ks.slice(0, 1) : ks).some((k) => filterGeschmack.has(k))) return false;
  }
  const minStars = Number(FL.bewertung.value);
  if (minStars > 0 && (r.bewertung || 0) < minStars) return false;
  if (!inRange(r.portionen, FL.portMin, FL.portMax)) return false;
  if (!inRange(r.zubereitungszeit_min, FL.zeitMin, FL.zeitMax)) return false;
  if (!inRange(r.wartezeit_min, FL.waitMin, FL.waitMax)) return false;
  if (erfasstFilterActive()) {
    // jünger als = erfasst nach dem Datum, älter als = erfasst vor dem Datum (Datum selbst ausgeschlossen)
    if (!r.erfasst_am) return false;
    if (FL.erfasstMode.value === "younger" && !(r.erfasst_am > FL.erfasstDate.value)) return false;
    if (FL.erfasstMode.value === "older" && !(r.erfasst_am < FL.erfasstDate.value)) return false;
  }
  const recW = r.rezept_weine || [];
  if (FL.wein.value === "with" && !recW.length) return false;
  if (FL.wein.value === "without" && recW.length) return false;
  const wt = FL.weinText.value.trim().toLowerCase();
  if (wt) {
    if (!recW.some((e) => entryLabel(e).toLowerCase().includes(wt))) return false;
  }
  return true;
}
function updateFilterUi(shown) {
  const n = activeFilterCount();
  filterBadge.hidden = n === 0;
  filterBadge.textContent = n;
  filterToggle.classList.toggle("active", n > 0 || !filterPanel.hidden);
  filterReset.hidden = !(n > 0 || search.value.trim());
  const cat = (FL.kategorie.value || nrFilterActive()) ? null : currentCategory;
  const gm = nrFilterActive() ? null : currentGeschmack;
  const scopeN = RECIPES.filter((r) => (!cat || r.kategorie === cat) && (!gm || geschmackOf(r).includes(gm))).length;
  filterResult.textContent = `${shown} von ${scopeN} Rezepten`;
}
function resetFilters() {
  FL.nr.value = ""; FL.kategorie.value = ""; FL.bewertung.value = "0"; FL.wein.value = ""; FL.weinText.value = "";
  FL.erfasstMode.value = ""; FL.erfasstDate.value = "";
  FL.gmHaupt.value = ""; filterGeschmack.clear(); renderFilterGeschmack();
  [FL.portMin, FL.portMax, FL.zeitMin, FL.zeitMax, FL.waitMin, FL.waitMax].forEach((el) => { el.value = ""; });
}
async function applyHomeState() {
  const q = search.value.trim();
  if (!q && !filtersActive()) {
    currentSearchTerm = "";
    updateFilterUi(RECIPES.length);
    // In einer Kategorie bleiben (Suche geleert), sonst zur Startseite
    showCurrentTile();
    return;
  }
  await showResults(q);
}

// ---------- Trefferliste (Suche und/oder Filter) ----------
async function showResults(q) {
  resetDetailHistory();
  // Wurde zuvor eine Kategorie gewählt (currentCategory), bleibt die Suche auf diese Kategorie beschränkt.
  // Der Kategorie-Pulldown im Filter hat Vorrang (siehe matchesFilters).
  currentSearchTerm = q || "";
  // Bei Suche nach Rezeptnummer gilt die zuvor gewählte Kategorie-Kachel nicht (Nummern sind eindeutig)
  const scopeCat = (FL.kategorie.value || nrFilterActive()) ? null : currentCategory;
  const scopeGm = nrFilterActive() ? null : currentGeschmack;
  if (FL.wein.value === "with" || FL.weinText.value.trim()) await ensureWinesLoaded();
  // Mehrere Suchbegriffe mit Komma (oder Semikolon) trennen: ein Rezept muss ALLE Begriffe enthalten
  // (in Titel, Zutaten oder Zubereitung, auch verteilt auf verschiedene Felder).
  const terms = (q || "").toLowerCase().split(/[,;]+/).map((t) => t.trim()).filter(Boolean);
  const list = RECIPES.filter((r) => {
    if (terms.length) {
      const hay = `${r.titel || ""}\n${r.zutaten || ""}\n${r.zubereitung || ""}`.toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    if (scopeCat && r.kategorie !== scopeCat) return false;
    if (scopeGm && !geschmackOf(r).includes(scopeGm)) return false;
    return matchesFilters(r);
  });
  const catPrefix = [scopeGm && GESCHMACK[scopeGm].label, scopeCat].filter(Boolean).map((t) => `${t} · `).join("");
  listTitle.textContent = terms.length ? `${catPrefix}Suche: „${terms.join(", ")}“` : `${catPrefix}Gefilterte Rezepte`;
  listCount.textContent = `${list.length} Treffer`;
  updateFilterUi(list.length);
  renderRecipeCards(list, recipeList, scopeGm);
  showListBody("recipes");
}

// ---------- detail view ----------
async function showDetail(r, opts = {}) {
  // Jede Detailansicht ist ein History-Eintrag (Tiefe d); Zurück (Button, Browser, Handy) führt so
  // immer zum vorherigen Rezept bzw. zur Liste.
  if (!opts.noPush) { try { history.pushState({ v: "detail", id: r.id, d: historyDepth() + 1 }, ""); } catch (_e) { /* optional */ } }
  const metaBits = [];
  if (r.portionen) metaBits.push(`<span class="badge mono">${r.portionen} Port.</span>`);
  if (r.zubereitungszeit_min) metaBits.push(`<span class="badge mono">${r.zubereitungszeit_min} Min. aktiv</span>`);
  if (r.wartezeit_min) metaBits.push(`<span class="badge mono">${r.wartezeit_min} Min. Ruhe/Gehzeit</span>`);
  if (r.schwierigkeit) metaBits.push(`<span class="badge">${esc(r.schwierigkeit)}</span>`);
  if (r.erfasst_am) metaBits.push(`<span class="badge mono">Erfasst ${formatDateCH(r.erfasst_am)}</span>`);
  metaBits.push(starRowHtml(r.bewertung));

  const zutatenLines = (r.zutaten || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const zubereitungParas = (r.zubereitung || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);

  let content = "";
  if (zutatenLines.length || zubereitungParas.length) {
    content = `
      <div class="grid2">
        <div>
          <p class="block-title">Zutaten</p>
          <ul class="zutaten">${zutatenLines.map((z) => `<li>${esc(z)}</li>`).join("")}</ul>
        </div>
        <div>
          <p class="block-title">Zubereitung</p>
          <div class="prose">${zubereitungParas.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        </div>
      </div>`;
  } else {
    content = `<div class="placeholder-box">Noch keine Zutaten/Zubereitung erfasst.</div>`;
  }

  let wineHtml = "";
  if ((r.rezept_weine || []).length) {
    await ensureWinesLoaded();
    const ws = recipeWines(r);
    wineHtml = `<div class="wine-box">${svg(WINE_ICON)}<div class="wine-list"><div class="wt">Weinempfehlung</div>${ws.map((w) => `<div class="wine-item">${w.popupId
      ? `<button type="button" class="wv wine-link" data-wine-id="${esc(w.popupId)}" title="Weindetails anzeigen">${esc(w.label)}</button>`
      : `<span class="wv">${esc(w.label)}</span>`}${w.inCellar ? "" : ` <span class="wine-out">nicht im Keller</span>`}${w.begruendung ? `<p class="wine-reason">${esc(w.begruendung)}</p>` : ""}</div>`).join("")}</div></div>`;
  }

  const linked = linkedRecipes(r);
  const linkHtml = linked.length
    ? `<div class="link-box"><div class="lt">Siehe auch</div>${linked.map((x) => `<button type="button" class="link-item" data-recipe-id="${esc(x.id)}"><span>${esc(x.titel)}</span><span class="link-cat">${esc(x.kategorie)}</span></button>`).join("")}</div>`
    : "";

  detailBody.innerHTML = `
    ${r.bild_url ? `<img class="detail-image" src="${esc(r.bild_url)}" alt="${esc(r.titel)}">` : ""}
    <span class="rc-cat">${esc(r.kategorie)}</span>
    <h2 style="margin-top:8px">${esc(r.titel)}</h2>
    <div class="detail-meta">${metaBits.join("")}</div>
    ${geschmackBoxHtml(r)}
    ${content}
    ${linkHtml}
    ${wineHtml}
    ${r.notizen ? `<p class="note">${esc(r.notizen)}</p>` : ""}
    ${r.quelle ? `<p class="note" style="margin-top:10px">Quelle: <span class="source-link">${esc(r.quelle)}</span></p>` : ""}
  `;
  detailBody.dataset.recipeId = r.id;
  detailBody.querySelectorAll(".wine-link").forEach((b) => b.addEventListener("click", () => showWineModal(b.dataset.wineId)));
  detailBody.querySelectorAll(".link-item").forEach((b) => b.addEventListener("click", () => {
    const target = RECIPES.find((x) => String(x.id) === b.dataset.recipeId);
    if (!target) return;
    showDetail(target);
    window.scrollTo(0, 0);
  }));
  renderDetailActions(r);
  setView("detail");
  // PDF im Hintergrund vorbereiten, damit das Teilen beim Klick sofort startet
  getRecipePdf(r).catch(() => {});
}

// Verknüpfte Rezepte (einseitig gesetzt: nur was dieses Rezept selbst verlinkt)
function linkedRecipes(r) {
  return (r.verknuepfte_rezepte_ids || []).map((id) => RECIPES.find((x) => x.id === id)).filter(Boolean);
}

// ---------- PDF teilen ----------
// Das PDF wird pro Rezept (und Inhaltsstand) einmal erzeugt und zwischengespeichert.
// Wichtig für iOS/Safari: navigator.share() muss direkt auf den Klick folgen —
// deshalb wird das PDF schon beim Öffnen der Detailansicht vorbereitet.
const PDF_CACHE = new Map(); // recipe.id -> { sig, promise }

async function wineLabelsFor(r) {
  if (!(r.rezept_weine || []).length) return [];
  await ensureWinesLoaded();
  return recipeWines(r).map((w) => ({ label: w.label, begruendung: w.begruendung || "" }));
}

function getRecipePdf(r) {
  const linked = linkedRecipes(r).map((x) => x.titel);
  const sig = JSON.stringify(r) + JSON.stringify(linked);
  const hit = PDF_CACHE.get(r.id);
  if (hit && hit.sig === sig) return hit.promise;
  const promise = (async () => {
    const [wines, image] = await Promise.all([
      wineLabelsFor(r),
      r.bild_url ? loadImageForPdf(r.bild_url).catch(() => null) : Promise.resolve(null),
    ]);
    const { blob, filename } = await buildRecipePdf(r, { wines, image, linked });
    return { blob, filename, file: new File([blob], filename, { type: "application/pdf" }) };
  })();
  PDF_CACHE.set(r.id, { sig, promise });
  promise.catch(() => { if (PDF_CACHE.get(r.id)?.promise === promise) PDF_CACHE.delete(r.id); });
  return promise;
}

function canShareFile(file) {
  try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); }
  catch (_e) { return false; }
}

function downloadPdf(pdf) {
  const url = URL.createObjectURL(pdf.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = pdf.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function shareRecipe(r) {
  if (shareBtn.getAttribute("aria-busy") === "true") return;
  shareBtn.setAttribute("aria-busy", "true");
  let pdf;
  try {
    pdf = await getRecipePdf(r);
  } catch (e) {
    showToast("PDF konnte nicht erstellt werden: " + e.message, true);
    return;
  } finally {
    shareBtn.removeAttribute("aria-busy");
  }
  if (canShareFile(pdf.file)) {
    try {
      await navigator.share({ files: [pdf.file], title: r.titel, text: r.titel });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return; // Nutzer hat das Teilen-Menü geschlossen
      // sonst (z. B. NotAllowedError): Auswahl-Dialog als Rückfallebene
    }
  }
  showShareDialog(r, pdf);
}

function showShareDialog(r, pdf) {
  const canShare = canShareFile(pdf.file);
  const subject = `Rezept: ${r.titel}`;
  const body = `Hallo\n\nHier ist das Rezept „${r.titel}“ als PDF.\n`;
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  modalBox.innerHTML = `
    <h3>Rezept als PDF teilen</h3>
    <p>${canShare
      ? "Das Teilen-Menü konnte nicht automatisch geöffnet werden."
      : "Dieser Browser kann PDFs nicht direkt an andere Apps übergeben."}
      Lade das PDF herunter und hänge es in Outlook, Mail oder WhatsApp an.</p>
    <div class="share-options">
      ${canShare ? `<button class="btn btn-primary" id="m-share">Teilen …</button>` : ""}
      <button class="btn ${canShare ? "" : "btn-primary"}" id="m-download">PDF herunterladen</button>
      <a class="btn" id="m-mail" href="${esc(mailto)}">E-Mail-Entwurf öffnen</a>
      <button class="btn" id="m-close">Schliessen</button>
    </div>
  `;
  modalBackdrop.hidden = false;
  document.getElementById("m-close").addEventListener("click", closeModal);
  document.getElementById("m-download").addEventListener("click", () => { downloadPdf(pdf); showToast("PDF heruntergeladen."); });
  const shareNow = document.getElementById("m-share");
  if (shareNow) shareNow.addEventListener("click", async () => {
    try { await navigator.share({ files: [pdf.file], title: r.titel, text: r.titel }); closeModal(); }
    catch (e) { if (!e || e.name !== "AbortError") showToast("Teilen nicht möglich – bitte PDF herunterladen.", true); }
  });
}

function renderDetailActions(r) {
  detailActions.hidden = false;
  shareBtn.hidden = false;
  shareBtn.onclick = () => shareRecipe(r);
  document.getElementById("edit-btn").onclick = () => requireEdit(() => showForm(r));
  document.getElementById("delete-btn").onclick = () => requireEdit(() => confirmDelete(r));
}

// ---------- form (neu / bearbeiten) ----------
async function showForm(existing) {
  const r = existing || { titel: "", kategorie: currentCategory || (CATEGORIES[0] && CATEGORIES[0].name) || "", portionen: "", zubereitungszeit_min: "", wartezeit_min: "", schwierigkeit: "", bewertung: 0, zutaten: "", zubereitung: "", notizen: "", quelle: "", bild_url: null, rezept_weine: [], verknuepfte_rezepte_ids: [], erfasst_am: todayIso() };
  let bewertung = r.bewertung || 0;
  let selectedImageFile = null;
  let imageRemoved = false;
  const originalBildUrl = r.bild_url || null;
  let selectedWines = []; // { wein_name, weingut, begruendung, typ, ... } – nach ensureWinesLoaded gefüllt
  let selectedGeschmack = geschmackOf(r);
  let selectedLinkIds = [...(r.verknuepfte_rezepte_ids || [])];

  detailActions.hidden = true;
  shareBtn.hidden = true;
  detailBody.innerHTML = `<div class="loading-state">Lade Formular …</div>`;
  await ensureWinesLoaded();
  selectedWines = recipeWines(r);
  setView("detail");
  detailBody.innerHTML = `
    <h2 style="margin-top:0">${existing ? "Rezept bearbeiten" : "Neues Rezept"}</h2>
    <div class="form-grid cols-2">
      <div class="field span-2">
        <label for="f-titel">Titel</label>
        <input id="f-titel" type="text" value="${esc(r.titel)}">
      </div>
      <div class="field">
        <label for="f-kategorie">Kategorie</label>
        <select id="f-kategorie">${(CATEGORIES.some((c) => c.name === r.kategorie) || !r.kategorie ? CATEGORIES.map((c) => c.name) : [r.kategorie, ...CATEGORIES.map((c) => c.name)]).map((c) => `<option value="${esc(c)}" ${c === r.kategorie ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      </div>
      <div class="field">
        <label for="f-schwierigkeit">Schwierigkeit</label>
        <select id="f-schwierigkeit">
          <option value="">–</option>
          ${SCHWIERIGKEIT_OPTIONS.map((s) => `<option value="${s}" ${s === r.schwierigkeit ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="f-portionen">Portionen</label>
        <input id="f-portionen" type="number" min="1" value="${r.portionen ?? ""}">
      </div>
      <div class="field">
        <label for="f-zeit">Zubereitungszeit (Min.)</label>
        <input id="f-zeit" type="number" min="0" value="${r.zubereitungszeit_min ?? ""}">
      </div>
      <div class="field">
        <label for="f-wartezeit">Warte-/Ruhezeit (Min.)</label>
        <input id="f-wartezeit" type="number" min="0" value="${r.wartezeit_min ?? ""}">
      </div>
      <div class="field">
        <label>Bewertung</label>
        <div id="f-bewertung"></div>
      </div>
      <div class="field">
        <label for="f-erfasst">Erfasst am</label>
        <input id="f-erfasst" type="date" value="${esc(r.erfasst_am || todayIso())}">
      </div>
      <div class="field span-2">
        <label id="f-gm-label">Geschmacksrichtung</label>
        <div class="gm-chips" id="f-geschmack" role="group" aria-labelledby="f-gm-label"></div>
        <p class="field-hint">Der Reihe nach antippen: 1 = Hauptrichtung, danach höchstens zwei Nebenrichtungen. Nochmals antippen entfernt.</p>
      </div>
      <div class="field span-2">
        <label>Bild</label>
        <div class="image-field">
          ${originalBildUrl
            ? `<img class="image-preview" id="f-image-preview" src="${esc(originalBildUrl)}" alt="">`
            : `<div class="image-preview image-preview-empty" id="f-image-preview">Kein Bild</div>`}
          <div class="image-field-actions">
            <label class="btn" for="f-image-input">Bild wählen …</label>
            <input id="f-image-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
            <button type="button" class="btn" id="f-image-remove" ${originalBildUrl ? "" : "hidden"}>Entfernen</button>
          </div>
        </div>
        <p class="field-hint">JPEG, PNG oder WebP, max. 3 MB.</p>
      </div>
      <div class="field span-2">
        <label for="f-zutaten">Zutaten (eine pro Zeile)</label>
        <textarea id="f-zutaten" rows="8">${esc(r.zutaten)}</textarea>
      </div>
      <div class="field span-2">
        <label for="f-zubereitung">Zubereitung</label>
        <textarea id="f-zubereitung" rows="8">${esc(r.zubereitung)}</textarea>
      </div>
      <div class="field span-2">
        <label for="f-notizen">Notizen</label>
        <textarea id="f-notizen" rows="3">${esc(r.notizen)}</textarea>
      </div>
      <div class="field span-2">
        <label for="f-quelle">Quelle</label>
        <input id="f-quelle" type="text" value="${esc(r.quelle)}">
      </div>
      <div class="field span-2">
        <label for="f-wein-search">Weinempfehlung</label>
        <div class="wine-picker">
          <div class="wine-rows" id="f-wine-rows"></div>
          <input id="f-wein-search" type="text" placeholder="Wein suchen, z. B. Name oder Weingut …" autocomplete="off">
          <div class="wine-suggestions" id="f-wine-suggestions" hidden></div>
        </div>
        <p class="field-hint">${ALL_WINES && ALL_WINES.length ? "Aus dem Weinkeller auswählen (gilt für alle Jahrgänge), Begründung pro Wein." : "Keine Weine im Weinkeller gefunden."}</p>
      </div>
      <div class="field span-2">
        <label for="f-link-search">Verknüpfte Rezepte (Siehe auch)</label>
        <div class="wine-picker">
          <div class="wine-chips" id="f-link-chips"></div>
          <input id="f-link-search" type="text" placeholder="Rezept suchen …" autocomplete="off">
          <div class="wine-suggestions" id="f-link-suggestions" hidden></div>
        </div>
        <p class="field-hint">Die Verknüpfung gilt nur in diesem Rezept (einseitig).</p>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn" id="f-cancel">Abbrechen</button>
      <button class="btn btn-primary" id="f-save">Speichern</button>
    </div>
  `;
  const starHolder = document.getElementById("f-bewertung");
  function renderStars() {
    starHolder.innerHTML = "";
    starHolder.appendChild(starRow(bewertung, true, (i) => { bewertung = bewertung === i ? 0 : i; renderStars(); }));
  }
  renderStars();

  // ---- Geschmacksrichtung (geordnet) ----
  const geschmackEl = document.getElementById("f-geschmack");
  function renderFormGeschmack() {
    renderGeschmackChips(geschmackEl, selectedGeschmack, true, (k) => {
      if (selectedGeschmack.includes(k)) selectedGeschmack = selectedGeschmack.filter((x) => x !== k);
      else if (selectedGeschmack.length < GESCHMACK_MAX) selectedGeschmack = [...selectedGeschmack, k];
      else { showToast("Höchstens drei Richtungen wählbar.", true); return; }
      renderFormGeschmack();
    });
  }
  renderFormGeschmack();

  // ---- Bild-Feld ----
  const imagePreview = document.getElementById("f-image-preview");
  const imageInput = document.getElementById("f-image-input");
  const imageRemoveBtn = document.getElementById("f-image-remove");
  function setPreview(src) {
    const el = document.createElement(src ? "img" : "div");
    el.id = "f-image-preview";
    if (src) { el.className = "image-preview"; el.src = src; el.alt = ""; }
    else { el.className = "image-preview image-preview-empty"; el.textContent = "Kein Bild"; }
    imagePreview.replaceWith(el);
    return el;
  }
  let previewEl = imagePreview;
  imageInput.addEventListener("change", () => {
    const file = imageInput.files && imageInput.files[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) { showToast("Nur JPEG, PNG oder WebP erlaubt.", true); imageInput.value = ""; return; }
    if (file.size > MAX_IMAGE_BYTES) { showToast("Bild ist grösser als 3 MB.", true); imageInput.value = ""; return; }
    selectedImageFile = file;
    imageRemoved = false;
    previewEl = setPreview(URL.createObjectURL(file));
    imageRemoveBtn.hidden = false;
  });
  imageRemoveBtn.addEventListener("click", () => {
    selectedImageFile = null;
    imageRemoved = true;
    imageInput.value = "";
    previewEl = setPreview(null);
    imageRemoveBtn.hidden = true;
  });

  // ---- Weinempfehlung-Auswahl (pro Wein ohne Jahrgang, mit Begründung) ----
  const wineRowsEl = document.getElementById("f-wine-rows");
  const wineSearchEl = document.getElementById("f-wein-search");
  const wineSuggestionsEl = document.getElementById("f-wine-suggestions");
  function renderWineRows() {
    sortWineEntries(selectedWines);
    wineRowsEl.innerHTML = selectedWines.map((w, i) => `
      <div class="wine-row">
        <div class="wine-row-head"><span>${esc(w.label)}${w.inCellar ? "" : ` <span class="wine-out">nicht im Keller</span>`}</span><button type="button" class="chip-remove" data-i="${i}" aria-label="Entfernen">×</button></div>
        <textarea rows="2" data-i="${i}" placeholder="Warum passt dieser Wein zum Gericht?">${esc(w.begruendung || "")}</textarea>
      </div>`).join("");
    wineRowsEl.querySelectorAll(".chip-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedWines.splice(Number(btn.dataset.i), 1);
        renderWineRows();
      });
    });
    wineRowsEl.querySelectorAll("textarea").forEach((ta) => {
      ta.addEventListener("input", () => { selectedWines[Number(ta.dataset.i)].begruendung = ta.value; });
    });
  }
  renderWineRows();
  function renderWineSuggestions(query) {
    const ql = query.trim().toLowerCase();
    const taken = new Set(selectedWines.map((w) => wineKey(w.wein_name, w.weingut)));
    const pool = [...(WINE_GROUPS ? WINE_GROUPS.values() : [])].filter((g) => !taken.has(g.key));
    const matches = ql
      ? sortWineEntries(pool.map((g) => enrichWineEntry({ wein_name: g.name, weingut: g.weingut, begruendung: "" })).filter((e) => e.label.toLowerCase().includes(ql))).slice(0, 8)
      : [];
    if (!matches.length) { wineSuggestionsEl.hidden = true; wineSuggestionsEl.innerHTML = ""; return; }
    wineSuggestionsEl.innerHTML = matches.map((e, i) => `<button type="button" class="wine-suggestion" data-i="${i}">${esc(e.label)} <span class="link-cat">${esc(e.typ || "")}${e.inCellar ? "" : " · nicht im Keller"}</span></button>`).join("");
    wineSuggestionsEl.hidden = false;
    wineSuggestionsEl.querySelectorAll(".wine-suggestion").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedWines.push(matches[Number(btn.dataset.i)]);
        wineSearchEl.value = "";
        wineSuggestionsEl.hidden = true;
        renderWineRows();
      });
    });
  }
  wineSearchEl.addEventListener("input", () => renderWineSuggestions(wineSearchEl.value));
  wineSearchEl.addEventListener("blur", () => setTimeout(() => { wineSuggestionsEl.hidden = true; }, 150));

  // ---- Verknüpfte Rezepte ----
  const linkChipsEl = document.getElementById("f-link-chips");
  const linkSearchEl = document.getElementById("f-link-search");
  const linkSuggestionsEl = document.getElementById("f-link-suggestions");
  function renderLinkChips() {
    linkChipsEl.innerHTML = selectedLinkIds.map((id) => {
      const t = RECIPES.find((x) => x.id === id);
      return `<span class="chip">${esc(t ? t.titel : "Rezept " + id)}<button type="button" class="chip-remove" data-id="${esc(id)}" aria-label="Entfernen">×</button></span>`;
    }).join("");
    linkChipsEl.querySelectorAll(".chip-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedLinkIds = selectedLinkIds.filter((id) => String(id) !== btn.dataset.id);
        renderLinkChips();
      });
    });
  }
  renderLinkChips();
  function renderLinkSuggestions(query) {
    const ql = query.trim().toLowerCase();
    const matches = ql
      ? RECIPES.filter((x) => (!existing || x.id !== existing.id) && !selectedLinkIds.includes(x.id) && (x.titel || "").toLowerCase().includes(ql)).slice(0, 8)
      : [];
    if (!matches.length) { linkSuggestionsEl.hidden = true; linkSuggestionsEl.innerHTML = ""; return; }
    linkSuggestionsEl.innerHTML = matches.map((x) => `<button type="button" class="wine-suggestion" data-id="${esc(x.id)}">${esc(x.titel)} <span class="link-cat">${esc(x.kategorie)}</span></button>`).join("");
    linkSuggestionsEl.hidden = false;
    linkSuggestionsEl.querySelectorAll(".wine-suggestion").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedLinkIds.push(Number(btn.dataset.id));
        linkSearchEl.value = "";
        linkSuggestionsEl.hidden = true;
        renderLinkChips();
      });
    });
  }
  linkSearchEl.addEventListener("input", () => renderLinkSuggestions(linkSearchEl.value));
  linkSearchEl.addEventListener("blur", () => setTimeout(() => { linkSuggestionsEl.hidden = true; }, 150));

  document.getElementById("f-cancel").addEventListener("click", () => {
    if (existing) showDetail(existing, { noPush: true }); // Bearbeiten abgebrochen: zurück zum selben Rezept
    else goBack();
  });
  document.getElementById("f-save").addEventListener("click", async () => {
    const saveBtn = document.getElementById("f-save");
    const payload = {
      titel: document.getElementById("f-titel").value.trim(),
      kategorie: document.getElementById("f-kategorie").value,
      schwierigkeit: document.getElementById("f-schwierigkeit").value || null,
      portionen: numOrNull(document.getElementById("f-portionen").value),
      zubereitungszeit_min: numOrNull(document.getElementById("f-zeit").value),
      wartezeit_min: numOrNull(document.getElementById("f-wartezeit").value),
      bewertung: bewertung || null,
      zutaten: document.getElementById("f-zutaten").value,
      zubereitung: document.getElementById("f-zubereitung").value,
      notizen: document.getElementById("f-notizen").value || null,
      quelle: document.getElementById("f-quelle").value || null,
      verknuepfte_rezepte_ids: selectedLinkIds.length ? selectedLinkIds : null,
      erfasst_am: document.getElementById("f-erfasst").value || todayIso(),
      geschmack: selectedGeschmack.length ? selectedGeschmack : null,
    };
    if (!payload.titel) { showToast("Bitte einen Titel angeben.", true); return; }

    saveBtn.disabled = true;
    saveBtn.textContent = "Speichern …";
    try {
      if (selectedImageFile) {
        payload.bild_url = await uploadRecipeImage(selectedImageFile);
        if (originalBildUrl) await deleteRecipeImage(originalBildUrl);
      } else if (imageRemoved) {
        payload.bild_url = null;
        if (originalBildUrl) await deleteRecipeImage(originalBildUrl);
      } else {
        payload.bild_url = originalBildUrl;
      }
    } catch (e) {
      showToast("Bild-Upload fehlgeschlagen: " + e.message, true);
      saveBtn.disabled = false;
      saveBtn.textContent = "Speichern";
      return;
    }
    await saveRecipe(payload, existing ? existing.id : null, selectedWines);
  });
}

function numOrNull(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function saveRecipe(payload, id, wines) {
  let error, data;
  if (id) {
    ({ error } = await supabase.from("rezepte").update(payload).eq("id", id));
  } else {
    ({ data, error } = await supabase.from("rezepte").insert(payload).select("id").single());
  }
  if (error) {
    showToast("Speichern fehlgeschlagen: " + error.message, true);
    return;
  }
  const wErr = await saveRecipeWines(id || data.id, wines || []);
  if (wErr) showToast("Rezept gespeichert, Weinempfehlung aber nicht: " + wErr.message, true);
  else showToast(id ? "Rezept aktualisiert." : "Rezept angelegt.");
  await loadRecipes();
  goBack();
}

// Weinempfehlungen eines Rezepts in `rezept_weine` abgleichen (entfernte löschen, übrige anlegen/aktualisieren)
async function saveRecipeWines(rid, wines) {
  const { data: cur, error: e1 } = await supabase.from("rezept_weine").select("id, wein_name, weingut").eq("rezept_id", rid);
  if (e1) return e1;
  const keep = new Set(wines.map((w) => wineKey(w.wein_name, w.weingut)));
  const del = (cur || []).filter((c) => !keep.has(wineKey(c.wein_name, c.weingut))).map((c) => c.id);
  if (del.length) {
    const { error } = await supabase.from("rezept_weine").delete().in("id", del);
    if (error) return error;
  }
  if (wines.length) {
    const rows = wines.map((w) => ({ rezept_id: rid, wein_name: w.wein_name, weingut: w.weingut, begruendung: (w.begruendung || "").trim() || null }));
    const { error } = await supabase.from("rezept_weine").upsert(rows, { onConflict: "rezept_id,wein_name,weingut" });
    if (error) return error;
  }
  return null;
}

function confirmDelete(r) {
  modalBox.innerHTML = `
    <h3>Rezept löschen?</h3>
    <p>„${esc(r.titel)}“ wird dauerhaft aus der Datenbank entfernt. Das kann nicht rückgängig gemacht werden.</p>
    <div class="form-actions">
      <button class="btn" id="m-cancel">Abbrechen</button>
      <button class="btn btn-danger" id="m-delete">Löschen</button>
    </div>
  `;
  modalBackdrop.hidden = false;
  document.getElementById("m-cancel").addEventListener("click", closeModal);
  document.getElementById("m-delete").addEventListener("click", async () => {
    const { error } = await supabase.from("rezepte").delete().eq("id", r.id);
    closeModal();
    if (error) { showToast("Löschen fehlgeschlagen: " + error.message, true); return; }
    showToast("Rezept gelöscht.");
    await loadRecipes();
    goBack();
  });
}

function historyDepth() {
  return (history.state && history.state.v === "detail" && history.state.d) || 0;
}
// History auf den Stand «keine Detailansicht» zurücksetzen (z. B. beim Wechsel zur Liste/Startseite)
function resetDetailHistory() {
  const d = historyDepth();
  if (d) { try { history.go(-d); } catch (_e) { /* optional */ } }
}
// Eine Ebene zurück: Browser-History (löst popstate aus); ohne History-Eintrag direkt zur Liste
function goBack() {
  if (historyDepth()) history.back();
  else leaveDetail();
}

function leaveDetail() {
  const y = listScroll;
  if (currentSearchTerm || filtersActive()) showResults(currentSearchTerm).then(() => window.scrollTo(0, y));
  else { showCurrentTile(); window.scrollTo(0, y); }
}

// ---------- Wein-Popup (Details aus dem Weinkeller) ----------
async function ensureRebsortenLoaded() {
  if (REBSORTEN) return REBSORTEN;
  const { data, error } = await supabase.from("rebsorten").select("name, charakter, aliase");
  REBSORTEN = error ? [] : (data || []);
  return REBSORTEN;
}
function rebsortenFor(sorte) {
  if (!sorte || !REBSORTEN) return [];
  const parts = String(sorte).split(/[,;/&+]| und /i).map((s) => s.trim().toLowerCase()).filter(Boolean);
  return REBSORTEN.filter((rb) => {
    const names = [rb.name, ...String(rb.aliase || "").split(/[,;]/)].map((s) => s.trim().toLowerCase()).filter(Boolean);
    return parts.some((p) => names.includes(p));
  });
}

async function showWineModal(id) {
  modalBox.className = "modal modal-wide";
  modalBox.innerHTML = `<p>Lade Wein …</p>`;
  modalBackdrop.hidden = false;
  const { data: w, error } = await supabase.from("wines").select("*").eq("id", id).maybeSingle();
  if (error || !w) { closeModal(); showToast("Wein konnte nicht geladen werden.", true); return; }
  let sib = supabase.from("wines").select("id, jahr").eq("name", w.name).order("jahr", { ascending: true });
  sib = w.weingut ? sib.eq("weingut", w.weingut) : sib.is("weingut", null);
  const [sibRes] = await Promise.all([sib, ensureRebsortenLoaded()]);
  const years = (sibRes && sibRes.data) || [];

  const row = (label, val) => (val ? `<div class="wm-row"><div class="wm-label">${esc(label)}</div><div class="wm-text">${esc(val)}</div></div>` : "");
  const bild = w.bild_url_gross || w.bild_url;
  const herkunft = [w.land, w.gebiet, w.region].filter(Boolean).join(", ");
  const struktur = [w.koerper && `Körper: ${w.koerper}`, w.saeure && `Säure: ${w.saeure}`, w.tannin && `Tannin: ${w.tannin}`].filter(Boolean).join(" · ");
  const rebs = rebsortenFor(w.sorte).filter((rb) => rb.charakter);
  const ratingRow = (label, n) => (n ? `<div class="wm-row"><div class="wm-label">${esc(label)}</div>${starRowHtml(n)}</div>` : "");
  const flaschen = (w.anzahl === null || w.anzahl === undefined) ? "" : `${w.anzahl} ${w.anzahl === 1 ? "Flasche" : "Flaschen"}`;
  const badges = [w.typ, w.sorte].filter(Boolean).map((b) => `<span class="badge">${esc(b)}</span>`).join("");

  modalBox.innerHTML = `
    ${bild ? `<img class="wine-modal-img" src="${esc(bild)}" alt="${esc(w.name)}">` : ""}
    <h3>${esc(w.name)}</h3>
    <div class="wm-sub">${esc([w.weingut, w.jahr].filter(Boolean).join(" · "))}</div>
    ${badges ? `<div class="detail-meta" style="margin-top:8px">${badges}</div>` : ""}
    ${years.length > 1 ? `<div class="wm-years">${years.map((y) => `<button type="button" class="wm-year${y.id === w.id ? " active" : ""}" data-id="${esc(y.id)}">${esc(y.jahr || "NV")}</button>`).join("")}</div>` : ""}
    ${row("Herkunft", herkunft)}
    ${row("Degustation", w.degustation)}
    ${geschmackOf(w).length ? row("Eignung", "\u0000").replace("\u0000", geschmackCardHtml(w)) : ""}
    ${row("Passt zu", w.eignung)}
    ${row("Struktur", struktur)}
    ${row("Trinktemperatur", w.trinktemperatur)}
    ${row("Dekantierung", w.dekantierung)}
    ${row("Anzahl Flaschen", flaschen)}
    ${ratingRow("Rating Gian", w.bewertung_gian)}
    ${ratingRow("Rating Jill", w.bewertung_jill)}
    ${rebs.map((rb) => row("Rebsorte " + rb.name, rb.charakter)).join("")}
    <div class="form-actions"><button class="btn" id="wm-close">Schliessen</button></div>
  `;
  document.getElementById("wm-close").addEventListener("click", closeModal);
  modalBox.querySelectorAll(".wm-year").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.id !== w.id) showWineModal(b.dataset.id);
  }));
}

// ---------- auth ----------
// Die ganze App erfordert eine Anmeldung (wie bei der Weinkeller-App); die Rolle
// "viewer" darf laut Datenbank-Regeln aber nichts anlegen/ändern/löschen — dafür
// werden Bearbeiten-/Löschen-/Neu-Icons per CSS ausgeblendet (body.can-edit).
function requireEdit(action) {
  if (canEdit()) { action(); return; }
  showToast("Diese Anmeldung hat nur Lesezugriff.", true);
}

let recipesLoadedOnce = false;

function showLoginGate() {
  loginGate.hidden = false;
  appShell.hidden = true;
  loginError.textContent = "";
  loginPassword.value = "";
  loginEmail.focus();
}

async function showAppShell() {
  loginGate.hidden = true;
  appShell.hidden = false;
  if (!recipesLoadedOnce) {
    recipesLoadedOnce = true;
    await loadRecipes();
  }
}

function updateAuthUi(session) {
  document.body.classList.toggle("can-edit", canEdit());
  if (session) showAppShell();
  else { recipesLoadedOnce = false; showLoginGate(); }
}

async function doLogin() {
  const email = loginEmail.value.trim();
  const password = loginPassword.value;
  loginSubmit.disabled = true;
  try {
    await signIn(email, password);
    loginError.textContent = "";
  } catch (e) {
    loginError.textContent = "Anmeldung fehlgeschlagen. E-Mail/Passwort prüfen.";
  } finally {
    loginSubmit.disabled = false;
  }
}
loginSubmit.addEventListener("click", doLogin);
[loginEmail, loginPassword].forEach((el) => el.addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); }));

authBtn.addEventListener("click", async () => {
  await signOut();
  resetFilters();
  filterPanel.hidden = true;
  filterToggle.setAttribute("aria-expanded", "false");
  search.value = "";
  updateFilterUi(0);
  currentSearchTerm = "";
  currentCategory = null;
  currentGeschmack = null;
  currentGeschmackAll = false;
  showToast("Abgemeldet.");
});

onAuthChange(updateAuthUi);

// ---------- global events ----------
function goHome() {
  resetDetailHistory();
  resetFilters();
  search.value = "";
  updateFilterUi(RECIPES.length);
  currentSearchTerm = "";
  currentCategory = null;
  currentGeschmack = null;
  currentGeschmackAll = false;
  setView("home");
}
document.getElementById("home-btn").addEventListener("click", goHome);
document.getElementById("home-btn").addEventListener("keypress", (e) => { if (e.key === "Enter") goHome(); });
// Zurück: von «Geschmack · Kategorie» zu den Kategorie-Kacheln, sonst zur Startseite
document.getElementById("list-back").addEventListener("click", () => {
  const inGeschmackList = currentGeschmack && (currentCategory || currentGeschmackAll);
  if (!inGeschmackList || geschmackCats(currentGeschmack).length === 1) { goHome(); return; }
  resetFilters();
  search.value = "";
  showGeschmackCategories(currentGeschmack);
  updateFilterUi(RECIPES.length);
  window.scrollTo(0, 0);
});
document.getElementById("list-home").addEventListener("click", goHome);
// Zurück: über die Browser-History, damit App-Button und Browser-/Handy-Zurück gleich funktionieren
document.getElementById("detail-back").addEventListener("click", goBack);
window.addEventListener("popstate", (e) => {
  const st = e.state;
  if (st && st.v === "detail") {
    const rec = RECIPES.find((x) => x.id === st.id);
    if (rec) { showDetail(rec, { noPush: true }); return; }
  }
  if (!viewDetail.hidden) leaveDetail();
});
document.getElementById("detail-home").addEventListener("click", goHome);
document.getElementById("add-btn").addEventListener("click", () => requireEdit(() => { listScroll = window.scrollY; showForm(null); }));
modalBackdrop.addEventListener("click", (e) => { if (e.target === modalBackdrop) closeModal(); });

let searchTimer;
search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    applyHomeState();
  }, 120);
});

filterToggle.addEventListener("click", () => {
  filterPanel.hidden = !filterPanel.hidden;
  filterToggle.setAttribute("aria-expanded", String(!filterPanel.hidden));
  updateFilterUi(RECIPES.length);
});
Object.values(FL).forEach((el) => {
  el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
    // Kategorie-Pulldown übernimmt die Kategorie-Auswahl der Kachel
    if (el === FL.kategorie) currentCategory = null;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applyHomeState, 150);
  });
});
filterReset.addEventListener("click", () => {
  resetFilters();
  search.value = "";
  applyHomeState();
});

// ---------- init ----------
(async function init() {
  setView("home");
  const session = await initAuth();
  await updateAuthUi(session);
})();

// ---------- PWA: Service Worker registrieren (Installierbarkeit) ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => { /* PWA-Installation ist ein Extra, kein hartes Erfordernis */ });
  });
}
