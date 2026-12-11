// mode.js — 이 화면이 '보기 전용'으로 열렸는지 판별합니다.
// 대표님용 주소(https://heepro77.github.io/car-manager/)는 그대로 편집 모드이고,
// 공유 링크(?view=1)로 들어온 화면만 조회 전용이 됩니다.

const params = new URLSearchParams(globalThis.location?.search || '');
const flag = String(params.get('view') || '').toLowerCase();

/** true면 추가·수정·삭제·저장·초기화 같은 쓰기를 화면과 코드 양쪽에서 막습니다. */
export const VIEW_ONLY =
  flag === '1' ||
  flag === 'view' ||
  flag === 'read' ||
  globalThis.document?.documentElement?.dataset.mode === 'view';

/** 화면에서 편집 버튼을 그려도 되는지 (보기 전용이면 false) */
export function canEdit() {
  return !VIEW_ONLY;
}

/** 보기 전용 링크를 만들 때 쓰는 값 */
export const VIEW_ONLY_QUERY = '?view=1';
