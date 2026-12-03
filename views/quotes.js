// views/quotes.js — 전체 견적 이력

import { store, fmtDate, fmtDateShort, comma, isoToday } from '../store.js';
import { esc, toast, printDoc, saveDocAsImage, stamp, openSheet, closeSheet } from '../ui.js';
import { pageHead, badge } from '../components.js';
import { docFor as buyDoc } from './buy.js';
import { docFor as taxDoc } from './tax.js';
import { docFor as sellDoc } from './sell.js';

const KIND = {
  buy: { label: '차량구입', tone: 'green', href: '#/buy' },
  tax: { label: '취·등록세', tone: 'blue', href: '#/tax' },
  sell: { label: '차량판매', tone: 'orange', href: '#/sell' },
};

function docOf(q) {
  const payload = q.payload || {};
  if (q.kind === 'sell') return sellDoc(payload);
  if (q.kind === 'tax') return taxDoc(payload);
  return buyDoc(payload);
}

export function render() {
  const list = store.listQuotes();
  return `${pageHead({
    eyebrow: '견적 이력',
    title: '📚 전체 견적 이력',
    sub: `저장된 견적 ${list.length}건`,
    back: '#/home',
    actions: `<a class="btn small" href="#/buy">구입 견적</a><a class="btn small" href="#/sell">판매 견적</a>`,
  })}
  <div class="page-body">
    ${
      list.length
        ? list
            .map((q) => {
              const k = KIND[q.kind] || KIND.buy;
              return `<div class="card quote-card">
                <div class="quote-head">
                  <div class="quote-name">${badge(k.label, k.tone)} <b>${esc(q.customer || q.vehicle || '이름 없음')}</b></div>
                  <div class="quote-date">${esc(fmtDateShort(q.date))}</div>
                </div>
                <div class="quote-vehicle">${esc(q.vehicle || '차량 정보 없음')}</div>
                <div class="quote-total">${comma(q.total)}원</div>
                <div class="deal-actions quote-actions">
                  <a class="btn small" href="${k.href}?q=${esc(q.id)}">열기</a>
                  <button class="btn small" data-print="${esc(q.id)}">🖨 인쇄</button>
                  <button class="btn small" data-jpg="${esc(q.id)}">JPG</button>
                  <button class="btn small danger-ghost" data-del="${esc(q.id)}">삭제</button>
                </div>
              </div>`;
            })
            .join('')
        : `<div class="card empty-state"><div class="empty-icon">📚</div>
            <div class="empty-title">저장된 견적이 없습니다</div>
            <div class="empty-desc">차량구입 견적서·판매 견적서에서 [견적 저장]을 누르면 여기에 쌓입니다.</div>
            <a class="btn primary" href="#/buy">차량구입 견적서 열기</a></div>`
    }
  </div>`;
}

export function mount(root, ctx) {
  root.querySelectorAll('[data-print]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const q = store.getQuote(btn.dataset.print);
      if (q) printDoc(docOf(q));
    }),
  );
  root.querySelectorAll('[data-jpg]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const q = store.getQuote(btn.dataset.jpg);
      if (!q) return;
      const name = q.kind === 'sell' ? '차량판매견적서' : q.kind === 'tax' ? '취등록세계산' : '차량구입견적서';
      saveDocAsImage(docOf(q), `${name}_${q.customer || '견적'}_${stamp()}`);
    }),
  );
  root.querySelectorAll('[data-del]').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (!window.confirm('이 견적을 이력에서 지울까요?')) return;
      store.deleteQuote(btn.dataset.del);
      toast('삭제했습니다.');
      ctx.refresh();
    }),
  );
}
