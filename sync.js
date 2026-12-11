// sync.js — Supabase 동기화. localStorage가 원본이고, 서버와는 주고받기만 합니다.
// - 앱을 열면 서버에서 받아 로컬과 합칩니다(서버가 더 최근이면 서버 것 사용).
// - 화면에서 고친 내용은 짧게 모아서 서버에 올립니다.
// - 인터넷이 없어도 앱은 그대로 동작하고, 다음에 연결되면 밀린 내용을 올립니다.

import { store } from './store.js';
import { VIEW_ONLY } from './mode.js';

export const SB_URL = 'https://jcwqckpeermclndcerqq.supabase.co';
// publishable 키는 공개 페이지에 넣는 용도로 만들어진 키입니다.
const SB_KEY = 'sb_publishable_g4AH8ZbBoj3STVdgnRPeuA_lMxAicek';

const T = {
  vehicles: 'cm_vehicles',
  records: 'cm_records',
  deals: 'cm_deals',
  quotes: 'cm_quotes',
};

/* ---------- 행 ↔ 객체 ---------- */

export function vehicleToRow(v) {
  return {
    id: v.id,
    plate: v.plate || '',
    model: v.model || '',
    category: v.category || 'passenger',
    status: v.status || 'owned',
    insurance_company: v.insurance?.company || '',
    insurance_expiry: v.insurance?.expiry || null,
    inspection_valid_to: v.inspection?.validTo || null,
    data: v,
    updated_at: v.updatedAt || new Date().toISOString(),
  };
}

export function rowToVehicle(row) {
  const d = row.data && typeof row.data === 'object' ? row.data : {};
  return {
    ...d,
    id: row.id,
    plate: row.plate || d.plate || '',
    model: row.model || d.model || '',
    category: row.category || d.category || 'passenger',
    status: row.status || d.status || 'owned',
    insurance: { company: row.insurance_company || '', ...(d.insurance || {}), expiry: d.insurance?.expiry || row.insurance_expiry || '' },
    inspection: { ...(d.inspection || {}), validTo: d.inspection?.validTo || row.inspection_valid_to || '' },
    mileage: { value: null, date: '', ...(d.mileage || {}) },
    purchase: { date: '', price: null, memo: '', ...(d.purchase || {}) },
    sale: { date: '', price: null, buyer: '', memo: '', ...(d.sale || {}) },
    memo: d.memo || '',
    createdAt: d.createdAt || row.created_at || '',
    updatedAt: d.updatedAt || row.updated_at || '',
  };
}

export function recordToRow(r) {
  return {
    id: r.id,
    vehicle_id: r.vehicleId || '',
    type: r.type || 'other',
    date: r.date || null,
    cost: r.cost === null || r.cost === undefined || r.cost === '' ? null : Number(r.cost),
    data: r,
    updated_at: r.updatedAt || new Date().toISOString(),
  };
}

export function rowToRecord(row) {
  const d = row.data && typeof row.data === 'object' ? row.data : {};
  return {
    ...d,
    id: row.id,
    vehicleId: row.vehicle_id || d.vehicleId || '',
    type: row.type || d.type || 'other',
    date: d.date || row.date || '',
    cost: d.cost ?? row.cost ?? null,
    mileage: d.mileage ?? null,
    shop: d.shop || '',
    memo: d.memo || '',
    createdAt: d.createdAt || row.created_at || '',
    updatedAt: d.updatedAt || row.updated_at || '',
  };
}

export function dealToRow(d) {
  return {
    id: d.id,
    customer: d.customer || '',
    date: d.date || null,
    kind: d.kind || 'buy',
    plate: d.plate || '',
    buy: d.buy === null || d.buy === undefined || d.buy === '' ? null : Number(d.buy),
    sell: d.sell === null || d.sell === undefined || d.sell === '' ? null : Number(d.sell),
    profit: null,
    deleted: !!d.deleted,
    data: d,
    updated_at: d.updatedAt || new Date().toISOString(),
  };
}

