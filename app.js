// cadence. — Scroll-driven editorial chapter engine & live risk curve preview
// Palette extracted directly from assets/hero-heart-cutout.png

const CHAPTER_THEMES = [
  {
    // 01 — Deep oxblood extracted from heart shadow (mirrors bloom. 01_1.5.jpg)
    bg: "#4d0f17",
    fg: "#f7f4f0",
    muted: "#e2d4d2",
    rule: "rgba(247, 244, 240, 0.24)",
    btnBg: "#f7f4f0",
    btnFg: "#4d0f17",
    dark: true,
    particleColor: "rgba(240, 215, 213, 0.26)",
    particleAccent: "rgba(180, 60, 61, 0.42)",
    scale: 1.0,
    shiftX: 0,
    shiftY: 0,
    rotate: 0
  },
  {
    // 02 — Exact studio alabaster paper (#eceae5)
    bg: "#eceae5",
    fg: "#1e1c1a",
    muted: "#57524c",
    rule: "rgba(30, 28, 26, 0.16)",
    btnBg: "#8f2428",
    btnFg: "#f7f4f0",
    dark: false,
    particleColor: "rgba(143, 36, 40, 0.16)",
    particleAccent: "rgba(180, 60, 61, 0.28)",
    scale: 1.04,
    shiftX: 2.2,
    shiftY: -1.4,
    rotate: -2.2
  },
  {
    // 03 — Warm linen mist (one neutral grey family)
    bg: "#e9e6e0",
    fg: "#1e1c1a",
    muted: "#57524c",
    rule: "rgba(30, 28, 26, 0.16)",
    btnBg: "#8f2428",
    btnFg: "#f7f4f0",
    dark: false,
    particleColor: "rgba(143, 36, 40, 0.14)",
    particleAccent: "rgba(102, 97, 91, 0.24)",
    scale: 1.08,
    shiftX: -2.0,
    shiftY: -2.4,
    rotate: 2.0
  },
  {
    // 04 — Subtle muted blush stone harmonized to photo crimson
    bg: "#ede4e1",
    fg: "#1e1c1a",
    muted: "#57524c",
    rule: "rgba(81, 16, 17, 0.16)",
    btnBg: "#8f2428",
    btnFg: "#f7f4f0",
    dark: false,
    particleColor: "rgba(180, 60, 61, 0.2)",
    particleAccent: "rgba(143, 36, 40, 0.24)",
    scale: 1.03,
    shiftX: 1.6,
    shiftY: -0.8,
    rotate: -1.5
  },
  {
    // 05 — Soft ivory transition into Panorama 06
    bg: "#f2f0ec",
    fg: "#1e1c1a",
    muted: "#57524c",
    rule: "rgba(30, 28, 26, 0.15)",
    btnBg: "#8f2428",
    btnFg: "#f7f4f0",
    dark: false,
    particleColor: "rgba(143, 36, 40, 0.15)",
    particleAccent: "rgba(102, 97, 91, 0.2)",
    scale: 0.96,
    shiftX: 0,
    shiftY: 1.4,
    rotate: 0
  }
];

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// --------------------------------------------------------------------------
// 1. Opening Bloom Loader
// --------------------------------------------------------------------------
const loader = document.getElementById("loader");
function dismissLoader() {
  document.body.classList.remove("is-loading");
  if (!loader) return;
  loader.classList.add("is-done");
}

if (reducedMotion) {
  dismissLoader();
} else {
  const timer = window.setTimeout(dismissLoader, 1350);
  window.addEventListener("load", () => {
    window.setTimeout(dismissLoader, 1150);
  }, { once: true });
  loader?.addEventListener("click", () => {
    window.clearTimeout(timer);
    dismissLoader();
  });
}

// --------------------------------------------------------------------------
// 2. Scroll-Driven Pinned Editorial Chapter Deck
// --------------------------------------------------------------------------
const track = document.getElementById("chapters");
const stage = document.getElementById("deckStage");
const header = document.getElementById("siteHeader");
const subjectMover = document.getElementById("subjectMover");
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
let targetTransform = { s: 1, x: 0, y: 0, r: 0 };
let currentTransform = { s: 1, x: 0, y: 0, r: 0 };

