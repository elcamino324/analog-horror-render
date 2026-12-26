/**
 * Deterministic Playback Engine — DEAD CHANNEL 04
 * Loads cut_sheet.json + active profile's modular compositions.
 * Exposes window.__SEEK__(timeSec) for frame-exact Playwright/FFmpeg rendering.
 */

import { renderCrtOverlay, getTrackingJitter } from './crt_effects.js';

const stage = document.getElementById('stage');
const contentLayer = document.getElementById('content-layer');
const crtCanvas = document.getElementById('crt-overlay');
const crtCtx = crtCanvas.getContext('2d');
const safeZoneEl = document.getElementById('safe-zone-guide');
const audioEl = document.getElementById('master-audio');

const btnPlay = document.getElementById('btn-play');
const btnLoop = document.getElementById('btn-loop');
const btnSafe = document.getElementById('btn-safe');
const btnMute = document.getElementById('btn-mute');
const scrubber = document.getElementById('scrubber');
const timeReadout = document.getElementById('time-readout');
const actButtonsWrap = document.getElementById('act-buttons');

let cutSheet = null;
let activeActs = [];
let durationSec = 54.0;
let deadAirWindows = [];
let playing = false;
let loopEnabled = true;
let currentTime = 0.0;
let lastRafTs = 0;

