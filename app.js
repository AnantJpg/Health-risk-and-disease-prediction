// cadence. — Dark/Light Dual-Theme 5-Organ Scroll Engine + Real Supabase Backend Integration
import { apiFetch, getStoredSession, initThemeToggle } from "./auth-client.js";

// Velvety obsidian-oxblood dark chapter palettes (zero AI slop / zero neon glow)
const DARK_THEMES = [
  {
    // 01 Heart — Deep velvet oxblood noir
    bg: "#1c0b0e", fg: "#efeae3", muted: "#c4b9ae",
    rule: "rgba(239, 234, 227, 0.22)", accent: "#c24b4e",
    btnBg: "#efeae3", btnFg: "#1c0b0e", dark: true,
    particleColor: "rgba(239, 234, 227, 0.14)", particleAccent: "rgba(194, 75, 78, 0.34)",
    scale: 1.0, shiftX: 0, shiftY: 0, rotate: 0
  },
  {
    // 02 Coronary Arteries — Warm obsidian charcoal
    bg: "#141111", fg: "#efeae3", muted: "#b9b0a6",
    rule: "rgba(239, 234, 227, 0.18)", accent: "#c75654",
    btnBg: "#efeae3", btnFg: "#141111", dark: true,
    particleColor: "rgba(239, 234, 227, 0.11)", particleAccent: "rgba(180, 60, 61, 0.3)",
    scale: 1.04, shiftX: 2.0, shiftY: -1.0, rotate: -1.8
  },
  {
    // 03 Metabolic Pancreas — Smoked roasted umber
    bg: "#17120e", fg: "#efeae3", muted: "#bfb3a5",
    rule: "rgba(239, 234, 227, 0.18)", accent: "#c28655",
    btnBg: "#efeae3", btnFg: "#17120e", dark: true,
    particleColor: "rgba(239, 234, 227, 0.11)", particleAccent: "rgba(194, 134, 85, 0.28)",
    scale: 1.06, shiftX: -1.6, shiftY: -1.6, rotate: 1.6
  },
  {
    // 04 Renal Kidney — Deep slate moss stone
    bg: "#101413", fg: "#eceae6", muted: "#b0b8b3",
    rule: "rgba(236, 234, 230, 0.18)", accent: "#7ea199",
    btnBg: "#eceae6", btnFg: "#101413", dark: true,
    particleColor: "rgba(236, 234, 230, 0.11)", particleAccent: "rgba(126, 161, 153, 0.28)",
    scale: 1.03, shiftX: 1.4, shiftY: -0.6, rotate: -1.2
  },
  {
    // 05 Neuro Brain — Dusk muted plum-ink
    bg: "#151013", fg: "#efeae3", muted: "#bfb2b7",
    rule: "rgba(239, 234, 227, 0.18)", accent: "#b37383",
    btnBg: "#efeae3", btnFg: "#151013", dark: true,
    particleColor: "rgba(239, 234, 227, 0.11)", particleAccent: "rgba(179, 115, 131, 0.28)",
    scale: 0.98, shiftX: 0, shiftY: 1.0, rotate: 0
  }
];