function setChapter(index) {
  if (index === activeChapter) return;
  activeChapter = index;
  const theme = CHAPTER_THEMES[index] || CHAPTER_THEMES[0];

  stage.style.setProperty("--stage-bg", theme.bg);
  stage.style.setProperty("--stage-fg", theme.fg);
  stage.style.setProperty("--stage-muted", theme.muted);
  stage.style.setProperty("--stage-rule", theme.rule);
  stage.style.setProperty("--stage-btn-bg", theme.btnBg);
  stage.style.setProperty("--stage-btn-fg", theme.btnFg);

  header.classList.toggle("is-on-dark", theme.dark);
  header.classList.toggle("is-light", !theme.dark);

  chapterCopies.forEach((el, i) => el.classList.toggle("is-active", i === index));
  specGroups.forEach((el, i) => el.classList.toggle("is-active", i === index));
  bgPhrases.forEach((el, i) => el.classList.toggle("is-active", i === index));
  scrubBars.forEach((el, i) => {
    const active = i === index;
    el.classList.toggle("is-active", active);
    el.setAttribute("aria-current", active ? "step" : "false");
  });

  if (counterEl) {
    counterEl.textContent = `${String(index + 1).padStart(2, "0")} / 06`;
  }
  if (cueEl) {
    cueEl.textContent = index === 4 ? "CONTINUE TO PANORAMA" : "SCROLL TO EXPLORE";
  }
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

  const theme = CHAPTER_THEMES[rawIdx];
  // Continuous subtle vertical parallax drift across each chapter
  const localP = (p * 5) - rawIdx;
  const microY = (localP - 0.5) * -18;
  targetTransform = {
    s: theme.scale + (localP - 0.5) * 0.035,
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
  const top = track.offsetTop + (clamped + 0.18) / 5 * totalScrollable;
  window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
}

scrubBars.forEach((btn) => {
  btn.addEventListener("click", () => {
    const idx = Number(btn.dataset.target);
    jumpToChapter(idx);
  });
});

prevBtn?.addEventListener("click", () => jumpToChapter(Math.max(0, activeChapter - 1)));
nextBtn?.addEventListener("click", () => jumpToChapter(Math.min(5, activeChapter + 1)));

window.addEventListener("scroll", updateOnScroll, { passive: true });
window.addEventListener("resize", updateOnScroll, { passive: true });
setChapter(0);
updateOnScroll();

// --------------------------------------------------------------------------
// 3. Ambient Drifting Micro-Petals Canvas (subtle depth, zero glow)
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
  const count = window.innerWidth < 720 ? 14 : 26;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * stage.clientWidth,
      y: Math.random() * stage.clientHeight,
      rx: 4 + Math.random() * 8,
      ry: 2 + Math.random() * 3.5,
      vx: -0.18 + Math.random() * 0.36,
      vy: -0.22 - Math.random() * 0.25,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.012,
      accent: i % 3 === 0
    });
  }
}

resizeParticleCanvas();
initParticles();
window.addEventListener("resize", () => {
  resizeParticleCanvas();
  initParticles();
}, { passive: true });

