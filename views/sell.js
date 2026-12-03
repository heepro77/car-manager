// views/sell.js — 차량판매 견적서: 순정차·특장 항목 자유 입력

import { store, isoToday, fmtDate, comma, money } from '../store.js';
import { SELL_DEFAULTS, sellEstimate, num } from '../calc.js';
import { esc, plain, field, formData, toast, printDoc, saveDocAsImage, stamp } from '../ui.js';
import { pageHead } from '../components.js';

let draft = null;

function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

function rowsHtml(kind) {
  const rows = draft[kind] || [];
  if (!rows.length) return `<p class="empty-line">항목이 없습니다. [+ 추가]를 눌러 넣어 주세요.</p>`;
  return rows
    .map(
      (r, i) => `<div class="item-row">
      <label class="item-cell item-cell-name"><span class="item-cell-label">항목</span>
        <input class="input item-name" data-row="${kind}" data-i="${i}" data-f="name" value="${esc(r.name || '')}" placeholder="항목명 (예: 순정 내비게이션)"></label>
      <label class="item-cell"><span class="item-cell-label">수량</span>
        <input class="input item-qty" type="number" inputmode="numeric" data-row="${kind}" data-i="${i}" data-f="qty" value="${num(r.qty) || 1}" placeholder="수량"></label>
      <label class="item-cell"><span class="item-cell-label">단가</span>
        <input class="input item-price" type="text" inputmode="numeric" data-money data-row="${kind}" data-i="${i}" data-f="price" value="${r.price !== undefined && r.price !== null && r.price !== '' ? plain(r.price) : ''}" placeholder="단가"></label>
      <button type="button" class="icon-btn" data-remove="${kind}" data-i="${i}" aria-label="항목 삭제">✕</button>
    </div>`,
    )
    .join('');
}

export function render({ query }) {
  const qid = query?.get ? query.get('q') : '';
  const saved = qid ? store.getQuote(qid) : null;
  draft = clone({ ...SELL_DEFAULTS, date: isoToday(), ...(saved?.payload || {}) });
  const est = sellEstimate(draft);

  return `${pageHead({
    eyebrow: 'UC-02-E',
    title: '📝 차량판매 견적서',
    sub: '순정차·특장 항목 자유 입력 · 인쇄/JPG',
    back: '#/home',
  })}
  <div class="page-body">
  <form id="sell-form" class="form-card" novalidate>
    <div class="card">
      <div class="form-block-title">고객 · 차량</div>
      ${field({ label: '고객명', name: 'customer', value: draft.customer, placeholder: '고객명 입력' })}
      ${field({ label: '차량', name: 'vehicle', value: draft.vehicle, placeholder: '차량번호 / 차종' })}
      <div class="grid-2">
        ${field({ label: '견적일', name: 'date', value: draft.date, type: 'date' })}
        ${field({ label: '유효기간', name: 'validUntil', value: draft.validUntil, type: 'date' })}
      </div>
    </div>

    <div class="card">
      <div class="card-head-row">
        <div class="card-title">순정차 항목</div>
        <button type="button" class="btn small" data-add="stock">+ 추가</button>
      </div>
      <div id="rows-stock" class="item-rows">${rowsHtml('stock')}</div>
      <div class="subtotal"><span>순정차 합계</span><b id="stock-total">${money(est.stockTotal)}</b></div>
    </div>

    <div class="card">
      <div class="card-head-row">
        <div class="card-title">특장 항목</div>
        <button type="button" class="btn small" data-add="custom">+ 추가</button>
      </div>
      <div id="rows-custom" class="item-rows">${rowsHtml('custom')}</div>
      <div class="subtotal"><span>특장 합계</span><b id="custom-total">${money(est.customTotal)}</b></div>
    </div>

    <div class="card">
      ${field({ label: '기타 (말소·이전비 등)', name: 'etc', value: draft.etc ? plain(draft.etc) : '', money: true })}
      <label class="field">
        <span class="field-label">메모</span>
        <textarea class="input" name="memo" rows="2" placeholder="색상·주행거리·특이사항">${esc(draft.memo || '')}</textarea>
      </label>
    </div>

    <div class="total-bar"><span>판매가 합계</span><b id="sell-total">${money(est.total)}</b></div>

    <div class="btn-row">
      <button type="button" class="btn" data-act="save">견적 저장</button>
      <button type="button" class="btn" data-act="print">인쇄</button>
      <button type="button" class="btn primary" data-act="jpg">JPG 저장</button>
    </div>
    ${saved ? `<p class="inline-note">‘${esc(saved.customer || saved.vehicle || '저장된 견적')}’ 견적을 불러왔습니다. 수정하면 새 견적으로 저장됩니다.</p>` : ''}
  </form>
  </div>`;
}

