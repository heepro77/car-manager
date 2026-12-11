// views/deals.js — 수익 관리: 매입·위탁·알선 거래 정산

import { store, isoToday, fmtDate, fmtDateShort, comma, money } from '../store.js';
import { dealFigures, dealSummary, DEAL_KINDS, DEAL_DEFAULTS, num } from '../calc.js';
import {
  esc,
  plain,
  openSheet,
  closeSheet,
  field,
  selectField,
  textareaField,
  formData,
  toast,
  printDoc,
  saveDocAsImage,
  stamp,
} from '../ui.js';
import { pageHead, statCard, badge } from '../components.js';
import { canEdit } from '../mode.js';

let ui = { tab: 'active' };

const kindOpts = Object.entries(DEAL_KINDS).map(([value, v]) => ({ value, label: v.label }));

function summaryHtml(sum) {
  return `<div class="stat-grid two">
    ${statCard({ label: '거래 건수', value: `${sum.count}<em>건</em>` })}
    ${statCard({ label: '하바 합계', value: `${comma(sum.hava)}<em>원</em>` })}
    ${statCard({ label: '알선+할부+매도', value: `${comma(sum.extra)}<em>원</em>` })}
    ${statCard({ label: '비용 합계', value: `${comma(sum.cost)}<em>원</em>`, tone: 'warn' })}
    <div class="stat-card wide">
      <div class="stat-label">총 이익</div>
      <div class="stat-value profit">${comma(sum.profit)}<em>원</em></div>
    </div>
  </div>`;
}

function dealCard(d) {
  const f = dealFigures(d);
  const kind = DEAL_KINDS[d.kind] || DEAL_KINDS.buy;
  return `<div class="deal-card">
    <div class="deal-head">
      <div class="deal-name"><b>${esc(d.customer || '고객명 없음')}</b> ${badge(kind.label, kind.tone)}</div>
      <div class="deal-date">${esc(fmtDateShort(d.date))}</div>
    </div>
    <div class="deal-vehicle">${esc(d.plate || '차량번호 –')} · ${esc(d.model || '차명 –')}</div>
    <div class="deal-grid">
      <div><span>매입</span><b>${comma(num(d.buy))}</b></div>
      <div><span>판매</span><b>${comma(num(d.sell))}</b></div>
      <div><span>하바</span><b class="pos">${comma(f.hava)}</b></div>
      <div><span>알선</span><b>${comma(num(d.agency))}</b></div>
      <div><span>할부</span><b>${comma(num(d.installment))}</b></div>
      <div><span>매도비</span><b>${comma(num(d.saleFee))}</b></div>
      <div><span>비용</span><b class="neg">${comma(num(d.cost))}</b></div>
      <div class="deal-profit"><span>이익</span><b class="${f.profit < 0 ? 'neg' : 'pos'}">${comma(f.profit)}</b></div>
    </div>
    ${d.memo ? `<div class="deal-memo">${esc(d.memo)}</div>` : ''}
    <div class="deal-actions">
      ${
        d.deleted
          ? `<button class="btn small" data-restore="${esc(d.id)}">복원</button>
             <button class="btn small danger-ghost" data-purge="${esc(d.id)}">영구 삭제</button>`
          : `<button class="btn small" data-print="${esc(d.id)}">🖨 인쇄</button>
             <button class="btn small" data-edit="${esc(d.id)}">수정</button>
             <button class="btn small danger-ghost" data-del="${esc(d.id)}">삭제</button>`
      }
    </div>
  </div>`;
}

