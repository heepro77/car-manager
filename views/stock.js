// views/stock.js — 차량 현황: 매입 원가·판매·손익 관리 + 내 보유차량

import {
  store,
  stockSummary,
  CATEGORIES,
  STATUS_LABEL,
  fmtDate,
  daysUntil,
  dday,
  comma,
  money,
  latestMileage,
  vehicleProfit,
} from '../store.js';
import { toCSV } from '../calc.js';
import { esc, toast, downloadCSV, printDoc, stamp } from '../ui.js';
import { canEdit } from '../mode.js';
import { pageHead, statCard, badge } from '../components.js';
import { openVehicleSheet } from './forms.js';

let ui = { filter: 'all', q: '' };

const statusTone = { owned: 'blue', on_sale: 'green', sold: 'gray', trash: 'red' };

const CHIPS = [
  { key: 'all', label: '전체' },
  { key: 'stock', label: '재고' },
  { key: 'owned', label: '보유' },
  { key: 'on_sale', label: '판매중' },
  { key: 'sold', label: '판매완료' },
  { key: 'trash', label: '휴지통' },
];

function chipsHtml() {
  return `<div class="chips">${CHIPS.map(
    (c) => `<button type="button" class="chip-btn ${ui.filter === c.key ? 'active' : ''}" data-filter="${c.key}">${c.label}</button>`,
  ).join('')}</div>`;
}

function itemHtml(v) {
  const ins = dday(v.insurance?.expiry ? daysUntil(v.insurance.expiry) : null);
  const insp = dday(v.inspection?.validTo ? daysUntil(v.inspection.validTo) : null);
  const profit = vehicleProfit(v, store.state.records);
  const mil = latestMileage(v, store.state.records);
  const hasMoney = v.purchase?.price || v.sale?.price;
  return `<a class="stock-item" href="#/vehicle/${esc(v.id)}">
    <div class="stock-line">
      <span class="plate">${esc(v.plate)}</span>
      ${badge(STATUS_LABEL[v.status], statusTone[v.status] || 'gray')}
      ${v.year ? `<span class="muted small">${esc(v.year)}년식</span>` : ''}
    </div>
    <div class="stock-model">${esc(v.model || '차명 미등록')}</div>
    <div class="stock-chips">
      <span class="chip ${ins.tone}">보험 ${ins.text}</span>
      <span class="chip ${insp.tone}">검사 ${insp.text}</span>
      ${mil ? `<span class="chip muted">${comma(mil.value)}km</span>` : ''}
    </div>
    ${
      hasMoney
        ? `<div class="stock-money">
            <span>매입 <b>${v.purchase?.price ? comma(v.purchase.price) : '–'}</b></span>
            <span>판매 <b>${v.sale?.price ? comma(v.sale.price) : '–'}</b></span>
            <span>손익 <b class="${profit.profit === null ? '' : profit.profit < 0 ? 'neg' : 'pos'}">${profit.profit === null ? '–' : comma(profit.profit)}</b></span>
          </div>`
        : ''
    }
  </a>`;
}

function listHtml() {
  const list = store.listVehicles({ filter: ui.filter, q: ui.q });
  if (!list.length) {
    return `<div class="empty-state">
      <div class="empty-icon">🚗</div>
      <div class="empty-title">${ui.q ? '검색 결과가 없습니다' : '차량이 없습니다'}</div>
      <div class="empty-desc">${ui.q ? '다른 차량번호나 차명으로 찾아보세요.' : canEdit() ? '[+ 신규 등록]으로 차량을 추가해 보세요.' : '아직 등록된 차량이 없습니다.'}</div>
    </div>`;
  }
  return `<div class="stock-count">${list.length}대</div>${list.map(itemHtml).join('')}`;
}