function readBase(form) {
  const fd = formData(form);
  return {
    customer: fd.customer || '',
    vehicle: fd.vehicle || '',
    date: fd.date,
    validUntil: fd.validUntil || '',
    etc: num(fd.etc),
    memo: fd.memo || '',
  };
}

function currentDoc() {
  return docFor(draft);
}

export function docFor(input) {
  const est = sellEstimate(input);
  const blocks = [];
  const tableOf = (rows) =>
    rows.map((r) => [r.name || '–', String(r.qty), money(r.price), money(r.amount)]);

  if (est.stock.length) {
    blocks.push({ type: 'section', title: '순정차 항목' });
    blocks.push({ type: 'table', head: ['항목', '수량', '단가', '금액'], rows: tableOf(est.stock) });
    blocks.push({ type: 'kv', rows: [{ label: '순정차 합계', value: money(est.stockTotal) }] });
  }
  if (est.custom.length) {
    blocks.push({ type: 'section', title: '특장 항목' });
    blocks.push({ type: 'table', head: ['항목', '수량', '단가', '금액'], rows: tableOf(est.custom) });
    blocks.push({ type: 'kv', rows: [{ label: '특장 합계', value: money(est.customTotal) }] });
  }
  if (num(est.etc)) blocks.push({ type: 'kv', rows: [{ label: '기타 (말소·이전비 등)', value: money(est.etc) }] });
  blocks.push({ type: 'total', label: '판매가 합계', value: money(est.total) });
  if (est.memo) blocks.push({ type: 'note', lines: [est.memo] });

  return {
    title: '차량판매 견적서',
    subtitle: '순정차 · 특장 항목 포함',
    dateText: `견적일 ${fmtDate(est.date || isoToday())}${est.validUntil ? ` · 유효기간 ${fmtDate(est.validUntil)}` : ''}`,
    meta: [
      { label: '고객명', value: est.customer || '–' },
      { label: '차량', value: est.vehicle || '–' },
    ],
    blocks,
    footer: '차량 관리 · 차량판매 견적서',
  };
}

export function mount(root) {
  const form = root.querySelector('#sell-form');
  if (!form) return;

  const recalc = () => {
    const est = sellEstimate(draft);
    root.querySelector('#stock-total').textContent = money(est.stockTotal);
    root.querySelector('#custom-total').textContent = money(est.customTotal);
    root.querySelector('#sell-total').textContent = money(est.total);
  };

  const paint = (kind) => {
    root.querySelector(`#rows-${kind}`).innerHTML = rowsHtml(kind);
  };

  root.querySelectorAll('[data-add]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const kind = btn.dataset.add;
      draft[kind] = draft[kind] || [];
      draft[kind].push({ name: '', qty: 1, price: '' });
      paint(kind);
      recalc();
    }),
  );

  form.addEventListener('click', (e) => {
    const del = e.target.closest('[data-remove]');
    if (!del) return;
    const kind = del.dataset.remove;
    draft[kind].splice(Number(del.dataset.i), 1);
    paint(kind);
    recalc();
  });

  form.addEventListener('input', (e) => {
    const el = e.target.closest('[data-row]');
    if (el) {
      const { row, f, i } = { row: el.dataset.row, f: el.dataset.f, i: Number(el.dataset.i) };
      draft[row][i][f] = f === 'name' ? el.value : el.value;
      if (f === 'qty' || f === 'price') recalc();
      return;
    }
    if (e.target.closest('[name="etc"]') || e.target.closest('[name="memo"]')) {
      Object.assign(draft, readBase(form));
      recalc();
    }
  });

  form.addEventListener('change', () => {
    Object.assign(draft, readBase(form));
    recalc();
  });

  const withBase = () => {
    Object.assign(draft, readBase(form));
    return clone(draft);
  };

  form.querySelector('[data-act="save"]').addEventListener('click', () => {
    const input = withBase();
    const est = sellEstimate(input);
    if (!input.customer && !input.vehicle && !est.total) {
      toast('고객명이나 차량 정보를 먼저 적어 주세요.');
      return;
    }
    store.saveQuote({ kind: 'sell', customer: input.customer, vehicle: input.vehicle, total: est.total, payload: input });
    toast('견적을 저장했습니다.');
  });

  form.querySelector('[data-act="print"]').addEventListener('click', () => printDoc(docFor(withBase())));
  form.querySelector('[data-act="jpg"]').addEventListener('click', () => {
    const input = withBase();
    saveDocAsImage(docFor(input), `차량판매견적서_${input.customer || input.vehicle || '견적'}_${stamp()}`);
  });
}