export function render() {
  const list = store.listDeals({ tab: ui.tab });
  const sum = dealSummary(list);

  return `${pageHead({
    eyebrow: 'UC-02-C',
    title: '💵 수익 관리',
    sub: '매입·위탁·알선 거래별 정산',
    back: '#/home',
  })}
  <div class="page-body">
    ${summaryHtml(sum)}
    <div class="tab-row">
      <button class="tab ${ui.tab === 'active' ? 'active' : ''}" data-tab="active">📋 활성 (${store.listDeals({ tab: 'active' }).length})</button>
      <button class="tab ${ui.tab === 'trash' ? 'active' : ''}" data-tab="trash">🗑 휴지통 (${store.listDeals({ tab: 'trash' }).length})</button>
      <button class="tab" data-refresh>새로고침</button>
    </div>
    <div class="toolbar">
      <button class="btn primary" data-act="add">+ 신규 등록</button>
    </div>
    ${
      list.length
        ? list.map(dealCard).join('')
        : `<div class="card empty-state"><div class="empty-icon">💵</div>
            <div class="empty-title">${ui.tab === 'trash' ? '휴지통이 비었습니다' : '등록된 거래가 없습니다'}</div>
            <div class="empty-desc">${canEdit() ? '[+ 신규 등록]으로 매입·알선·위탁 거래를 적으면 하바와 이익이 자동 계산됩니다.' : '아직 등록된 거래가 없습니다.'}</div></div>`
    }
  </div>`;
}

function readDealForm(form) {
  const fd = formData(form);
  return {
    customer: fd.customer || '',
    date: fd.date,
    kind: fd.kind,
    plate: fd.plate || '',
    model: fd.model || '',
    buy: num(fd.buy),
    sell: num(fd.sell),
    agency: num(fd.agency),
    installment: num(fd.installment),
    saleFee: num(fd.saleFee),
    cost: num(fd.cost),
    memo: fd.memo || '',
  };
}

function openDealSheet({ deal = null, onSaved } = {}) {
  const d = { ...DEAL_DEFAULTS, date: isoToday(), ...(deal || {}) };
  const body = `<form id="deal-form" class="form-inline" novalidate>
    <div class="form-block">
      <div class="form-block-title">거래 정보</div>
      ${field({ label: '고객명', name: 'customer', value: d.customer, required: true })}
      <div class="grid-2">
        ${field({ label: '날짜', name: 'date', value: d.date, type: 'date', required: true })}
        ${selectField({ label: '구분', name: 'kind', value: d.kind, options: kindOpts })}
      </div>
      ${field({ label: '차량번호', name: 'plate', value: d.plate })}
      ${field({ label: '차명', name: 'model', value: d.model })}
    </div>
    <div class="form-block">
      <div class="form-block-title">금액</div>
      <div class="grid-2">
        ${field({ label: '매입', name: 'buy', value: d.buy ? plain(d.buy) : '', money: true })}
        ${field({ label: '판매', name: 'sell', value: d.sell ? plain(d.sell) : '', money: true })}
        ${field({ label: '알선수수료', name: 'agency', value: d.agency ? plain(d.agency) : '', money: true })}
        ${field({ label: '할부수수료', name: 'installment', value: d.installment ? plain(d.installment) : '', money: true })}
        ${field({ label: '매도비', name: 'saleFee', value: d.saleFee ? plain(d.saleFee) : '', money: true })}
        ${field({ label: '비용', name: 'cost', value: d.cost ? plain(d.cost) : '', money: true })}
      </div>
      <div class="live-sum">
        <span>하바 <b id="live-hava">0원</b></span>
        <span>이익 <b id="live-profit" class="pos">0원</b></span>
      </div>
      ${textareaField({ label: '메모', name: 'memo', value: d.memo, rows: 2 })}
    </div>
  </form>`;

  openSheet({
    title: deal ? '거래 수정' : '거래 신규 등록',
    body,
    footer: `<button class="btn ghost" type="button" data-sheet-close>취소</button>
      <button class="btn primary" type="submit" form="deal-form">저장</button>`,
    onMount(sheet) {
      const form = sheet.querySelector('#deal-form');
      const recalc = () => {
        const f = dealFigures(readDealForm(form));
        sheet.querySelector('#live-hava').textContent = money(f.hava);
        const p = sheet.querySelector('#live-profit');
        p.textContent = money(f.profit);
        p.className = f.profit < 0 ? 'neg' : 'pos';
      };
      form.addEventListener('input', recalc);
      recalc();

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = readDealForm(form);
        if (!data.customer) {
          toast('고객명을 적어 주세요.');
          return;
        }
        store.saveDeal({ ...data, id: deal?.id, deleted: deal?.deleted || false });
        closeSheet();
        toast(deal ? '거래를 수정했습니다.' : '거래를 등록했습니다.');
        onSaved?.();
      });
    },
  });
}