export function rowToDeal(row) {
  const d = row.data && typeof row.data === 'object' ? row.data : {};
  return {
    ...d,
    id: row.id,
    customer: row.customer || d.customer || '',
    date: d.date || row.date || '',
    kind: row.kind || d.kind || 'buy',
    plate: row.plate || d.plate || '',
    model: d.model || '',
    buy: d.buy ?? row.buy ?? null,
    sell: d.sell ?? row.sell ?? null,
    agency: d.agency ?? 0,
    installment: d.installment ?? 0,
    saleFee: d.saleFee ?? 0,
    cost: d.cost ?? 0,
    memo: d.memo || '',
    deleted: row.deleted ?? !!d.deleted,
    createdAt: d.createdAt || row.created_at || '',
    updatedAt: d.updatedAt || row.updated_at || '',
  };
}

export function quoteToRow(q) {
  return {
    id: q.id,
    kind: q.kind || 'buy',
    customer: q.customer || '',
    vehicle: q.vehicle || '',
    total: q.total === null || q.total === undefined ? null : Number(q.total),
    date: q.date || null,
    data: q,
    updated_at: q.updatedAt || new Date().toISOString(),
  };
}

export function rowToQuote(row) {
  const d = row.data && typeof row.data === 'object' ? row.data : {};
  return {
    ...d,
    id: row.id,
    kind: row.kind || d.kind || 'buy',
    customer: row.customer || d.customer || '',
    vehicle: row.vehicle || d.vehicle || '',
    total: d.total ?? row.total ?? null,
    date: d.date || row.date || '',
    payload: d.payload || {},
    createdAt: d.createdAt || row.created_at || '',
    updatedAt: d.updatedAt || row.updated_at || '',
  };
}

/* ---------- 상태 ---------- */

let status = { state: 'idle', lastSync: null, error: '' };
const statusSubs = new Set();

export function syncStatus() {
  return { ...status };
}

export function onSyncStatus(fn) {
  statusSubs.add(fn);
  return () => statusSubs.delete(fn);
}

function setStatus(patch) {
  status = { ...status, ...patch };
  for (const fn of statusSubs) {
    try {
      fn(status);
    } catch (e) {
      /* ignore */
    }
  }
}

/* ---------- 통신 ---------- */

