// views/records.js — 정비·지출 타임라인 (월별 합계)

import { store, RECORD_TYPES, fmtDate, comma, monthKey, monthLabel, monthlyTotals, recentMonths } from '../store.js';
import { esc } from '../ui.js';
import { pageHead } from '../components.js';

let ui = { type: 'all' };

export function render() {
  const all = store.listRecords({ type: ui.type });
  const totals = monthlyTotals(all);
  const thisMonth = totals[0];
  const months = recentMonths(6);
  const byMonth = new Map(totals.map((t) => [t.month, t.total]));
  const max = Math.max(1, ...months.map((m) => byMonth.get(m) || 0));
  const grand = all.reduce((s, r) => s + (Number(r.cost) || 0), 0);

  const groups = new Map();
  for (const r of all) {
    const k = monthKey(r.date);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }

  return `${pageHead({
    eyebrow: '정비 · 지출',
    title: '🧾 정비·지출 타임라인',
    sub: '오일·타이어·수리·보험료·세금 기록',
    back: '#/home',
  })}
  <div class="page-body">
    <div class="mini-grid card">
      <div class="mini"><span>전체 지출</span><b>${comma(grand)}<em>원</em></b></div>
      <div class="mini"><span>이번 달</span><b>${comma(thisMonth?.total || 0)}<em>원</em></b></div>
      <div class="mini"><span>기록</span><b>${all.length}<em>건</em></b></div>
    </div>

    <div class="card">
      <div class="card-title">최근 6개월</div>
      <div class="bars">
        ${months
          .map((m) => {
            const val = byMonth.get(m) || 0;
            const h = Math.round((val / max) * 88) + (val ? 8 : 2);
            return `<div class="bar-col" title="${monthLabel(m)} ${comma(val)}원">
              <div class="bar ${val ? '' : 'zero'}" style="height:${h}px"></div>
              <div class="bar-label">${Number(m.slice(5, 7))}월</div>
            </div>`;
          })
          .join('')}
      </div>
    </div>

    <div class="chips">
      <button type="button" class="chip-btn ${ui.type === 'all' ? 'active' : ''}" data-type="all">전체</button>
      ${Object.entries(RECORD_TYPES)
        .map(
          ([k, v]) =>
            `<button type="button" class="chip-btn ${ui.type === k ? 'active' : ''}" data-type="${k}">${esc(v.label)}</button>`,
        )
        .join('')}
    </div>

    ${
      all.length
        ? [...groups.entries()]
            .map(([k, list]) => {
              const sum = list.reduce((s, r) => s + (Number(r.cost) || 0), 0);
              return `<section class="month-group">
                <div class="month-head"><b>${esc(monthLabel(k))}</b><span>${comma(sum)}원</span></div>
                <ul class="record-list card">
                  ${list
                    .map((r) => {
                      const v = store.getVehicle(r.vehicleId);
                      return `<li class="record-row">
                        <div class="record-main">
                          <div class="record-title">${esc(r.item)}</div>
                          <div class="record-meta">${esc(fmtDate(r.date))} · <a class="inline-link" href="#/vehicle/${esc(r.vehicleId)}">${esc(v ? v.plate : '차량 없음')}</a> · ${esc(RECORD_TYPES[r.type]?.label || '기타')}</div>
                        </div>
                        <div class="record-cost">${r.cost ? `${comma(r.cost)}원` : '–'}</div>
                      </li>`;
                    })
                    .join('')}
                </ul>
              </section>`;
            })
            .join('')
        : `<div class="card empty-state"><div class="empty-icon">🧾</div><div class="empty-title">기록이 없습니다</div>
            <div class="empty-desc">차량 상세에서 정비·오일 교환을 추가하면 여기에 쌓입니다.</div></div>`
    }
  </div>`;
}

export function mount(root) {
  root.querySelectorAll('[data-type]').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.type = btn.dataset.type;
      document.dispatchEvent(new CustomEvent('app:refresh'));
    }),
  );
}
