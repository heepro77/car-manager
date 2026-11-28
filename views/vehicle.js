// views/vehicle.js — 차량 상세: 보험·검사·매입/판매·정비 이력 관리

import {
  store,
  CATEGORIES,
  STATUS_LABEL,
  RECORD_TYPES,
  fmtDate,
  daysUntil,
  dday,
  comma,
  money,
  latestMileage,
  vehicleProfit,
} from '../store.js';
import { esc } from '../ui.js';
import { pageHead, statCard, badge } from '../components.js';
import { openVehicleSheet, openRecordSheet, openStatusSheet } from './forms.js';

const statusTone = { owned: 'blue', on_sale: 'green', sold: 'gray', trash: 'red' };

export function render({ params }) {
  const v = store.getVehicle(params.id);
  if (!v) {
    return `<div class="page-body"><div class="card empty-state"><div class="empty-title">차량을 찾을 수 없습니다.</div>
      <a class="btn" href="#/stock">차량 현황으로</a></div></div>`;
  }
  const records = store.listRecords({ vehicleId: v.id });
  const recordCost = records.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  const profit = vehicleProfit(v, store.state.records);
  const mil = latestMileage(v, store.state.records);

  const insD = v.insurance?.expiry ? daysUntil(v.insurance.expiry) : null;
  const inspD = v.inspection?.validTo ? daysUntil(v.inspection.validTo) : null;
  const insChip = dday(insD);
  const inspChip = dday(inspD);

  return `${pageHead({
    eyebrow: `${CATEGORIES[v.category]?.label || ''}${v.year ? ` · ${v.year}년식` : ''}`,
    title: `${esc(v.plate)} ${badge(STATUS_LABEL[v.status], statusTone[v.status] || 'gray')}`,
    sub: v.model || '차명 미등록',
    back: '#/stock',
    actions: `<button class="btn small" data-act="status">상태 변경</button>
      <button class="btn small primary" data-act="edit">정보 수정</button>`,
  })}
  <div class="page-body">
    <div class="stat-grid">
      ${statCard({ label: '보험 만기', value: insChip.text, sub: v.insurance?.expiry ? `${fmtDate(v.insurance.expiry)} · ${v.insurance.company || ''}` : '미등록', tone: insChip.tone === 'danger' ? 'warn' : '' })}
      ${statCard({ label: '검사 마감', value: inspChip.text, sub: v.inspection?.validTo ? fmtDate(v.inspection.validTo) : '미등록', tone: inspChip.tone === 'danger' ? 'warn' : '' })}
      ${statCard({ label: '최근 주행거리', value: mil ? `${comma(mil.value)}km` : '–', sub: mil?.date ? fmtDate(mil.date) : '기록 없음' })}
      ${statCard({
        label: profit.profit !== null ? '판매 손익' : '정비 지출 합계',
        value: profit.profit !== null ? `${comma(profit.profit)}원` : `${comma(recordCost)}원`,
        sub:
          profit.profit !== null
            ? `판매 ${comma(profit.sell)} − 매입 ${comma(profit.buy)} − 비용 ${comma(profit.cost)}`
            : `${records.length}건`,
        tone: profit.profit !== null && profit.profit < 0 ? 'warn' : '',
      })}
    </div>

    <section class="card">
      <div class="card-head-row"><div class="card-title">🛡 보험</div>
        <button class="text-link" data-act="edit">수정</button></div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">보험사</span><span class="kv-value">${esc(v.insurance?.company || '–')}</span></div>
        <div class="kv-row"><span class="kv-label">상품</span><span class="kv-value">${esc(v.insurance?.product || '–')}</span></div>
        <div class="kv-row"><span class="kv-label">기간</span><span class="kv-value">${v.insurance?.start || v.insurance?.expiry ? `${esc(fmtDate(v.insurance.start))} ~ ${esc(fmtDate(v.insurance.expiry))}` : '–'}</span></div>
        ${v.insurance?.memo ? `<div class="kv-row"><span class="kv-label">메모</span><span class="kv-value wrap">${esc(v.insurance.memo)}</span></div>` : ''}
      </div>
    </section>

    <section class="card">
      <div class="card-head-row"><div class="card-title">✅ 자동차검사</div>
        <button class="text-link" data-act="edit">수정</button></div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">검사가능기간</span><span class="kv-value">${v.inspection?.validFrom || v.inspection?.validTo ? `${esc(fmtDate(v.inspection.validFrom))} ~ ${esc(fmtDate(v.inspection.validTo))}` : '–'}</span></div>
        <div class="kv-row"><span class="kv-label">유효기간 만료일</span><span class="kv-value">${esc(fmtDate(v.inspection?.expires) || '–')}</span></div>
        ${v.inspection?.memo ? `<div class="kv-row"><span class="kv-label">메모</span><span class="kv-value wrap">${esc(v.inspection.memo)}</span></div>` : ''}
      </div>
    </section>

    <section class="card">
      <div class="card-head-row"><div class="card-title">💰 매입 · 판매</div>
        <button class="text-link" data-act="edit">수정</button></div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">매입</span><span class="kv-value">${fmtDate(v.purchase?.date) || '–'} ${v.purchase?.price ? `· ${money(v.purchase.price)}` : ''}</span></div>
        <div class="kv-row"><span class="kv-label">판매</span><span class="kv-value">${fmtDate(v.sale?.date) || '–'} ${v.sale?.price ? `· ${money(v.sale.price)}` : ''}</span></div>
        ${v.sale?.buyer ? `<div class="kv-row"><span class="kv-label">구매자</span><span class="kv-value">${esc(v.sale.buyer)}</span></div>` : ''}
        ${v.sale?.memo ? `<div class="kv-row"><span class="kv-label">메모</span><span class="kv-value wrap">${esc(v.sale.memo)}</span></div>` : ''}
      </div>
    </section>

    <section class="card">
      <div class="card-head-row">
        <div class="card-title">🔧 정비 · 지출 <span class="muted small">${comma(recordCost)}원</span></div>
        <button class="btn small primary" data-act="add-record">+ 추가</button>
      </div>
      ${
        records.length
          ? `<ul class="record-list">${records
              .map(
                (r) => `<li class="record-row">
                <div class="record-main">
                  <div class="record-title">${esc(r.item)} <span class="tag">${esc(RECORD_TYPES[r.type]?.label || '기타')}</span></div>
                  <div class="record-meta">${esc(fmtDate(r.date))}${r.mileage ? ` · ${comma(r.mileage)}km` : ''}${r.shop ? ` · ${esc(r.shop)}` : ''}</div>
                  ${r.memo ? `<div class="record-memo">${esc(r.memo)}</div>` : ''}
                </div>
                <div class="record-side">
                  <div class="record-cost">${r.cost !== null && r.cost !== undefined ? `${comma(r.cost)}원` : '–'}</div>
                  <button class="icon-link" data-edit-record="${r.id}">수정</button>
                </div>
              </li>`,
              )
              .join('')}</ul>`
          : `<p class="empty-line">아직 기록이 없습니다. 엔진오일·타이어·수리비를 추가해 두면 지출과 손익이 자동으로 계산됩니다.</p>`
      }
    </section>

    ${
      v.memo
        ? `<section class="card"><div class="card-title">📝 메모</div><p class="card-text">${esc(v.memo)}</p></section>`
        : ''
    }

    <div class="btn-row">
      <button class="btn" data-act="status">상태 변경</button>
      <button class="btn primary" data-act="edit">정보 수정</button>
    </div>
    ${v.status === 'trash' ? `<button class="btn danger-ghost block" data-act="hard-delete">영구 삭제</button>` : ''}
  </div>`;
}

