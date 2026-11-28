// views/tax.js — 취·등록세 이전비 계산기 (매도이전시 산출내역 기준)

import { store, fmtDate, isoToday } from '../store.js';
import {
  TAX_DEFAULTS,
  CAR_TYPES,
  SEAT_OPTIONS,
  BOND_REGIONS,
  RELIEFS,
  RELIEF_NOTES,
  transferCost,
  num,
} from '../calc.js';
import { esc, money, plain, field, selectField, formData, toast, printDoc, saveDocAsImage, stamp } from '../ui.js';
import { pageHead } from '../components.js';

const opt = (obj) => Object.entries(obj).map(([value, v]) => ({ value, label: v.label }));

export function render({ query }) {
  const qid = query?.get ? query.get('q') : '';
  const saved = qid ? store.getQuote(qid) : null;
  const input = { ...TAX_DEFAULTS, ...(saved?.payload || {}) };
  const cost = transferCost(input);

  return `${pageHead({
    eyebrow: 'UC-02-B',
    title: '🧮 취·등록세 계산',
    sub: '매도이전시 산출내역 기준',
    back: '#/home',
  })}
  <div class="page-body">
  <form id="tax-form" class="card form-card" novalidate>
    <div class="form-block">
      <div class="form-block-title">📝 입력 항목</div>
      ${field({ label: '차량대금 (VAT 포함)', name: 'price', value: input.price ? plain(input.price) : '', money: true, placeholder: '금액 입력' })}
    </div>
    <div class="grid-2">
      ${selectField({ label: '차종', name: 'carType', value: input.carType, options: opt(CAR_TYPES) })}
      ${selectField({ label: '승차정원', name: 'seats', value: input.seats, options: opt(SEAT_OPTIONS) })}
      ${selectField({ label: '지역 (공채기준)', name: 'region', value: input.region, options: opt(BOND_REGIONS) })}
      ${selectField({ label: '감면 구분', name: 'relief', value: input.relief, options: opt(RELIEFS) })}
    </div>

    <div class="calc-head">📊 산출 내역</div>
    <div class="calc-list plain-rows" id="tax-rows">
      ${cost.rows
        .map((r) => {
          const inputName = r.key === 'agent' ? 'agentFee' : r.key === 'witness' ? 'witnessFee' : r.key === 'perf' ? 'perfFee' : '';
          return `<div class="calc-row ${r.plain ? 'is-plain' : ''}">
        <span class="calc-label">${esc(r.label)}</span>
        ${
          inputName
            ? `<input class="input inline-money" type="text" inputmode="numeric" data-money name="${inputName}" value="${plain(cost[inputName])}">`
            : `<span class="amt" data-amt="${r.key}">${money(r.amount)}</span>`
        }
      </div>`;
        })
        .join('')}
    </div>

    <div class="total-bar navy"><span>이전비 합계</span><b id="tax-total">${money(cost.total)}</b></div>
    <p class="center-note">위 금액은 오차가 발생할 수 있으며<br>차액 발생 시 고객님 계좌로 환불해 드립니다.</p>

    <div class="btn-row">
      <button type="button" class="btn" data-act="save">계산 저장</button>
      <button type="button" class="btn" data-act="print">인쇄</button>
      <button type="button" class="btn primary" data-act="jpg">JPG 저장</button>
    </div>
  </form>

  <section class="card note-card warm">
    <ul class="note-list">${RELIEF_NOTES.map((n) => `<li>※ ${esc(n)}</li>`).join('')}</ul>
  </section>
  </div>`;
}

function readInput(form) {
  const fd = formData(form);
  return {
    price: num(fd.price),
    carType: fd.carType,
    seats: fd.seats,
    region: fd.region,
    relief: fd.relief,
    agentFee: num(fd.agentFee),
    witnessFee: num(fd.witnessFee),
    perfFee: num(fd.perfFee),
  };
}

function taxDoc(input, cost) {
  return {
    title: '취·등록세 이전비 계산서',
    subtitle: '매도이전시 산출내역 기준',
    dateText: `작성일 ${fmtDate(isoToday())}`,
    meta: [
      { label: '차량대금 (VAT포함)', value: money(input.price) },
      { label: '차종', value: CAR_TYPES[input.carType]?.label || '' },
      { label: '승차정원', value: SEAT_OPTIONS[input.seats]?.label || '' },
      { label: '지역 (공채기준)', value: BOND_REGIONS[input.region]?.label || '' },
      { label: '감면 구분', value: RELIEFS[input.relief]?.label || '일반' },
    ],
    blocks: [
      { type: 'section', title: '산출 내역' },
      { type: 'kv', rows: cost.rows.map((r) => ({ label: r.label, value: money(r.amount), plain: r.plain })) },
      { type: 'total', label: '이전비 합계', value: money(cost.total) },
      { type: 'note', lines: ['위 금액은 오차가 발생할 수 있으며 차액 발생 시 고객님 계좌로 환불해 드립니다.', ...RELIEF_NOTES.slice(0, 3)] },
    ],
    footer: '차량 관리 · 취·등록세 계산',
  };
}

export function mount(root) {
  const form = root.querySelector('#tax-form');
  if (!form) return;

  const recalc = () => {
    const input = readInput(form);
    const cost = transferCost(input);
    for (const r of cost.rows) {
      const el = form.querySelector(`[data-amt="${r.key}"]`);
      if (el) el.textContent = money(r.amount);
    }
    const total = form.querySelector('#tax-total');
    if (total) total.textContent = money(cost.total);
  };
  form.addEventListener('input', recalc);
  form.addEventListener('change', recalc);

  form.querySelector('[data-act="save"]').addEventListener('click', () => {
    const input = readInput(form);
    const cost = transferCost(input);
    if (!input.price) {
      toast('차량대금을 먼저 적어 주세요.');
      return;
    }
    store.saveQuote({
      kind: 'tax',
      customer: '',
      vehicle: `차량대금 ${money(input.price)}`,
      total: cost.total,
      payload: input,
    });
    toast('계산을 저장했습니다.');
  });

  form.querySelector('[data-act="print"]').addEventListener('click', () => {
    const input = readInput(form);
    printDoc(taxDoc(input, transferCost(input)));
  });

  form.querySelector('[data-act="jpg"]').addEventListener('click', () => {
    const input = readInput(form);
    saveDocAsImage(taxDoc(input, transferCost(input)), `취등록세계산_${stamp()}`);
  });
}

/** 저장된 계산(이력)에서 다시 인쇄·이미지 저장할 때 쓰는 문서 */
export function docFor(input) {
  const filled = { ...TAX_DEFAULTS, ...input };
  return taxDoc(filled, transferCost(filled));
}
