// channels.test.mjs — 홍보 채널 마스터·게시 상태·매물 글 단위 테스트 (node --test test/channels.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANNEL_SEED,
  CHANNEL_SEED_VERSION,
  PROMO_SEED,
  buildCopyText,
  migrateChannels,
  modelLabel,
  normChannel,
  normPromo,
  promoId,
  sanitizeSns,
  seedChannels,
  seedPromotions,
  shortYearLabel,
  statusInfo,
  summarizeChannels,
  summarizeVehicle,
  yearLabel,
} from '../channels.js';
import { render as renderChannelsView } from '../views/channels.js';
import { SEED } from '../seed.js';
import { SCHEMA_VERSION, exportPayload, seedState } from '../store.js';

test('채널 시드: 14곳, id 중복 없음', () => {
  assert.equal(CHANNEL_SEED.length, 14);
  assert.equal(new Set(CHANNEL_SEED.map((c) => c.id)).size, 14);
  assert.equal(seedChannels().length, 14);
});

test('채널 시드: 엔카는 밤이쿠 담당, 나머지는 담당이 지정되어 있음', () => {
  const encar = CHANNEL_SEED.find((c) => c.id === 'c-encar');
  assert.equal(encar.owner, 'bamiku');
  for (const c of CHANNEL_SEED) assert.ok(['bamiku', 'kkanji', 'self'].includes(c.owner), c.name);
});

test('초기 상태: 채널 14곳 + 포터 8건·레인지로버 7건·91더4616 7건 게시 상태', () => {
  const state = seedState();
  assert.equal(state.channels.length, 14);
  assert.equal(state.promotions.length, 22);
  assert.equal(state.schemaVersion, SCHEMA_VERSION);
  assert.equal(state.settings.channelSeedVersion, CHANNEL_SEED_VERSION);
});

test('차량별 요약: 포터Ⅱ 8/14 완료', () => {
  const state = seedState();
  const porter = state.vehicles.find((v) => v.plate === '804저5831');
  const s = summarizeVehicle(state.promotions, porter.id, state.channels);
  assert.equal(s.total, 14);
  assert.equal(s.posted, 8);
  assert.equal(s.preparing, 0);
  assert.equal(s.none, 6);
});

test('차량별 요약: 레인지로버 6/14 완료 + 준비중 1', () => {
  const state = seedState();
  const range = state.vehicles.find((v) => v.plate === '53마1003');
  const s = summarizeVehicle(state.promotions, range.id, state.channels);
  assert.equal(s.posted, 6);
  assert.equal(s.preparing, 1);
  assert.equal(s.none, 7);
  const encar = s.rows.find((r) => r.channel.id === 'c-encar');
  assert.equal(encar.status, 'preparing');
  assert.ok(encar.memo.includes('parial'));
});

test('차량별 요약: 91더4616 포터Ⅱ(판매완료) 7/14 완료', () => {
  const state = seedState();
  const newcar = state.vehicles.find((v) => v.plate === '91더4616');
  assert.ok(newcar, '91더4616 시드 차량');
  assert.equal(newcar.status, 'sold');
  assert.equal(newcar.sale.price, 4900000);
  const s = summarizeVehicle(state.promotions, newcar.id, state.channels);
  assert.equal(s.total, 14);
  assert.equal(s.posted, 7);
  assert.equal(s.preparing, 0);
  assert.equal(s.none, 7);
  const blog = s.rows.find((r) => r.channel.id === 'c-blog');
  assert.equal(blog.url, 'https://blog.naver.com/heepro00/224500850773');
  const insta = s.rows.find((r) => r.channel.id === 'c-instagram');
  assert.equal(insta.url, 'https://www.instagram.com/p/DgdJqnxOeeK/');
  const tiktok = s.rows.find((r) => r.channel.id === 'c-tiktok');
  assert.equal(tiktok.url, 'https://www.tiktok.com/@heepro1234/video/7714769057592954133');
  const clip = s.rows.find((r) => r.channel.id === 'c-clip');
  assert.equal(clip.url, 'https://naver.me/xtNCp4f4');
  const coed2 = s.rows.find((r) => r.channel.id === 'c-cafe-coed2');
  assert.equal(coed2.url, 'https://cafe.naver.com/coed2/3517397');
  const bosscam = s.rows.find((r) => r.channel.id === 'c-cafe-bosscam');
  assert.equal(bosscam.url, 'https://cafe.naver.com/bosscam/296');
  const youtube = s.rows.find((r) => r.channel.id === 'c-youtube');
  assert.equal(youtube.status, 'posted');
  assert.equal(youtube.url, 'https://youtube.com/shorts/o_qKXDghQUE');
  assert.ok(youtube.memo.includes('v3'));
});

