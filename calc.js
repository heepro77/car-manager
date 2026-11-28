// calc.js — 견적·세금·수익 계산. 화면과 섞이지 않게 순수 함수만 모았습니다.
// 숫자는 모두 '원' 단위 정수로 다룹니다.

export const num = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(String(v).replace(/[,\s원]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export const roundWon = (n) => Math.round(Number(n) || 0);

/* ---------- 차종·지역·감면 ---------- */

export const CAR_TYPES = {
  passenger: { label: '승용 (9인승 이하)', rate: 0.07 },
  van: { label: '승합·화물', rate: 0.05 },
  compact: { label: '경차', rate: 0.04 },
};

export const SEAT_OPTIONS = {
  le6: { label: '6인 이하' },
  ge7: { label: '7인 이상' },
};

// 지역개발채권 매입률. 실제 매입률은 지자체 조례에 따라 달라 참고용으로만 계산합니다.
export const BOND_REGIONS = {
  seoul: { label: '서울', rate: 0.02 },
  gyeonggi: { label: '경기·인천', rate: 0.02 },
  other: { label: '기타 지역', rate: 0.02 },
};

export const RELIEFS = {
  general: { label: '일반' },
  child2: { label: '2자녀' },
  child3: { label: '3자녀' },
  disabled: { label: '장애인·국가유공자' },
};

export const RELIEF_NOTES = [
  '과세표준 = 차량대금 ÷ 1.1 (VAT 제외)',
  '취득세 : 승용 7% / 승합·화물 5% / 경차 4%',
  '2자녀 : 6인 이하 취득세 140만↓→50% 감면 / 140만↑→70만 감면 / 7인 이상 →50% 감면',
  '3자녀 : 6인 이하 140만↓→면제 / 140만↑→140만 감면 / 7인 이상 200만↓→면제 / 200만↑→15% 납부',
  '장애인·국가유공자 : 취득세 140만 원 한도 면제',
  '공채는 지역·차종에 따라 달라질 수 있으니 참고용으로 활용하세요.',
];

/** 과세표준(부가세 제외) */
export function taxableBase(price) {
  return roundWon(num(price) / 1.1);
}

/**
 * 취득세. 감면 기준은 6인 이하/7인 이상 승차정원과 감면 구분으로 계산합니다.
 * @returns {{taxable:number, rate:number, gross:number, relief:number, tax:number}}
 */
export function acquisitionTax({ price, carType = 'passenger', seats = 'le6', relief = 'general' }) {
  const taxable = taxableBase(price);
  const rate = (CAR_TYPES[carType] || CAR_TYPES.passenger).rate;
  const gross = roundWon(taxable * rate);
  let tax = gross;
  const LIMIT = 1_400_000;
  const LIMIT3 = 2_000_000;

  if (relief === 'child2') {
    tax = seats === 'ge7' ? gross * 0.5 : gross <= LIMIT ? gross * 0.5 : gross - 700_000;
  } else if (relief === 'child3') {
    if (seats === 'ge7') tax = gross <= LIMIT3 ? 0 : gross * 0.15;
    else tax = gross <= LIMIT ? 0 : gross - LIMIT;
  } else if (relief === 'disabled') {
    tax = Math.max(0, gross - LIMIT);
  }
  tax = Math.max(0, roundWon(tax));
  return { taxable, rate, gross, relief: gross - tax, tax };
}

/** 공채 매입액(참고용) */
export function bondAmount({ price, carType = 'passenger', region = 'other' }) {
  const rate = (BOND_REGIONS[region] || BOND_REGIONS.other).rate;
  void carType;
  return { rate, amount: roundWon(taxableBase(price) * rate) };
}

/* ---------- 차량구입 견적서 ---------- */

export const PURCHASE_DEFAULTS = {
  customer: '',
  vehicle: '',
  price: 0,
  carType: 'passenger',
  seats: 'le6',
  region: 'other',
  relief: 'general',
  agentFee: 440_000, // 법정서식대행료(증인지 포함)
  perfFee: 0, // 성능보험비
  regFee: 5_000, // 등기비
  feeRate: 2.2, // 수수료 %
  include: { tax: true, bond: true, agent: true, perf: true, reg: true, fee: true },
  memo: '',
};

export function purchaseEstimate(input = {}) {
  const o = { ...PURCHASE_DEFAULTS, ...input, include: { ...PURCHASE_DEFAULTS.include, ...(input.include || {}) } };
  const t = acquisitionTax(o);
  const bond = bondAmount(o);
  const fee = roundWon(taxableBase(o.price) * (num(o.feeRate) / 100));
  const items = [
    { key: 'tax', label: `취·등록세 (${Math.round(t.rate * 100)}%)`, amount: t.tax, checked: !!o.include.tax },
    { key: 'bond', label: '공채', amount: bond.amount, checked: !!o.include.bond },
    { key: 'agent', label: '법정서식대행료 (증인지 포함)', amount: roundWon(o.agentFee), checked: !!o.include.agent },
    { key: 'perf', label: '성능보험비', amount: roundWon(o.perfFee), checked: !!o.include.perf },
    { key: 'reg', label: '등기비', amount: roundWon(o.regFee), checked: !!o.include.reg },
    { key: 'fee', label: `수수료 (${num(o.feeRate)}%)`, amount: fee, checked: !!o.include.fee },
  ];
  const total = items.reduce((s, it) => s + (it.checked ? it.amount : 0), 0);
  return { ...o, tax: t, bond, fee, items, total };
}

/* ---------- 취·등록세 이전비 계산기 ---------- */

export const TAX_DEFAULTS = {
  price: 0,
  carType: 'passenger',
  seats: 'le6',
  region: 'other',
  relief: 'general',
  agentFee: 440_000, // 대행수수료
  witnessFee: 4_000, // 증인지
  perfFee: 0, // 성능보험료
};

export function transferCost(input = {}) {
  const o = { ...TAX_DEFAULTS, ...input };
  const t = acquisitionTax(o);
  const bond = bondAmount(o);
  const rows = [
    { key: 'taxable', label: '과세표준 (VAT제외)', amount: t.taxable, plain: true },
    { key: 'tax', label: `취득세 (${Math.round(t.rate * 100)}%)`, amount: t.tax },
    { key: 'bond', label: '공채', amount: bond.amount },
    { key: 'agent', label: '대행수수료', amount: roundWon(o.agentFee) },
    { key: 'witness', label: '증인지', amount: roundWon(o.witnessFee) },
    { key: 'perf', label: '성능보험료', amount: roundWon(o.perfFee) },
  ];
  // 과세표준은 안내용이라 합계에서 뺍니다.
  const total = rows.filter((r) => !r.plain).reduce((s, r) => s + r.amount, 0);
  return { ...o, tax: t, bond, rows, total, reliefAmount: t.relief };
}

/* ---------- 거래(수익) ---------- */

export const DEAL_KINDS = {
  agency: { label: '알선', tone: 'orange' },
  buy: { label: '매입', tone: 'purple' },
  consign: { label: '위탁', tone: 'blue' },
};

export const DEAL_DEFAULTS = {
  customer: '',
  date: '',
  kind: 'buy',
  plate: '',
  model: '',
  buy: 0,
  sell: 0,
  agency: 0, // 알선수수료
  installment: 0, // 할부수수료
  saleFee: 0, // 매도비
  cost: 0, // 비용
  memo: '',
  deleted: false,
};

export function dealFigures(d) {
  const buy = num(d.buy);
  const sell = num(d.sell);
  const hava = sell - buy;
  const extra = num(d.agency) + num(d.installment) + num(d.saleFee);
  const income = hava + extra;
  const profit = income - num(d.cost);
  return { hava, extra, income, profit };
}

export function dealSummary(list) {
  const s = { count: 0, hava: 0, extra: 0, cost: 0, profit: 0 };
  for (const d of list) {
    const f = dealFigures(d);
    s.count += 1;
    s.hava += f.hava;
    s.extra += f.extra;
    s.cost += num(d.cost);
    s.profit += f.profit;
  }
  return s;
}

/* ---------- 차량판매 견적서 ---------- */

export const SELL_DEFAULTS = {
  customer: '',
  vehicle: '',
  date: '',
  stock: [], // 순정차: [{name, qty, price}]
  custom: [], // 특장: [{name, qty, price}]
  etc: 0, // 기타(말소비용 등)
  validUntil: '',
  memo: '',
};

export function sellEstimate(input = {}) {
  const o = { ...SELL_DEFAULTS, ...input };
  const rows = (list, extraName) =>
    (list || []).map((r, i) => ({
      id: `${extraName}-${i}`,
      name: r.name || '',
      qty: num(r.qty) || 1,
      price: num(r.price),
      amount: (num(r.qty) || 1) * num(r.price),
    }));
  const stock = rows(o.stock, 's');
  const custom = rows(o.custom, 'c');
  const stockTotal = stock.reduce((s, r) => s + r.amount, 0);
  const customTotal = custom.reduce((s, r) => s + r.amount, 0);
  const total = stockTotal + customTotal + num(o.etc);
  return { ...o, stock, custom, stockTotal, customTotal, total };
}

/* ---------- CSV ---------- */

export function toCSV(header, rows) {
  const q = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.map(q).join(','), ...rows.map((r) => r.map(q).join(','))];
  return lines.join('\r\n');
}
