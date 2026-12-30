'use strict';
/* Music from the first moment: starts the main menu theme (music/menu.js) while the game is still loading. game.js takes over the same sound output later.
   Browsers keep a page silent until the first click or key press. When that is so, a small line on the loading screen says it, and the first press starts the music. */
window.SKYOPEN = (() => {
  const M = window.SKYMUSIC, S = window.SKYSOUND, hint = document.getElementById('tSnd'), EV = ['pointerdown', 'pointerup', 'click', 'keydown']; let AC = null, bus = null;
  const heard = () => S.st.all.on && S.st.music.on && S.st.all.v > 0 && S.st.music.v > 0;
  const show = () => { if (hint) hint.hidden = !AC || AC.state === 'running' || !heard(); };
  const wake = () => { if (AC && AC.state !== 'running') { const p = AC.resume(); if (p && p.catch) p.catch(() => {}); } };
  const state = () => { show(); if (AC.state === 'running') EV.forEach(e => removeEventListener(e, wake, true)); };
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); bus = S.init(AC); M.init(AC, bus.music); M.want('menu');
    EV.forEach(e => addEventListener(e, wake, true)); AC.addEventListener('statechange', state); wake(); setTimeout(state, 400);
  } catch (e) { AC = null; bus = null; }
  return { get ctx() { return AC; }, get bus() { return bus; } };
})();