test('채널별 집계: 엔카는 2대 중 1대 게시·1대 준비중', () => {
  const state = seedState();
  const live = state.vehicles.filter((v) => v.status === 'on_sale');
  const rows = summarizeChannels(state.promotions, state.channels, live);
  const encar = rows.find((r) => r.channel.id === 'c-encar');
  assert.equal(encar.total, 2);
  assert.equal(encar.posted, 1);
  assert.equal(encar.preparing, 1);
  const youtube = rows.find((r) => r.channel.id === 'c-youtube');
  assert.equal(youtube.posted, 3);
  const coed2 = rows.find((r) => r.channel.id === 'c-cafe-coed2');
  assert.equal(coed2.posted, 3);
  const instagram = rows.find((r) => r.channel.id === 'c-instagram');
  assert.equal(instagram.posted, 1);
});

test('시드에 적힌 게시물 주소가 그대로 들어감', () => {
  const state = seedState();
  const porter = state.vehicles.find((v) => v.plate === '804저5831');
  const encar = state.promotions.find((p) => p.vehicleId === porter.id && p.channelId === 'c-encar');
  assert.equal(encar.url, 'https://fem.encar.com/cars/detail/43146771');
  const range = state.vehicles.find((v) => v.plate === '53마1003');
  const cafe = state.promotions.find((p) => p.vehicleId === range.id && p.channelId === 'c-cafe-bosscam');
  assert.equal(cafe.url, 'https://cafe.naver.com/bosscam/295');
  const coed2 = state.promotions.find((p) => p.vehicleId === porter.id && p.channelId === 'c-cafe-coed2');
  assert.equal(coed2.url, 'https://cafe.naver.com/coed2/3516017');
  assert.equal(coed2.status, 'posted');
});

test('레인지로버 판매가 1,540만 원', () => {
  const state = seedState();
  const range = state.vehicles.find((v) => v.plate === '53마1003');
  assert.equal(range.sale.price, 15400000);
  assert.ok(range.sale.memo.includes('1,540만 원'));
});

test('기존 기기 병합: 채널·게시 상태가 채워지고 1,650만 원이 1,590만 원으로 내려감', () => {
  const legacy = {
    schemaVersion: 2,
    settings: { showTrash: false },
    vehicles: [
      {
        id: 'v-53ma1003',
        plate: '53마1003',
        model: '랜드로버 레인지로버 스포츠',
        sale: { date: '2026-11-09', price: 16500000, buyer: '', memo: '14년식 3.0 SDV6 HSE · 13.2만km · 1,650만 원' },
      },
      { id: 'v-804jeo5831', plate: '804저5831', model: '현대 포터Ⅱ', sale: { date: '', price: 17500000, buyer: '', memo: '' } },
    ],
    records: [],
    deals: [],
    quotes: [],
  };
  const first = migrateChannels(legacy);
  assert.equal(first.changed, true);
  assert.equal(legacy.channels.length, 14);
  assert.equal(legacy.vehicles[0].sale.price, 15900000);
  assert.ok(legacy.vehicles[0].sale.memo.includes('1,590만 원'));
  assert.equal(legacy.promotions.length, 15);
  assert.equal(legacy.settings.channelSeedVersion, CHANNEL_SEED_VERSION);
  assert.equal(migrateChannels(legacy).changed, false);
});

