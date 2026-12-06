// DOM Elements
const simForm = document.getElementById("simForm");
const refInput = document.getElementById("refString");
const frameSelect = document.getElementById("frameCount");
const seqSummary = document.getElementById("seqSummary");

const btnReverseSeq = document.getElementById("btnReverseSeq");
const btnRepeatSeq = document.getElementById("btnRepeatSeq");
const btnClearSeq = document.getElementById("btnClearSeq");

const btnReset = document.getElementById("btnReset");
const btnPrev = document.getElementById("btnPrev");
const btnAuto = document.getElementById("btnAuto");
const btnNext = document.getElementById("btnNext");
const btnHeroPlay = document.getElementById("btnHeroPlay");
const speedSelect = document.getElementById("speedSelect");
const btnQuickRandom = document.getElementById("btnQuickRandom");
const btnExportCsv = document.getElementById("btnExportCsv");
const btnSound = document.getElementById("btnSound");

const kpiStep = document.getElementById("kpiStep");
const kpiHits = document.getElementById("kpiHits");
const kpiHitPct = document.getElementById("kpiHitPct");
const kpiFaults = document.getElementById("kpiFaults");
const kpiFaultPct = document.getElementById("kpiFaultPct");
const kpiEvictions = document.getElementById("kpiEvictions");

const referenceTape = document.getElementById("referenceTape");
const statusBanner = document.getElementById("statusBanner");
const statusPill = document.getElementById("statusPill");
const statusMsg = document.getElementById("statusMsg");
const reqCard = document.getElementById("reqCard");
const evictCard = document.getElementById("evictCard");
const framesGrid = document.getElementById("framesGrid");
const traceHead = document.getElementById("traceHead");
const traceBody = document.getElementById("traceBody");
const flightLayer = document.getElementById("flightLayer");

// Sandbox Elements
const sandboxKeypad = document.getElementById("sandboxKeypad");
const sandboxLog = document.getElementById("sandboxLog");
const btnClearSandbox = document.getElementById("btnClearSandbox");

// Hero Carousel Elements
const heroTitle = document.getElementById("heroTitle");
const heroDesc = document.getElementById("heroDesc");
const heroPrev = document.getElementById("heroPrev");
const heroNext = document.getElementById("heroNext");
const heroDots = document.querySelectorAll(".hero-dot");

const slides = [
  {
    title: "MFU Page<br />Replacement",
    desc: "Demand-paging visualizer dedicated to Most Frequently Used (MFU) page replacement—tracking reference counts per frame and animating highest-frequency evictions step by step.",
  },
  {
    title: "Frequency-Driven<br />Frame Eviction",
    desc: "When memory frames are full and a page fault occurs, MFU replaces the page currently holding the highest reference frequency.",
  },
  {
    title: "Live Sandbox &amp;<br />Step Trace Matrix",
    desc: "Step through sequences one reference at a time, inject live pages in the sandbox, or export your MFU execution table to CSV.",
  },
];
let slideIdx = 0;

function setSlide(idx) {
  slideIdx = (idx + slides.length) % slides.length;
  heroTitle.innerHTML = slides[slideIdx].title;
  heroDesc.innerHTML = slides[slideIdx].desc;
  heroDots.forEach((dot, i) => dot.classList.toggle("active", i === slideIdx));
}

heroPrev.addEventListener("click", () => setSlide(slideIdx - 1));
heroNext.addEventListener("click", () => setSlide(slideIdx + 1));
heroDots.forEach((dot) => {
  dot.addEventListener("click", () => setSlide(parseInt(dot.dataset.slide, 10)));
});

// Sound Effect Synthesis (Web Audio API)
let sfxOn = true;
let audioCtx = null;

function playCue(kind) {
  if (!sfxOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const t = audioCtx.currentTime;

    if (kind === "HIT") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(820, t + 0.12);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t);
      osc.stop(t + 0.15);
    } else if (kind === "LOAD") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(390, t);
      osc.frequency.exponentialRampToValueAtTime(490, t + 0.14);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.16);
    } else if (kind === "EVICT") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.22);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
      osc.start(t);
      osc.stop(t + 0.23);
    }
  } catch (_) {}
}

