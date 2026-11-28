// views/forms.js — 차량·정비기록 입력 시트 (여러 화면에서 함께 사용)

import { store, CATEGORIES, STATUS_LABEL, RECORD_TYPES, isoToday } from '../store.js';
import { openSheet, closeSheet, field, selectField, textareaField, formData, toast, esc, plain } from '../ui.js';

const catOpts = Object.entries(CATEGORIES).map(([value, v]) => ({ value, label: v.label }));
const statusOpts = ['owned', 'on_sale', 'sold'].map((k) => ({ value: k, label: STATUS_LABEL[k] }));
const typeOpts = Object.entries(RECORD_TYPES).map(([value, v]) => ({ value, label: v.label }));

export function openVehicleSheet({ vehicle = null, onSaved } = {}) {
  const v = vehicle || {};
  const ins = v.insurance || {};
  const insp = v.inspection || {};
  const pur = v.purchase || {};
  const sal = v.sale || {};
  const mil = v.mileage || {};

  const body = `<form id="vehicle-form" class="form-inline" novalidate>
    <div class="form-block">
      <div class="form-block-title">기본 정보</div>
      <div class="grid-2">
        ${field({ label: '차량번호', name: 'plate', value: v.plate || '', placeholder: '12가3456', required: true })}
        ${field({ label: '연식', name: 'year', value: v.year || '', type: 'number', inputmode: 'numeric', placeholder: '2015' })}
      </div>
      ${field({ label: '차명', name: 'model', value: v.model || '', placeholder: '예: 기아 올뉴카니발 하이리무진' })}
      <div class="grid-2">
        ${selectField({ label: '분류', name: 'category', value: v.category || 'passenger', options: catOpts })}
        ${selectField({ label: '상태', name: 'status', value: v.status === 'trash' ? 'owned' : v.status || 'owned', options: statusOpts })}
      </div>
      <div class="grid-2">
        ${field({ label: '최근 주행거리(km)', name: 'mileage', value: mil.value ?? '', type: 'number', inputmode: 'numeric' })}
        ${field({ label: '주행거리 기록일', name: 'mileageDate', value: mil.date || '', type: 'date' })}
      </div>
    </div>

    <div class="form-block">
      <div class="form-block-title">보험</div>
      <div class="grid-2">
        ${field({ label: '보험사', name: 'insCompany', value: ins.company || '', placeholder: '현대해상' })}
        ${field({ label: '상품명', name: 'insProduct', value: ins.product || '', placeholder: 'Hicar 개인용' })}
      </div>
      <div class="grid-2">
        ${field({ label: '보험 시작일', name: 'insStart', value: ins.start || '', type: 'date' })}
        ${field({ label: '보험 만기일', name: 'insExpiry', value: ins.expiry || '', type: 'date' })}
      </div>
      ${field({ label: '보험 메모', name: 'insMemo', value: ins.memo || '', placeholder: '담보 범위·특약 등' })}
    </div>

    <div class="form-block">
      <div class="form-block-title">자동차검사</div>
      <div class="grid-2">
        ${field({ label: '검사가능기간 시작', name: 'inspFrom', value: insp.validFrom || '', type: 'date' })}
        ${field({ label: '검사 마감일', name: 'inspTo', value: insp.validTo || '', type: 'date', hint: '검사가능기간 마지막 날' })}
      </div>
      ${field({ label: '검사 유효기간 만료일', name: 'inspExpires', value: insp.expires || '', type: 'date' })}
      ${field({ label: '검사 메모', name: 'inspMemo', value: insp.memo || '' })}
    </div>

    <div class="form-block">
      <div class="form-block-title">매입·판매</div>
      <div class="grid-2">
        ${field({ label: '매입일', name: 'purDate', value: pur.date || '', type: 'date' })}
        ${field({ label: '매입가', name: 'purPrice', value: pur.price ? plain(pur.price) : '', money: true })}
      </div>
      <div class="grid-2">
        ${field({ label: '판매일', name: 'saleDate', value: sal.date || '', type: 'date' })}
        ${field({ label: '판매가', name: 'salePrice', value: sal.price ? plain(sal.price) : '', money: true })}
      </div>
      ${field({ label: '판매 메모', name: 'saleMemo', value: sal.memo || '', placeholder: '매물 설명·문의 내역 등' })}
    </div>

    ${textareaField({ label: '차량 메모', name: 'memo', value: v.memo || '', rows: 3 })}
  </form>`;

  openSheet({
    title: vehicle ? '차량 수정' : '차량 신규 등록',
    body,
    footer: `<button class="btn ghost" type="button" data-sheet-close>취소</button>
      <button class="btn primary" type="submit" form="vehicle-form">저장</button>`,
    onMount(sheet) {
      const form = sheet.querySelector('#vehicle-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = formData(form);
        if (!fd.plate) {
          toast('차량번호를 적어 주세요.');
          form.querySelector('[name="plate"]').focus();
          return;
        }
        const saved = store.saveVehicle({
          ...(vehicle || {}),
          id: vehicle?.id,
          plate: fd.plate,
          model: fd.model,
          year: fd.year,
          category: fd.category,
          status: fd.status,
          insurance: {
            company: fd.insCompany,
            product: fd.insProduct,
            start: fd.insStart,
            expiry: fd.insExpiry,
            memo: fd.insMemo,
          },
          inspection: {
            validFrom: fd.inspFrom,
            validTo: fd.inspTo,
            expires: fd.inspExpires,
            memo: fd.inspMemo,
          },
          mileage: { value: fd.mileage, date: fd.mileageDate },
          purchase: { date: fd.purDate, price: fd.purPrice, memo: pur.memo || '' },
          sale: { date: fd.saleDate, price: fd.salePrice, buyer: sal.buyer || '', memo: fd.saleMemo },
          memo: fd.memo,
        });
        closeSheet();
        toast(vehicle ? '차량 정보를 저장했습니다.' : '차량을 등록했습니다.');
        onSaved?.(saved);
      });
    },
  });
}

