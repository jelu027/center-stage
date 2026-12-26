// Developer helpers controlled by the address bar.
//   #view-4   open the theatre with rung 4 (100 people) watching you, skipping the setup panel
//   #prep     open the "Before you go on" sheet straight away
//   #hud      show the live stats, #report shows a sample report (design previews)
//   #debug    show console messages on screen

// The rung (0–3) asked for by #view-N, or null.
export function previewRung() {
  const m = /view(?:=theatre)?-?(\d)?(?:&|$)/.exec(location.hash);
  if (!m) return null;
  return Math.min(3, Math.max(0, Number(m[1] || 4) - 1));
}

export function installDebugConsole() {
  if (!location.hash.includes('debug')) return;
  const box = document.createElement('pre');
  box.style.cssText =
    'position:fixed;left:8px;top:8px;z-index:99;max-width:60%;white-space:pre-wrap;' +
    'color:#0f0;font:11px monospace;background:rgba(0,0,0,.6)';
  document.body.appendChild(box);
  for (const level of ['log', 'warn', 'error']) {
    const original = console[level];
    console[level] = (...args) => {
      box.textContent += `${level[0]} ${args.join(' ')}\n`;
      original.apply(console, args);
    };
  }
  window.addEventListener('error', (e) => {
    box.textContent += `ERR ${e.message}\n`;
  });
}
