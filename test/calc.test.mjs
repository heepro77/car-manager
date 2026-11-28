// calc.test.mjs — 계산 로직 단위 테스트 (node --test test/calc.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  taxableBase,
  acquisitionTax,
  bondAmount,
  purchaseEstimate,
  transferCost,
  dealFigures,
  dealSummary,
  sellEstimate,
  toCSV,
  num,
} from '../calc.js';

test('과세표준: 차량대금 ÷ 1.1', () => {
  assert.equal(taxableBase(20_000_000), 18_181_818);
  assert.equal(taxableBase(0), 0);
});

test('취득세: 차종별 세율', () => {
  const p = acquisitionTax({ price: 20_000_000, carType: 'passenger' });
  assert.equal(p.tax, Math.round(18_181_818 * 0.07)); // 1,272,727
  const v = acquisitionTax({ price: 20_000_000, carType: 'van' });
  assert.equal(v.tax, Math.round(18_181_818 * 0.05));
  const c = acquisitionTax({ price: 20_000_000, carType: 'compact' });
  assert.equal(c.tax, Math.round(18_181_818 * 0.04));
});

test('취득세 감면: 2자녀·3자녀·장애인', () => {
  // 취득세가 140만 원 이하 → 2자녀 50%
  const small = acquisitionTax({ price: 10_000_000, carType: 'passenger', seats: 'le6', relief: 'child2' });
  assert.equal(small.tax, Math.round(small.gross * 0.5));
  // 140만 원 초과 → 70만 원 감면
  const big = acquisitionTax({ price: 30_000_000, carType: 'passenger', seats: 'le6', relief: 'child2' });
  assert.equal(big.tax, big.gross - 700_000);
  // 3자녀 7인 이상 200만 원 초과 → 15%만 납부
  const three = acquisitionTax({ price: 60_000_000, carType: 'passenger', seats: 'ge7', relief: 'child3' });
  assert.equal(three.tax, Math.round(three.gross * 0.15));
  // 장애인: 140만 원 한도 면제
  const dis = acquisitionTax({ price: 30_000_000, relief: 'disabled' });
  assert.equal(dis.tax, dis.gross - 1_400_000);
});

test('공채: 과세표준 × 매입률', () => {
  assert.equal(bondAmount({ price: 20_000_000 }).amount, Math.round(18_181_818 * 0.02));
});

test('차량구입 견적서 총 비용 (모두 체크)', () => {
  const est = purchaseEstimate({ price: 20_000_000 });
  // 취득세 1,272,727 + 공채 363,636 + 대행 440,000 + 등기 5,000 + 수수료 400,000
  assert.equal(est.total, 1_272_727 + 363_636 + 440_000 + 5_000 + 400_000);
});

test('차량구입 견적서: 항목 체크 해제', () => {
  const est = purchaseEstimate({ price: 20_000_000, include: { bond: false, fee: false } });
  assert.equal(est.total, 1_272_727 + 440_000 + 5_000);
});

test('취·등록세 이전비 합계', () => {
  const c = transferCost({ price: 20_000_000 });
  assert.equal(c.total, 1_272_727 + 363_636 + 440_000 + 4_000);
});

test('거래 정산: 하바·이익', () => {
  const f = dealFigures({ buy: 30_000_000, sell: 32_500_000, agency: 500_000, installment: 0, saleFee: 0, cost: 220_000 });
  assert.equal(f.hava, 2_500_000);
  assert.equal(f.profit, 2_780_000);
});

test('거래 정산: 화면 예시와 같은 합계', () => {
  const list = [
    { buy: 64_500_000, sell: 66_500_000, agency: 0, installment: 0, saleFee: 0, cost: 0 },
    { buy: 31_300_000, sell: 32_600_000, agency: 552_146, installment: 0, saleFee: 30, cost: 0 },
    { buy: 29_500_000, sell: 30_300_000, agency: 666_660, installment: 38, saleFee: 40, cost: 0 },
    { buy: 47_060_000, sell: 49_900_000, agency: 0, installment: 0, saleFee: 440_000, cost: 483_200 },
  ];
  const s = dealSummary(list);
  assert.equal(s.count, 4);
  assert.equal(s.hava, 2_000_000 + 1_300_000 + 800_000 + 2_840_000);
  assert.equal(s.extra, 552_146 + 30 + 666_660 + 38 + 40 + 440_000);
  assert.equal(s.cost, 483_200);
  assert.equal(s.profit, s.hava + s.extra - s.cost);
});

test('판매 견적: 항목 × 수량 + 기타', () => {
  const est = sellEstimate({
    stock: [{ name: '내비', qty: 1, price: 1_500_000 }],
    custom: [{ name: '썬루프', qty: 2, price: 1_000_000 }],
    etc: 100_000,
  });
  assert.equal(est.stockTotal, 1_500_000);
  assert.equal(est.customTotal, 2_000_000);
  assert.equal(est.total, 3_600_000);
});

test('금액 문자열에서 쉼표·원 제거', () => {
  assert.equal(num('1,234,000원'), 1_234_000);
  assert.equal(num(''), 0);
});

test('CSV: 쉼표·따옴표가 든 값 처리', () => {
  const csv = toCSV(['a', 'b'], [['x,y', '그는 "좋다"고 했다']]);
  assert.equal(csv.split('\r\n')[0], 'a,b');
  assert.equal(csv.split('\r\n')[1], '"x,y","그는 ""좋다""고 했다"');
});