export function dealDoc(d) {
  const f = dealFigures(d);
  return {
    title: '거래 정산서',
    subtitle: DEAL_KINDS[d.kind]?.label || '매입',
    dateText: `거래일 ${fmtDate(d.date)}`,
    meta: [
      { label: '고객명', value: d.customer || '–' },
      { label: '차량', value: `${d.plate || '–'} ${d.model || ''}`.trim() },
    ],
    blocks: [
      { type: 'section', title: '정산 내역' },
      {
        type: 'kv',
        rows: [
          { label: '매입가', value: money(num(d.buy)) },
          { label: '판매가', value: money(num(d.sell)) },
          { label: '하바 (판매−매입)', value: money(f.hava), strong: true },
          { label: '알선수수료', value: money(num(d.agency)) },
          { label: '할부수수료', value: money(num(d.installment)) },
          { label: '매도비', value: money(num(d.saleFee)) },
          { label: '비용', value: money(num(d.cost)) },
        ],
      },
      { type: 'total', label: '이익', value: money(f.profit) },
      ...(d.memo ? [{ type: 'note', lines: [d.memo] }] : []),
    ],
    footer: '차량 관리 · 거래 정산서',
  };
}

export function mount(root, ctx) {
  root.querySelectorAll('[data-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.tab = btn.dataset.tab;
      ctx.refresh();
    }),
  );
  root.querySelector('[data-refresh]')?.addEventListener('click', () => {
    ctx.refresh();
    toast('새로 불러왔습니다.');
  });
  root.querySelector('[data-act="add"]')?.addEventListener('click', () =>
    openDealSheet({ onSaved: () => ctx.refresh() }),
  );

  root.querySelectorAll('[data-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const d = store.getDeal(btn.dataset.edit);
      if (d) openDealSheet({ deal: d, onSaved: () => ctx.refresh() });
    }),
  );
  root.querySelectorAll('[data-del]').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (!window.confirm('이 거래를 휴지통으로 옮길까요? (휴지통에서 복원할 수 있습니다)')) return;
      store.setDealDeleted(btn.dataset.del, true);
      ctx.refresh();
      toast('휴지통으로 옮겼습니다.');
    }),
  );
  root.querySelectorAll('[data-restore]').forEach((btn) =>
    btn.addEventListener('click', () => {
      store.setDealDeleted(btn.dataset.restore, false);
      ctx.refresh();
      toast('복원했습니다.');
    }),
  );
  root.querySelectorAll('[data-purge]').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (!window.confirm('완전히 지웁니다. 되돌릴 수 없습니다. 계속할까요?')) return;
      store.purgeDeal(btn.dataset.purge);
      ctx.refresh();
      toast('삭제했습니다.');
    }),
  );
  root.querySelectorAll('[data-print]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const d = store.getDeal(btn.dataset.print);
      if (!d) return;
      openSheet({
        title: '정산서 내보내기',
        body: `<div class="mini-actions">
          <button class="btn primary block" data-out="print">인쇄 (A4)</button>
          <button class="btn block" data-out="jpg">JPG 저장</button>
        </div>`,
        onMount(sheet) {
          sheet.querySelector('[data-out="print"]').addEventListener('click', () => {
            closeSheet();
            setTimeout(() => printDoc(dealDoc(d)), 100);
          });
          sheet.querySelector('[data-out="jpg"]').addEventListener('click', () => {
            closeSheet();
            saveDocAsImage(dealDoc(d), `거래정산서_${d.customer || '고객'}_${stamp()}`);
          });
        },
      });
    }),
  );
}
