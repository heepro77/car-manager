// store.js — 데이터 계층. 화면(views/*)은 이 파일이 내놓는 함수만 쓰고, 저장 방식은 여기서만 바꿉니다.
// 지금은 브라우저 localStorage 어댑터를 씁니다. 나중에 다른 저장소로 옮기더라도
// read/write/clear 세 가지만 가진 어댑터를 만들어 넘기면 됩니다.

import { SEED } from './seed.js';
import { VIEW_ONLY } from './mode.js';
import {
  CHANNEL_SEED_VERSION,
  DEFAULT_COPY,
  migrateChannels,
  normChannel,
  normPromo,
  promoId,
  seedChannels,
  seedPromotions,
  summarizeChannels,
  summarizeVehicle,
} from './channels.js';

export const STORAGE_KEY = 'carmanager.v2';
// 보기 전용 화면은 따로 저장합니다. 대표님 기기의 원본 저장소를 건드리지 않습니다.
export const VIEW_STORAGE_KEY = 'carmanager.view.v2';
export const SCHEMA_VERSION = 3;

/** 보기 전용 링크로 저장을 시도할 때 (화면에서 이미 버튼을 치웠지만 코드에서도 막습니다) */
function blocked(name) {
  if (!VIEW_ONLY) return false;
  console.warn(`[보기 전용] ${name}은(는) 실행하지 않습니다.`);
  return true;
}

export const CATEGORIES = {
  passenger: { label: '승용·승합' },
  truck: { label: '화물' },
  trailer: { label: '트레일러' },
  bike: { label: '이륜차' },
};

export const STATUS_LABEL = {
  owned: '보유',
  on_sale: '판매중',
  sold: '판매완료',
  trash: '휴지통',
};

export const RECORD_TYPES = {
  oil: { label: '엔진오일' },
  tire: { label: '타이어' },
  repair: { label: '수리·정비' },
  insurance: { label: '보험료' },
  tax: { label: '세금' },
  inspection: { label: '검사' },
  other: { label: '기타' },
};

/* ---------- 날짜 ---------- */

