// channels.js — 홍보 채널 마스터·차량별 게시 상태·매물 글 문구.
// 화면(views/channels.js)과 저장소(store.js)가 함께 쓰는 순수 모듈입니다. DOM을 쓰지 않습니다.

/** 채널 시드 판. 이 값이 state.settings.channelSeedVersion 보다 크면 앱이 새 채널·게시 상태를 합칩니다. */
export const CHANNEL_SEED_VERSION = 6;

export const CHANNEL_STATUS = {
  none: { label: '미등록', tone: 'gray' },
  preparing: { label: '준비중', tone: 'warn' },
  posted: { label: '게시완료', tone: 'ok' },
  closed: { label: '판매종료', tone: 'gray' },
};

export const CHANNEL_STATUS_ORDER = ['none', 'preparing', 'posted', 'closed'];

export const CHANNEL_OWNERS = {
  bamiku: { label: '밤이쿠', tone: 'purple' },
  kkanji: { label: '깐지', tone: 'blue' },
  self: { label: '직접', tone: 'gray' },
};

/** 매물 글에 넣는 기본값. 설정(state.settings.copyVenue / copyPhone)에서 바꿀 수 있습니다. */
export const DEFAULT_COPY = {
  venue: '서울 신월동 중고차 매매단지',
  phone: '010-4827-2228',
};

/** 등록 채널 14곳. order 가 작은 것이 위. */
export const CHANNEL_SEED = [
  {
    id: 'c-encar',
    name: '엔카',
    url: 'https://www.encar.com',
    account: '',
    owner: 'bamiku',
    rules: '밤이쿠 담당. 등록·가격 수정은 엔카 고객센터를 거치고, 위탁 매물은 명의자 확인이 필요합니다. 하루 3회 노출을 갱신합니다.',
    order: 1,
  },
  {
    id: 'c-kb',
    name: 'KB차차차',
    url: 'https://www.kbchachacha.com',
    account: '',
    owner: 'self',
    rules: '등록하면 매물번호를 메모에 남겨 두세요.',
    order: 2,
  },
  {
    id: 'c-youtube',
    name: '유튜브 쇼츠 「중고캠핑카마켓」',
    url: 'https://www.youtube.com',
    account: 'heepro1234@gmail.com',
    owner: 'kkanji',
    rules: '쇼츠로 올립니다. 자막에 쉼표·느낌표를 쓰지 않고, 마지막 문의 자막은 010-4827-2228.',
    order: 3,
  },
  {
    id: 'c-blog',
    name: '네이버 블로그',
    url: 'https://blog.naver.com/heepro00',
    account: 'heepro00',
    owner: 'kkanji',
    rules: '본문 맨 아래에 전시장 위치와 연락처를 적습니다.',
    order: 4,
  },
  {
    id: 'c-clip',
    name: '네이버 클립',
    url: 'https://clip.naver.com',
    account: '@bosscam',
    owner: 'kkanji',
    rules: '짧은 세로 영상. 블로그·쇼츠와 같은 소재를 씁니다.',
    order: 5,
  },
  {
    id: 'c-cafe-bosscam',
    name: '네이버 카페 「중고 캠핑카 마켓」',
    url: 'https://cafe.naver.com/bosscam',
    account: 'bosscam',
    owner: 'kkanji',
    rules: '가입 후 매물 게시판에 올립니다. 게시판 규칙(제목 형식·사진 장수)을 먼저 확인합니다.',
    order: 6,
  },
  {
    id: 'c-cafe-bongo',
    name: '네이버 카페 「포터2 봉고3 오너스 클럽」',
    url: 'https://cafe.naver.com/bongo312',
    account: 'cafe.naver.com/bongo312',
    owner: 'kkanji',
    rules: '새싹멤버 → 일반멤버 등업 필요(게시글 1·댓글 10·방문 2). 출석은 출석 게시판에만, 자유게시판 인사글은 삭제·강등 대상.',
    order: 7,
  },
  {
    id: 'c-tiktok',
    name: '틱톡',
    url: 'https://www.tiktok.com/@heepro1234',
    account: '@heepro1234',
    owner: 'kkanji',
    rules: '캡션에 쉼표·느낌표를 쓰지 않습니다. 계정 닉네임은 2026-12-06 이후에 바꿀 수 있습니다.',
    order: 8,
  },
  {
    id: 'c-instagram',
    name: '인스타그램',
    url: 'https://www.instagram.com/heepro1234',
    account: '2222camping',
    owner: 'kkanji',
    rules: '릴스로 올립니다. 캡션에 쉼표·느낌표를 쓰지 않습니다. 계정 2222camping(표시명 중고캠핑카마켓).',
    order: 9,
  },
  {
    id: 'c-cafe-coed2',
    name: '네이버 카페 「띠띠빵빵」',
    url: 'https://cafe.naver.com/coed2',
    account: 'cafe.naver.com/coed2',
    owner: 'kkanji',
    rules: '가입됨. 방문 3회 뒤 무료 직거래 글이 열립니다.',
    order: 10,
  },
  {
    id: 'c-bobaedream',
    name: '보배드림',
    url: 'https://www.bobaedream.co.kr',
    account: '',
    owner: 'self',
    rules: '국산 월 1대·수입 일 1대까지 무료. 실명인증 필요, 6컷 사진, 타 사이트 사진 사용 금지.',
    order: 11,
  },
  {
    id: 'c-daangn',
    name: '당근마켓',
    url: 'https://www.daangn.com',
    account: '',
    owner: 'self',
    rules: '앱에서만 등록. 개인 명의 차주 본인인증 필수.',
    order: 12,
  },
  {
    id: 'c-car88',
    name: '88카',
    url: 'https://www.car88.org',
    account: '',
    owner: 'self',
    rules: '화물차·특장차 직거래 위주.',
    order: 13,
  },
  {
    id: 'c-camtayo',
    name: '캠타요',
    url: 'https://www.camtayo.com',
    account: '',
    owner: 'self',
    rules: '캠핑카 직거래 위주.',
    order: 14,
  },
];

