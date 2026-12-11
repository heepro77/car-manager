// views/settings.js — 백업·복원, 동기화 상태, 설치 안내

import { store, exportPayload, parseImport, isoToday, comma, fmtDate } from '../store.js';
import { syncNow, syncStatus, onSyncStatus, SB_URL } from '../sync.js';
import { esc, toast, downloadText, downloadCSV, stamp, openSheet, closeSheet } from '../ui.js';
import { toCSV } from '../calc.js';
import { canEdit } from '../mode.js';
import { pageHead } from '../components.js';
import { exportCSV } from './stock.js';

export const APP_VERSION = '1.1.0';

/** 보기 전용 공유 링크 — 지금 열린 주소에서 ?view=1 을 붙입니다. */
export function viewOnlyLink() {
  const base = `${location.origin}${location.pathname}`.replace(/index\.html?$/i, '');
  return `${base.endsWith('/') ? base : `${base}/`}?view=1`;
}

function syncLabel(s) {
  if (s.state === 'ok') return { text: '동기화됨', tone: 'ok' };
  if (s.state === 'syncing') return { text: '동기화 중…', tone: 'warn' };
  if (s.state === 'offline') return { text: '오프라인 (로컬 저장 중)', tone: 'warn' };
  if (s.state === 'error') return { text: '동기화 오류', tone: 'danger' };
  return { text: '대기 중', tone: 'gray' };
}

export function render() {
  const s = syncStatus();
  const label = syncLabel(s);
  const edit = canEdit();
  const counts = {
    vehicles: store.state.vehicles.length,
    records: store.state.records.length,
    deals: store.state.deals.length,
    quotes: store.state.quotes.length,
    channels: store.state.channels.length,
    promotions: store.state.promotions.length,
  };

  return `${pageHead({
    eyebrow: '설정',
    title: edit ? '⚙️ 설정 · 백업' : '⚙️ 설정',
    sub: edit
      ? '데이터는 이 기기에 저장되고 Supabase와 자동으로 맞춰집니다.'
      : '보기 전용 링크입니다. 차량·거래·견적은 조회만 되고 저장되지 않습니다.',
    back: '#/home',
  })}
  <div class="page-body">
    ${
      edit
        ? ''
        : `<section class="card">
      <div class="card-title">👀 보기 전용</div>
      <p class="card-text">대표님이 보내 준 조회용 링크로 열었습니다. 차량·거래·견적을 보고, 검색·필터·인쇄·JPG 저장까지 할 수 있고, 추가·수정·삭제·저장은 되지 않습니다.</p>
    </section>`
    }
    <section class="card">
      <div class="card-head-row">
        <div class="card-title">☁️ 동기화</div>
        <span class="badge ${label.tone}">${esc(label.text)}</span>
      </div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">서버</span><span class="kv-value">Supabase · cm_ 테이블</span></div>
        <div class="kv-row"><span class="kv-label">마지막 동기화</span><span class="kv-value">${s.lastSync ? esc(new Date(s.lastSync).toLocaleString('ko-KR')) : '–'}</span></div>
        ${s.error ? `<div class="kv-row"><span class="kv-label">오류</span><span class="kv-value wrap">${esc(s.error)}</span></div>` : ''}
      </div>
      <button class="btn block" data-act="sync">지금 동기화</button>
      <p class="hint-text">${edit ? '인터넷이 끊겨도 앱은 그대로 쓸 수 있습니다. 다시 연결되면 밀린 내용이 자동으로 올라갑니다.' : '대표님 앱의 최신 내용을 서버에서 다시 받아 옵니다(올리지는 않습니다).'}</p>
    </section>

    <section class="card">
      <div class="card-title">${edit ? '💾 백업 · 복원' : '📊 데이터 현황'}</div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">차량</span><span class="kv-value">${counts.vehicles}대</span></div>
        <div class="kv-row"><span class="kv-label">정비 기록</span><span class="kv-value">${counts.records}건</span></div>
        <div class="kv-row"><span class="kv-label">거래</span><span class="kv-value">${counts.deals}건</span></div>
        <div class="kv-row"><span class="kv-label">견적</span><span class="kv-value">${counts.quotes}건</span></div>
        ${edit ? `<div class="kv-row"><span class="kv-label">홍보 채널</span><span class="kv-value">${counts.channels}곳</span></div>
        <div class="kv-row"><span class="kv-label">게시 상태</span><span class="kv-value">${counts.promotions}건</span></div>` : ''}
      </div>
      ${
        edit
          ? `<div class="btn-row">
        <button class="btn" data-act="backup">JSON 백업 저장</button>
        <button class="btn" data-act="restore">JSON 복원</button>
      </div>`
          : ''
      }
      <div class="btn-row">
        <button class="btn block" data-act="csv">차량현황 엑셀(CSV) 내보내기</button>
      </div>
      <input type="file" id="restore-file" accept="application/json,.json" hidden>
    </section>

    ${
      edit
        ? `<section class="card">
      <div class="card-title">🔗 보기 전용 공유 링크</div>
      <p class="card-text">친구에게 이 링크를 보내면 차량·거래·견적을 조회만 할 수 있습니다. 추가·수정·삭제·저장은 되지 않습니다.</p>
      <div class="kv-list"><div class="kv-row"><span class="kv-label">주소</span><span class="kv-value wrap" id="view-link">${esc(viewOnlyLink())}</span></div></div>
      <button class="btn block" data-act="copy-view-link">링크 복사</button>
    </section>`
        : ''
    }

    <section class="card">
      <div class="card-title">📱 홈 화면에 설치</div>
      <ul class="note-list">
        <li><b>Android (Chrome)</b> — 오른쪽 위 ⋮ 메뉴 → ‘앱 설치’ 또는 ‘홈 화면에 추가’</li>
        <li><b>iPhone (Safari)</b> — 아래 공유 버튼 → ‘홈 화면에 추가’</li>
        <li>설치하면 주소창 없이 전체 화면으로 열리고, 인터넷이 없어도 실행됩니다.</li>
      </ul>
    </section>

    <section class="card">
      <div class="card-title">ℹ️ 앱 정보</div>
      <div class="kv-list">
        <div class="kv-row"><span class="kv-label">버전</span><span class="kv-value">${APP_VERSION}</span></div>
        <div class="kv-row"><span class="kv-label">보기 방식</span><span class="kv-value">${edit ? '편집 가능' : '보기 전용(조회)'}</span></div>
        <div class="kv-row"><span class="kv-label">저장 위치</span><span class="kv-value">이 기기(localStorage) + Supabase</span></div>
        <div class="kv-row"><span class="kv-label">만든 날</span><span class="kv-value">2026.11.29</span></div>
      </div>
      ${
        edit
          ? `<button class="btn danger-ghost block" data-act="reset">초기 데이터로 되돌리기</button>
      <p class="hint-text">초기 데이터로 되돌리면 이 기기의 차량·거래·견적이 시드 상태로 바뀝니다. 먼저 JSON 백업을 받아 두세요.</p>`
          : ''
      }
    </section>
  </div>`;
}