// Original alabaster-oxblood light edition (available via the header toggle!)
const LIGHT_THEMES = [
  {
    bg: "#4d0f17", fg: "#f7f4f0", muted: "#e2d4d2",
    rule: "rgba(247, 244, 240, 0.24)", accent: "#f0d7d5",
    btnBg: "#f7f4f0", btnFg: "#4d0f17", dark: true,
    particleColor: "rgba(240, 215, 213, 0.24)", particleAccent: "rgba(180, 60, 61, 0.38)",
    scale: 1.0, shiftX: 0, shiftY: 0, rotate: 0
  },
  {
    bg: "#eceae5", fg: "#1e1c1a", muted: "#57524c",
    rule: "rgba(30, 28, 26, 0.16)", accent: "#8f2428",
    btnBg: "#8f2428", btnFg: "#f7f4f0", dark: false,
    particleColor: "rgba(143, 36, 40, 0.15)", particleAccent: "rgba(180, 60, 61, 0.26)",
    scale: 1.04, shiftX: 2.0, shiftY: -1.0, rotate: -1.8
  },
  {
    bg: "#e9e6e0", fg: "#1e1c1a", muted: "#57524c",
    rule: "rgba(30, 28, 26, 0.16)", accent: "#8f552b",
    btnBg: "#8f2428", btnFg: "#f7f4f0", dark: false,
    particleColor: "rgba(143, 85, 43, 0.14)", particleAccent: "rgba(102, 97, 91, 0.22)",
    scale: 1.06, shiftX: -1.6, shiftY: -1.6, rotate: 1.6
  },
  {
    bg: "#e4eae8", fg: "#1c201f", muted: "#4b5552",
    rule: "rgba(28, 32, 31, 0.16)", accent: "#3f635c",
    btnBg: "#3f635c", btnFg: "#f7f4f0", dark: false,
    particleColor: "rgba(63, 99, 92, 0.14)", particleAccent: "rgba(82, 104, 99, 0.22)",
    scale: 1.03, shiftX: 1.4, shiftY: -0.6, rotate: -1.2
  },
  {
    bg: "#ede6e9", fg: "#1e1a1c", muted: "#5a4d53",
    rule: "rgba(30, 26, 28, 0.16)", accent: "#743a4a",
    btnBg: "#743a4a", btnFg: "#f7f4f0", dark: false,
    particleColor: "rgba(116, 58, 74, 0.14)", particleAccent: "rgba(158, 98, 114, 0.2)",
    scale: 0.98, shiftX: 0, shiftY: 1.0, rotate: 0
  }
];