export function openRecordSheet({ vehicleId, record = null, onSaved } = {}) {
  const r = record || {};
  const body = `<form id="record-form" class="form-inline" novalidate>
    <div class="grid-2">
      ${field({ label: '날짜', name: 'date', value: r.date || isoToday(), type: 'date', required: true })}
      ${selectField({ label: '분류', name: 'type', value: r.type || 'oil', options: typeOpts })}
    </div>
    ${field({ label: '항목', name: 'item', value: r.item || '', placeholder: '예: 엔진오일 교환', required: true })}
    <div class="grid-2">
      ${field({ label: '주행거리(km)', name: 'mileage', value: r.mileage ?? '', type: 'number', inputmode: 'numeric' })}
      ${field({ label: '비용(원)', name: 'cost', value: r.cost ?? '', type: 'number', inputmode: 'numeric' })}
    </div>
    ${field({ label: '정비소', name: 'shop', value: r.shop || '', placeholder: '정비소 이름' })}
    ${textareaField({ label: '메모', name: 'memo', value: r.memo || '', rows: 2 })}
    ${record ? `<button type="button" class="btn danger-ghost block" data-del>이 기록 삭제</button>` : ''}
  </form>`;

  openSheet({
    title: record ? '정비 기록 수정' : '정비·지출 추가',
    body,
    footer: `<button class="btn ghost" type="button" data-sheet-close>취소</button>
      <button class="btn primary" type="submit" form="record-form">저장</button>`,
    onMount(sheet) {
      const form = sheet.querySelector('#record-form');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = formData(form);
        if (!fd.item) {
          toast('항목을 적어 주세요.');
          return;
        }
        store.saveRecord({
          ...(record || {}),
          id: record?.id,
          vehicleId,
          date: fd.date,
          type: fd.type,
          item: fd.item,
          mileage: fd.mileage,
          cost: fd.cost,
          shop: fd.shop,
          memo: fd.memo,
        });
        closeSheet();
        toast(record ? '기록을 수정했습니다.' : '기록을 추가했습니다.');
        onSaved?.();
      });
      form.querySelector('[data-del]')?.addEventListener('click', () => {
        if (!window.confirm('이 정비 기록을 삭제할까요?')) return;
        store.deleteRecord(record.id);
        closeSheet();
        toast('삭제했습니다.');
        onSaved?.();
      });
    },
  });
}

/** 차량 상태를 바꾸는 확인 시트 */
export function openStatusSheet({ vehicle, onDone } = {}) {
  const options = [
    { key: 'owned', label: '보유', desc: '내가 타고 있는 차량' },
    { key: 'on_sale', label: '판매중', desc: '매물로 올린 차량' },
    { key: 'sold', label: '판매완료', desc: '판매가 끝난 차량' },
    { key: 'trash', label: '휴지통으로', desc: '목록에서 숨깁니다 (복원 가능)' },
  ];
  openSheet({
    title: '상태 변경',
    body: `<div class="mini-actions">${options
      .map(
        (o) => `<button type="button" class="btn block ${vehicle.status === o.key ? 'primary' : ''}" data-status="${o.key}">
          <b>${esc(o.label)}</b><small>${esc(o.desc)}</small>
        </button>`,
      )
      .join('')}</div>
      <button type="button" class="btn danger-ghost block" data-hard-delete>영구 삭제 (되돌릴 수 없음)</button>`,
    onMount(sheet) {
      sheet.querySelectorAll('[data-status]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.setStatus(vehicle.id, btn.dataset.status);
          closeSheet();
          toast(`‘${STATUS_LABEL[btn.dataset.status]}’ 상태로 바꿨습니다.`);
          onDone?.();
        });
      });
      sheet.querySelector('[data-hard-delete]').addEventListener('click', () => {
        if (!window.confirm('차량과 정비 기록을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?')) return;
        store.deleteVehicle(vehicle.id);
        closeSheet();
        toast('삭제했습니다.');
        onDone?.({ deleted: true });
      });
    },
  });
}
