// ui.js — 화면 공통 도구: 값 표시, 바텀시트, 토스트, 인쇄, 이미지(JPG) 저장, CSV 내려받기.
// 인쇄와 JPG는 같은 문서 정의(doc)를 써서 결과가 서로 같도록 했습니다.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function money(n, { blank = '–' } = {}) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return blank;
  return `${Number(n).toLocaleString('ko-KR')}원`;
}

export function plain(n) {
  if (n === null || n === undefined || n === '') return '0';
  return Number(n).toLocaleString('ko-KR');
}

/* ---------- 토스트 ---------- */

let toastTimer = null;
export function toast(msg) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ---------- 바텀시트 ---------- */
// 시트를 열고 닫을 때 app.js 에 알려(history 항목·뒤로가기 처리) 화면과 히스토리가 어긋나지 않게 합니다.

let sheetEl = null;

function notifySheet(name, detail = {}) {
  document.dispatchEvent(new CustomEvent(`sheet:${name}`, { detail }));
}

/** 시트(모달)가 열려 있는지 */
export function isSheetOpen() {
  return !!sheetEl;
}

function removeSheet() {
  if (sheetEl) sheetEl.remove();
  sheetEl = null;
  document.body.classList.remove('sheet-open');
}

export function openSheet({ title, body, footer = '', onMount, size = '' }) {
  const replacing = !!sheetEl; // 다른 시트 위에 새로 여는 경우
  removeSheet();
  sheetEl = document.createElement('div');
  sheetEl.className = 'sheet-backdrop';
  sheetEl.innerHTML = `
    <div class="sheet ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head">
        <h2>${esc(title)}</h2>
        <button class="icon-btn" type="button" data-sheet-close aria-label="닫기">✕</button>
      </div>
      <div class="sheet-body">${body}</div>
      ${footer ? `<div class="sheet-foot">${footer}</div>` : ''}
    </div>`;
  document.body.appendChild(sheetEl);
  document.body.classList.add('sheet-open');
  sheetEl.addEventListener('click', (e) => {
    if (e.target === sheetEl) closeSheet();
    if (e.target.closest('[data-sheet-close]')) closeSheet();
  });
  if (!replacing) notifySheet('open');
  onMount?.(sheetEl);
  return sheetEl;
}

/** 시트를 닫습니다. opts.viaBack 이면 뒤로가기로 닫힌 것(이미 히스토리 항목이 빠진 상태)입니다. */
export function closeSheet({ viaBack = false } = {}) {
  if (!sheetEl) return;
  removeSheet();
  notifySheet('close', { viaBack });
}

export function confirmAsk(message) {
  return window.confirm(message);
}

/* ---------- 입력 필드 ---------- */

export function field({
  label,
  name,
  value = '',
  type = 'text',
  placeholder = '',
  inputmode = '',
  step = '',
  required = false,
  hint = '',
  min = '',
  max = '',
  money: isMoney = false,
}) {
  const inputType = isMoney ? 'text' : type;
  return `<label class="field">
    <span class="field-label">${esc(label)}${required ? ' <b class="req">*</b>' : ''}</span>
    <input class="input" type="${inputType}" name="${esc(name)}" value="${esc(value)}"
      ${placeholder ? `placeholder="${esc(placeholder)}"` : ''}
      ${isMoney ? 'inputmode="numeric" data-money' : inputmode ? `inputmode="${esc(inputmode)}"` : ''}
      ${step ? `step="${esc(step)}"` : ''}
      ${min !== '' ? `min="${esc(min)}"` : ''}
      ${max !== '' ? `max="${esc(max)}"` : ''}
      ${required ? 'required' : ''} autocomplete="off">
    ${hint ? `<span class="field-hint">${esc(hint)}</span>` : ''}
  </label>`;
}