function getThemes() {
  return document.documentElement.getAttribute("data-theme") === "light" ? LIGHT_THEMES : DARK_THEMES;
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
initThemeToggle(document.getElementById("themeToggle"));

// --------------------------------------------------------------------------
// 1. Opening Bloom Loader (deduplicated single dismiss path)
// --------------------------------------------------------------------------
const loader = document.getElementById("loader");
let loaderDismissed = false;
function dismissLoader() {
  if (loaderDismissed) return;
  loaderDismissed = true;
  document.body.classList.remove("is-loading");
  loader?.classList.add("is-done");
}

if (reducedMotion) {
  dismissLoader();
} else {
  const loaderTimer = window.setTimeout(dismissLoader, 1250);
  loader?.addEventListener("click", () => {
    window.clearTimeout(loaderTimer);
    dismissLoader();
  });
}

// --------------------------------------------------------------------------
// 2. Scroll-Driven Pinned Editorial Deck (01–05) + 5 Organ Cross-Fade
// --------------------------------------------------------------------------
const track = document.getElementById("chapters");
const stage = document.getElementById("deckStage");
const header = document.getElementById("siteHeader");
const subjectMover = document.getElementById("subjectMover");
const organImgs = Array.from(document.querySelectorAll(".deck-subject-img"));
const counterEl = document.getElementById("deckCounter");
const cueEl = document.getElementById("deckCue");
const chapterCopies = Array.from(document.querySelectorAll(".chapter-copy"));
const specGroups = Array.from(document.querySelectorAll(".spec-group"));
const bgPhrases = Array.from(document.querySelectorAll(".backdrop-phrase"));
const scrubBars = Array.from(document.querySelectorAll(".scrub-bar"));
const prevBtn = document.getElementById("prevChapter");
const nextBtn = document.getElementById("nextChapter");
const panoramaEl = document.getElementById("panorama");

let activeChapter = -1;
let deckVisible = true;
let targetTransform = { s: 1, x: 0, y: 0, r: 0 };
let currentTransform = { s: 1, x: 0, y: 0, r: 0 };

function applyChapterTheme(index) {
  const theme = getThemes()[index] || getThemes()[0];
  stage.style.setProperty("--stage-bg", theme.bg);
  stage.style.setProperty("--stage-fg", theme.fg);
  stage.style.setProperty("--stage-muted", theme.muted);
  stage.style.setProperty("--stage-rule", theme.rule);
  stage.style.setProperty("--stage-accent", theme.accent);
  stage.style.setProperty("--stage-btn-bg", theme.btnBg);
  stage.style.setProperty("--stage-btn-fg", theme.btnFg);
  header.classList.toggle("is-on-dark", theme.dark);
  header.classList.toggle("is-light", !theme.dark);
}

function setChapter(index) {
  if (index === activeChapter) return;
  activeChapter = index;
  applyChapterTheme(index);

  organImgs.forEach((img, i) => img.classList.toggle("is-active", i === index));
  chapterCopies.forEach((el, i) => el.classList.toggle("is-active", i === index));
  specGroups.forEach((el, i) => el.classList.toggle("is-active", i === index));
  bgPhrases.forEach((el, i) => el.classList.toggle("is-active", i === index));
  scrubBars.forEach((el, i) => {
    const active = i === index;
    el.classList.toggle("is-active", active);
    el.setAttribute("aria-current", active ? "step" : "false");
  });

  if (counterEl) counterEl.textContent = `${String(index + 1).padStart(2, "0")} / 06`;
  if (cueEl) cueEl.textContent = index === 4 ? "CONTINUE TO PANORAMA" : "SCROLL TO EXPLORE";
}

function getDeckProgress() {
  const rect = track.getBoundingClientRect();
  const totalScrollable = Math.max(1, track.offsetHeight - window.innerHeight);
  return Math.max(0, Math.min(1, -rect.top / totalScrollable));
}

function updateOnScroll() {
  const rect = track.getBoundingClientRect();
  const pastDeck = rect.bottom <= window.innerHeight * 0.52;
  header.classList.toggle("is-scrolled", pastDeck);

  const p = getDeckProgress();
  const rawIdx = Math.min(4, Math.floor(p * 5));
  setChapter(rawIdx);

  const theme = getThemes()[rawIdx];
  const localP = p * 5 - rawIdx;
  const microY = (localP - 0.5) * -18;
  targetTransform = {
    s: theme.scale + (localP - 0.5) * 0.03,
    x: theme.shiftX,
    y: theme.shiftY * 10 + microY,
    r: theme.rotate
  };

  if (reducedMotion && subjectMover) {
    subjectMover.style.transform = "none";
  }
}

function jumpToChapter(idx) {
  if (idx >= 5) {
    panoramaEl?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    return;
  }
  const clamped = Math.max(0, Math.min(4, idx));
  const totalScrollable = Math.max(1, track.offsetHeight - window.innerHeight);
  const top = track.offsetTop + ((clamped + 0.18) / 5) * totalScrollable;
  window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
}

scrubBars.forEach((btn) => btn.addEventListener("click", () => jumpToChapter(Number(btn.dataset.target))));
prevBtn?.addEventListener("click", () => jumpToChapter(Math.max(0, activeChapter - 1)));
nextBtn?.addEventListener("click", () => jumpToChapter(Math.min(5, activeChapter + 1)));

window.addEventListener("scroll", updateOnScroll, { passive: true });
window.addEventListener("resize", updateOnScroll, { passive: true });
window.addEventListener("cadence-theme-change", () => {
  applyChapterTheme(Math.max(0, activeChapter));
  computeProfileRisk();
});

setChapter(0);
updateOnScroll();

// --------------------------------------------------------------------------
// 3. Ambient Drifting Micro-Particles Canvas (paused automatically offscreen!)
// --------------------------------------------------------------------------
const pCanvas = document.getElementById("deckParticles");
const pCtx = pCanvas?.getContext("2d");
const particles = [];

function resizeParticleCanvas() {
  if (!pCanvas || !stage) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  pCanvas.width = Math.floor(stage.clientWidth * dpr);
  pCanvas.height = Math.floor(stage.clientHeight * dpr);
  pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function initParticles() {
  if (!stage) return;
  particles.length = 0;
  const count = window.innerWidth < 720 ? 12 : 24;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * stage.clientWidth,
      y: Math.random() * stage.clientHeight,
      rx: 3.5 + Math.random() * 7,
      ry: 1.8 + Math.random() * 3,
      vx: -0.16 + Math.random() * 0.32,
      vy: -0.2 - Math.random() * 0.24,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.011,
      accent: i % 3 === 0
    });
  }
}

resizeParticleCanvas();
initParticles();
window.addEventListener("resize", () => { resizeParticleCanvas(); initParticles(); }, { passive: true });

if ("IntersectionObserver" in window && track) {
  const io = new IntersectionObserver((entries) => {
    deckVisible = entries[0]?.isIntersecting ?? true;
  }, { threshold: 0 });
  io.observe(track);
}

