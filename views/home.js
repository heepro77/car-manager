// views/home.js — 홈 대시보드: 보험·검사 마감 알림 + 5개 모듈 + 이번 달 요약

import {
  store,
  summarize,
  dueItems,
  todayLabel,
  monthKey,
  isoToday,
  comma,
  fmtDate,
  latestMileage,
  RECORD_TYPES,
} from '../store.js';
import { dealSummary } from '../calc.js';
import { esc } from '../ui.js';
import { canEdit } from '../mode.js';
import { moduleCard } from '../components.js';

export function render() {
  const s = store.state;
  const sum = summarize(s.vehicles);
  const alerts = dueItems(s.vehicles);
  const mk = monthKey(isoToday());

  const activeDeals = store.listDeals({ tab: 'active' });
  const monthDeals = activeDeals.filter((d) => monthKey(d.date) === mk);
  const mSum = dealSummary(monthDeals);
  const monthCost = s.records
    .filter((r) => monthKey(r.date) === mk)
    .reduce((a, r) => a + (Number(r.cost) || 0), 0);
  const recentRecords = store.listRecords({}).slice(0, 3);

  const alertHtml = alerts.length
    ? `<ul class="alert-list">${alerts
        .map(
          (a) => `<li>
          <a class="alert-row" href="#/vehicle/${esc(a.vehicleId)}">
            <span class="alert-kind ${a.kind}">${a.kind === 'insurance' ? '보험' : '검사'}</span>
            <span class="alert-body">
              <b class="alert-plate">${esc(a.plate)}</b>
              <span class="alert-meta">${esc(a.label)} · ${esc(fmtDate(a.date))}${a.note ? ` · ${esc(a.note)}` : ''}</span>
            </span>
            <span class="chip ${a.days <= 7 || a.days < 0 ? 'danger' : 'warn'}">${a.days < 0 ? `D+${Math.abs(a.days)}` : a.days === 0 ? 'D-DAY' : `D-${a.days}`}</span>
          </a>
        </li>`,
        )
        .join('')}</ul>`
    : `<p class="empty-line">30일 안에 만기되는 보험이나 검사가 없습니다.</p>`;

  return `
  <section class="hero">
    <div class="hero-row">
      <div class="hero-brand">
        <span class="hero-logo">🚘</span>
        <div>
          <div class="hero-title">차량 관리</div>
          <div class="hero-date">${esc(todayLabel())}</div>
        </div>
      </div>
      <a class="hero-link" href="#/quotes">전체 견적 이력</a>
    </div>
    <div class="hero-chips">
      <span>보유 <b>${sum.total}</b>대</span>
      <span>판매중 <b>${sum.onSale}</b>대</span>
      <span>이번 달 이익 <b>${comma(mSum.profit)}</b>원</span>
    </div>
  </section>

  <div class="page-body">
    <section class="card alert-card">
      <div class="card-head-row">
        <div class="card-title">🔔 내 보유차량 보험·검사 마감</div>
        <span class="pill ${alerts.length ? 'danger' : 'gray'}">${alerts.length}건</span>
      </div>
      ${alertHtml}
    </section>

    <div class="module-grid">
      ${moduleCard({ code: 'A', title: '차량구입 견적서', desc: '구입 비용 계산과 견적서 인쇄·JPG', href: '#/buy', tone: 'green', icon: '📋' })}
      ${moduleCard({ code: 'B', title: '취·등록세 계산', desc: '차종·지역별 취득세·공채 자동 계산', href: '#/tax', tone: 'blue', icon: '🧮' })}
      ${moduleCard({ code: 'C', title: '수익 관리', desc: '매입·위탁·알선 거래 정산과 이익', href: '#/deals', tone: 'purple', icon: '💵' })}
      ${moduleCard({ code: 'D', title: '차량 현황', desc: `매입·판매·손익 종합 관리 (보유 ${sum.total}대)`, href: '#/stock', tone: 'red', icon: '🚚' })}
      ${moduleCard({ code: 'E', title: '차량판매 견적서', desc: '순정차·특장 항목 자유 입력', href: '#/sell', tone: 'orange', icon: '📝' })}
      ${moduleCard({ code: 'F', title: canEdit() ? '설정·백업' : '설정', desc: canEdit() ? 'JSON 백업·복원, 엑셀(CSV) 내보내기' : '동기화 상태·데이터 현황', href: '#/settings', tone: 'gray', icon: '⚙️' })}
      ${
        canEdit()
          ? moduleCard({ code: 'G', title: '채널 관리', desc: `차량별 홍보 채널 ${store.listChannels().length}곳 등록 현황·매물 글`, href: '#/channels', tone: 'blue', icon: '📢' })
          : ''
      }
    </div>

    <section class="card">
      <div class="card-head-row">
        <div class="card-title">이번 달 (${esc(isoToday().slice(5, 7).replace(/^0/, ''))}월)</div>
        <a class="text-link" href="#/deals">수익 관리 →</a>
      </div>
      <div class="mini-grid">
        <div class="mini"><span>거래</span><b>${mSum.count}<em>건</em></b></div>
        <div class="mini"><span>이익</span><b>${comma(mSum.profit)}<em>원</em></b></div>
        <div class="mini"><span>차량 지출</span><b>${comma(monthCost)}<em>원</em></b></div>
      </div>
    </section>

    <section class="card">
      <div class="card-head-row">
        <div class="card-title">최근 정비·지출</div>
        <a class="text-link" href="#/records">전체 보기 →</a>
      </div>
      ${
        recentRecords.length
          ? `<ul class="record-list">${recentRecords
              .map((r) => {
                const v = store.getVehicle(r.vehicleId);
                return `<li class="record-row">
                  <div class="record-main">
                    <div class="record-title">${esc(r.item)}</div>
                    <div class="record-meta">${esc(fmtDate(r.date))} · ${esc(v ? v.plate : '차량 없음')} · ${esc(RECORD_TYPES[r.type]?.label || '기타')}${r.mileage ? ` · ${comma(r.mileage)}km` : ''}</div>
                  </div>
                  <div class="record-cost">${r.cost ? `${comma(r.cost)}원` : '–'}</div>
                </li>`;
              })
              .join('')}</ul>`
          : `<p class="empty-line">기록이 없습니다. 차량 상세에서 정비·오일 교환을 추가해 보세요.</p>`
      }
    </section>
  </div>`;
}
