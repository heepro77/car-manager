// app.js — 화면 연결(라우터)과 앱 시작

import { store } from './store.js';
import { startSync, onSyncStatus, syncStatus } from './sync.js';
import { formatMoneyInput, closeSheet, isSheetOpen, toast } from './ui.js';
import { VIEW_ONLY } from './mode.js';
import { applyViewOnly, mountViewOnlyChrome, showViewOnlyLoading } from './readonly.js';
import * as home from './views/home.js';
import * as buy from './views/buy.js';
import * as tax from './views/tax.js';
import * as deals from './views/deals.js';
import * as stock from './views/stock.js';
import * as vehicle from './views/vehicle.js';
import * as sell from './views/sell.js';
import * as quotes from './views/quotes.js';
import * as records from './views/records.js';
import * as channels from './views/channels.js';
import * as settings from './views/settings.js';

const ROUTES = [
  { path: '/home', mod: home },
  { path: '/buy', mod: buy },
  { path: '/tax', mod: tax },
  { path: '/deals', mod: deals },
  { path: '/stock', mod: stock },
  { path: '/vehicle/:id', mod: vehicle },
  { path: '/sell', mod: sell },
  { path: '/quotes', mod: quotes },
  { path: '/records', mod: records },
  { path: '/channels', mod: channels },
  { path: '/settings', mod: settings },
];

const NAV = { '/home': 'home', '/stock': 'stock', '/vehicle': 'stock', '/deals': 'deals', '/quotes': 'quotes', '/channels': 'channels', '/settings': 'settings' };