function tickFrame() {
  if (deckVisible && !reducedMotion) {
    if (subjectMover) {
      currentTransform.s += (targetTransform.s - currentTransform.s) * 0.085;
      currentTransform.x += (targetTransform.x - currentTransform.x) * 0.085;
      currentTransform.y += (targetTransform.y - currentTransform.y) * 0.085;
      currentTransform.r += (targetTransform.r - currentTransform.r) * 0.085;
      subjectMover.style.transform =
        `translate3d(${currentTransform.x}%, ${currentTransform.y}px, 0) scale(${currentTransform.s.toFixed(4)}) rotate(${currentTransform.r.toFixed(3)}deg)`;
    }

    if (pCtx && stage) {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      pCtx.clearRect(0, 0, w, h);
      const theme = getThemes()[Math.max(0, activeChapter)] || getThemes()[0];
      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.rot += pt.vrot;
        if (pt.y < -20) { pt.y = h + 20; pt.x = Math.random() * w; }
        if (pt.x < -20) pt.x = w + 20;
        if (pt.x > w + 20) pt.x = -20;

        pCtx.save();
        pCtx.translate(pt.x, pt.y);
        pCtx.rotate(pt.rot);
        pCtx.fillStyle = pt.accent ? theme.particleAccent : theme.particleColor;
        pCtx.beginPath();
        pCtx.ellipse(0, 0, pt.rx, pt.ry, 0, 0, Math.PI * 2);
        pCtx.fill();
        pCtx.restore();
      }
    }
  }
  window.requestAnimationFrame(tickFrame);
}
window.requestAnimationFrame(tickFrame);

// --------------------------------------------------------------------------
// 4. Interactive Risk Curve Preview (07) + Save Snapshot to User Portal
// --------------------------------------------------------------------------
const inputs = {
  age: document.getElementById("inputAge"),
  sbp: document.getElementById("inputSbp"),
  apob: document.getElementById("inputApob"),
  hba1c: document.getElementById("inputHba1c"),
  hrv: document.getElementById("inputHrv")
};
const outs = {
  age: document.getElementById("outAge"),
  sbp: document.getElementById("outSbp"),
  apob: document.getElementById("outApob"),
  hba1c: document.getElementById("outHba1c"),
  hrv: document.getElementById("outHrv")
};
const riskFiveEl = document.getElementById("riskFive");
const riskTenEl = document.getElementById("riskTen");
const riskDriverEl = document.getElementById("riskDriver");
const riskBandEl = document.getElementById("riskBandLabel");
const riskCanvas = document.getElementById("riskCurveCanvas");
const riskCtx = riskCanvas?.getContext("2d");

let lastComputed = null;

function computeProfileRisk() {
  if (!inputs.age) return;
  const age = Number(inputs.age.value);
  const sbp = Number(inputs.sbp.value);
  const apob = Number(inputs.apob.value);
  const hba1c = Number(inputs.hba1c.value);
  const hrv = Number(inputs.hrv.value);

  outs.age.textContent = `${age} yrs`;
  outs.sbp.textContent = `${sbp} mmHg`;
  outs.apob.textContent = `${apob} mg/dL`;
  outs.hba1c.textContent = `${hba1c.toFixed(1)}%`;
  outs.hrv.textContent = `${hrv} ms`;

  const contributions = [
    { name: "Age horizon", score: (age - 38) * 0.032 },
    { name: "Systolic load", score: (sbp - 114) * 0.024 },
    { name: "ApoB particles", score: (apob - 72) * 0.017 },
    { name: "Glycemic drift", score: (hba1c - 5.1) * 0.56 },
    { name: "Autonomic HRV", score: (58 - hrv) * 0.016 }
  ];

  const linPred = contributions.reduce((acc, c) => acc + c.score, -2.18);
  const tenYrBase = 1 - Math.exp(-Math.exp(linPred) * 0.72);
  const tenYr = Math.max(0.012, Math.min(0.46, tenYrBase));
  const fiveYr = Math.max(0.006, Math.min(0.32, 1 - Math.pow(1 - tenYr, 0.44)));
  const topDriver = contributions.reduce((best, cur) => (cur.score > best.score ? cur : best), contributions[0]);

  let band = "LOW";
  if (tenYr >= 0.2) band = "ELEVATED";
  else if (tenYr >= 0.075) band = "MODERATE";

  lastComputed = { age, sbp, apob, hba1c, hrv, fiveYr, tenYr, band };
  riskFiveEl.textContent = `${(fiveYr * 100).toFixed(1)}%`;
  riskTenEl.textContent = `${(tenYr * 100).toFixed(1)}%`;
  riskDriverEl.textContent = topDriver.score > 0.12 ? topDriver.name : "Balanced baseline";
  riskBandEl.textContent = `BAND: ${band}`;

  drawRiskChart(fiveYr, tenYr);
}