/** 차량별 초기 게시 상태. 차량은 번호plate 로 찾습니다(기기마다 id 가 같지만 번호가 더 확실). */
export const PROMO_SEED = [
  // 포터Ⅱ 804저5831 (1,750만 원)
  { plate: '804저5831', channelId: 'c-encar', status: 'posted', url: 'https://fem.encar.com/cars/detail/43146771', date: '', memo: '' },
  { plate: '804저5831', channelId: 'c-kb', status: 'posted', url: '', date: '', memo: '매물번호 30833758' },
  { plate: '804저5831', channelId: 'c-youtube', status: 'posted', url: 'https://www.youtube.com/shorts/8EGTh3dS2so', date: '', memo: '' },
  { plate: '804저5831', channelId: 'c-blog', status: 'posted', url: 'https://blog.naver.com/heepro00/224495762033', date: '', memo: '' },
  { plate: '804저5831', channelId: 'c-clip', status: 'posted', url: 'https://naver.me/xZKiCtjL', date: '', memo: '' },
  { plate: '804저5831', channelId: 'c-cafe-bosscam', status: 'posted', url: '', date: '', memo: '중고 캠핑카 마켓 게시' },
  { plate: '804저5831', channelId: 'c-cafe-coed2', status: 'posted', url: 'https://cafe.naver.com/coed2/3516017', date: '', memo: '띠띠빵빵 게시' },
  { plate: '804저5831', channelId: 'c-tiktok', status: 'posted', url: 'https://www.tiktok.com/@heepro1234/video/7713776559823392006', date: '', memo: '' },
  // 레인지로버 스포츠 53마1003 (1,590만 원)
  { plate: '53마1003', channelId: 'c-encar', status: 'preparing', url: '', date: '', memo: 'parial 계정으로 진행 중' },
  { plate: '53마1003', channelId: 'c-youtube', status: 'posted', url: 'https://youtube.com/shorts/UATOKmtP8FY', date: '', memo: '' },
  { plate: '53마1003', channelId: 'c-blog', status: 'posted', url: 'https://blog.naver.com/heepro00/224496566335', date: '', memo: '' },
  { plate: '53마1003', channelId: 'c-clip', status: 'posted', url: 'https://naver.me/xeFZiXwN', date: '', memo: '' },
  { plate: '53마1003', channelId: 'c-cafe-bosscam', status: 'posted', url: 'https://cafe.naver.com/bosscam/295', date: '', memo: '' },
  { plate: '53마1003', channelId: 'c-cafe-coed2', status: 'posted', url: 'https://cafe.naver.com/coed2/3516026', date: '', memo: '띠띠빵빵 게시' },
  { plate: '53마1003', channelId: 'c-tiktok', status: 'posted', url: 'https://www.tiktok.com/@heepro1234/video/7713776035963129109', date: '', memo: '' },
  // 포터Ⅱ 91더4616 (490만 원) — 2026-12-02 홍보 등록, 쇼츠 v2를 거쳐 2026-12-03 v3(쇼룸 배경 통일)로 교체
  { plate: '91더4616', channelId: 'c-youtube', status: 'posted', url: 'https://youtube.com/shorts/o_qKXDghQUE', date: '2026-12-03', memo: '쇼츠 v3(쇼룸 통일) 교체' },
  { plate: '91더4616', channelId: 'c-blog', status: 'posted', url: 'https://blog.naver.com/heepro00/224500850773', date: '2026-12-02', memo: '' },
  { plate: '91더4616', channelId: 'c-clip', status: 'posted', url: 'https://naver.me/xtNCp4f4', date: '2026-12-03', memo: '클립 v3 교체' },
  { plate: '91더4616', channelId: 'c-cafe-bosscam', status: 'posted', url: 'https://cafe.naver.com/bosscam/296', date: '2026-12-02', memo: '중고 캠핑카 마켓 게시' },
  { plate: '91더4616', channelId: 'c-cafe-coed2', status: 'posted', url: 'https://cafe.naver.com/coed2/3517397', date: '2026-12-02', memo: '띠띠빵빵 게시' },
  { plate: '91더4616', channelId: 'c-tiktok', status: 'posted', url: 'https://www.tiktok.com/@heepro1234/video/7714769057592954133', date: '2026-12-03', memo: '틱톡 v3 교체' },
  { plate: '91더4616', channelId: 'c-instagram', status: 'posted', url: 'https://www.instagram.com/p/DgdJqnxOeeK/', date: '2026-12-03', memo: '릴스 v3 교체' },
];