function parseHash() {
  const raw = (location.hash || '#/home').replace(/^#/, '');
  const [path, qs] = raw.split('?');
  return { path: path || '/home', query: new URLSearchParams(qs || '') };
}

function matchRoute(path) {
  const pp = path.split('/').filter(Boolean);
  for (const r of ROUTES) {
    const parts = r.path.split('/').filter(Boolean);
    if (parts.length !== pp.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < parts.length; i += 1) {
      if (parts[i].startsWith(':')) params[parts[i].slice(1)] = decodeURIComponent(pp[i]);
      else if (parts[i] !== pp[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { mod: r.mod, params };
  }
  return null;
}

const ctx = {
  go(hash) {
    navigate(hash);
  },
  refresh() {
    render(false);
  },
  params: {},
  query: new URLSearchParams(),
};

/* ---------- 뒤로가기 (안드로이드 시스템 버튼) ---------- */
// ① 열린 시트(모달)가 있으면 시트만 먼저 닫고,
// ② 없으면 해시 히스토리를 따라 직전 화면으로 가고,
// ③ 홈에서는 한 번 더 눌러야 앱이 닫히게 막습니다.

const HY = window.history;
const EXIT_MSG = '한 번 더 누르면 종료됩니다';

let sheetEntry = false; // 시트를 열면서 하나 쌓아 둔 히스토리 항목
let selfBacks = 0; // 우리가 부른 history.back() 의 수(그 popstate 로는 화면을 그리지 않음)
let queuedHash = null; // 되돌린 뒤에 이어서 할 이동
let renderedHash = ''; // 마지막으로 그린 해시(뒤로가기가 화면 이동인지 판단)
let backScroll = null; // 뒤로가기로 돌아갈 때 되살릴 스크롤 위치
const scrollMemo = new Map(); // 화면별 스크롤 위치

function currentHash() {
  return location.hash || '';
}

function isHomePath() {
  const p = parseHash().path;
  return p === '/home' || p === '/';
}

/** 화면 이동 — 히스토리 항목을 되돌리는 중이면 끝난 뒤에 이동합니다. */
function navigate(hash) {
  if (selfBacks > 0) {
    queuedHash = hash;
    return;
  }
  if (location.hash === hash) render(false);
  else location.hash = hash;
}

/** 시트를 열 때 같은 주소의 히스토리 항목을 하나 쌓아, 뒤로가기로 시트를 닫을 수 있게 합니다. */
function pushSheetEntry() {
  if (sheetEntry) return;
  try {
    HY.pushState({ ...(HY.state || {}), sheet: true }, '', location.href);
    sheetEntry = true;
  } catch (e) {
    sheetEntry = false;
  }
}

/** 시트를 화면에서 닫았을 때(✕·배경 탭·저장) 쌓아 둔 항목을 되돌립니다. */
function dropSheetEntry() {
  if (!sheetEntry) return;
  sheetEntry = false;
  selfBacks += 1;
  HY.back();
}

/** 홈에서는 뒤로가기 한 번으로 앱이 닫히지 않도록, 같은 주소의 항목을 하나 맡아 둡니다. */
function armHomeGuard() {
  if (!isHomePath() || HY.state?.guard) return;
  try {
    HY.pushState({ ...(HY.state || {}), guard: true }, '', location.href);
  } catch (e) {
    /* 히스토리를 못 쓰는 환경이면 그냥 둡니다 */
  }
}

function onPopState() {
  if (selfBacks > 0) {
    selfBacks -= 1;
    const next = queuedHash;
    queuedHash = null;
    if (next) navigate(next);
    return;
  }

  // ① 열린 시트가 있으면 시트만 닫는다
  if (isSheetOpen()) {
    closeSheet({ viaBack: true });
    sheetEntry = false;
    return;
  }

  // ② 다른 화면으로 가는 뒤로가기 — hashchange 가 화면을 그린다
  if (currentHash() !== renderedHash) {
    backScroll = scrollMemo.has(currentHash()) ? scrollMemo.get(currentHash()) : 0;
    return;
  }

  // ③ 같은 화면에서 항목만 되돌린 경우 → 홈에서 종료 가드
  if (isHomePath()) toast(EXIT_MSG);
}

let lastPath = null;

function render(scrollTop = true) {
  const { path, query } = parseHash();
  // 보기 전용에는 채널 화면이 없습니다(홍보 상태는 이 기기에만 있는 값).
  if (VIEW_ONLY && path.startsWith('/channels')) {
    location.hash = '#/home';
    return;
  }
  const matched = matchRoute(path);
  const mod = matched ? matched.mod : home;
  const params = matched ? matched.params : {};
  const view = document.getElementById('view');
  if (!view) return;

  const changed = path !== lastPath;

  const merged = { ...ctx, params, query };
  try {
    view.innerHTML = mod.render(merged);
    mod.mount?.(view, merged);
    applyViewOnly(view);
  } catch (e) {
    view.innerHTML = `<div class="page-body"><div class="card empty-state">
      <div class="empty-icon">⚠️</div><div class="empty-title">화면을 그리지 못했습니다</div>
      <div class="empty-desc">${String(e.message || e)}</div>
      <a class="btn" href="#/home">홈으로</a></div></div>`;
    console.error(e);
  }

  const key = Object.keys(NAV).find((k) => path === k || path.startsWith(`${k}/`)) || '/home';
  document.querySelectorAll('.tabbar a').forEach((a) => {
    a.classList.toggle('active', a.dataset.tab === NAV[key]);
  });

  if (scrollTop && changed) {
    // 뒤로가기로 돌아왔을 때는 보던 자리로, 새로 연 화면은 맨 위로
    window.scrollTo({ top: backScroll ?? 0 });
    backScroll = null;
  }
  lastPath = path;
  renderedHash = currentHash();
  if (changed) armHomeGuard();
}

function paintSync(s) {
  const el = document.getElementById('sync-badge');
  if (!el) return;
  if (s.state === 'offline' || s.state === 'error') {
    el.hidden = false;
    el.className = 'sync-badge warn';
    el.textContent =
      s.state === 'offline'
        ? VIEW_ONLY
          ? '연결이 끊겨 불러온 목록만 보입니다'
          : '오프라인 · 이 기기에 저장 중'
        : VIEW_ONLY
          ? '서버 목록을 불러오지 못했습니다'
          : '동기화 오류 · 이 기기에 저장됨';
  } else if (s.state === 'syncing') {
    el.hidden = false;
    el.className = 'sync-badge';
    el.textContent = '동기화 중…';
  } else {
    el.hidden = true;
  }
}

function boot() {
  mountViewOnlyChrome();
  render();
  window.addEventListener('hashchange', () => {
    if (renderedHash) scrollMemo.set(renderedHash, window.scrollY);
    // 화면을 옮기면 열린 시트는 닫습니다(다른 화면 위에 남지 않게)
    if (isSheetOpen()) closeSheet({ viaBack: true });
    render(true);
  });
  window.addEventListener('popstate', onPopState);
  document.addEventListener('sheet:open', pushSheetEntry);
  document.addEventListener('sheet:close', (e) => {
    if (e.detail?.viaBack) sheetEntry = false;
    else dropSheetEntry();
  });
  document.addEventListener('app:refresh', () => render(false));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') paintSync(syncStatus());
  });

  onSyncStatus(paintSync);
  paintSync(syncStatus());
  showViewOnlyLoading();
  startSync();

  // 금액 입력칸은 입력하는 동안 천단위 쉼표를 넣어 보여 줍니다.
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && el.hasAttribute('data-money')) formatMoneyInput(el);
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

// 화면 밖에서 데이터가 바뀌었을 때(동기화 등) 자동 갱신
store.subscribe((state, change) => {
  if (change?.type === 'remote') {
    const { path } = parseHash();
    if (path === '/home' || path === '/stock' || path === '/deals' || path === '/records' || path === '/channels') render(false);
  }
});