export function mount(root, ctx) {
  root.querySelector('[data-act="sync"]')?.addEventListener('click', async () => {
    const res = await syncNow();
    toast(res.ok ? '서버와 동기화했습니다.' : `동기화하지 못했습니다 (${res.error}). 로컬 저장은 그대로입니다.`);
    ctx.refresh();
  });

  root.querySelector('[data-act="backup"]')?.addEventListener('click', () => {
    downloadText(`차량관리-백업-${stamp()}.json`, store.exportJSON());
    toast('JSON 백업 파일을 저장했습니다.');
  });

  const file = root.querySelector('#restore-file');
  root.querySelector('[data-act="restore"]')?.addEventListener('click', () => file.click());
  file?.addEventListener('change', () => {
    const f = file.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseImport(String(reader.result || ''));
      if (!res.ok) {
        toast(res.error);
        return;
      }
      const ok = window.confirm(
        `백업 파일의 차량 ${res.state.vehicles.length}대, 기록 ${res.state.records.length}건으로 바꿉니다.\n지금 이 기기의 내용은 덮어써집니다. 계속할까요?`,
      );
      if (!ok) return;
      store.importState(res.state, 'replace');
      toast('복원했습니다.');
      ctx.refresh();
    };
    reader.readAsText(f);
  });

  root.querySelector('[data-act="csv"]')?.addEventListener('click', exportCSV);

  root.querySelector('[data-act="copy-view-link"]')?.addEventListener('click', async () => {
    const link = viewOnlyLink();
    let ok = false;
    try {
      await navigator.clipboard.writeText(link);
      ok = true;
    } catch (e) {
      const area = document.createElement('textarea');
      area.value = link;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand('copy');
      area.remove();
    }
    toast(ok ? '보기 전용 링크를 복사했습니다.' : '복사하지 못했습니다. 주소를 길게 눌러 직접 복사해 주세요.');
  });

  root.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
    if (!window.confirm('초기 데이터로 되돌립니다. 이 기기의 차량·거래·견적이 시드 상태로 바뀝니다. 계속할까요?')) return;
    store.resetToSeed();
    toast('초기 데이터로 되돌렸습니다.');
    ctx.refresh();
  });
}