test('기존 기기 병합: 사용자가 고친 게시 상태는 덮어쓰지 않음', () => {
  const state = seedState();
  const edited = state.promotions.find((p) => p.channelId === 'c-encar' && p.vehicleId === state.vehicles.find((v) => v.plate === '804저5831').id);
  edited.memo = '내가 고친 메모';
  edited.url = 'https://example.com/mine';
  // 시드 판을 다시 적용해도 고친 값은 그대로
  state.settings.channelSeedVersion = 0;
  migrateChannels(state);
  const again = state.promotions.find((p) => p.id === edited.id);
  assert.equal(again.memo, '내가 고친 메모');
  assert.equal(again.url, 'https://example.com/mine');
  assert.equal(state.promotions.filter((p) => p.channelId === 'c-encar').length, 2);
});

test('기존 기기 병합: 준비중이던 91더4616 유튜브가 게시완료로 올라감', () => {
  const state = seedState();
  const vehicle = state.vehicles.find((v) => v.plate === '91더4616');
  const promo = state.promotions.find((p) => p.vehicleId === vehicle.id && p.channelId === 'c-youtube');
  promo.status = 'preparing';
  promo.url = '';
  promo.memo = '유튜브 본인 인증 필요 — 업로드 전 계정 인증 대기';
  state.settings.channelSeedVersion = 3;
  assert.equal(migrateChannels(state).changed, true);
  const after = state.promotions.find((p) => p.id === promo.id);
  assert.equal(after.status, 'posted');
  assert.equal(after.url, 'https://youtube.com/shorts/o_qKXDghQUE');
  assert.equal(after.date, '2026-12-03');
});

test('기존 기기 병합: 옛 게시물 주소는 새 v3 주소로 바뀜(v1·v2 모두)', () => {
  const state = seedState();
  const vehicle = state.vehicles.find((v) => v.plate === '91더4616');
  const pick = (channelId) => state.promotions.find((p) => p.vehicleId === vehicle.id && p.channelId === channelId);
  const old = {
    'c-youtube': 'https://youtube.com/shorts/iMcgebqhn3k',
    'c-clip': 'https://naver.me/FvTDbpzU',
    'c-tiktok': 'https://www.tiktok.com/@heepro1234/video/7714505965655117076',
    'c-instagram': 'https://www.instagram.com/p/DgbUyinBamY/',
  };
  for (const [channelId, url] of Object.entries(old)) {
    const promo = pick(channelId);
    promo.url = url;
    promo.memo = '';
  }
  // 그대로 두어야 하는 값: 다른 채널 주소와 사용자가 직접 고친 주소
  const blog = pick('c-blog');
  blog.url = 'https://blog.naver.com/heepro00/224500850773';
  const selfEdited = pick('c-tiktok');
  selfEdited.url = 'https://example.com/mine';
  state.settings.channelSeedVersion = 4;

  assert.equal(migrateChannels(state).changed, true);
  assert.equal(pick('c-youtube').url, 'https://youtube.com/shorts/o_qKXDghQUE');
  assert.equal(pick('c-clip').url, 'https://naver.me/xtNCp4f4');
  assert.equal(pick('c-instagram').url, 'https://www.instagram.com/p/DgdJqnxOeeK/');
  assert.equal(pick('c-youtube').status, 'posted');
  // 사용자가 직접 고친 주소는 그대로
  assert.equal(pick('c-tiktok').url, 'https://example.com/mine');
  assert.equal(pick('c-blog').url, 'https://blog.naver.com/heepro00/224500850773');
  assert.equal(migrateChannels(state).changed, false);
});