function fmtTime(t) {
  const s = Math.max(0, t);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

function isDeadAir(t) {
  return deadAirWindows.some((w) => t >= w.start && t <= w.end);
}

function buildActMarkup(frame) {
  if (!frame) return '';
  if (frame.mode === 'card') {
    const titleColor = frame.titleColor ? `style="color:${frame.titleColor}"` : '';
    const kicker = frame.cardKicker
      ? `<div class="card-kicker">${frame.cardKicker}</div>`
      : '';
    const sub = frame.cardSub
      ? `<div class="card-sub">${frame.cardSub}</div>`
      : '';
    return `
      <div class="shot-card">
        ${kicker}
        <div class="card-title" ${titleColor}>${frame.cardTitle}</div>
        ${sub}
      </div>
    `;
  }

  if (frame.mode === 'deadair') {
    return `
      <div class="shot-diagram deadair-mode">
        <div class="picto-slot">${frame.svg || ''}</div>
        ${frame.caption ? `<div class="caption-box">${frame.caption}</div>` : ''}
      </div>
    `;
  }

  return `
    <div class="shot-diagram">
      <div class="picto-slot">${frame.svg || ''}</div>
      ${frame.caption ? `<div class="caption-box">${frame.caption}</div>` : ''}
    </div>
  `;
}

function renderAt(t) {
  currentTime = Math.max(0, Math.min(durationSec, t));

  const act = activeActs.find((a) => currentTime >= a.start && currentTime < a.end)
    || activeActs[activeActs.length - 1];

  const localT = act ? Math.max(0, currentTime - act.start) : 0;
  const frame = act && act.mod ? act.mod.render(localT, currentTime) : null;

  const jitterX = getTrackingJitter(currentTime, deadAirWindows);
  contentLayer.style.transform = jitterX ? `translateX(${jitterX.toFixed(1)}px)` : 'translateX(0px)';
  contentLayer.innerHTML = buildActMarkup(frame);

  renderCrtOverlay(crtCtx, crtCanvas.width, crtCanvas.height, currentTime, {
    deadAir: isDeadAir(currentTime),
    glitchBoost: frame ? frame.glitchBoost || 0 : 0,
  });

  if (scrubber) scrubber.value = ((currentTime / durationSec) * 1000).toFixed(0);
  if (timeReadout) timeReadout.textContent = `${fmtTime(currentTime)} / ${fmtTime(durationSec)}`;

  // Highlight active act pill
  if (actButtonsWrap && act) {
    for (const btn of actButtonsWrap.querySelectorAll('.act-pill')) {
      btn.classList.toggle('active', btn.dataset.actId === act.id);
    }
  }
}

function tick(now) {
  if (!playing) return;
  if (audioEl && !audioEl.paused && !audioEl.muted && audioEl.readyState >= 2) {
    renderAt(audioEl.currentTime);
    if (audioEl.currentTime >= durationSec - 0.02) {
      if (loopEnabled) {
        audioEl.currentTime = 0;
        audioEl.play().catch(() => {});
      } else {
        pause();
        renderAt(durationSec);
        return;
      }
    }
  } else {
    const dt = lastRafTs ? (now - lastRafTs) / 1000 : 0;
    let next = currentTime + dt;
    if (next >= durationSec) {
      if (loopEnabled) next = 0;
      else {
        pause();
        renderAt(durationSec);
        return;
      }
    }
    renderAt(next);
  }
  lastRafTs = now;
  requestAnimationFrame(tick);
}

function play() {
  playing = true;
  lastRafTs = performance.now();
  if (btnPlay) btnPlay.textContent = 'PAUSE';
  if (audioEl && audioEl.readyState >= 1) {
    audioEl.currentTime = currentTime;
    audioEl.play().catch(() => {});
  }
  requestAnimationFrame(tick);
}

function pause() {
  playing = false;
  if (btnPlay) btnPlay.textContent = 'PLAY';
  if (audioEl) audioEl.pause();
}

async function init() {
  const res = await fetch('./cut_sheet.json');
  cutSheet = await res.json();
  const profileName = cutSheet.active_profile;
  const profile = cutSheet.profiles[profileName];
  durationSec = profile.duration_sec;
  deadAirWindows = profile.dead_air_windows || [];

  const actMetaMap = new Map(cutSheet.acts.map((a) => [a.id, a]));
  activeActs = [];
  for (const actId of profile.acts) {
    const meta = actMetaMap.get(actId);
    if (!meta) continue;
    const mod = await import(new URL(meta.module, document.baseURI).href);
    activeActs.push({ ...meta, mod });
  }

  // Build act jump pills
  if (actButtonsWrap) {
    actButtonsWrap.innerHTML = '';
    for (const act of activeActs) {
      const btn = document.createElement('button');
      btn.className = 'act-pill';
      btn.dataset.actId = act.id;
      btn.textContent = act.title;
      btn.addEventListener('click', () => {
        if (audioEl && audioEl.readyState >= 1) audioEl.currentTime = act.start;
        renderAt(act.start);
      });
      actButtonsWrap.appendChild(btn);
    }
  }

  // Wire controls
  btnPlay?.addEventListener('click', () => (playing ? pause() : play()));
  btnLoop?.addEventListener('click', () => {
    loopEnabled = !loopEnabled;
    if (audioEl) audioEl.loop = loopEnabled;
    btnLoop.classList.toggle('is-on', loopEnabled);
  });
  btnSafe?.addEventListener('click', () => {
    const on = safeZoneEl.classList.toggle('visible');
    btnSafe.classList.toggle('is-on', on);
  });
  btnMute?.addEventListener('click', () => {
    if (!audioEl) return;
    audioEl.muted = !audioEl.muted;
    btnMute.textContent = audioEl.muted ? 'UNMUTE' : 'AUDIO ON';
    btnMute.classList.toggle('is-on', !audioEl.muted);
  });
  scrubber?.addEventListener('input', () => {
    const t = (Number(scrubber.value) / 1000) * durationSec;
    if (audioEl && audioEl.readyState >= 1) audioEl.currentTime = t;
    renderAt(t);
  });

  // Render mode check (?render=1 hides chrome & locks 1080x1920)
  const params = new URLSearchParams(window.location.search);
  if (params.get('render') === '1') {
    document.body.classList.add('render-mode');
  }

  // Expose deterministic hooks for Playwright renderer
  window.__CUT_SHEET__ = cutSheet;
  window.__DURATION__ = durationSec;
  window.__DURATION_SEC__ = durationSec;
  window.__FPS__ = cutSheet.canvas.fps;
  window.__SEEK__ = (timeSec) => {
    pause();
    renderAt(Number(timeSec) || 0);
  };
  window.__READY__ = true;

  renderAt(0);
}

init().catch((err) => {
  console.error('Player initialization failed:', err);
  window.__RENDER_ERROR__ = err?.stack || err?.message || String(err);
  contentLayer.innerHTML = `<div class="shot-card"><div class="card-title" style="color:#e51b1b;font-size:42px;">LOAD ERROR</div><div class="card-sub">${err.message}</div></div>`;
});