/**
 * 옛 게시물을 지우고 새로 올려 주소가 죽은 경우, 기기에 남은 옛 주소를 새 주소로 바꿉니다.
 * from 이 그대로 남아 있는 기기만 바꾸므로, 사용자가 직접 적어 둔 다른 주소는 건드리지 않습니다.
 */
export const PROMO_URL_FIXES = [
  { plate: '91더4616', channelId: 'c-youtube', from: 'https://youtube.com/shorts/iMcgebqhn3k', to: 'https://youtube.com/shorts/AVJ2kJZtzPw', date: '2026-12-02' },
  { plate: '91더4616', channelId: 'c-clip', from: 'https://naver.me/FvTDbpzU', to: 'https://naver.me/FNtVnhKf', date: '2026-12-02' },
  { plate: '91더4616', channelId: 'c-tiktok', from: 'https://www.tiktok.com/@heepro1234/video/7714505965655117076', to: 'https://www.tiktok.com/@heepro1234/video/7714672631978446101', date: '2026-12-02' },
  { plate: '91더4616', channelId: 'c-instagram', from: 'https://www.instagram.com/p/DgbUyinBamY/', to: 'https://www.instagram.com/p/Dgcex7IPEiM/', date: '2026-12-02' },
  // 2026-12-03 v3(쇼룸 배경 통일) 교체분 — v1·v2 주소를 들고 있던 기기는 아래 규칙으로 한 번에 v3까지 이어서 바뀝니다.
  { plate: '91더4616', channelId: 'c-youtube', from: 'https://youtube.com/shorts/AVJ2kJZtzPw', to: 'https://youtube.com/shorts/o_qKXDghQUE', date: '2026-12-03' },
  { plate: '91더4616', channelId: 'c-clip', from: 'https://naver.me/FNtVnhKf', to: 'https://naver.me/xtNCp4f4', date: '2026-12-03' },
  { plate: '91더4616', channelId: 'c-tiktok', from: 'https://www.tiktok.com/@heepro1234/video/7714672631978446101', to: 'https://www.tiktok.com/@heepro1234/video/7714769057592954133', date: '2026-12-03' },
  { plate: '91더4616', channelId: 'c-instagram', from: 'https://www.instagram.com/p/Dgcex7IPEiM/', to: 'https://www.instagram.com/p/DgdJqnxOeeK/', date: '2026-12-03' },
];