function tickFrame() {
  // Smooth damped lerp on hero cutout photo
  if (!reducedMotion && subjectMover) {
    currentTransform.s += (targetTransform.s - currentTransform.s) * 0.085;
    currentTransform.x += (targetTransform.x - currentTransform.x) * 0.085;
    currentTransform.y += (targetTransform.y - currentTransform.y) * 0.085;
    currentTransform.r += (targetTransform.r - currentTransform.r) * 0.085;
    subjectMover.style.transform =
      `translate3d(${currentTransform.x}%, ${currentTransform.y}px, 0) scale(${currentTransform.s.toFixed(4)}) rotate(${currentTransform.r.toFixed(3)}deg)`;
  }

  // Drifting subtle editorial slivers (echoes reference floating petals, restrained)
  if (!reducedMotion && pCtx && stage) {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    pCtx.clearRect(0, 0, w, h);
    const theme = CHAPTER_THEMES[Math.max(0, activeChapter)] || CHAPTER_THEMES[0];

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

  window.requestAnimationFrame(tickFrame);
}

window.requestAnimationFrame(tickFrame);

// --------------------------------------------------------------------------
// 4. Interactive Live Disease Risk Curve Preview (07)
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

function computeProfileRisk() {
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

  // Illustrative proportional-hazards-style composite score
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

  riskFiveEl.textContent = `${(fiveYr * 100).toFixed(1)}%`;
  riskTenEl.textContent = `${(tenYr * 100).toFixed(1)}%`;
  riskDriverEl.textContent = topDriver.score > 0.12 ? topDriver.name : "Balanced baseline";

  let band = "LOW";
  if (tenYr >= 0.2) band = "ELEVATED";
  else if (tenYr >= 0.075) band = "MODERATE";
  riskBandEl.textContent = `BAND: ${band}`;

  drawRiskChart(fiveYr, tenYr);
}

function drawRiskChart(fiveYr, tenYr) {
  if (!riskCanvas || !riskCtx) return;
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

  // Grid lines (one kind of grey)
  riskCtx.font = "500 11px 'IBM Plex Mono', monospace";
  riskCtx.textAlign = "right";
  riskCtx.textBaseline = "middle";
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = (maxY / ticks) * i;
    const y = pad.top + plotH - (val / maxY) * plotH;
    riskCtx.strokeStyle = i === 0 ? "#c6c2bc" : "#dedbd6";
    riskCtx.lineWidth = 1;
    riskCtx.beginPath();
    riskCtx.moveTo(pad.left, y);
    riskCtx.lineTo(pad.left + plotW, y);
    riskCtx.stroke();

    riskCtx.fillStyle = "#66615b";
    riskCtx.fillText(`${Math.round(val * 100)}%`, pad.left - 10, y);
  }

  // X-axis year ticks (00, 02, 05, 08, 10)
  riskCtx.textAlign = "center";
  riskCtx.textBaseline = "top";
  for (const yr of [0, 2, 5, 8, 10]) {
    const x = pad.left + (yr / 10) * plotW;
    riskCtx.fillStyle = "#66615b";
    riskCtx.fillText(`YR ${String(yr).padStart(2, "0")}`, x, pad.top + plotH + 12);
  }

  // Curve generators for year 0..10 passing strictly through (5, fiveYr) and (10, tenYr)
  const curveExp = Math.max(0.7, Math.min(2.4, Math.log(Math.max(0.001, fiveYr) / Math.max(0.002, tenYr)) / Math.log(0.5)));
  const pts = [];
  const upperPts = [];
  const lowerPts = [];
  const basePts = [];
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

  // 90% confidence band (subtle solid tint — no glow, no loud gradient)
  riskCtx.fillStyle = "rgba(143, 36, 40, 0.11)";
  riskCtx.beginPath();
  upperPts.forEach(([x, y], i) => (i === 0 ? riskCtx.moveTo(x, y) : riskCtx.lineTo(x, y)));
  for (let i = lowerPts.length - 1; i >= 0; i--) riskCtx.lineTo(lowerPts[i][0], lowerPts[i][1]);
  riskCtx.closePath();
  riskCtx.fill();

  // Baseline dashed reference curve
  riskCtx.save();
  riskCtx.strokeStyle = "#66615b";
  riskCtx.lineWidth = 1.4;
  riskCtx.setLineDash([5, 5]);
  riskCtx.beginPath();
  basePts.forEach(([x, y], i) => (i === 0 ? riskCtx.moveTo(x, y) : riskCtx.lineTo(x, y)));
  riskCtx.stroke();
  riskCtx.restore();

  // Primary selected profile curve
  riskCtx.strokeStyle = "#8f2428";
  riskCtx.lineWidth = 2.5;
  riskCtx.lineJoin = "round";
  riskCtx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? riskCtx.moveTo(x, y) : riskCtx.lineTo(x, y)));
  riskCtx.stroke();

  // Highlight Year 05 marker
  const fiveIdx = 10; // yr = 5.0
  const fx = pts[fiveIdx][0];
  const fy = pts[fiveIdx][1];
  riskCtx.fillStyle = "#8f2428";
  riskCtx.beginPath();
  riskCtx.arc(fx, fy, 4.5, 0, Math.PI * 2);
  riskCtx.fill();
  riskCtx.strokeStyle = "#eceae5";
  riskCtx.lineWidth = 2;
  riskCtx.stroke();

  // Highlight Year 10 marker
  const lx = pts[pts.length - 1][0];
  const ly = pts[pts.length - 1][1];
  riskCtx.fillStyle = "#511011";
  riskCtx.beginPath();
  riskCtx.arc(lx, ly, 4.5, 0, Math.PI * 2);
  riskCtx.fill();
  riskCtx.strokeStyle = "#eceae5";
  riskCtx.lineWidth = 2;
  riskCtx.stroke();

  // Tiny subtle reference label near 05-yr point
  riskCtx.fillStyle = "#511011";
  riskCtx.textAlign = "center";
  riskCtx.textBaseline = "bottom";
  riskCtx.fillText(`05Y ${(fiveYr * 100).toFixed(1)}%`, fx, Math.max(pad.top + 14, fy - 10));
}

