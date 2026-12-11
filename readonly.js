// readonly.js — 보기 전용(공유 링크) 화면 처리
// ① 상단에 작은 '보기 전용' 띠를 두고, ② 쓰기 버튼을 화면에서 치우고,
// ③ 첫 접속에서 서버 목록을 받아 오는 동안만 안내를 띄웁니다.
// 실제 저장 차단은 store.js(쓰기 함수)와 sync.js(서버 쓰기)에서 한 번 더 막습니다.

import { store } from './store.js';
import { VIEW_ONLY } from './mode.js';

// 보기 전용에서 치울 버튼(추가·수정·삭제·상태변경·저장·초기화·복원)의 표식
const WRITE_CONTROLS = [
  '[data-act="add"]',
  '[data-act="edit"]',
  '[data-act="status"]',
  '[data-act="hard-delete"]',
  '[data-act="add-record"]',
  '[data-act="save"]',
  '[data-act="reset"]',
  '[data-act="backup"]',
  '[data-act="restore"]',
  '[data-edit]',
  '[data-edit-record]',
  '[data-edit-channel]',
  '[data-edit-copy]',
  '[data-add-channel]',
  '[data-del]',
  '[data-del-channel]',
  '[data-purge]',
  '[data-restore]',
  '[data-save]',
  '[data-status]',
  '[data-cancel]',
  '[data-hard-delete]',
  '[data-editor]',
];

/** 화면을 그린 뒤, 쓰기 버튼을 치웁니다. (mount 로 붙은 클릭 처리도 함께 사라집니다) */
export function applyViewOnly(root) {
  if (!VIEW_ONLY || !root) return;
  root.querySelectorAll(WRITE_CONTROLS.join(',')).forEach((el) => el.remove());

  // 버튼만 있던 줄은 빈 자리로 남지 않게 함께 치웁니다.
  root.querySelectorAll('.page-actions, .btn-row, .toolbar, .deal-actions, .mini-actions').forEach((el) => {
    if (!el.children.length && !el.textContent.trim()) el.remove();
  });
}

/** 상단 '보기 전용' 띠, 하단 탭 정리, 설치 이름 바꾸기 */
export function mountViewOnlyChrome() {
  if (!VIEW_ONLY) return;
  document.body.classList.add('view-only');
  document.title = '차량 관리 · 보기 전용';

  const bar = document.createElement('div');
  bar.className = 'mode-bar';
  bar.setAttribute('role', 'note');
  bar.textContent = '보기 전용';
  document.body.prepend(bar);

  // 홍보 채널·게시 상태는 이 기기에만 있는 값이라 공유 화면에서는 보여 주지 않습니다.
  document.querySelector('.tabbar a[data-tab="channels"]')?.remove();

  const link = document.querySelector('link[rel="manifest"]');
  if (link) link.setAttribute('href', './manifest-view.webmanifest');
}

/** 서버 목록을 처음 받아 오는 동안만 띄우는 안내 */
export function showViewOnlyLoading() {
  if (!VIEW_ONLY) return;

  const hasData = () =>
    store.state.vehicles.length + store.state.records.length + store.state.deals.length + store.state.quotes.length > 0;
  if (hasData()) return;

  const el = document.createElement('div');
  el.className = 'view-loading';
  el.innerHTML = '<div class="view-loading-box">차량 정보를 불러오는 중…</div>';
  document.body.appendChild(el);

  let closed = false;
  const stop = () => {
    if (closed) return;
    closed = true;
    el.remove();
    off();
  };
  const off = store.subscribe(() => {
    if (hasData()) stop();
  });
  // 서버가 늦거나 막혀도 화면이 가려진 채로 남지 않게 합니다.
  setTimeout(stop, 9000);
}