function drawRiskChart(fiveYr, tenYr) {
  if (!riskCanvas || !riskCtx) return;
  const cs = getComputedStyle(document.documentElement);
  const lineAccent = cs.getPropertyValue("--accent-text").trim() || "#c24b4e";
  const bandFill = cs.getPropertyValue("--accent-band").trim() || "rgba(194,75,78,0.16)";
  const gridColor = cs.getPropertyValue("--rule-soft").trim() || "#292421";
  const axisColor = cs.getPropertyValue("--rule").trim() || "#3a3430";
  const textMuted = cs.getPropertyValue("--muted-2").trim() || "#9b9389";
  const surfaceColor = cs.getPropertyValue("--surface").trim() || "#1b1816";
  const endDot = cs.getPropertyValue("--ink").trim() || "#efeae3";

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = riskCanvas.clientWidth || 720;
  const cssH = riskCanvas.clientHeight || 270;
  riskCanvas.width = Math.floor(cssW * dpr);
  riskCanvas.height = Math.floor(cssH * dpr);
  riskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pad = { top: 18, right: 20, bottom: 34, left: 46 };
  const plotW = cssW - pad.left - pad.right;
  const plotH = cssH - pad.top - pad.bottom;
  const maxY = Math.max(0.25, Math.ceil((tenYr * 1.32) * 20) / 20);

  riskCtx.clearRect(0, 0, cssW, cssH);
  riskCtx.font = "500 11px 'IBM Plex Mono', monospace";
  riskCtx.textAlign = "right";
  riskCtx.textBaseline = "middle";

  for (let i = 0; i <= 4; i++) {
    const val = (maxY / 4) * i;
    const y = pad.top + plotH - (val / maxY) * plotH;
    riskCtx.strokeStyle = i === 0 ? axisColor : gridColor;
    riskCtx.lineWidth = 1;
    riskCtx.beginPath();
    riskCtx.moveTo(pad.left, y);
    riskCtx.lineTo(pad.left + plotW, y);
    riskCtx.stroke();
    riskCtx.fillStyle = textMuted;
    riskCtx.fillText(`${Math.round(val * 100)}%`, pad.left - 10, y);
  }

  riskCtx.textAlign = "center";
  riskCtx.textBaseline = "top";
  for (const yr of [0, 2, 5, 8, 10]) {
    const x = pad.left + (yr / 10) * plotW;
    riskCtx.fillStyle = textMuted;
    riskCtx.fillText(`YR ${String(yr).padStart(2, "0")}`, x, pad.top + plotH + 12);
  }

  const curveExp = Math.max(0.7, Math.min(2.4, Math.log(Math.max(0.001, fiveYr) / Math.max(0.002, tenYr)) / Math.log(0.5)));
  const pts = [], upperPts = [], lowerPts = [], basePts = [];
  for (let yr = 0; yr <= 10; yr += 0.5) {
    const frac = yr / 10;
    const val = tenYr * Math.pow(frac, curveExp);
    const band = val * 0.19;
    const baseVal = 0.048 * Math.pow(frac, 1.32);
    const x = pad.left + frac * plotW;
    const toY = (v) => pad.top + plotH - (Math.min(maxY, v) / maxY) * plotH;
    pts.push([x, toY(val)]);
    upperPts.push([x, toY(val + band)]);
    lowerPts.push([x, toY(Math.max(0, val - band))]);
    basePts.push([x, toY(baseVal)]);
  }

  riskCtx.fillStyle = bandFill;
  riskCtx.beginPath();
  upperPts.forEach(([x, y], i) => (i === 0 ? riskCtx.moveTo(x, y) : riskCtx.lineTo(x, y)));
  for (let i = lowerPts.length - 1; i >= 0; i--) riskCtx.lineTo(lowerPts[i][0], lowerPts[i][1]);
  riskCtx.closePath();
  riskCtx.fill();

  riskCtx.save();
  riskCtx.strokeStyle = textMuted;
  riskCtx.lineWidth = 1.4;
  riskCtx.setLineDash([5, 5]);
  riskCtx.beginPath();
  basePts.forEach(([x, y], i) => (i === 0 ? riskCtx.moveTo(x, y) : riskCtx.lineTo(x, y)));
  riskCtx.stroke();
  riskCtx.restore();

  riskCtx.strokeStyle = lineAccent;
  riskCtx.lineWidth = 2.5;
  riskCtx.lineJoin = "round";
  riskCtx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? riskCtx.moveTo(x, y) : riskCtx.lineTo(x, y)));
  riskCtx.stroke();

  const fx = pts[10][0], fy = pts[10][1];
  riskCtx.fillStyle = lineAccent;
  riskCtx.beginPath(); riskCtx.arc(fx, fy, 4.5, 0, Math.PI * 2); riskCtx.fill();
  riskCtx.strokeStyle = surfaceColor; riskCtx.lineWidth = 2; riskCtx.stroke();

  const lx = pts[pts.length - 1][0], ly = pts[pts.length - 1][1];
  riskCtx.fillStyle = endDot;
  riskCtx.beginPath(); riskCtx.arc(lx, ly, 4.5, 0, Math.PI * 2); riskCtx.fill();
  riskCtx.strokeStyle = surfaceColor; riskCtx.lineWidth = 2; riskCtx.stroke();

  riskCtx.fillStyle = lineAccent;
  riskCtx.textAlign = "center";
  riskCtx.textBaseline = "bottom";
  riskCtx.fillText(`05Y ${(fiveYr * 100).toFixed(1)}%`, fx, Math.max(pad.top + 14, fy - 10));
}

