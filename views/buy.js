// views/buy.js — 차량구입 견적서 (구입 비용 계산 + 인쇄/JPG)

import { store, fmtDate, isoToday, comma } from '../store.js';
import {
  PURCHASE_DEFAULTS,
  CAR_TYPES,
  SEAT_OPTIONS,
  BOND_REGIONS,
  RELIEFS,
  RELIEF_NOTES,
  purchaseEstimate,
  num,
} from '../calc.js';
import {
  esc,
  money,
  plain,
  field,
  selectField,
  formData,
  toast,
  printDoc,
  saveDocAsImage,
  stamp,
} from '../ui.js';
import { pageHead } from '../components.js';

export function render({ query }) {
  const qid = query?.get ? query.get('q') : '';
  const saved = qid ? store.getQuote(qid) : null;
  const input = { ...PURCHASE_DEFAULTS, ...(saved?.payload || {}) };
  const est = purchaseEstimate(input);

  const opt = (obj) => Object.entries(obj).map(([value, v]) => ({ value, label: v.label }));

  return `${pageHead({
    eyebrow: 'UC-02-A',
    title: '📋 차량구입 견적서',
    sub: '구입 비용 계산 · 견적서 인쇄/JPG',
    back: '#/home',
  })}
  <div class="page-body">
  <form id="buy-form" class="card form-card" novalidate>
    <div class="form-block danger-soft">
      <div class="form-block-title">👤 고객 · 차량 정보</div>
      <div class="grid-1">
        ${field({ label: '고객명', name: 'customer', value: input.customer, placeholder: '고객명 입력' })}
        ${field({ label: '차량정보', name: 'vehicle', value: input.vehicle, placeholder: '차량번호 / 차종 입력' })}
        ${field({ label: '차량가격 (VAT 포함)', name: 'price', value: input.price ? plain(input.price) : '', money: true, placeholder: '0', hint: '부가세가 포함된 차량 가격을 적어 주세요.' })}
      </div>
    </div>

    <div class="grid-2">
      ${selectField({ label: '차종', name: 'carType', value: input.carType, options: opt(CAR_TYPES) })}
      ${selectField({ label: '승차정원', name: 'seats', value: input.seats, options: opt(SEAT_OPTIONS) })}
      ${selectField({ label: '지역 (공채기준)', name: 'region', value: input.region, options: opt(BOND_REGIONS), hint: '공채 매입률은 지자체 조례에 따라 다릅니다.' })}
      ${selectField({ label: '감면 구분', name: 'relief', value: input.relief, options: opt(RELIEFS) })}
    </div>

    <div class="calc-list">
      <div class="calc-row">
        <label class="check"><input type="checkbox" data-inc="tax" ${input.include.tax ? 'checked' : ''}><span data-label="tax">취·등록세 (${Math.round(est.tax.rate * 100)}%)</span></label>
        <span class="amt" data-amt="tax">${money(est.tax.tax)}</span>
      </div>
      <div class="calc-row">
        <label class="check"><input type="checkbox" data-inc="bond" ${input.include.bond ? 'checked' : ''}><span>공채</span></label>
        <span class="amt" data-amt="bond">${money(est.bond.amount)}</span>
      </div>
      <div class="calc-row">
        <label class="check"><input type="checkbox" data-inc="agent" ${input.include.agent ? 'checked' : ''}><span>법정서식대행료<br><small>증인지 포함</small></span></label>
        <input class="input inline-money" type="text" inputmode="numeric" data-money name="agentFee" value="${plain(est.agentFee)}">
      </div>
      <div class="calc-row">
        <label class="check"><input type="checkbox" data-inc="perf" ${input.include.perf ? 'checked' : ''}><span>성능보험비</span></label>
        <input class="input inline-money" type="text" inputmode="numeric" data-money name="perfFee" value="${plain(est.perfFee)}">
      </div>
      <div class="calc-row">
        <label class="check"><input type="checkbox" data-inc="reg" ${input.include.reg ? 'checked' : ''}><span>등기비</span></label>
        <input class="input inline-money" type="text" inputmode="numeric" data-money name="regFee" value="${plain(est.regFee)}">
      </div>
      <div class="calc-row">
        <label class="check"><input type="checkbox" data-inc="fee" ${input.include.fee ? 'checked' : ''}><span>수수료 <input class="input inline-rate" type="number" name="feeRate" step="0.1" inputmode="decimal" value="${est.feeRate}">%</span></label>
        <span class="amt" data-amt="fee">${money(est.fee)}</span>
      </div>
    </div>

    <div class="total-bar"><span>총 비용</span><b id="buy-total">${money(est.total)}</b></div>

    <div class="btn-row">
      <button type="button" class="btn" data-act="save">견적 저장</button>
      <button type="button" class="btn" data-act="print">인쇄</button>
      <button type="button" class="btn primary" data-act="jpg">JPG 저장</button>
    </div>
    ${saved ? `<p class="inline-note">‘${esc(saved.customer || saved.vehicle || '저장된 견적')}’ 견적을 불러왔습니다. 수정하면 새 견적으로 저장됩니다.</p>` : ''}
  </form>

  <section class="card note-card">
    <div class="card-title">감면·공채 기준</div>
    <ul class="note-list">${RELIEF_NOTES.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
  </section>
  </div>`;
}