async function api(path, { method = 'GET', body, prefer = '', timeout = 12000 } = {}) {
  // 보기 전용에서는 서버로 보내는 쓰기(POST·PATCH·DELETE)를 절대 하지 않습니다.
  if (VIEW_ONLY && method !== 'GET') {
    console.warn(`[보기 전용] 서버 쓰기(${method} ${path})를 막았습니다.`);
    return null;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
      method,
      signal: ctrl.signal,
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`서버 응답 ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } finally {
    clearTimeout(timer);
  }
}

export async function pullAll() {
  const [vehicles, records, deals, quotes] = await Promise.all([
    api(`${T.vehicles}?select=*`),
    api(`${T.records}?select=*`),
    api(`${T.deals}?select=*`),
    api(`${T.quotes}?select=*`),
  ]);
  return {
    vehicles: (vehicles || []).map(rowToVehicle),
    records: (records || []).map(rowToRecord),
    deals: (deals || []).map(rowToDeal),
    quotes: (quotes || []).map(rowToQuote),
  };
}

/* ---------- 올리기 ---------- */

const queue = new Map();
let timer = null;

function enqueue(table, row, op = 'upsert') {
  if (VIEW_ONLY) return;
  queue.set(`${table}:${row.id}`, { table, row, op });
  clearTimeout(timer);
  timer = setTimeout(flush, 600);
}

async function flush() {
  if (!queue.size) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setStatus({ state: 'offline', error: '오프라인' });
    return;
  }
  const items = [...queue.values()];
  queue.clear();
  setStatus({ state: 'syncing' });
  try {
    for (const it of items) {
      if (it.op === 'delete') {
        await api(`${it.table}?id=eq.${encodeURIComponent(it.row.id)}`, { method: 'DELETE', prefer: 'return=minimal' });
      } else {
        await api(`${it.table}?on_conflict=id`, {
          method: 'POST',
          body: [it.row],
          prefer: 'resolution=merge-duplicates,return=minimal',
        });
      }
    }
    setStatus({ state: 'ok', lastSync: new Date().toISOString(), error: '' });
  } catch (e) {
    // 실패한 항목은 다시 큐에 넣고 다음에 재시도
    items.forEach((it) => queue.set(`${it.table}:${it.row.id}`, it));
    setStatus({ state: 'offline', error: String(e.message || e) });
    clearTimeout(timer);
    timer = setTimeout(flush, 15000);
  }
}

export function pushAll() {
  if (VIEW_ONLY) return;
  for (const v of store.state.vehicles) enqueue(T.vehicles, vehicleToRow(v));
  for (const r of store.state.records) enqueue(T.records, recordToRow(r));
  for (const d of store.state.deals) enqueue(T.deals, dealToRow(d));
  for (const q of store.state.quotes) enqueue(T.quotes, quoteToRow(q));
}

/* ---------- 받기 ---------- */

/** 서버 → 로컬 병합. 서버에 없는 로컬 항목은 올립니다. */
export async function syncNow({ quiet = false } = {}) {
  if (!quiet) setStatus({ state: 'syncing' });
  try {
    const remote = await pullAll();
    store.mergeRemote(remote);

    const ids = {
      vehicles: new Set(remote.vehicles.map((x) => x.id)),
      records: new Set(remote.records.map((x) => x.id)),
      deals: new Set(remote.deals.map((x) => x.id)),
      quotes: new Set(remote.quotes.map((x) => x.id)),
    };
    const missing = VIEW_ONLY
      ? []
      : [
          ...store.state.vehicles.filter((x) => !ids.vehicles.has(x.id)).map((x) => [T.vehicles, vehicleToRow(x)]),
          ...store.state.records.filter((x) => !ids.records.has(x.id)).map((x) => [T.records, recordToRow(x)]),
          ...store.state.deals.filter((x) => !ids.deals.has(x.id)).map((x) => [T.deals, dealToRow(x)]),
          ...store.state.quotes.filter((x) => !ids.quotes.has(x.id)).map((x) => [T.quotes, quoteToRow(x)]),
        ];
    for (const [table, row] of missing) enqueue(table, row);

    setStatus({ state: 'ok', lastSync: new Date().toISOString(), error: '' });
    return { ok: true, missing: missing.length };
  } catch (e) {
    setStatus({ state: 'offline', error: String(e.message || e) });
    return { ok: false, error: String(e.message || e) };
  }
}

/* ---------- 시작 ---------- */

let started = false;

export function startSync({ intervalMs = 30000 } = {}) {
  if (started) return;
  started = true;

  store.subscribe((state, change) => {
    if (VIEW_ONLY) return;
    if (!change || change.type === 'remote') return;
    switch (change.type) {
      case 'vehicle':
        enqueue(T.vehicles, vehicleToRow(change.entity));
        break;
      case 'record':
        enqueue(T.records, recordToRow(change.entity));
        if (change.vehicle) enqueue(T.vehicles, vehicleToRow(change.vehicle));
        break;
      case 'deal':
        enqueue(T.deals, dealToRow(change.entity));
        break;
      case 'quote':
        enqueue(T.quotes, quoteToRow(change.entity));
        break;
      case 'delete-vehicle':
        enqueue(T.vehicles, { id: change.id }, 'delete');
        break;
      case 'delete-record':
        enqueue(T.records, { id: change.id }, 'delete');
        break;
      case 'delete-deal':
        enqueue(T.deals, { id: change.id }, 'delete');
        break;
      case 'delete-quote':
        enqueue(T.quotes, { id: change.id }, 'delete');
        break;
      case 'bulk':
        pushAll();
        break;
      default:
        break;
    }
  });

  syncNow();

  setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    syncNow({ quiet: true });
  }, intervalMs);

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => syncNow({ quiet: true }));
  }
}