/* ---------- 정규화 ---------- */

export function statusInfo(status) {
  return CHANNEL_STATUS[status] || CHANNEL_STATUS.none;
}

export function ownerInfo(owner) {
  return CHANNEL_OWNERS[owner] || CHANNEL_OWNERS.self;
}

/* ---------- 차량 표시 이름 (번호 옆에 붙는 연식·차명) ---------- */

/** 연식 표기: 2018 → '2018년식'. 값이 없거나 연식으로 볼 수 없으면 빈 문자열. */
export function yearLabel(year) {
  const n = Number(year);
  return Number.isInteger(n) && n >= 1900 && n <= 2100 ? `${n}년식` : '';
}

/** 차명 표기: 비어 있으면 '차명 미등록'. */
export function modelLabel(vehicle) {
  return String(vehicle?.model || '').trim() || '차명 미등록';
}

/** 칩의 연식 표기: 2018 → '18년식' (칩 너비를 아끼려고 두 자리로 씁니다) */
export function shortYearLabel(year) {
  const full = yearLabel(year);
  return full ? full.slice(2) : '';
}

export function promoId(vehicleId, channelId) {
  return `p-${vehicleId}-${channelId}`;
}

export function normChannel(raw = {}) {
  const order = Number(raw.order);
  return {
    id: String(raw.id || ''),
    name: String(raw.name || '').trim(),
    url: String(raw.url || '').trim(),
    account: String(raw.account || '').trim(),
    owner: CHANNEL_OWNERS[raw.owner] ? raw.owner : 'self',
    rules: String(raw.rules || '').trim(),
    order: Number.isFinite(order) ? order : 99,
    hidden: !!raw.hidden,
    createdAt: raw.createdAt || '',
    updatedAt: raw.updatedAt || '',
  };
}

export function normPromo(raw = {}) {
  return {
    id: String(raw.id || promoId(raw.vehicleId || '', raw.channelId || '')),
    vehicleId: String(raw.vehicleId || ''),
    channelId: String(raw.channelId || ''),
    status: CHANNEL_STATUS[raw.status] ? raw.status : 'none',
    url: String(raw.url || '').trim(),
    date: String(raw.date || ''),
    memo: String(raw.memo || ''),
    updatedAt: raw.updatedAt || '',
  };
}

export function seedChannels() {
  return CHANNEL_SEED.map((c) => normChannel(c));
}

/** 차량 목록으로 초기 게시 상태를 만듭니다. 시드에 없는 차량은 건너뜁니다. */
export function seedPromotions(vehicles = []) {
  const byPlate = new Map(vehicles.map((v) => [v.plate, v]));
  const out = [];
  for (const s of PROMO_SEED) {
    const v = byPlate.get(s.plate);
    if (!v) continue;
    out.push(
      normPromo({
        id: promoId(v.id, s.channelId),
        vehicleId: v.id,
        channelId: s.channelId,
        status: s.status,
        url: s.url,
        date: s.date,
        memo: s.memo,
      }),
    );
  }
  return out;
}

