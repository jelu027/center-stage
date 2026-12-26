// DOM helpers for the panels, toasts and formatted values.

export const $ = (id) => document.getElementById(id);

// 75 -> "1:15"
export function formatTime(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function escapeHtml(text) {
  return text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
}

let toastTimer = null;
export function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 4500);
}

// Panels fade in and out with the `away` class.
export function show(el) {
  el.hidden = false;
  requestAnimationFrame(() => el.classList.remove('away'));
}

export function hide(el) {
  el.classList.add('away');
  setTimeout(() => {
    el.hidden = true;
  }, 450);
}

// Highlight the chosen button in a segmented control.
export function setSegment(groupId, attr, value) {
  for (const b of document.querySelectorAll(`#${groupId} button`)) {
    b.classList.toggle('on', b.dataset[attr] === String(value));
  }
}