export function selectField({ label, name, value = '', options = [], hint = '' }) {
  const opts = options
    .map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`)
    .join('');
  return `<label class="field">
    <span class="field-label">${esc(label)}</span>
    <select class="input" name="${esc(name)}">${opts}</select>
    ${hint ? `<span class="field-hint">${esc(hint)}</span>` : ''}
  </label>`;
}

export function textareaField({ label, name, value = '', rows = 3, placeholder = '' }) {
  return `<label class="field">
    <span class="field-label">${esc(label)}</span>
    <textarea class="input" name="${esc(name)}" rows="${rows}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>
  </label>`;
}

export function formData(form) {
  const out = {};
  for (const [k, v] of new FormData(form).entries()) out[k] = typeof v === 'string' ? v.trim() : v;
  return out;
}

/** 금액 입력칸에 천단위 쉼표를 넣어 줍니다. (값을 읽을 때는 num()이 쉼포를 걸러냅니다) */
export function formatMoneyInput(el) {
  const digits = String(el.value || '').replace(/[^0-9]/g, '');
  const next = digits ? Number(digits).toLocaleString('ko-KR') : '';
  if (el.value !== next) {
    el.value = next;
    try {
      el.setSelectionRange(next.length, next.length);
    } catch (e) {
      /* number 입력칸은 무시 */
    }
  }
}

/* ---------- 내려받기 ---------- */

export function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1000);
}

export function downloadText(name, text, mime = 'application/json;charset=utf-8') {
  downloadBlob(name, new Blob([text], { type: mime }));
}

/** 엑셀에서 한글이 깨지지 않도록 BOM을 붙여 CSV 저장 */
export function downloadCSV(name, csv) {
  downloadBlob(name, new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
}

export function stamp(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
}

/* ---------- 문서(인쇄 / JPG) ---------- */
// doc = {
//   title, subtitle, dateText, meta:[{label,value}],
//   blocks:[{type:'kv', rows:[{label,value,strong}]} | {type:'table', head, rows, align} |
//           {type:'total', label, value} | {type:'note', lines} | {type:'section', title} | {type:'spacer', size}],
//   footer
// }

function docToHtml(doc) {
  const meta = doc.meta?.length
    ? `<table class="doc-kv">${doc.meta
        .map((r) => `<tr><th>${esc(r.label)}</th><td>${esc(r.value)}</td></tr>`)
        .join('')}</table>`
    : '';
  const blocks = (doc.blocks || [])
    .map((b) => {
      if (b.type === 'kv') {
        return `<table class="doc-kv">${b.rows
          .map(
            (r) =>
              `<tr class="${r.strong ? 'strong' : ''}"><th>${esc(r.label)}</th><td class="${r.align === 'left' ? 'left' : ''}">${esc(r.value)}</td></tr>`,
          )
          .join('')}</table>`;
      }
      if (b.type === 'table') {
        const head = `<tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>`;
        const rows = b.rows
          .map((r) => `<tr>${r.map((c, i) => `<td class="${i === 0 ? 'left' : ''}">${esc(c)}</td>`).join('')}</tr>`)
          .join('');
        return `<table class="doc-table"><thead>${head}</thead><tbody>${rows}</tbody></table>`;
      }
      if (b.type === 'total') {
        return `<div class="doc-total"><span>${esc(b.label)}</span><b>${esc(b.value)}</b></div>`;
      }
      if (b.type === 'note') {
        return `<div class="doc-note">${b.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
      }
      if (b.type === 'section') return `<h3 class="doc-section">${esc(b.title)}</h3>`;
      if (b.type === 'spacer') return `<div style="height:${Number(b.size) || 12}px"></div>`;
      return '';
    })
    .join('');
  return `<div class="doc">
    <div class="doc-head">
      <h1>${esc(doc.title)}</h1>
      ${doc.subtitle ? `<p class="doc-sub">${esc(doc.subtitle)}</p>` : ''}
      <p class="doc-date">${esc(doc.dateText || '')}</p>
    </div>
    ${meta}${blocks}
    ${doc.footer ? `<p class="doc-foot">${esc(doc.footer)}</p>` : ''}
  </div>`;
}

export function printDoc(doc) {
  let area = $('#print-area');
  if (!area) {
    area = document.createElement('div');
    area.id = 'print-area';
    document.body.appendChild(area);
  }
  area.innerHTML = docToHtml(doc);
  document.body.classList.add('printing');
  const done = () => {
    document.body.classList.remove('printing');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 4000);
}

/* --- JPG 저장: 문서를 캔버스에 직접 그립니다 (외부 라이브러리 없이 동작) --- */

