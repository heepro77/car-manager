// views/channels.js — 채널 관리: 차량별 홍보 현황 + 채널 마스터 + 매물 글 복사

import { store, fmtDate, comma, latestMileage } from '../store.js';
import {
  CHANNEL_STATUS_ORDER,
  CHANNEL_OWNERS,
  buildCopyText,
  modelLabel,
  ownerInfo,
  prettyUrl,
  shortYearLabel,
  statusInfo,
  yearLabel,
} from '../channels.js';
import { esc, toast, openSheet, closeSheet, field, selectField, textareaField, formData } from '../ui.js';
import { pageHead, badge } from '../components.js';

let ui = { tab: 'vehicle', vehicleId: null };

const ownerOpts = Object.entries(CHANNEL_OWNERS).map(([value, v]) => ({ value, label: v.label }));
const statusOpts = CHANNEL_STATUS_ORDER.map((k) => ({ value: k, label: statusInfo(k).label }));

function manWon(n) {
  const num = Number(n);
  if (!n || Number.isNaN(num)) return '';
  const man = num / 10000;
  const text = Number.isInteger(man) ? man.toLocaleString('ko-KR') : man.toFixed(1);
  return `${text}만 원`;
}

/** 홍보 대상 차량: 판매중을 먼저, 그다음 보유·판매완료 */
function channelVehicles() {
  const list = store.listVehicles({ filter: 'all' });
  return list
    .filter((v) => v.status !== 'trash')
    .slice()
    .sort((a, b) => (a.status === 'on_sale' ? 0 : 1) - (b.status === 'on_sale' ? 0 : 1));
}

function pickVehicle(vehicles, query) {
  const wanted = query?.get?.('vehicle') || ui.vehicleId;
  const found = vehicles.find((v) => v.id === wanted);
  if (found) return found;
  return vehicles.find((v) => v.status === 'on_sale') || vehicles[0] || null;
}

/* ---------- 차량별 현황 ---------- */

function vehicleChips(vehicles, selected) {
  return `<div class="chips">
    ${vehicles
      .map((v) => {
        const year = shortYearLabel(v.year);
        return `<button type="button" class="chip-btn ch-veh ${v.id === selected?.id ? 'active' : ''}" data-vsel="${esc(v.id)}">
          <span class="ch-veh-top">
            <span class="ch-veh-plate">${esc(v.plate)}</span>
            ${year ? `<span class="ch-veh-year">${esc(year)}</span>` : ''}
            ${v.status === 'on_sale' ? '<span class="ch-veh-tag">판매중</span>' : ''}
          </span>
          <span class="ch-veh-sub">${esc(modelLabel(v))}</span>
        </button>`;
      })
      .join('')}
  </div>`;
}

function summaryCard(vehicle, summary) {
  const percent = summary.total ? Math.round((summary.posted / summary.total) * 100) : 0;
  const year = yearLabel(vehicle.year);
  return `<section class="card ch-sum">
    <div class="ch-sum-top">
      <div>
        <div class="card-title">📢 ${esc(vehicle.plate)} 홍보 등록${year ? `<span class="ch-sum-year">${esc(year)}</span>` : ''}</div>
        <div class="ch-sum-model">${esc(modelLabel(vehicle))}${vehicle.sale?.price ? ` · ${esc(manWon(vehicle.sale.price))}` : ''}</div>
      </div>
      <div class="ch-score"><b>${summary.posted}</b><span>/${summary.total}</span><em>완료</em></div>
    </div>
    <div class="ch-bar"><i style="width:${percent}%"></i></div>
    <div class="ch-status-row">
      <span class="chip ok">게시완료 ${summary.posted}</span>
      <span class="chip warn">준비중 ${summary.preparing}</span>
      <span class="chip muted">미등록 ${summary.none}</span>
      <span class="chip">판매종료 ${summary.closed}</span>
    </div>
  </section>`;
}