Object.values(inputs).forEach((el) => el?.addEventListener("input", computeProfileRisk));
window.addEventListener("resize", computeProfileRisk, { passive: true });
computeProfileRisk();

// --------------------------------------------------------------------------
// 5. Cohort Reservation Form — "Say what's wrong" + Live Spots Counter
// --------------------------------------------------------------------------
const form = document.getElementById("cohortForm");
const fullName = document.getElementById("fullName");
const workEmail = document.getElementById("workEmail");
const panelFocus = document.getElementById("panelFocus");
const errName = document.getElementById("errName");
const errEmail = document.getElementById("errEmail");
const errPanel = document.getElementById("errPanel");
const formStatus = document.getElementById("formStatus");
const submitBtn = document.getElementById("submitBtn");
const heroSpots = document.getElementById("heroSpots");
const cohortSpots = document.getElementById("cohortSpots");

let spotsLeft = 7;

function setFieldError(input, errorEl, message) {
  errorEl.textContent = message;
  if (message) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

function validateForm() {
  let valid = true;
  const nameVal = fullName.value.trim();
  const emailVal = workEmail.value.trim();
  const panelVal = panelFocus.value;

  if (nameVal.length < 2) {
    setFieldError(fullName, errName, "Enter the clinician or contact name (at least 2 letters).");
    valid = false;
  } else {
    setFieldError(fullName, errName, "");
  }

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailVal);
  if (!emailVal) {
    setFieldError(workEmail, errEmail, "Enter a clinic email to hold your seat.");
    valid = false;
  } else if (!emailOk) {
    setFieldError(workEmail, errEmail, "Use a valid email like name@hospital.org.");
    valid = false;
  } else {
    setFieldError(workEmail, errEmail, "");
  }

  if (!panelVal) {
    setFieldError(panelFocus, errPanel, "Choose a primary risk panel to continue.");
    valid = false;
  } else {
    setFieldError(panelFocus, errPanel, "");
  }

  return valid;
}

[fullName, workEmail, panelFocus].forEach((el) => {
  el?.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid") === "true") validateForm();
  });
});

form?.addEventListener("submit", (e) => {
  e.preventDefault();
  formStatus.textContent = "";

  if (!validateForm()) {
    const firstInvalid = form.querySelector("[aria-invalid='true']");
    firstInvalid?.focus();
    formStatus.textContent = "Check the highlighted fields above before reserving.";
    return;
  }

  spotsLeft = Math.max(1, spotsLeft - 1);
  const padded = String(spotsLeft).padStart(2, "0");
  if (heroSpots) heroSpots.textContent = padded;
  if (cohortSpots) cohortSpots.textContent = `${padded} / 40`;

  submitBtn.disabled = true;
  submitBtn.innerHTML = "Seat reserved &mdash; check inbox";
  formStatus.textContent = `Demo reservation recorded for ${fullName.value.trim()}. ${padded} of 40 pilot seats remain.`;
  form.reset();
});