test('기존 기기 병합: v2 주소를 들고 있던 기기도 v3 주소로 바뀜', () => {
  const state = seedState();
  const vehicle = state.vehicles.find((v) => v.plate === '91더4616');
  const pick = (channelId) => state.promotions.find((p) => p.vehicleId === vehicle.id && p.channelId === channelId);
  const old = {
    'c-youtube': 'https://youtube.com/shorts/AVJ2kJZtzPw',
    'c-clip': 'https://naver.me/FNtVnhKf',
    'c-tiktok': 'https://www.tiktok.com/@heepro1234/video/7714672631978446101',
    'c-instagram': 'https://www.instagram.com/p/Dgcex7IPEiM/',
  };
  for (const [channelId, url] of Object.entries(old)) {
    const promo = pick(channelId);
    promo.url = url;
    promo.date = '2026-12-02';
  }
  state.settings.channelSeedVersion = 5;

  assert.equal(migrateChannels(state).changed, true);
  assert.equal(pick('c-youtube').url, 'https://youtube.com/shorts/o_qKXDghQUE');
  assert.equal(pick('c-clip').url, 'https://naver.me/xtNCp4f4');
  assert.equal(pick('c-tiktok').url, 'https://www.tiktok.com/@heepro1234/video/7714769057592954133');
  assert.equal(pick('c-instagram').url, 'https://www.instagram.com/p/DgdJqnxOeeK/');
  for (const channelId of Object.keys(old)) {
    assert.equal(pick(channelId).status, 'posted');
    assert.equal(pick(channelId).date, '2026-12-03');
  }
});

test('정규화: 알 수 없는 상태는 미등록, id 는 차량+채널로 만듦', () => {
  const p = normPromo({ vehicleId: 'v-1', channelId: 'c-encar', status: 'weird' });
  assert.equal(p.status, 'none');
  assert.equal(p.id, promoId('v-1', 'c-encar'));
  const c = normChannel({ name: '중고나라', owner: '모름' });
  assert.equal(c.owner, 'self');
  assert.equal(c.order, 99);
});

test('상태 이름', () => {
  assert.equal(statusInfo('posted').label, '게시완료');
  assert.equal(statusInfo('preparing').label, '준비중');
  assert.equal(statusInfo('closed').label, '판매종료');
  assert.equal(statusInfo('none').label, '미등록');
});

test('카페·당근 글: 번호·주행·가격·전시장·연락처가 들어감', () => {
  const porter = seedState().vehicles.find((v) => v.plate === '804저5831');
  const text = buildCopyText(porter, { kind: 'cafe', venue: '서울 신월동 중고차 매매단지', phone: '010-4827-2228' });
  assert.ok(text.includes('[판매] 현대 포터Ⅱ 카고 1톤 슈퍼캡 LPG 2025년식'), text);
  assert.ok(text.includes('차량번호 804저5831'));
  assert.ok(text.includes('주행 15,186km'));
  assert.ok(text.includes('판매가 1,690만 원'));
  assert.ok(text.includes('전시장 서울 신월동 중고차 매매단지'));
  assert.ok(text.includes('문의 010-4827-2228'));
});

test('SNS 캡션: 쉼표·느낌표 없음', () => {
  const range = seedState().vehicles.find((v) => v.plate === '53마1003');
  const text = buildCopyText(range, { kind: 'sns' });
  assert.ok(!text.includes(','), text);
  assert.ok(!text.includes('!'), text);
  assert.ok(!text.includes('，'));
  assert.ok(text.includes('1540만원'), text);
  assert.ok(text.includes('문의 010-4827-2228'));
  assert.ok(text.includes('#중고차'));
});

test('SNS 캡션 정리: 쉼표·느낌표·빈 줄 제거', () => {
  assert.equal(sanitizeSns('가격 1,750만원!\n\n\n문의 010-4827-2228'), '가격 1750만원\n\n문의 010-4827-2228');
});