export function mount(root, ctx) {
  const id = ctx.params.id;
  const v = store.getVehicle(id);
  if (!v) return;

  const refresh = () => ctx.refresh();

  root.querySelectorAll('[data-act="edit"]').forEach((btn) =>
    btn.addEventListener('click', () => openVehicleSheet({ vehicle: v, onSaved: refresh })),
  );
  root.querySelectorAll('[data-act="add-record"]').forEach((btn) =>
    btn.addEventListener('click', () => openRecordSheet({ vehicleId: id, onSaved: refresh })),
  );
  root.querySelectorAll('[data-act="status"]').forEach((btn) =>
    btn.addEventListener('click', () =>
      openStatusSheet({
        vehicle: v,
        onDone: (res) => {
          if (res?.deleted) ctx.go('#/stock');
          else refresh();
        },
      }),
    ),
  );
  root.querySelector('[data-act="hard-delete"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!window.confirm('차량과 정비 기록을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?')) return;
    store.deleteVehicle(id);
    ctx.go('#/stock');
  });

  root.querySelectorAll('[data-edit-record]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const rec = store.state.records.find((r) => r.id === btn.dataset.editRecord);
      if (rec) openRecordSheet({ vehicleId: id, record: rec, onSaved: refresh });
    }),
  );
}
