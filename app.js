// app.js — 화면 연결(라우터)과 앱 시작

import { store } from './store.js';
import { startSync, onSyncStatus, syncStatus } from './sync.js';
import { formatMoneyInput } from './ui.js';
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
    if (location.hash === hash) render(false);
    else location.hash = hash;
  },
  refresh() {
    render(false);
  },
  params: {},
  query: new URLSearchParams(),
};

let lastPath = null;

function render(scrollTop = true) {
  const { path, query } = parseHash();
  const matched = matchRoute(path);
  const mod = matched ? matched.mod : home;
  const params = matched ? matched.params : {};
  const view = document.getElementById('view');
  if (!view) return;

  const merged = { ...ctx, params, query };
  try {
    view.innerHTML = mod.render(merged);
    mod.mount?.(view, merged);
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

  if (scrollTop && path !== lastPath) window.scrollTo({ top: 0 });
  lastPath = path;
}

function paintSync(s) {
  const el = document.getElementById('sync-badge');
  if (!el) return;
  if (s.state === 'offline' || s.state === 'error') {
    el.hidden = false;
    el.className = 'sync-badge warn';
    el.textContent = s.state === 'offline' ? '오프라인 · 이 기기에 저장 중' : '동기화 오류 · 이 기기에 저장됨';
  } else if (s.state === 'syncing') {
    el.hidden = false;
    el.className = 'sync-badge';
    el.textContent = '동기화 중…';
  } else {
    el.hidden = true;
  }
}

function boot() {
  render();
  window.addEventListener('hashchange', () => render(true));
  document.addEventListener('app:refresh', () => render(false));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') paintSync(syncStatus());
  });

  onSyncStatus(paintSync);
  paintSync(syncStatus());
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