btnSound.addEventListener("click", () => {
  sfxOn = !sfxOn;
  btnSound.classList.toggle("muted", !sfxOn);
  btnSound.textContent = sfxOn ? "SFX: ON" : "SFX: OFF";
});

// Flying Token Animation
function spawnFlight(fromEl, toEl, label, dirClass) {
  if (!fromEl || !toEl) return;
  const r1 = fromEl.getBoundingClientRect();
  const r2 = toEl.getBoundingClientRect();

  const chip = document.createElement("div");
  chip.className = `fly-chip ${dirClass}`;
  chip.textContent = label;

  const x0 = r1.left + r1.width / 2 - 21;
  const y0 = r1.top + r1.height / 2 - 21;
  const dx = r2.left + r2.width / 2 - 21 - x0;
  const dy = r2.top + r2.height / 2 - 21 - y0;

  chip.style.left = `${x0}px`;
  chip.style.top = `${y0}px`;
  flightLayer.appendChild(chip);

  requestAnimationFrame(() => {
    chip.style.transform = `translate(${dx}px, ${dy}px) scale(0.92)`;
    chip.style.opacity = "0.1";
  });

  setTimeout(() => chip.remove(), 460);
}

// Simulation State
let steps = [];
let currentStep = -1;
let autoTimer = null;
let numFrames = 3;

function parseSequence(raw) {
  return raw
    .trim()
    .split(/[\s,]+/)
    .filter((t) => t.length > 0);
}

function updateSequenceSummary() {
  const count = parseSequence(refInput.value).length;
  const cap = parseInt(frameSelect.value, 10) || 3;
  seqSummary.textContent = `${count} page ${count === 1 ? "reference" : "references"} • ${cap} memory ${cap === 1 ? "frame" : "frames"}`;
}

// Pure MFU Victim Selection (Highest Frequency; earliest loaded breaks equal ties)
function getMFUVictimIndex(frames) {
  if (frames.some((f) => f === null)) return -1;
  let best = 0;
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].freq > frames[best].freq) {
      best = i;
    } else if (frames[i].freq === frames[best].freq && frames[i].loadedAt < frames[best].loadedAt) {
      best = i;
    }
  }
  return best;
}

function runMFU(pages, capacity) {
  const frames = Array(capacity).fill(null);
  const list = [];
  let hits = 0;
  let faults = 0;
  let evictions = 0;

  pages.forEach((page, idx) => {
    const hitIdx = frames.findIndex((f) => f && f.page === page);
    let outcome = "";
    let targetSlot = -1;
    let evicted = null;
    let text = "";

    if (hitIdx !== -1) {
      hits++;
      frames[hitIdx].freq += 1;
      outcome = "HIT";
      targetSlot = hitIdx;
      text = `Page <strong>${page}</strong> matched <strong>Frame ${hitIdx + 1}</strong> (Page Hit). Frequency count rose to <strong>${frames[hitIdx].freq}</strong>.`;
    } else {
      faults++;
      const emptyIdx = frames.findIndex((f) => f === null);
      if (emptyIdx !== -1) {
        frames[emptyIdx] = { page, freq: 1, loadedAt: idx, loadOrder: idx + 1 };
        outcome = "LOAD";
        targetSlot = emptyIdx;
        text = `Page <strong>${page}</strong> caused a <strong>Page Fault</strong> and loaded into empty <strong>Frame ${emptyIdx + 1}</strong> (Freq: 1).`;
      } else {
        evictions++;
        const victimIdx = getMFUVictimIndex(frames);
        const victim = frames[victimIdx];
        evicted = { page: victim.page, freq: victim.freq };
        const ties = frames.filter((f) => f.freq === victim.freq).length;
        const tieNote = ties > 1 ? ` (earliest loaded #${victim.loadOrder} among tied highest frequencies)` : "";

        frames[victimIdx] = { page, freq: 1, loadedAt: idx, loadOrder: idx + 1 };
        outcome = "EVICT";
        targetSlot = victimIdx;
        text = `Page <strong>${page}</strong> caused a <strong>Page Fault</strong>. Evicted Page <strong>${victim.page}</strong> from <strong>Frame ${victimIdx + 1}</strong> for having the highest frequency (<strong>${victim.freq}</strong>)${tieNote}.`;
      }
    }

    list.push({
      step: idx + 1,
      page,
      outcome,
      targetSlot,
      evicted,
      text,
      hits,
      faults,
      evictions,
      nextVictim: getMFUVictimIndex(frames),
      snapshot: frames.map((f) => (f ? { ...f } : null)),
    });
  });

  return list;
}