Object.values(inputs).forEach((el) => el?.addEventListener("input", computeProfileRisk));
window.addEventListener("resize", computeProfileRisk, { passive: true });
computeProfileRisk();

// Save current profile snapshot to authenticated user account
const snapshotLabel = document.getElementById("snapshotLabel");
const saveSnapshotBtn = document.getElementById("saveSnapshotBtn");
const snapshotStatus = document.getElementById("snapshotStatus");

saveSnapshotBtn?.addEventListener("click", async () => {
  const session = getStoredSession();
  if (!session) {
    window.location.href = "portal.html";
    return;
  }
  const label = (snapshotLabel?.value || "").trim() || "Saved preview profile";
  saveSnapshotBtn.disabled = true;
  snapshotStatus.textContent = "Saving snapshot to your portal...";

  try {
    const res = await apiFetch("/api/assessments", {
      method: "POST",
      body: JSON.stringify({
        label,
        age: Math.round(lastComputed.age),
        sbp: Math.round(lastComputed.sbp),
        apob: Math.round(lastComputed.apob),
        hba1c: Number(lastComputed.hba1c.toFixed(1)),
        hrv: Math.round(lastComputed.hrv)
      })
    });
    if (res.ok) {
      snapshotLabel.value = "";
      snapshotStatus.textContent = `Saved "${label}" to your portal account.`;
    } else {
      snapshotStatus.textContent = res.body?.error || "Could not save snapshot.";
    }
  } catch {
    snapshotStatus.textContent = "Network error while saving snapshot.";
  } finally {
    saveSnapshotBtn.disabled = false;
  }
});

// --------------------------------------------------------------------------
// 5. Live Cohort Seat Status + Real Backend Form Submission
// --------------------------------------------------------------------------
const form = document.getElementById("cohortForm");
const fullName = document.getElementById("fullName");
const workEmail = document.getElementById("workEmail");
const panelFocus = document.getElementById("panelFocus");
const hpWebsite = document.getElementById("hpWebsite");
const errName = document.getElementById("errName");
const errEmail = document.getElementById("errEmail");
const errPanel = document.getElementById("errPanel");
const formStatus = document.getElementById("formStatus");
const submitBtn = document.getElementById("submitBtn");
const heroSpots = document.getElementById("heroSpots");
const heroTotal = document.getElementById("heroTotal");
const cohortSpots = document.getElementById("cohortSpots");

