// components.js — 여러 화면이 함께 쓰는 조각들

import { esc, money } from './ui.js';
import { dday, fmtDate } from './store.js';

export function pageHead({ eyebrow = '', title, sub = '', back = '', actions = '' }) {
  return `<div class="page-head">
    ${back ? `<a class="back-link" href="${esc(back)}">← <span>${esc(backLabel(back))}</span></a>` : ''}
    ${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}
    <h1 class="page-title">${title}</h1>
    ${sub ? `<p class="page-sub">${esc(sub)}</p>` : ''}
    ${actions ? `<div class="page-actions">${actions}</div>` : ''}
  </div>`;
}

function backLabel(href) {
  if (href.includes('/stock')) return '차량 현황';
  if (href.includes('/deals')) return '수익 관리';
  if (href.includes('/home')) return '홈';
  return '뒤로';
}

export function statCard({ label, value, sub = '', tone = '' }) {
  return `<div class="stat-card ${tone}">
    <div class="stat-label">${esc(label)}</div>
    <div class="stat-value">${value}</div>
    ${sub ? `<div class="stat-sub">${esc(sub)}</div>` : ''}
  </div>`;
}

export function badge(text, tone = 'gray') {
  return `<span class="badge ${tone}">${esc(text)}</span>`;
}

export function ddayChip(isoDate) {
  const d = isoDate ? dday(daysFrom(isoDate)) : dday(null);
  return `<span class="chip ${d.tone}">${d.text}</span>`;
}

function daysFrom(iso) {
  const t = new Date();
  const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const a = new Date(`${today}T00:00:00`);
  const b = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(b.getTime())) return null;
  return Math.round((b - a) / 86400000);
}

export function moduleCard({ code, title, desc, href, tone = 'green', icon = '📄' }) {
  return `<a class="module-card ${tone}" href="${esc(href)}">
    <div class="module-top"><span class="module-code">${esc(code)}</span><span class="module-icon">${icon}</span></div>
    <div class="module-title">${esc(title)}</div>
    <div class="module-desc">${esc(desc)}</div>
    <div class="module-foot">열기 <span>→</span></div>
  </a>`;
}

export function emptyState({ icon = '📄', title, desc = '', action = '' }) {
  return `<div class="empty-state">
    <div class="empty-icon">${icon}</div>
    <div class="empty-title">${esc(title)}</div>
    ${desc ? `<div class="empty-desc">${esc(desc)}</div>` : ''}
    ${action}
  </div>`;
}

export function kvRow(label, value, { tone = '', strong = false } = {}) {
  return `<div class="kv-row ${strong ? 'strong' : ''}">
    <span class="kv-label">${esc(label)}</span>
    <span class="kv-value ${tone}">${value}</span>
  </div>`;
}

export function dateLine(label, iso, chip = '') {
  return `<div class="kv-row">
    <span class="kv-label">${esc(label)}</span>
    <span class="kv-value">${iso ? esc(fmtDate(iso)) : '–'} ${chip}</span>
  </div>`;
}

export function money0(n) {
  return n === null || n === undefined || n === '' ? '–' : money(n);
}

export function tabs(items, active) {
  return `<div class="tabs">${items
    .map((t) => `<button type="button" class="tab ${t.key === active ? 'active' : ''}" data-tab="${esc(t.key)}">${esc(t.label)}</button>`)
    .join('')}</div>`;
}