export function render() {
  const s = stockSummary(store.state.vehicles);
  return `${pageHead({
    eyebrow: 'UC-02-D',
    title: '🚚 차량 현황',
    sub: '매입·원가·판매·손익 종합 관리',
    back: '#/home',
  })}
  <div class="page-body">
    <div class="stat-grid two">
      ${statCard({ label: '전체', value: `${s.all}<em>대</em>` })}
      ${statCard({ label: '재고', value: `${s.stock}<em>대</em>`, sub: `보유 ${s.owned} · 판매중 ${s.onSale}`, tone: 'warn' })}
      ${statCard({ label: '판매완료', value: `${s.sold}<em>대</em>`, tone: 'ok' })}
      ${statCard({ label: '🗑 휴지통', value: `${s.trash}<em>대</em>` })}
    </div>

    <div class="toolbar">
      <button type="button" class="btn small" data-act="csv">📊 엑셀 추출</button>
      <button type="button" class="btn small" data-act="print">🖨 인쇄</button>
      <button type="button" class="btn small primary" data-act="add">+ 신규 등록</button>
    </div>

    <div class="search-row">
      <input class="input search" type="search" placeholder="차량번호·차명 검색" value="${esc(ui.q)}" data-search>
    </div>
    ${chipsHtml()}
    <div id="stock-list">${listHtml()}</div>
  </div>`;
}

function csvData() {
  const header = ['매입일', '차량번호', '차명', '연식', '분류', '상태', '매입가', '판매가', '손익', '보험사', '보험만기', '검사마감', '주행거리', '메모'];
  const rows = store.listVehicles({ filter: ui.filter, q: ui.q }).map((v) => {
    const p = vehicleProfit(v, store.state.records);
    const mil = latestMileage(v, store.state.records);
    return [
      v.purchase?.date || '',
      v.plate,
      v.model,
      v.year || '',
      CATEGORIES[v.category]?.label || '',
      STATUS_LABEL[v.status] || '',
      p.buy || '',
      p.sell || '',
      p.profit === null ? '' : p.profit,
      v.insurance?.company || '',
      v.insurance?.expiry || '',
      v.inspection?.validTo || '',
      mil ? mil.value : '',
      v.memo || '',
    ];
  });
  return { header, rows };
}

function printStock() {
  const list = store.listVehicles({ filter: ui.filter, q: ui.q });
  printDoc({
    title: '차량 현황',
    subtitle: '매입·판매·손익',
    dateText: `출력일 ${fmtDate(new Date().toISOString().slice(0, 10))}`,
    meta: [{ label: '대수', value: `${list.length}대` }],
    blocks: [
      {
        type: 'table',
        head: ['차량번호', '차명', '상태', '매입가', '판매가', '보험만기', '검사마감'],
        rows: list.map((v) => [
          v.plate,
          v.model || '',
          STATUS_LABEL[v.status] || '',
          v.purchase?.price ? comma(v.purchase.price) : '–',
          v.sale?.price ? comma(v.sale.price) : '–',
          fmtDate(v.insurance?.expiry) || '–',
          fmtDate(v.inspection?.validTo) || '–',
        ]),
      },
    ],
    footer: '차량 관리 · 차량 현황',
  });
}

export function mount(root, ctx) {
  root.querySelectorAll('[data-filter]').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.filter = btn.dataset.filter;
      root.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      root.querySelector('#stock-list').innerHTML = listHtml();
    }),
  );

  const search = root.querySelector('[data-search]');
  search?.addEventListener('input', () => {
    ui.q = search.value;
    root.querySelector('#stock-list').innerHTML = listHtml();
  });

  root.querySelector('[data-act="add"]').addEventListener('click', () =>
    openVehicleSheet({ onSaved: () => ctx.refresh() }),
  );
  root.querySelector('[data-act="csv"]').addEventListener('click', () => {
    const { header, rows } = csvData();
    downloadCSV(`차량현황_${stamp()}.csv`, toCSV(header, rows));
    toast('엑셀(CSV) 파일로 저장했습니다.');
  });
  root.querySelector('[data-act="print"]').addEventListener('click', printStock);
}

/** 채팅에서 다른 화면이 부를 수 있도록 내보냅니다. */
export function exportCSV() {
  const { header, rows } = csvData();
  downloadCSV(`차량현황_${stamp()}.csv`, toCSV(header, rows));
}