let spotsLeft = 7;
let totalSeats = 40;

function renderSpots(spots, total) {
  spotsLeft = Math.max(0, Number(spots) || 0);
  totalSeats = Math.max(1, Number(total) || 40);
  const pSpots = String(spotsLeft).padStart(2, "0");
  const pTotal = String(totalSeats).padStart(2, "0");
  if (heroSpots) heroSpots.textContent = pSpots;
  if (heroTotal) heroTotal.textContent = pTotal;
  if (cohortSpots) cohortSpots.textContent = `${pSpots} / ${pTotal}`;
}

async function loadCohortStatus() {
  try {
    const res = await fetch("/api/cohort-status", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.spotsLeft === "number") {
      renderSpots(data.spotsLeft, data.totalSeats || 40);
    }
  } catch {
    // Keep clean initial count when running purely offline/static
  }
}
loadCohortStatus();

function setFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function validateForm() {
  let valid = true;
  const nameVal = fullName.value.trim();
  const emailVal = workEmail.value.trim();
  const panelVal = panelFocus.value;

  if (nameVal.length < 2) {
    setFieldError(fullName, errName, "Enter the clinician or contact name (at least 2 letters).");
    valid = false;
  } else setFieldError(fullName, errName, "");

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailVal);
  if (!emailVal) {
    setFieldError(workEmail, errEmail, "Enter a clinic email to hold your seat.");
    valid = false;
  } else if (!emailOk) {
    setFieldError(workEmail, errEmail, "Use a valid email like name@hospital.org.");
    valid = false;
  } else setFieldError(workEmail, errEmail, "");

  if (!panelVal) {
    setFieldError(panelFocus, errPanel, "Choose a primary risk panel to continue.");
    valid = false;
  } else setFieldError(panelFocus, errPanel, "");

  return valid;
}

[fullName, workEmail, panelFocus].forEach((el) => {
  el?.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid") === "true") validateForm();
  });
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  formStatus.textContent = "";
  formStatus.classList.remove("is-success", "is-error");

  if (!validateForm()) {
    form.querySelector("[aria-invalid='true']")?.focus();
    formStatus.textContent = "Check the highlighted fields above before reserving.";
    formStatus.classList.add("is-error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Reserving seat...";

  try {
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: fullName.value.trim(),
        workEmail: workEmail.value.trim(),
        panelFocus: panelFocus.value,
        website: hpWebsite?.value || ""
      })
    });

    const data = await res.json().catch(() => null);

    if (res.ok && data?.ok) {
      if (typeof data.spotsLeft === "number") renderSpots(data.spotsLeft, data.totalSeats || totalSeats);
      submitBtn.textContent = data.emailSent ? "Seat reserved — check inbox" : "Seat reserved";
      formStatus.textContent = `Reservation confirmed. ${String(spotsLeft).padStart(2, "0")} of ${String(totalSeats).padStart(2, "0")} pilot seats remain.`;
      formStatus.classList.add("is-success");
      form.reset();
      return;
    }

    if (data?.fieldErrors) {
      if (data.fieldErrors.fullName) setFieldError(fullName, errName, data.fieldErrors.fullName);
      if (data.fieldErrors.workEmail) setFieldError(workEmail, errEmail, data.fieldErrors.workEmail);
      if (data.fieldErrors.panelFocus) setFieldError(panelFocus, errPanel, data.fieldErrors.panelFocus);
    }
    if (typeof data?.spotsLeft === "number") {
      renderSpots(data.spotsLeft, data.totalSeats || totalSeats);
    }
    formStatus.textContent = data?.error || "Could not submit reservation right now. Please try again.";
    formStatus.classList.add("is-error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Reserve screening seat →";
  } catch {
    formStatus.textContent = "Backend is offline locally. Deploy to Netlify with Supabase keys to enable live submissions.";
    formStatus.classList.add("is-error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Reserve screening seat →";
  }
});
