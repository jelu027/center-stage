// The card at the top of the screen while people come down to say hi.
import { $, show, hide } from './dom.js';

export function open(onSkip) {
  $('meetSkip').onclick = onSkip;
  show($('meet'));
}

export function close() {
  hide($('meet'));
}

export function walking(names) {
  $('meetWho').textContent = 'Before you start';
  $('meetLine').textContent =
    `${names} ${names.includes(' and ') ? 'are' : 'is'} coming down to say hi.`;
  $('meetLine').classList.remove('said');
  $('meetListen').hidden = true;
}

export function line(name, text) {
  $('meetWho').textContent = name;
  $('meetLine').textContent = text;
  $('meetLine').classList.add('said');
  $('meetListen').hidden = true;
}

export function listen(name, mic) {
  $('meetPrompt').textContent = mic
    ? `Say hi back to ${name}. Speak into your mic.`
    : `Say hi back to ${name}, then press Next.`;
  $('meetListen').hidden = false;
}

export function level(rms) {
  $('meetMeter').style.width = `${Math.min(100, rms * 900)}%`;
}

// Resolves the next time Next is pressed.
export const next = () =>
  new Promise((resolve) => $('meetNext').addEventListener('click', resolve, { once: true }));