/**
 * 이미 쓰던 기기의 state 에 채널 시드를 합칩니다.
 * - 채널: id 가 없으면 추가 (사용자가 고친 내용은 그대로 둠)
 * - 게시 상태: (차량, 채널) 이 비어 있을 때만 채움
 * - 옛 게시물을 지우고 다시 올린 주소(PROMO_URL_FIXES)는 새 주소로 바꿈(여러 번 교체했으면 최신까지 이어서)
 * - 53마1003 판매가: 아직 1,650만 원이면 1,590만 원으로 내림(밤이쿠가 인하한 가격)
 * state 를 직접 고치고 {changed} 를 돌려줍니다.
 */
export function migrateChannels(state) {
  if (!state || typeof state !== 'object') return { changed: false };
  const version = Number(state.settings?.channelSeedVersion) || 0;
  if (version >= CHANNEL_SEED_VERSION) return { changed: false };

  if (!Array.isArray(state.channels)) state.channels = [];
  if (!Array.isArray(state.promotions)) state.promotions = [];
  if (!Array.isArray(state.vehicles)) state.vehicles = [];

  const haveChannel = new Set(state.channels.map((c) => c.id));
  for (const c of seedChannels()) {
    if (!haveChannel.has(c.id)) state.channels.push(c);
  }

  for (const v of state.vehicles) {
    if (v.plate === '53마1003' && Number(v.sale?.price) === 16500000) {
      v.sale.price = 15900000;
      v.sale.memo = String(v.sale.memo || '').replace('1,650만 원', '1,590만 원(2026-11-29 인하)');
      v.updatedAt = new Date().toISOString();
    }
  }

  const havePromo = new Set(state.promotions.map((p) => p.id));
  for (const p of seedPromotions(state.vehicles)) {
    if (!havePromo.has(p.id)) state.promotions.push(p);
  }

  // 시드가 게시완료인데 기기에 준비중으로 남아 있던 건만 게시완료로 올립니다.
  // (사용자가 직접 고친 값·판매종료 같은 상태는 건드리지 않습니다)
  const seedById = new Map(seedPromotions(state.vehicles).map((p) => [p.id, p]));
  for (const promo of state.promotions) {
    const seed = seedById.get(promo.id);
    if (seed && seed.status === 'posted' && seed.url && promo.status === 'preparing') {
      promo.status = 'posted';
      promo.url = seed.url;
      if (seed.date) promo.date = seed.date;
      promo.memo = seed.memo || '';
      promo.updatedAt = new Date().toISOString();
    }
  }

  // 옛 게시물을 지우고 다시 올린 채널은 기기에 남은 옛 주소도 새 주소로 바꿉니다.
  // 같은 채널을 여러 번 교체했으면(v1 → v2 → v3) 옛 주소에서 시작해 최신 주소까지 이어서 바꿉니다.
  const fixKey = (plate, channelId) => `${plate}|${channelId}`;
  const fixesByKey = new Map();
  for (const f of PROMO_URL_FIXES) {
    const key = fixKey(f.plate, f.channelId);
    if (!fixesByKey.has(key)) fixesByKey.set(key, []);
    fixesByKey.get(key).push(f);
  }
  const plateById = new Map(state.vehicles.map((v) => [v.id, v.plate]));
  for (const promo of state.promotions) {
    if (promo.status === 'closed') continue;
    const fixes = fixesByKey.get(fixKey(plateById.get(promo.vehicleId), promo.channelId));
    if (!fixes) continue;
    for (let hop = 0; hop < fixes.length + 1; hop += 1) {
      const fix = fixes.find((f) => f.from === promo.url);
      if (!fix) break;
      promo.url = fix.to;
      promo.status = 'posted';
      if (fix.date) promo.date = fix.date;
      promo.updatedAt = new Date().toISOString();
    }
  }

  state.settings = { ...(state.settings || {}), channelSeedVersion: CHANNEL_SEED_VERSION };
  return { changed: true };
}