test('백업 파일에 채널·게시 상태가 들어감', () => {
  const payload = exportPayload(seedState());
  assert.equal(payload.channels.length, CHANNEL_SEED.length);
  assert.equal(payload.count.promotions, 22);
  assert.equal(SEED.vehicles.length, 13);
  assert.equal(PROMO_SEED.length, 22);
});

test('차량 표시 이름: 번호 옆에 붙는 연식·차명', () => {
  assert.equal(yearLabel(2018), '2018년식');
  assert.equal(yearLabel('2015'), '2015년식');
  assert.equal(yearLabel(''), '');
  assert.equal(yearLabel(null), '');
  assert.equal(yearLabel(0), '');
  assert.equal(shortYearLabel(2018), '18년식');
  assert.equal(shortYearLabel(2025), '25년식');
  assert.equal(shortYearLabel(null), '');
  assert.equal(modelLabel({ model: '  현대 포터Ⅱ  ' }), '현대 포터Ⅱ');
  assert.equal(modelLabel({}), '차명 미등록');
  assert.equal(modelLabel({ model: '   ' }), '차명 미등록');
});

test('시드 차량 13대 모두 연식·차명이 있음', () => {
  const state = seedState();
  assert.equal(state.vehicles.length, 13);
  for (const v of state.vehicles) {
    assert.ok(yearLabel(v.year), `${v.plate} 연식`);
    assert.ok(v.model, `${v.plate} 차명`);
    assert.equal(shortYearLabel(v.year), `${String(v.year).slice(2)}년식`, v.plate);
  }
});

test('차량별 현황 화면: 칩과 요약 카드에 번호·연식·차명이 함께 나옴', () => {
  const html = renderChannelsView({ query: new URLSearchParams('vehicle=v-91deo4616') });
  assert.ok(html.includes('class="chip-btn ch-veh active" data-vsel="v-91deo4616"'), '고른 차량 칩');
  // 칩: 번호 + 연식 태그 + 차명
  assert.ok(html.includes('<span class="ch-veh-plate">91더4616</span>'), '91더4616 번호');
  assert.ok(html.includes('<span class="ch-veh-year">18년식</span>'), '91더4616 연식');
  assert.ok(html.includes('<span class="ch-veh-sub">현대 포터Ⅱ 더블캡 오토</span>'), '91더4616 차명');
  assert.ok(html.includes('<span class="ch-veh-sub">쌍용 코란도 스포츠 캠핑카</span>'), '84보4774 차명');
  assert.ok(html.includes('<span class="ch-veh-year">13년식</span>'), '84보4774 연식');
  assert.ok(html.includes('<span class="ch-veh-tag">판매중</span>'), '판매중 표시');
  // 요약 카드: 제목 옆 연식 + 차명·가격
  assert.ok(
    html.includes('📢 91더4616 홍보 등록<span class="ch-sum-year">2018년식</span>'),
    '요약 카드 제목 옆 연식',
  );
  assert.ok(html.includes('<div class="ch-sum-model">현대 포터Ⅱ 더블캡 오토 · 490만 원</div>'), '요약 카드 차명');
  // 칩 13개 모두 연식 태그가 붙음
  assert.equal((html.match(/class="ch-veh-year"/g) || []).length, 13);
});

test('차량별 현황 화면: 연식·차명이 빠진 값도 undefined·NaN 없이 나옴', () => {
  assert.equal(modelLabel({ model: '', year: null }), '차명 미등록');
  assert.equal(shortYearLabel(undefined), '');
  const html = renderChannelsView({ query: new URLSearchParams('vehicle=v-91deo4616') });
  assert.ok(!html.includes('undefined'), 'undefined 표시 없음');
  assert.ok(!html.includes('NaN'), 'NaN 표시 없음');
  assert.ok(!html.includes('null년식'), 'null년식 표시 없음');
});