const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
const NAVY = '#0f2a4a';
const INK = '#16233a';
const MUTED = '#6b7a8d';
const LINE = '#dfe5ee';
const SOFT = '#f4f6fa';

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function docToCanvas(doc) {
  const W = 1080;
  const PAD = 72;
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  const inner = W - PAD * 2;
  let y = 0;

  // 먼저 높이 계산
  const parts = [];
  y += 70; // 위 여백
  measure.font = `bold 46px ${FONT}`;
  const titleLines = wrap(measure, doc.title, inner);
  parts.push({ kind: 'title', lines: titleLines, h: titleLines.length * 58 + (doc.subtitle ? 40 : 0) + 52 });
  y += titleLines.length * 58 + (doc.subtitle ? 40 : 0) + 52;

  const meta = doc.meta || [];
  for (const m of meta) {
    measure.font = `28px ${FONT}`;
    parts.push({ kind: 'meta', ...m, h: 62 });
    y += 62;
  }
  if (meta.length) {
    parts.push({ kind: 'space', h: 26 });
    y += 26;
  }

  for (const b of doc.blocks || []) {
    if (b.type === 'kv') {
      const rows = b.rows.map((r) => {
        measure.font = `30px ${FONT}`;
        const labelLines = wrap(measure, r.label, inner * 0.56);
        measure.font = `bold 30px ${FONT}`;
        const valueLines = wrap(measure, r.value, inner * 0.4);
        return { ...r, labelLines, valueLines, h: Math.max(labelLines.length, valueLines.length) * 40 + 22 };
      });
      const h = rows.reduce((s, r) => s + r.h, 0);
      parts.push({ kind: 'kv', rows, h });
      y += h;
    } else if (b.type === 'table') {
      const cols = b.head.length;
      const colW = inner / cols;
      measure.font = `bold 26px ${FONT}`;
      const rows = b.rows.map((r) =>
        r.map((c, i) => {
          measure.font = i === 0 ? `27px ${FONT}` : `27px ${FONT}`;
          return wrap(measure, c, colW - 24);
        }),
      );
      const rowHs = rows.map((cells) => Math.max(...cells.map((c) => c.length)) * 34 + 24);
      const h = 52 + rowHs.reduce((s, v) => s + v, 0);
      parts.push({ kind: 'table', head: b.head, colW, rows, rowHs, h });
      y += h;
    } else if (b.type === 'total') {
      parts.push({ kind: 'total', ...b, h: 96 });
      y += 96;
    } else if (b.type === 'section') {
      parts.push({ kind: 'section', ...b, h: 66 });
      y += 66;
    } else if (b.type === 'note') {
      measure.font = `24px ${FONT}`;
      const lines = b.lines.flatMap((l) => wrap(measure, l, inner - 20));
      const h = lines.length * 36 + 32;
      parts.push({ kind: 'note', lines, h });
      y += h;
    } else if (b.type === 'spacer') {
      parts.push({ kind: 'space', h: Number(b.size) || 12 });
      y += Number(b.size) || 12;
    }
  }

  if (doc.footer) {
    measure.font = `24px ${FONT}`;
    const lines = wrap(measure, doc.footer, inner);
    parts.push({ kind: 'footer', lines, h: lines.length * 34 + 50 });
    y += lines.length * 34 + 50;
  }
  const H = y + 80;

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';

  let cur = 70;
  for (const p of parts) {
    if (p.kind === 'title') {
      ctx.fillStyle = NAVY;
      ctx.font = `bold 46px ${FONT}`;
      for (const line of p.lines) {
        ctx.fillText(line, PAD, cur);
        cur += 58;
      }
      if (doc.subtitle) {
        ctx.fillStyle = MUTED;
        ctx.font = `27px ${FONT}`;
        ctx.fillText(doc.subtitle, PAD, cur);
        cur += 40;
      }
      ctx.fillStyle = '#c9d3e2';
      ctx.fillRect(PAD, cur + 6, inner, 2);
      cur += 52;
    } else if (p.kind === 'meta') {
      ctx.fillStyle = MUTED;
      ctx.font = `26px ${FONT}`;
      ctx.fillText(p.label, PAD, cur + 12);
      ctx.fillStyle = INK;
      ctx.font = `bold 28px ${FONT}`;
      const vlines = wrap(ctx, p.value, inner * 0.62);
      ctx.fillText(vlines[0] || '', PAD + inner * 0.36, cur + 12);
      cur += p.h;
      ctx.fillStyle = LINE;
      ctx.fillRect(PAD, cur - 1, inner, 1);
    } else if (p.kind === 'kv') {
      for (const r of p.rows) {
        if (r.plain) ctx.fillStyle = SOFT;
        else ctx.fillStyle = 'rgba(0,0,0,0)';
        if (r.plain) ctx.fillRect(PAD, cur, inner, r.h);
        ctx.fillStyle = r.section ? NAVY : '#33425a';
        ctx.font = `27px ${FONT}`;
        r.labelLines.forEach((l, i) => ctx.fillText(l, PAD + 14, cur + 12 + i * 40));
        ctx.fillStyle = r.strong ? NAVY : INK;
        ctx.font = `bold 29px ${FONT}`;
        ctx.textAlign = 'right';
        r.valueLines.forEach((l, i) => ctx.fillText(l, PAD + inner - 14, cur + 12 + i * 40));
        ctx.textAlign = 'left';
        cur += r.h;
        ctx.fillStyle = LINE;
        ctx.fillRect(PAD, cur - 1, inner, 1);
      }
    } else if (p.kind === 'table') {
      ctx.fillStyle = SOFT;
      ctx.fillRect(PAD, cur, inner, 52);
      ctx.fillStyle = '#4a5a70';
      ctx.font = `bold 25px ${FONT}`;
      p.head.forEach((h, i) => {
        const text = h;
        const w = ctx.measureText(text).width;
        const x = i === 0 ? PAD + 14 : PAD + p.colW * i + p.colW - 14 - w;
        ctx.fillText(text, x, cur + 14);
      });
      cur += 52;
      p.rows.forEach((cells, ri) => {
        cells.forEach((lines, ci) => {
          ctx.fillStyle = INK;
          ctx.font = ci === 0 ? `27px ${FONT}` : `27px ${FONT}`;
          lines.forEach((l, li) => {
            if (ci === 0) {
              ctx.textAlign = 'left';
              ctx.fillText(l, PAD + 14, cur + 12 + li * 34);
            } else {
              const w = ctx.measureText(l).width;
              ctx.fillText(l, PAD + p.colW * ci + p.colW - 14 - w, cur + 12 + li * 34);
            }
          });
        });
        cur += p.rowHs[ri];
        ctx.fillStyle = LINE;
        ctx.fillRect(PAD, cur - 1, inner, 1);
      });
    } else if (p.kind === 'total') {
      ctx.fillStyle = NAVY;
      ctx.fillRect(PAD, cur, inner, 84);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 32px ${FONT}`;
      ctx.fillText(p.label, PAD + 24, cur + 26);
      ctx.font = `bold 38px ${FONT}`;
      const w = ctx.measureText(p.value).width;
      ctx.fillText(p.value, PAD + inner - 24 - w, cur + 22);
      cur += 96;
    } else if (p.kind === 'section') {
      ctx.fillStyle = '#e8eef8';
      ctx.fillRect(PAD, cur, inner, 46);
      ctx.fillStyle = NAVY;
      ctx.font = `bold 28px ${FONT}`;
      ctx.fillText(p.title, PAD + 14, cur + 10);
      cur += 66;
    } else if (p.kind === 'note') {
      ctx.fillStyle = '#fdf8e8';
      ctx.fillRect(PAD, cur, inner, p.h - 8);
      ctx.fillStyle = '#7a6636';
      ctx.font = `23px ${FONT}`;
      p.lines.forEach((l, i) => ctx.fillText(l, PAD + 18, cur + 16 + i * 36));
      cur += p.h;
    } else if (p.kind === 'space') {
      cur += p.h;
    } else if (p.kind === 'footer') {
      ctx.fillStyle = MUTED;
      ctx.font = `23px ${FONT}`;
      p.lines.forEach((l, i) => ctx.fillText(l, PAD, cur + i * 34));
      cur += p.h;
    }
  }
  return canvas;
}

export function saveDocAsImage(doc, filename, type = 'image/jpeg') {
  const canvas = docToCanvas(doc);
  const ext = type === 'image/png' ? 'png' : 'jpg';
  canvas.toBlob(
    (blob) => {
      if (!blob) {
        toast('이미지를 만들지 못했습니다.');
        return;
      }
      downloadBlob(`${filename}.${ext}`, blob);
      toast(`${ext.toUpperCase()} 이미지로 저장했습니다.`);
    },
    type,
    0.92,
  );
}

/** 이미지 저장 방식 선택 시트 */
export function askImageOrPrint(doc, filename) {
  openSheet({
    title: '내보내기',
    body: `<div class="mini-actions">
      <button type="button" class="btn primary block" data-export="jpg">JPG 이미지로 저장</button>
      <button type="button" class="btn block" data-export="png">PNG 이미지로 저장</button>
      <button type="button" class="btn block" data-export="print">인쇄하기 (A4)</button>
    </div>
    <p class="hint-text">이미지 저장은 이 기기의 다운로드 폴더에 들어갑니다. 카카오톡·문자로 바로 보낼 때 편합니다.</p>`,
    onMount(sheet) {
      sheet.querySelector('[data-export="jpg"]').addEventListener('click', () => {
        saveDocAsImage(doc, filename, 'image/jpeg');
        closeSheet();
      });
      sheet.querySelector('[data-export="png"]').addEventListener('click', () => {
        saveDocAsImage(doc, filename, 'image/png');
        closeSheet();
      });
      sheet.querySelector('[data-export="print"]').addEventListener('click', () => {
        closeSheet();
        setTimeout(() => printDoc(doc), 120);
      });
    },
  });
}