/* ---------- 집계 ---------- */

/** 차량 한 대의 채널별 상태 줄과 요약 */
export function summarizeVehicle(promotions = [], vehicleId = '', channels = []) {
  const rows = channels.map((channel) => {
    const promo = promotions.find((p) => p.vehicleId === vehicleId && p.channelId === channel.id) || null;
    return {
      channel,
      promo,
      status: promo?.status || 'none',
      url: promo?.url || '',
      date: promo?.date || '',
      memo: promo?.memo || '',
    };
  });
  const count = (s) => rows.filter((r) => r.status === s).length;
  return {
    rows,
    posted: count('posted'),
    preparing: count('preparing'),
    none: count('none'),
    closed: count('closed'),
    total: rows.length,
  };
}

/** 채널별로 몇 대가 게시됐는지 */
export function summarizeChannels(promotions = [], channels = [], vehicles = []) {
  return channels.map((channel) => {
    const rows = promotions.filter((p) => p.channelId === channel.id);
    return {
      channel,
      posted: rows.filter((p) => p.status === 'posted').length,
      preparing: rows.filter((p) => p.status === 'preparing').length,
      total: vehicles.length,
    };
  });
}

/* ---------- 매물 글 ---------- */

const numOf = (n) => {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return null;
  return Number(n);
};

const withComma = (n) => numOf(n).toLocaleString('ko-KR');

/** 17500000 → '1750' (SNS 는 쉼표를 쓰지 않으므로) */
function manPlain(n) {
  const man = numOf(n) / 10000;
  return Number.isInteger(man) ? String(man) : String(Math.round(man * 10) / 10);
}

/** 132000 → '132000' (쉼표 없이) */
function intPlain(n) {
  return String(Math.round(numOf(n)));
}

/** SNS 캡션 규칙: 쉼표와 느낌표를 뺀다(틱톡·인스타 공통). */
export function sanitizeSns(text) {
  return String(text || '')
    .replace(/[,，]/g, '')
    .replace(/[!！]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * 차량 정보로 복사용 글을 만듭니다.
 * kind: 'cafe' (카페·당근용, 쉼표 허용) | 'sns' (틱톡·인스타 캡션, 쉼표·느낌표 없음)
 */
export function buildCopyText(vehicle, { kind = 'cafe', venue = DEFAULT_COPY.venue, phone = DEFAULT_COPY.phone } = {}) {
  const v = vehicle || {};
  const model = String(v.model || '').trim() || '차량';
  const year = v.year ? `${v.year}년식` : '';
  const price = numOf(v.sale?.price);
  const mileage = numOf(v.mileage?.value);
  const plate = String(v.plate || '').trim();

  if (kind === 'sns') {
    const lines = [`${model} ${year} 판매`.trim()];
    if (mileage) lines.push(`주행 ${intPlain(mileage)}km`);
    if (price) lines.push(`${manPlain(price)}만원`);
    if (venue) lines.push(venue);
    if (phone) lines.push(`문의 ${phone}`);
    lines.push('#중고차 #신월동중고차매매단지 #중고캠핑카마켓');
    return sanitizeSns(lines.join('\n'));
  }

  const lines = [`[판매] ${model}${year ? ` ${year}` : ''}`];
  if (plate) lines.push(`차량번호 ${plate}`);
  if (mileage) lines.push(`주행 ${withComma(mileage)}km`);
  if (price) lines.push(`판매가 ${withComma(price / 10000)}만 원`);
  if (venue) lines.push(`전시장 ${venue}`);
  if (phone) lines.push(`문의 ${phone}`);
  return lines.join('\n').trim();
}

/** 채널 이름·사이트 표시용 */
export function prettyUrl(url) {
  const text = String(url || '').trim();
  if (!text) return '';
  return text.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