function readInput(form) {
  const fd = formData(form);
  const inc = {};
  form.querySelectorAll('[data-inc]').forEach((el) => {
    inc[el.dataset.inc] = el.checked;
  });
  return {
    customer: fd.customer || '',
    vehicle: fd.vehicle || '',
    price: num(fd.price),
    carType: fd.carType,
    seats: fd.seats,
    region: fd.region,
    relief: fd.relief,
    agentFee: num(fd.agentFee),
    perfFee: num(fd.perfFee),
    regFee: num(fd.regFee),
    feeRate: num(fd.feeRate),
    include: inc,
  };
}

function buyDoc(input, est) {
  const rows = est.items.filter((it) => it.checked).map((it) => ({ label: it.label, value: money(it.amount) }));
  if (input.price > 0) rows.unshift({ label: '과세표준 (VAT제외)', value: money(est.tax.taxable) });
  return {
    title: '차량구입 견적서',
    subtitle: '구입 비용 산출 내역',
    dateText: `작성일 ${fmtDate(isoToday())}`,
    meta: [
      { label: '고객명', value: input.customer || '–' },
      { label: '차량', value: input.vehicle || '–' },
      { label: '차량가격 (VAT포함)', value: money(input.price) },
      { label: '차종 / 승차정원', value: `${CAR_TYPES[input.carType]?.label || ''} / ${SEAT_OPTIONS[input.seats]?.label || ''}` },
      { label: '감면 구분', value: RELIEFS[input.relief]?.label || '일반' },
    ],
    blocks: [
      { type: 'section', title: '산출 내역' },
      { type: 'kv', rows },
      { type: 'total', label: '총 비용', value: money(est.total) },
      {
        type: 'note',
        lines: [
          '취득세 감면은 승차정원과 감면 구분에 따라 달라집니다.',
          '공채는 지역·차종에 따라 다를 수 있어 참고용으로 계산했습니다.',
          '실제 등록 비용은 등록 관청 기준에 따릅니다.',
        ],
      },
    ],
    footer: '차량 관리 · 차량구입 견적서',
  };
}

export function mount(root) {
  const form = root.querySelector('#buy-form');
  if (!form) return;
  const recalc = () => {
    const input = readInput(form);
    const est = purchaseEstimate(input);
    for (const it of est.items) {
      const amt = form.querySelector(`[data-amt="${it.key}"]`);
      if (amt) amt.textContent = money(it.amount);
      const label = form.querySelector(`[data-label="${it.key}"]`);
      if (label) label.textContent = it.label;
    }
    const total = form.querySelector('#buy-total');
    if (total) total.textContent = money(est.total);
  };

  form.addEventListener('input', recalc);
  form.addEventListener('change', recalc);

  form.querySelector('[data-act="save"]').addEventListener('click', () => {
    const input = readInput(form);
    const est = purchaseEstimate(input);
    if (!input.customer && !input.vehicle && !input.price) {
      toast('고객명이나 차량 정보를 먼저 적어 주세요.');
      return;
    }
    store.saveQuote({ kind: 'buy', customer: input.customer, vehicle: input.vehicle, total: est.total, payload: input });
    toast('견적을 저장했습니다. 전체 견적 이력에서 다시 열 수 있습니다.');
  });

  form.querySelector('[data-act="print"]').addEventListener('click', () => {
    const input = readInput(form);
    printDoc(buyDoc(input, purchaseEstimate(input)));
  });

  form.querySelector('[data-act="jpg"]').addEventListener('click', () => {
    const input = readInput(form);
    const est = purchaseEstimate(input);
    saveDocAsImage(buyDoc(input, est), `차량구입견적서_${input.customer || input.vehicle || '견적'}_${stamp()}`);
  });
}

/** 저장된 견적(이력)에서 다시 인쇄·이미지 저장할 때 쓰는 문서 */
export function docFor(input) {
  return buyDoc({ ...PURCHASE_DEFAULTS, ...input, include: { ...PURCHASE_DEFAULTS.include, ...(input?.include || {}) } }, purchaseEstimate(input));
}