export function isoToday(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISO(s) {
  if (!s || typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function daysBetween(fromISO, toISO) {
  const a = parseISO(fromISO);
  const b = parseISO(toISO);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function daysUntil(dateISO, today = isoToday()) {
  return daysBetween(today, dateISO);
}

export function dday(days) {
  if (days === null || days === undefined) return { text: '–', tone: 'muted' };
  if (days > 0) {
    return { text: `D-${days}`, tone: days <= 7 ? 'danger' : days <= 30 ? 'warn' : 'ok' };
  }
  if (days === 0) return { text: 'D-DAY', tone: 'danger' };
  return { text: `D+${Math.abs(days)}`, tone: 'danger' };
}

export function fmtDate(s) {
  if (!s) return '';
  const d = parseISO(s);
  if (!d) return s;
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function fmtDateShort(s) {
  if (!s) return '';
  const d = parseISO(s);
  if (!d) return s;
  return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function monthKey(s) {
  return typeof s === 'string' ? s.slice(0, 7) : '';
}

export function monthLabel(key) {
  if (!/^\d{4}-\d{2}$/.test(key || '')) return key || '';
  return `${key.slice(0, 4)}년 ${Number(key.slice(5, 7))}월`;
}

export function addMonths(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function todayLabel(now = new Date()) {
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${days[now.getDay()]}요일`;
}

/* ---------- 숫자 ---------- */

export function won(n) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return '';
  return `${Number(n).toLocaleString('ko-KR')}원`;
}

export function money(n) {
  return won(n);
}

export function comma(n) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return '0';
  return Number(n).toLocaleString('ko-KR');
}

export function manwon(n) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return '';
  const man = Number(n) / 10000;
  const text = Number.isInteger(man) ? String(man) : man.toFixed(1).replace(/\.0$/, '');
  return `${text}만 원`;
}

/* ---------- 계산 ---------- */

/** 보험 만기·검사 마감을 한 목록으로. 30일 안(이미 지난 것 포함)만 골라 가까운 순으로. */
export function dueItems(vehicles, today = isoToday(), windowDays = 30) {
  const items = [];
  for (const v of vehicles) {
    if (v.status === 'sold' || v.status === 'trash') continue;
    const ins = v.insurance || {};
    if (ins.expiry) {
      const d = daysUntil(ins.expiry, today);
      if (d !== null && d <= windowDays) {
        items.push({
          vehicleId: v.id,
          plate: v.plate,
          model: v.model,
          kind: 'insurance',
          label: '보험 만기',
          date: ins.expiry,
          days: d,
          note: ins.company || '',
        });
      }
    }
    const insp = v.inspection || {};
    if (insp.validTo) {
      const d = daysUntil(insp.validTo, today);
      const expired = insp.expires ? daysUntil(insp.expires, today) : null;
      if (d !== null && d <= windowDays) {
        items.push({
          vehicleId: v.id,
          plate: v.plate,
          model: v.model,
          kind: 'inspection',
          label: expired !== null && expired < 0 ? '검사 마감 (유효기간 만료)' : '검사 마감',
          date: insp.validTo,
          days: d,
          note: expired !== null && expired < 0 ? `유효기간은 ${fmtDate(insp.expires)}에 만료 — 기간 안에 검사 필요` : '',
        });
      }
    }
  }
  return items.sort((a, b) => a.days - b.days);
}

/** 대수 요약. 보유와 판매중을 나눠 셉니다. */
export function summarize(vehicles) {
  const live = vehicles.filter((v) => v.status !== 'sold' && v.status !== 'trash');
  const owned = live.filter((v) => v.status === 'owned');
  const count = (c) => owned.filter((v) => v.category === c).length;
  return {
    total: owned.length,
    passenger: count('passenger'),
    truck: count('truck'),
    trailer: count('trailer'),
    bike: count('bike'),
    onSale: live.filter((v) => v.status === 'on_sale').length,
    sold: vehicles.filter((v) => v.status === 'sold').length,
    trash: vehicles.filter((v) => v.status === 'trash').length,
  };
}

/** 차량 현황 화면용 요약 */
export function stockSummary(vehicles) {
  const active = vehicles.filter((v) => v.status !== 'trash');
  const stock = active.filter((v) => v.status === 'owned' || v.status === 'on_sale');
  return {
    all: active.length,
    stock: stock.length,
    owned: stock.filter((v) => v.status === 'owned').length,
    onSale: stock.filter((v) => v.status === 'on_sale').length,
    sold: active.filter((v) => v.status === 'sold').length,
    trash: vehicles.filter((v) => v.status === 'trash').length,
  };
}

/** 차량 손익: 판매가 - 매입가 - 그 차량에 쓴 비용 (매입가와 판매가가 있을 때만) */
export function vehicleProfit(vehicle, records) {
  const buy = Number(vehicle?.purchase?.price) || 0;
  const sell = Number(vehicle?.sale?.price) || 0;
  const cost = (records || [])
    .filter((r) => r.vehicleId === vehicle?.id)
    .reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const known = buy > 0 && sell > 0;
  return { buy, sell, cost, profit: known ? sell - buy - cost : null };
}

/** 차량별 최근 주행거리: 차량에 적힌 값과 정비기록의 값을 비교해 더 최근 것을 씁니다. */
export function latestMileage(vehicle, records) {
  let best = null;
  const mv = vehicle?.mileage;
  if (mv && mv.value !== null && mv.value !== undefined && mv.value !== '') {
    best = { value: Number(mv.value), date: mv.date || '' };
  }
  for (const r of records || []) {
    if (r.vehicleId !== vehicle?.id) continue;
    if (r.mileage === null || r.mileage === undefined || r.mileage === '') continue;
    if (!best || (r.date || '') > (best.date || '')) best = { value: Number(r.mileage), date: r.date || '' };
  }
  return best;
}

/** 월별 지출 합계: 최신 달이 앞. */
export function monthlyTotals(records) {
  const map = new Map();
  for (const r of records) {
    const key = monthKey(r.date);
    if (!key) continue;
    const cur = map.get(key) || { month: key, total: 0, count: 0 };
    cur.total += Number(r.cost) || 0;
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => (a.month < b.month ? 1 : -1));
}

export function recentMonths(n, today = isoToday()) {
  const base = monthKey(today);
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(addMonths(base, -i));
  return out;
}

/* ---------- 저장소 ---------- */

export class LocalAdapter {
  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  read() {
    try {
      const raw = globalThis.localStorage?.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  write(state) {
    try {
      globalThis.localStorage?.setItem(this.key, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  clear() {
    globalThis.localStorage?.removeItem(this.key);
  }
}

function newId(prefix) {
  const rnd = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rnd}`;
}

function nOrNull(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).replace(/[,\s원]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function normVehicle(raw = {}) {
  const base = {
    id: raw.id || newId('v'),
    plate: String(raw.plate || '').trim(),
    model: String(raw.model || '').trim(),
    year: nOrNull(raw.year),
    category: CATEGORIES[raw.category] ? raw.category : 'passenger',
    status: STATUS_LABEL[raw.status] ? raw.status : 'owned',
    insurance: { company: '', product: '', start: '', expiry: '', memo: '', ...(raw.insurance || {}) },
    inspection: { validFrom: '', validTo: '', expires: '', memo: '', ...(raw.inspection || {}) },
    mileage: { value: null, date: '', ...(raw.mileage || {}) },
    purchase: { date: '', price: null, memo: '', ...(raw.purchase || {}) },
    sale: { date: '', price: null, buyer: '', memo: '', ...(raw.sale || {}) },
    memo: String(raw.memo || ''),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
  base.mileage.value = nOrNull(base.mileage.value);
  base.purchase.price = nOrNull(base.purchase.price);
  base.sale.price = nOrNull(base.sale.price);
  return base;
}

function normRecord(raw = {}) {
  return {
    id: raw.id || newId('r'),
    vehicleId: raw.vehicleId || '',
    type: RECORD_TYPES[raw.type] ? raw.type : 'other',
    date: raw.date || isoToday(),
    item: String(raw.item || '').trim(),
    cost: nOrNull(raw.cost),
    mileage: nOrNull(raw.mileage),
    shop: String(raw.shop || ''),
    memo: String(raw.memo || ''),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function normDeal(raw = {}) {
  return {
    id: raw.id || newId('d'),
    customer: String(raw.customer || '').trim(),
    date: raw.date || isoToday(),
    kind: raw.kind === 'agency' || raw.kind === 'consign' ? raw.kind : 'buy',
    plate: String(raw.plate || '').trim(),
    model: String(raw.model || '').trim(),
    buy: nOrNull(raw.buy),
    sell: nOrNull(raw.sell),
    agency: nOrNull(raw.agency),
    installment: nOrNull(raw.installment),
    saleFee: nOrNull(raw.saleFee),
    cost: nOrNull(raw.cost),
    memo: String(raw.memo || ''),
    deleted: !!raw.deleted,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function normQuote(raw = {}) {
  return {
    id: raw.id || newId('q'),
    kind: raw.kind === 'sell' ? 'sell' : 'buy',
    customer: String(raw.customer || ''),
    vehicle: String(raw.vehicle || ''),
    total: nOrNull(raw.total),
    date: raw.date || isoToday(),
    payload: raw.payload || {},
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

/** 보기 전용 첫 접속용 빈 상태 — 시드(예시) 차량을 넣지 않고 서버에서 받은 것만 보여 줍니다. */
export function emptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    seededAt: '',
    settings: {
      showTrash: false,
      channelSeedVersion: CHANNEL_SEED_VERSION,
      copyVenue: DEFAULT_COPY.venue,
      copyPhone: DEFAULT_COPY.phone,
    },
    vehicles: [],
    records: [],
    deals: [],
    quotes: [],
    channels: [],
    promotions: [],
  };
}

export function seedState() {
  const vehicles = SEED.vehicles.map(normVehicle);
  return {
    schemaVersion: SCHEMA_VERSION,
    seededAt: new Date().toISOString(),
    settings: {
      showTrash: false,
      channelSeedVersion: CHANNEL_SEED_VERSION,
      copyVenue: DEFAULT_COPY.venue,
      copyPhone: DEFAULT_COPY.phone,
    },
    vehicles,
    records: SEED.records.map(normRecord),
    deals: (SEED.deals || []).map(normDeal),
    quotes: (SEED.quotes || []).map(normQuote),
    channels: seedChannels(),
    promotions: seedPromotions(vehicles),
  };
}

function normalizeState(raw = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    seededAt: raw.seededAt || '',
    settings: {
      showTrash: false,
      copyVenue: DEFAULT_COPY.venue,
      copyPhone: DEFAULT_COPY.phone,
      ...(raw.settings || {}),
    },
    vehicles: Array.isArray(raw.vehicles) ? raw.vehicles.map(normVehicle) : [],
    records: Array.isArray(raw.records) ? raw.records.map(normRecord) : [],
    deals: Array.isArray(raw.deals) ? raw.deals.map(normDeal) : [],
    quotes: Array.isArray(raw.quotes) ? raw.quotes.map(normQuote) : [],
    channels: Array.isArray(raw.channels) ? raw.channels.map(normChannel).filter((c) => c.id) : [],
    promotions: Array.isArray(raw.promotions) ? raw.promotions.map(normPromo).filter((p) => p.id) : [],
  };
}

export function exportPayload(state) {
  return {
    app: 'car-manager',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    count: {
      vehicles: state.vehicles.length,
      records: state.records.length,
      deals: state.deals.length,
      quotes: state.quotes.length,
      channels: (state.channels || []).length,
      promotions: (state.promotions || []).length,
    },
    settings: state.settings,
    vehicles: state.vehicles,
    records: state.records,
    deals: state.deals,
    quotes: state.quotes,
    channels: state.channels || [],
    promotions: state.promotions || [],
  };
}

/** 가져오기 파일 검사: {ok:true, state} 또는 {ok:false, error} */
export function parseImport(text) {
  let data;
  try {
    data = typeof text === 'string' ? JSON.parse(text) : text;
  } catch (e) {
    return { ok: false, error: 'JSON 파일을 읽을 수 없습니다. 백업 파일이 맞는지 확인해 주세요.' };
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.vehicles)) {
    return { ok: false, error: '차량 목록(vehicles)이 없는 파일입니다. 이 앱의 백업 파일인지 확인해 주세요.' };
  }
  if (data.schemaVersion && Number(data.schemaVersion) > SCHEMA_VERSION) {
    return { ok: false, error: '더 새로운 버전에서 만든 백업입니다. 앱을 업데이트한 뒤 복원해 주세요.' };
  }
  return { ok: true, state: normalizeState(data) };
}

/* ---------- 스토어 ---------- */

export function createStore({ adapter, onChange } = {}) {
  const a = adapter || new LocalAdapter(VIEW_ONLY ? VIEW_STORAGE_KEY : STORAGE_KEY);
  let state = null;

  const listeners = new Set();
  if (onChange) listeners.add(onChange);

  /** change: 저장이 일어난 이유를 구독자(화면·동기화)에게 알립니다. */
  function persist(change = null) {
    a.write(state);
    for (const fn of listeners) {
      try {
        fn(state, change);
      } catch (e) {
        /* 화면 갱신 실패가 저장을 막지 않게 */
      }
    }
  }

  function nearestDue(v) {
    let min = Infinity;
    for (const s of [v.insurance?.expiry, v.inspection?.validTo]) {
      const d = daysUntil(s);
      if (d !== null && d < min) min = d;
    }
    return min;
  }

  const store = {
    get state() {
      return state;
    },

    load() {
      const raw = a.read();
      if (raw) {
        state = normalizeState(raw);
        // 새 채널 시드·가격 변경을 이미 쓰던 기기에도 한 번 합칩니다.
        // (보기 전용은 채널을 다루지 않으므로 그대로 둡니다)
        if (!VIEW_ONLY) {
          const migrated = migrateChannels(state);
          if (migrated.changed) a.write(state);
        }
        return state;
      }
      if (VIEW_ONLY) {
        state = emptyState();
        return state;
      }
      state = seedState();
      a.write(state);
      return state;
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    resetToSeed() {
      if (blocked('초기 데이터로 되돌리기')) return state;
      state = seedState();
      persist({ type: 'bulk' });
      return state;
    },

    /** filter: all | stock | owned | on_sale | sold | trash | 분류키 */
    listVehicles({ filter = 'all', q = '' } = {}) {
      let list = state.vehicles.slice();
      if (filter === 'stock') list = list.filter((v) => v.status === 'owned' || v.status === 'on_sale');
      else if (filter === 'all') list = list.filter((v) => v.status !== 'trash');
      else if (filter === 'trash') list = list.filter((v) => v.status === 'trash');
      else if (filter === 'sold') list = list.filter((v) => v.status === 'sold');
      else if (filter === 'owned' || filter === 'on_sale') list = list.filter((v) => v.status === filter);
      else if (CATEGORIES[filter]) list = list.filter((v) => v.category === filter && v.status !== 'trash');

      const needle = (q || '').trim().toLowerCase();
      if (needle) {
        list = list.filter((v) =>
          [v.plate, v.model, v.memo, v.insurance?.company].join(' ').toLowerCase().includes(needle),
        );
      }
      return list.sort((x, y) => {
        const dx = nearestDue(x);
        const dy = nearestDue(y);
        if (dx !== dy) return dx - dy;
        return String(x.plate).localeCompare(String(y.plate), 'ko');
      });
    },

    getVehicle(id) {
      return state.vehicles.find((v) => v.id === id) || null;
    },

    saveVehicle(input) {
      if (blocked('차량 저장')) return null;
      const now = new Date().toISOString();
      if (input.id && store.getVehicle(input.id)) {
        const idx = state.vehicles.findIndex((v) => v.id === input.id);
        state.vehicles[idx] = normVehicle({ ...state.vehicles[idx], ...input, updatedAt: now });
        persist({ type: 'vehicle', entity: state.vehicles[idx] });
        return state.vehicles[idx];
      }
      const created = normVehicle({
        ...input,
        id: input.id || newId('v'),
        createdAt: now,
        updatedAt: now,
        status: input.status || 'owned',
      });
      state.vehicles.push(created);
      persist({ type: 'vehicle', entity: created });
      return created;
    },

    setStatus(id, status) {
      if (blocked('상태 변경')) return null;
      const v = store.getVehicle(id);
      if (!v) return null;
      v.status = STATUS_LABEL[status] ? status : 'owned';
      v.updatedAt = new Date().toISOString();
      persist({ type: 'vehicle', entity: v });
      return v;
    },

    deleteVehicle(id) {
      if (blocked('차량 삭제')) return;
      state.vehicles = state.vehicles.filter((v) => v.id !== id);
      state.records = state.records.filter((r) => r.vehicleId !== id);
      persist({ type: 'delete-vehicle', id });
    },

    listRecords({ vehicleId = null, type = 'all' } = {}) {
      return state.records
        .filter((r) => (vehicleId ? r.vehicleId === vehicleId : true))
        .filter((r) => (type === 'all' ? true : r.type === type))
        .sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
    },

    saveRecord(input) {
      if (blocked('정비 기록 저장')) return null;
      const now = new Date().toISOString();
      const rec = normRecord({ ...input, updatedAt: now });
      const idx = state.records.findIndex((r) => r.id === rec.id);
      if (idx >= 0) state.records[idx] = rec;
      else state.records.push(rec);

      const veh = store.getVehicle(rec.vehicleId);
      if (veh && rec.mileage !== null) {
        const cur = veh.mileage?.value;
        const curDate = veh.mileage?.date || '';
        if (cur === null || cur === undefined || rec.date >= curDate) {
          veh.mileage = { value: rec.mileage, date: rec.date };
        }
      }
      persist({ type: 'record', entity: rec, vehicle: veh });
      return rec;
    },

    deleteRecord(id) {
      if (blocked('정비 기록 삭제')) return;
      state.records = state.records.filter((r) => r.id !== id);
      persist({ type: 'delete-record', id });
    },

    /* ---- 거래(수익) ---- */
    listDeals({ tab = 'active', q = '' } = {}) {
      const list = state.deals.filter((d) => (tab === 'trash' ? d.deleted : !d.deleted));
      const needle = (q || '').trim().toLowerCase();
      const filtered = needle
        ? list.filter((d) => [d.customer, d.plate, d.model].join(' ').toLowerCase().includes(needle))
        : list;
      return filtered.sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
    },

    getDeal(id) {
      return state.deals.find((d) => d.id === id) || null;
    },

    saveDeal(input) {
      if (blocked('거래 저장')) return null;
      const now = new Date().toISOString();
      const deal = normDeal({ ...input, updatedAt: now });
      const idx = state.deals.findIndex((d) => d.id === deal.id);
      if (idx >= 0) state.deals[idx] = deal;
      else state.deals.push(deal);
      persist({ type: 'deal', entity: deal });
      return deal;
    },

    setDealDeleted(id, deleted) {
      if (blocked('거래 삭제·복원')) return null;
      const d = store.getDeal(id);
      if (!d) return null;
      d.deleted = !!deleted;
      d.updatedAt = new Date().toISOString();
      persist({ type: 'deal', entity: d });
      return d;
    },

    purgeDeal(id) {
      if (blocked('거래 영구 삭제')) return;
      state.deals = state.deals.filter((d) => d.id !== id);
      persist({ type: 'delete-deal', id });
    },

    /* ---- 견적 이력 ---- */
    listQuotes() {
      return state.quotes.slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },

    getQuote(id) {
      return state.quotes.find((q) => q.id === id) || null;
    },

    saveQuote(input) {
      if (blocked('견적 저장')) return null;
      const quote = normQuote({ ...input, id: input.id || newId('q') });
      const idx = state.quotes.findIndex((q) => q.id === quote.id);
      if (idx >= 0) state.quotes[idx] = quote;
      else state.quotes.push(quote);
      persist({ type: 'quote', entity: quote });
      return quote;
    },

    deleteQuote(id) {
      if (blocked('견적 삭제')) return;
      state.quotes = state.quotes.filter((q) => q.id !== id);
      persist({ type: 'delete-quote', id });
    },

    /* ---- 홍보 채널 ---- */
    listChannels() {
      return state.channels
        .filter((c) => !c.hidden)
        .slice()
        .sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name), 'ko'));
    },

    getChannel(id) {
      return state.channels.find((c) => c.id === id) || null;
    },

    saveChannel(input = {}) {
      if (blocked('채널 저장')) return null;
      const now = new Date().toISOString();
      const exists = input.id ? store.getChannel(input.id) : null;
      const channel = normChannel({
        ...(exists || {}),
        ...input,
        id: exists?.id || input.id || newId('c'),
        createdAt: exists?.createdAt || now,
        updatedAt: now,
      });
      if (!channel.name) return null;
      const idx = state.channels.findIndex((c) => c.id === channel.id);
      if (idx >= 0) state.channels[idx] = channel;
      else state.channels.push(channel);
      persist({ type: 'channel', entity: channel });
      return channel;
    },

    deleteChannel(id) {
      if (blocked('채널 삭제')) return;
      state.channels = state.channels.filter((c) => c.id !== id);
      state.promotions = state.promotions.filter((p) => p.channelId !== id);
      persist({ type: 'channel-delete', id });
    },

    /** 차량 한 대의 채널별 상태 줄 + 요약(게시완료·준비중·미등록 수) */
    promoSummary(vehicleId) {
      return summarizeVehicle(state.promotions, vehicleId, store.listChannels());
    },

    /** 채널별로 몇 대가 게시됐는지 */
    channelSummary() {
      const live = state.vehicles.filter((v) => v.status !== 'trash' && v.status !== 'sold');
      return summarizeChannels(state.promotions, store.listChannels(), live);
    },

    getPromo(vehicleId, channelId) {
      return state.promotions.find((p) => p.vehicleId === vehicleId && p.channelId === channelId) || null;
    },

    savePromo(input = {}) {
      if (blocked('홍보 상태 저장')) return null;
      const now = new Date().toISOString();
      const id = input.id || promoId(input.vehicleId, input.channelId);
      const promo = normPromo({ ...input, id, updatedAt: now });
      if (!promo.vehicleId || !promo.channelId) return null;
      const idx = state.promotions.findIndex((p) => p.id === id);
      if (idx >= 0) state.promotions[idx] = promo;
      else state.promotions.push(promo);
      persist({ type: 'promotion', entity: promo });
      return promo;
    },

    /** 매물 글에 넣는 전시장·연락처 */
    copyDefaults() {
      return {
        venue: state.settings.copyVenue || DEFAULT_COPY.venue,
        phone: state.settings.copyPhone || DEFAULT_COPY.phone,
      };
    },

    setSetting(key, value) {
      if (blocked('설정 저장')) return;
      state.settings = { ...state.settings, [key]: value };
      persist({ type: 'settings' });
    },

    /** Supabase에서 받아온 행을 로컬과 합칩니다. 서버가 더 최근이면 서버 것을 씁니다. */
    mergeRemote(remote = {}) {
      const changed = { vehicles: [], records: [], deals: [], quotes: [] };
      const merge = (list, incoming, norm, key) => {
        for (const raw of incoming || []) {
          const item = norm(raw);
          const idx = state[key].findIndex((x) => x.id === item.id);
          if (idx < 0) {
            state[key].push(item);
            list.push(item);
          } else if (String(item.updatedAt || '') > String(state[key][idx].updatedAt || '')) {
            state[key][idx] = item;
            list.push(item);
          }
        }
      };
      merge(changed.vehicles, remote.vehicles, normVehicle, 'vehicles');
      merge(changed.records, remote.records, normRecord, 'records');
      merge(changed.deals, remote.deals, normDeal, 'deals');
      merge(changed.quotes, remote.quotes, normQuote, 'quotes');
      const touched =
        changed.vehicles.length + changed.records.length + changed.deals.length + changed.quotes.length;
      if (touched) persist({ type: 'remote', changed });
      return { changed, touched };
    },

    importState(next, mode = 'replace') {
      if (blocked('백업 복원')) return state;
      if (mode === 'merge') {
        const ids = new Set(state.vehicles.map((v) => v.id));
        const rids = new Set(state.records.map((r) => r.id));
        const dids = new Set(state.deals.map((d) => d.id));
        const qids = new Set(state.quotes.map((q) => q.id));
        const cids = new Set(state.channels.map((c) => c.id));
        const pids = new Set(state.promotions.map((p) => p.id));
        state.vehicles.push(...next.vehicles.filter((v) => !ids.has(v.id)));
        state.records.push(...next.records.filter((r) => !rids.has(r.id)));
        state.deals.push(...next.deals.filter((d) => !dids.has(d.id)));
        state.quotes.push(...next.quotes.filter((q) => !qids.has(q.id)));
        state.channels.push(...(next.channels || []).filter((c) => !cids.has(c.id)));
        state.promotions.push(...(next.promotions || []).filter((p) => !pids.has(p.id)));
      } else {
        state = normalizeState({ ...next, seededAt: state.seededAt });
      }
      // 백업에 채널 정보가 없으면 시드로 채웁니다.
      migrateChannels(state);
      persist({ type: 'bulk' });
      return state;
    },

    exportJSON() {
      return JSON.stringify(exportPayload(state), null, 2);
    },
  };

  store.load();
  return store;
}

export const store = createStore();