function buildStageDom(pages) {
  referenceTape.innerHTML = pages
    .map(
      (p, i) => `
      <div class="ref-pill" id="ref-pill-${i}" data-idx="${i}" title="Go to Step ${i + 1}">
        <span class="num">${p}</span>
        <span class="idx">#${i + 1}</span>
      </div>`
    )
    .join("");

  document.querySelectorAll(".ref-pill").forEach((el) => {
    el.addEventListener("click", () => {
      stopAuto();
      renderAt(parseInt(el.dataset.idx, 10), true);
    });
  });

  framesGrid.innerHTML = "";
  for (let i = 0; i < numFrames; i++) {
    const card = document.createElement("div");
    card.className = "frame-card empty";
    card.id = `frame-card-${i}`;
    card.innerHTML = `
      <div class="frame-top"><span>FRAME ${i + 1}</span><span></span></div>
      <div class="frame-page">—</div>
      <div class="freq-wrap">
        <div class="freq-txt"><span>Freq</span><span>0</span></div>
        <div class="freq-track"><div class="freq-fill" style="width:0%"></div></div>
      </div>
    `;
    framesGrid.appendChild(card);
  }

  let head = `<th>Step</th><th>Page</th>`;
  for (let i = 0; i < numFrames; i++) head += `<th>Frame ${i + 1}</th>`;
  head += `<th>Result</th><th>Evicted</th>`;
  traceHead.innerHTML = head;

  traceBody.innerHTML = steps
    .map((s, idx) => {
      const frameCols = s.snapshot
        .map((c) => (c ? `<td><strong>${c.page}</strong> <span style="color:#64748b">(f:${c.freq})</span></td>` : `<td>—</td>`))
        .join("");
      const badgeCls = s.outcome === "HIT" ? "hit" : s.outcome === "EVICT" ? "evict" : "load";
      const badgeLbl = s.outcome === "HIT" ? "PAGE HIT" : s.outcome === "EVICT" ? "FAULT • EVICT" : "FAULT • LOAD";
      const evTxt = s.evicted ? `Page ${s.evicted.page} (f:${s.evicted.freq})` : "—";

      return `<tr id="tr-${idx}" data-idx="${idx}">
        <td>${s.step}</td>
        <td><strong>${s.page}</strong></td>
        ${frameCols}
        <td><span class="badge-out ${badgeCls}">${badgeLbl}</span></td>
        <td>${evTxt}</td>
      </tr>`;
    })
    .join("");

  document.querySelectorAll("#traceBody tr").forEach((tr) => {
    tr.addEventListener("click", () => {
      stopAuto();
      renderAt(parseInt(tr.dataset.idx, 10), true);
    });
  });
}