function editorHtml(row) {
  return `<div class="ch-editor" data-editor="${esc(row.channel.id)}" hidden>
    <div class="grid-2">
      <label class="field">
        <span class="field-label">상태</span>
        <select class="input" data-f="status">
          ${statusOpts.map((o) => `<option value="${o.value}" ${o.value === row.status ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>
      </label>
      <label class="field">
        <span class="field-label">등록일</span>
        <input class="input" type="date" data-f="date" value="${esc(row.date)}">
      </label>
    </div>
    <label class="field">
      <span class="field-label">게시물 URL</span>
      <input class="input" type="text" inputmode="url" data-f="url" value="${esc(row.url)}" placeholder="https://">
    </label>
    <label class="field">
      <span class="field-label">메모</span>
      <input class="input" type="text" data-f="memo" value="${esc(row.memo)}" placeholder="매물번호·계정·진행 상황">
    </label>
    <div class="btn-row">
      <button type="button" class="btn small" data-cancel="${esc(row.channel.id)}">취소</button>
      <button type="button" class="btn small primary" data-save="${esc(row.channel.id)}">저장</button>
    </div>
    <p class="field-hint">${row.url ? '게시물 링크가 등록되어 있습니다' : '게시물 링크 없음'}</p>
  </div>`;
}

function rowHtml(row) {
  const info = statusInfo(row.status);
  const owner = ownerInfo(row.channel.owner);
  const link = row.url
    ? `<a class="ch-link" href="${esc(row.url)}" target="_blank" rel="noopener noreferrer" data-open="${esc(row.channel.id)}">${esc(prettyUrl(row.url))} ↗</a>`
    : '<span class="ch-none">게시물 링크 없음</span>';
  return `<li class="ch-item" data-ch="${esc(row.channel.id)}">
    <div class="ch-item-top">
      <div class="ch-name">${esc(row.channel.name)} ${badge(owner.label, owner.tone)}</div>
      <span class="badge ${info.tone}" data-status-badge="${esc(row.channel.id)}">${esc(info.label)}</span>
    </div>
    <div class="ch-meta">
      ${link}${row.date ? ` <span class="ch-date">${esc(fmtDate(row.date))}</span>` : ''}
    </div>
    ${row.memo ? `<div class="ch-memo">${esc(row.memo)}</div>` : ''}
    <div class="ch-foot">
      <button type="button" class="text-link" data-edit="${esc(row.channel.id)}">수정</button>
      ${row.url ? `<a class="text-link" href="${esc(row.url)}" target="_blank" rel="noopener noreferrer">새 창에서 열기</a>` : ''}
    </div>
    ${editorHtml(row)}
  </li>`;
}

function vehicleView(vehicle) {
  const summary = store.promoSummary(vehicle.id);
  const mil = latestMileage(vehicle, store.state.records);
  return `${summaryCard(vehicle, summary)}

    <div class="ch-info">
      ${mil ? `<span>주행 ${comma(mil.value)}km</span>` : ''}
      ${vehicle.sale?.date ? `<span>${esc(fmtDate(vehicle.sale.date))} 등록</span>` : ''}
      <span>${summary.total}곳 중 ${summary.posted}곳 완료</span>
    </div>

    <div class="btn-row">
      <button type="button" class="btn small" data-copy="cafe">📋 카페·당근 글</button>
      <button type="button" class="btn small" data-copy="sns">📱 SNS 캡션</button>
    </div>
    <p class="hint-text">이 차량 정보와 전시장·연락처로 매물 글을 만들어 바로 복사합니다.</p>

    <section class="card">
      <div class="card-head-row">
        <div class="card-title">채널별 등록 상태</div>
        <span class="ch-hint">수정을 눌러 바로 고칠 수 있어요</span>
      </div>
      <ul class="ch-list">${summary.rows.map(rowHtml).join('')}</ul>
    </section>`;
}

/* ---------- 채널 안내(마스터) ---------- */

function masterRow(item) {
  const owner = ownerInfo(item.channel.owner);
  const c = item.channel;
  return `<li class="ch-master-item">
    <div class="ch-item-top">
      <div class="ch-name">${esc(c.name)} ${badge(owner.label, owner.tone)}</div>
      <span class="chip ${item.posted ? 'ok' : 'muted'}">게시 ${item.posted}/${item.total}</span>
    </div>
    ${c.url ? `<a class="ch-link" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(prettyUrl(c.url))} ↗</a>` : ''}
    ${c.account ? `<div class="ch-meta">계정 ${esc(c.account)}</div>` : ''}
    ${c.rules ? `<div class="ch-memo">${esc(c.rules)}</div>` : ''}
    <div class="ch-foot">
      <button type="button" class="text-link" data-edit-channel="${esc(c.id)}">편집</button>
      ${item.preparing ? `<span class="ch-date">준비중 ${item.preparing}</span>` : ''}
    </div>
  </li>`;
}

function masterView() {
  const channels = store.listChannels();
  const summary = store.channelSummary();
  const { venue, phone } = store.copyDefaults();
  return `<section class="card">
      <div class="card-head-row">
        <div class="card-title">🗂 등록 채널 ${channels.length}곳</div>
        <button type="button" class="btn small primary" data-add-channel>+ 채널 추가</button>
      </div>
      <ul class="ch-master">${summary.map(masterRow).join('')}</ul>
    </section>

    <section class="card">
      <div class="card-head-row">
        <div class="card-title">✍️ 매물 글에 쓰는 값</div>
        <button type="button" class="text-link" data-edit-copy>수정</button>
      </div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">전시장</span><span class="kv-value">${esc(venue)}</span></div>
        <div class="kv-row"><span class="kv-label">연락처</span><span class="kv-value">${esc(phone)}</span></div>
      </div>
      <p class="hint-text">카페·당근 글과 SNS 캡션 끝에 이 값이 들어갑니다. SNS 캡션은 쉼표·느낌표를 빼고 만듭니다.</p>
    </section>`;
}

/* ---------- 화면 ---------- */

export function render(ctx = {}) {
  const vehicles = channelVehicles();
  const selected = pickVehicle(vehicles, ctx.query);
  if (selected) ui.vehicleId = selected.id;

  const head = pageHead({
    eyebrow: 'UC-02-F',
    title: '📢 채널 관리',
    sub: '차량을 올리는 채널 14곳의 등록 현황과 매물 글',
    back: '#/home',
  });

  if (!vehicles.length) {
    return `${head}<div class="page-body">
      <div class="card empty-state">
        <div class="empty-icon">🚚</div>
        <div class="empty-title">홍보할 차량이 없습니다</div>
        <div class="empty-desc">차량 현황에서 차량을 등록하면 채널별 등록 상태를 관리할 수 있습니다.</div>
        <a class="btn" href="#/stock">차량 현황으로</a>
      </div>
    </div>`;
  }

  return `${head}
  <div class="page-body">
    <div class="tab-row">
      <button type="button" class="tab ${ui.tab === 'vehicle' ? 'active' : ''}" data-ctab="vehicle">차량별 현황</button>
      <button type="button" class="tab ${ui.tab === 'master' ? 'active' : ''}" data-ctab="master">채널 안내</button>
    </div>
    ${ui.tab === 'master' ? masterView() : `${vehicleChips(vehicles, selected)}${selected ? vehicleView(selected) : ''}`}
  </div>`;
}

/* ---------- 동작 ---------- */

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* 아래 방식으로 한 번 더 */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

function openCopySheet(vehicle, kind) {
  const { venue, phone } = store.copyDefaults();
  const text = buildCopyText(vehicle, { kind, venue, phone });
  openSheet({
    title: kind === 'sns' ? 'SNS 캡션 (쉼표·느낌표 없음)' : '카페·당근 매물 글',
    body: `<textarea class="input ch-copy-text" id="copy-text" rows="11" readonly>${esc(text)}</textarea>
      <p class="hint-text">${kind === 'sns' ? '틱톡·인스타그램 캡션에 그대로 붙여넣으세요.' : '네이버 카페·당근마켓 본문에 그대로 붙여넣으세요.'}</p>`,
    footer: `<button class="btn ghost" type="button" data-sheet-close>닫기</button>
      <button class="btn primary" type="button" data-copy-now>복사</button>`,
    onMount(sheet) {
      const area = sheet.querySelector('#copy-text');
      const doCopy = async () => {
        const ok = await copyToClipboard(text);
        toast(ok ? '복사했습니다. 붙여넣기 하세요.' : '복사하지 못했습니다. 글을 길게 눌러 직접 복사해 주세요.');
        if (!ok && area) {
          area.focus();
          area.select();
        }
      };
      sheet.querySelector('[data-copy-now]').addEventListener('click', doCopy);
      doCopy();
    },
  });
}

function openChannelSheet({ channel = null, onChange } = {}) {
  const c = channel || {};
  openSheet({
    title: channel ? '채널 편집' : '채널 추가',
    body: `<form id="channel-form" class="form-inline" novalidate>
      ${field({ label: '채널 이름', name: 'name', value: c.name || '', placeholder: '예: 중고나라', required: true })}
      ${field({ label: '사이트 주소', name: 'url', value: c.url || '', placeholder: 'https://...' })}
      ${field({ label: '계정', name: 'account', value: c.account || '', placeholder: '아이디·이메일' })}
      <div class="grid-2">
        ${selectField({ label: '담당', name: 'owner', value: c.owner || 'self', options: ownerOpts })}
        ${field({ label: '순서', name: 'order', value: c.order ?? '', type: 'number', inputmode: 'numeric', hint: '작을수록 위' })}
      </div>
      ${textareaField({ label: '규칙·주의사항', name: 'rules', value: c.rules || '', rows: 4, placeholder: '등업 조건·사진 장수·금지 사항' })}
      ${channel ? '<button type="button" class="btn danger-ghost block" data-del-channel>이 채널 삭제</button>' : ''}
    </form>`,
    footer: `<button class="btn ghost" type="button" data-sheet-close>취소</button>
      <button class="btn primary" type="submit" form="channel-form">저장</button>`,
    onMount(sheet) {
      const form = sheet.querySelector('#channel-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = formData(form);
        if (!fd.name) {
          toast('채널 이름을 적어 주세요.');
          form.querySelector('[name="name"]').focus();
          return;
        }
        store.saveChannel({
          ...(channel || {}),
          id: channel?.id,
          name: fd.name,
          url: fd.url,
          account: fd.account,
          owner: fd.owner,
          order: fd.order === '' ? undefined : Number(fd.order),
          rules: fd.rules,
        });
        closeSheet();
        toast(channel ? '채널 정보를 저장했습니다.' : '채널을 추가했습니다.');
        onChange?.();
      });
      form.querySelector('[data-del-channel]')?.addEventListener('click', () => {
        if (!window.confirm('이 채널과 이 채널에 적어 둔 게시 상태를 함께 지웁니다. 계속할까요?')) return;
        store.deleteChannel(channel.id);
        closeSheet();
        toast('채널을 삭제했습니다.');
        onChange?.();
      });
    },
  });
}

function openCopyDefaultsSheet(onChange) {
  const { venue, phone } = store.copyDefaults();
  openSheet({
    title: '매물 글에 쓰는 값',
    body: `<form id="copy-form" class="form-inline" novalidate>
      ${field({ label: '전시장', name: 'venue', value: venue, placeholder: '서울 신월동 중고차 매매단지' })}
      ${field({ label: '연락처', name: 'phone', value: phone, placeholder: '010-0000-0000', inputmode: 'tel' })}
    </form>`,
    footer: `<button class="btn ghost" type="button" data-sheet-close>취소</button>
      <button class="btn primary" type="submit" form="copy-form">저장</button>`,
    onMount(sheet) {
      sheet.querySelector('#copy-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = formData(sheet.querySelector('#copy-form'));
        store.setSetting('copyVenue', fd.venue);
        store.setSetting('copyPhone', fd.phone);
        closeSheet();
        toast('저장했습니다.');
        onChange?.();
      });
    },
  });
}

export function mount(root, ctx) {
  root.querySelectorAll('[data-ctab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.tab = btn.dataset.ctab;
      ctx.refresh();
    }),
  );

  root.querySelectorAll('[data-vsel]').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.vehicleId = btn.dataset.vsel;
      ui.tab = 'vehicle';
      ctx.refresh();
    }),
  );

  // 다시 그린 뒤에도 고른 차량이 칩 줄 밖으로 밀려나 있지 않도록 그 칩을 가운데로 옮깁니다.
  root.querySelector('.ch-veh.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });

  root.querySelectorAll('[data-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.dataset.edit;
      root.querySelectorAll('[data-editor]').forEach((el) => {
        if (el.dataset.editor !== id) el.hidden = true;
      });
      const editor = root.querySelector(`[data-editor="${id}"]`);
      if (!editor) return;
      editor.hidden = !editor.hidden;
      if (!editor.hidden) editor.querySelector('[data-f="status"]')?.focus();
      if (editor.hidden) return;
      editor.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }),
  );

  root.querySelectorAll('[data-cancel]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const editor = root.querySelector(`[data-editor="${btn.dataset.cancel}"]`);
      if (editor) editor.hidden = true;
    }),
  );

  root.querySelectorAll('[data-save]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const id = btn.dataset.save;
      const editor = root.querySelector(`[data-editor="${id}"]`);
      const vehicleId = ui.vehicleId;
      if (!editor || !vehicleId) return;
      const value = (name) => editor.querySelector(`[data-f="${name}"]`)?.value ?? '';
      const url = value('url').trim();
      if (url && !/^https?:\/\//i.test(url)) {
        toast('게시물 주소는 http:// 또는 https:// 로 시작해야 합니다.');
        editor.querySelector('[data-f="url"]')?.focus();
        return;
      }
      store.savePromo({
        vehicleId,
        channelId: id,
        status: value('status'),
        url,
        date: value('date'),
        memo: value('memo').trim(),
      });
      editor.hidden = true;
      toast('채널 등록 상태를 저장했습니다.');
      ctx.refresh();
    }),
  );

  root.querySelectorAll('[data-copy]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const vehicle = store.getVehicle(ui.vehicleId);
      if (!vehicle) return;
      openCopySheet(vehicle, btn.dataset.copy);
    }),
  );

  root.querySelector('[data-add-channel]')?.addEventListener('click', () =>
    openChannelSheet({ onChange: () => ctx.refresh() }),
  );

  root.querySelectorAll('[data-edit-channel]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const channel = store.getChannel(btn.dataset.editChannel);
      if (!channel) return;
      openChannelSheet({ channel, onChange: () => ctx.refresh() });
    }),
  );

  root.querySelector('[data-edit-copy]')?.addEventListener('click', () =>
    openCopyDefaultsSheet(() => ctx.refresh()),
  );
}