function renderAt(idx, animate) {
  currentStep = idx;
  const total = steps.length;

  steps.forEach((s, i) => {
    const pill = document.getElementById(`ref-pill-${i}`);
    if (!pill) return;
    pill.className = "ref-pill";
    if (i < idx) pill.classList.add(`done-${s.outcome.toLowerCase()}`);
    if (i === idx) {
      pill.classList.add("current-pill");
      pill.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  });

  document.querySelectorAll("#traceBody tr").forEach((tr, i) => {
    tr.classList.toggle("selected-row", i === idx);
  });

  if (idx < 0) {
    kpiStep.textContent = `0 / ${total}`;
    kpiHits.textContent = "0";
    kpiHitPct.textContent = "0% Hit Rate";
    kpiFaults.textContent = "0";
    kpiFaultPct.textContent = "0% Fault Rate";
    kpiEvictions.textContent = "0";

    statusBanner.className = "status-banner neutral";
    statusPill.textContent = "READY";
    statusMsg.innerHTML = `Click <strong>Next Step</strong>, <strong>Auto-Play</strong>, or any page chip above to start the MFU simulation.`;

    reqCard.className = "page-token-box neutral";
    reqCard.innerHTML = `<span class="big-num">—</span><span class="sub-txt">Waiting</span>`;

    evictCard.className = "page-token-box neutral";
    evictCard.innerHTML = `<span class="big-num">—</span><span class="sub-txt">None</span>`;

    for (let i = 0; i < numFrames; i++) {
      const card = document.getElementById(`frame-card-${i}`);
      card.className = "frame-card empty";
      card.innerHTML = `
        <div class="frame-top"><span>FRAME ${i + 1}</span><span></span></div>
        <div class="frame-page">—</div>
        <div class="freq-wrap">
          <div class="freq-txt"><span>Freq</span><span>0</span></div>
          <div class="freq-track"><div class="freq-fill" style="width:0%"></div></div>
        </div>
      `;
    }
    syncButtons();
    return;
  }

  const s = steps[idx];
  const peakFreq = Math.max(1, ...s.snapshot.map((c) => (c ? c.freq : 0)));

  kpiStep.textContent = `${s.step} / ${total}`;
  kpiHits.textContent = s.hits;
  kpiHitPct.textContent = `${Math.round((s.hits / s.step) * 100)}% Hit Rate`;
  kpiFaults.textContent = s.faults;
  kpiFaultPct.textContent = `${Math.round((s.faults / s.step) * 100)}% Fault Rate`;
  kpiEvictions.textContent = s.evictions;

  statusBanner.className = `status-banner ${s.outcome.toLowerCase()}`;
  statusPill.textContent = s.outcome === "HIT" ? "PAGE HIT" : s.outcome === "EVICT" ? "MFU EVICTION" : "PAGE FAULT";
  statusMsg.innerHTML = s.text;

  reqCard.className = "page-token-box req-active";
  reqCard.innerHTML = `<span class="big-num">${s.page}</span><span class="sub-txt">Step ${s.step}</span>`;

  if (s.evicted) {
    evictCard.className = "page-token-box evict-active";
    evictCard.innerHTML = `<span class="big-num">${s.evicted.page}</span><span class="sub-txt">Freq: ${s.evicted.freq}</span>`;
  } else {
    evictCard.className = "page-token-box neutral";
    evictCard.innerHTML = `<span class="big-num">—</span><span class="sub-txt">None</span>`;
  }

  s.snapshot.forEach((cell, fIdx) => {
    const card = document.getElementById(`frame-card-${fIdx}`);
    card.className = cell ? "frame-card" : "frame-card empty";
    void card.offsetWidth;

    const isMax = fIdx === s.nextVictim;
    if (isMax) card.classList.add("is-max");
    if (fIdx === s.targetSlot) card.classList.add(`anim-${s.outcome.toLowerCase()}`);

    const pct = cell ? Math.min(100, Math.round((cell.freq / Math.max(4, peakFreq)) * 100)) : 0;

    card.innerHTML = `
      <div class="frame-top">
        <span>F${fIdx + 1}${cell ? ` • #${cell.loadOrder}` : ""}</span>
        ${isMax ? `<span class="max-badge">MAX</span>` : `<span></span>`}
      </div>
      <div class="frame-page">${cell ? cell.page : "—"}</div>
      <div class="freq-wrap">
        <div class="freq-txt"><span>Freq</span><span>${cell ? cell.freq : 0}</span></div>
        <div class="freq-track"><div class="freq-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  });

  if (animate) {
    playCue(s.outcome);
    const pillEl = document.getElementById(`ref-pill-${idx}`);
    const targetCard = document.getElementById(`frame-card-${s.targetSlot}`);
    spawnFlight(pillEl, targetCard, s.page, "in");
    if (s.evicted) {
      spawnFlight(targetCard, evictCard, s.evicted.page, "out");
    }
  }

  syncButtons();
}

function syncButtons() {
  btnPrev.disabled = currentStep < 0;
  btnNext.disabled = currentStep >= steps.length - 1;
}

function stopAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
    btnAuto.innerHTML = "&#9654; Auto-Play";
    btnHeroPlay.innerHTML = "&#9654; Auto-Play Demo";
  }
}

function toggleAuto() {
  if (autoTimer) {
    stopAuto();
    return;
  }
  if (currentStep >= steps.length - 1) {
    renderAt(-1, false);
  }
  btnAuto.innerHTML = "&#9646;&#9646; Pause";
  btnHeroPlay.innerHTML = "&#9646;&#9646; Pause Demo";
  const delay = parseInt(speedSelect.value, 10);

  autoTimer = setInterval(() => {
    if (currentStep < steps.length - 1) {
      renderAt(currentStep + 1, true);
    } else {
      stopAuto();
    }
  }, delay);
}

function initSimulation() {
  stopAuto();
  updateSequenceSummary();
  const pages = parseSequence(refInput.value);
  numFrames = parseInt(frameSelect.value, 10) || 3;

  if (!pages.length) {
    steps = [];
    referenceTape.innerHTML = "";
    framesGrid.innerHTML = "";
    traceHead.innerHTML = "";
    traceBody.innerHTML = "";
    kpiStep.textContent = "0 / 0";
    statusBanner.className = "status-banner neutral";
    statusPill.textContent = "EMPTY";
    statusMsg.innerHTML = "Enter at least one page reference above and click <strong>Simulate MFU</strong>.";
    syncButtons();
    return;
  }

  steps = runMFU(pages, numFrames);
  buildStageDom(pages);
  renderAt(-1, false);
}

// Live Sandbox Mode (MFU Only)
let sandboxFrames = [];
let sandboxTick = 0;

function resetSandbox() {
  const cap = parseInt(frameSelect.value, 10) || 3;
  sandboxFrames = Array(cap).fill(null);
  sandboxTick = 0;
  sandboxLog.innerHTML = `Sandbox cleared (${cap} frames ready). Click any page button (0–9) to inject a page.`;
}

function injectSandboxPage(page) {
  const cap = parseInt(frameSelect.value, 10) || 3;
  if (sandboxFrames.length !== cap) {
    sandboxFrames = Array(cap).fill(null);
  }
  sandboxTick++;

  const hitIdx = sandboxFrames.findIndex((f) => f && f.page === page);
  if (hitIdx !== -1) {
    sandboxFrames[hitIdx].freq += 1;
    playCue("HIT");
    sandboxLog.innerHTML = `<strong>Sandbox Hit:</strong> Page <strong>${page}</strong> in Frame ${hitIdx + 1} → Frequency is now <strong>${sandboxFrames[hitIdx].freq}</strong>.`;
  } else {
    const emptyIdx = sandboxFrames.findIndex((f) => f === null);
    if (emptyIdx !== -1) {
      sandboxFrames[emptyIdx] = { page, freq: 1, loadedAt: sandboxTick, loadOrder: sandboxTick };
      playCue("LOAD");
      sandboxLog.innerHTML = `<strong>Sandbox Fault (Load):</strong> Page <strong>${page}</strong> placed in Frame ${emptyIdx + 1} with Freq <strong>1</strong>.`;
    } else {
      const vicIdx = getMFUVictimIndex(sandboxFrames);
      const vic = sandboxFrames[vicIdx];
      sandboxFrames[vicIdx] = { page, freq: 1, loadedAt: sandboxTick, loadOrder: sandboxTick };
      playCue("EVICT");
      sandboxLog.innerHTML = `<strong>Sandbox Fault (MFU Evict):</strong> Evicted Page <strong>${vic.page}</strong> (Freq: <strong>${vic.freq}</strong>) from Frame ${vicIdx + 1} and loaded Page <strong>${page}</strong>.`;
    }
  }

  const peak = Math.max(1, ...sandboxFrames.map((c) => (c ? c.freq : 0)));
  const nextVic = getMFUVictimIndex(sandboxFrames);
  sandboxFrames.forEach((cell, fIdx) => {
    const card = document.getElementById(`frame-card-${fIdx}`);
    if (!card) return;
    card.className = cell ? "frame-card" : "frame-card empty";
    if (fIdx === nextVic) card.classList.add("is-max");
    const pct = cell ? Math.min(100, Math.round((cell.freq / Math.max(4, peak)) * 100)) : 0;
    card.innerHTML = `
      <div class="frame-top"><span>F${fIdx + 1}${cell ? ` • #${cell.loadOrder}` : ""}</span>${fIdx === nextVic ? `<span class="max-badge">MAX</span>` : `<span></span>`}</div>
      <div class="frame-page">${cell ? cell.page : "—"}</div>
      <div class="freq-wrap">
        <div class="freq-txt"><span>Freq</span><span>${cell ? cell.freq : 0}</span></div>
        <div class="freq-track"><div class="freq-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  });
}

for (let d = 0; d <= 9; d++) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "key-btn";
  b.textContent = String(d);
  b.addEventListener("click", () => injectSandboxPage(String(d)));
  sandboxKeypad.appendChild(b);
}

btnClearSandbox.addEventListener("click", resetSandbox);

// Sequence Helper Tools
refInput.addEventListener("input", updateSequenceSummary);

btnReverseSeq.addEventListener("click", () => {
  const pages = parseSequence(refInput.value);
  if (!pages.length) return;
  refInput.value = pages.reverse().join(" ");
  initSimulation();
  resetSandbox();
});

btnRepeatSeq.addEventListener("click", () => {
  const pages = parseSequence(refInput.value);
  if (!pages.length) return;
  const sample = pages.slice(0, Math.min(4, pages.length));
  refInput.value = [...pages, ...sample].join(" ");
  initSimulation();
  resetSandbox();
});

btnClearSeq.addEventListener("click", () => {
  refInput.value = "";
  initSimulation();
  resetSandbox();
});

// Presets, Form & Controls
simForm.addEventListener("submit", (e) => {
  e.preventDefault();
  initSimulation();
  resetSandbox();
});

frameSelect.addEventListener("change", () => {
  initSimulation();
  resetSandbox();
});

document.querySelectorAll(".preset-item[data-seq]").forEach((item) => {
  item.addEventListener("click", () => {
    refInput.value = item.dataset.seq;
    frameSelect.value = item.dataset.frames;
    initSimulation();
    resetSandbox();
  });
});

btnQuickRandom.addEventListener("click", () => {
  const seq = Array.from({ length: 14 }, () => Math.floor(Math.random() * 6));
  refInput.value = seq.join(" ");
  initSimulation();
  resetSandbox();
});

btnReset.addEventListener("click", () => {
  stopAuto();
  renderAt(-1, false);
});

btnPrev.addEventListener("click", () => {
  stopAuto();
  if (currentStep >= 0) renderAt(currentStep - 1, false);
});

btnNext.addEventListener("click", () => {
  stopAuto();
  if (currentStep < steps.length - 1) renderAt(currentStep + 1, true);
});

btnAuto.addEventListener("click", toggleAuto);
btnHeroPlay.addEventListener("click", toggleAuto);

btnExportCsv.addEventListener("click", () => {
  if (!steps.length) return;
  const cols = ["Step", "Page", ...Array.from({ length: numFrames }, (_, i) => `Frame ${i + 1}`), "Result", "Evicted"];
  const lines = steps.map((s) => [
    s.step,
    s.page,
    ...s.snapshot.map((c) => (c ? `${c.page} (f:${c.freq})` : "-")),
    s.outcome,
    s.evicted ? `Page ${s.evicted.page} (f:${s.evicted.freq})` : "-",
  ]);
  const csv = [cols, ...lines].map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "NETIC_MFU_Group5_Trace.csv";
  a.click();
  URL.revokeObjectURL(url);
});

// Keyboard Shortcuts
document.addEventListener("keydown", (e) => {
  if (document.activeElement === refInput) return;
  if (e.code === "ArrowRight") {
    e.preventDefault();
    stopAuto();
    if (currentStep < steps.length - 1) renderAt(currentStep + 1, true);
  } else if (e.code === "ArrowLeft") {
    e.preventDefault();
    stopAuto();
    if (currentStep >= 0) renderAt(currentStep - 1, false);
  } else if (e.code === "Space") {
    e.preventDefault();
    toggleAuto();
  }
});

// Initialize on Load
initSimulation();
resetSandbox();