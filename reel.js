/* Reel Stopper UI. Skill game: reels move at a fixed, known speed; YOUR taps decide where each one stops. */
(function () {
  'use strict';
  var P = window.PTDB, A = P.ARC, M = P.money;
  var SVG = {
    cherry: '<circle cx="18" cy="40" r="11" fill="#f0506e" stroke="#3b2a5a" stroke-width="3.5"/><circle cx="38" cy="42" r="11" fill="#f0506e" stroke="#3b2a5a" stroke-width="3.5"/><path d="M18 30 Q26 8 42 8 M38 32 Q38 16 42 8" fill="none" stroke="#3b2a5a" stroke-width="3.5" stroke-linecap="round"/><path d="M42 8 q8 -2 10 6 q-8 4 -10 -6" fill="#56d9a8" stroke="#3b2a5a" stroke-width="3"/>',
    lemon: '<ellipse cx="28" cy="32" rx="22" ry="16" fill="#ffe45c" stroke="#3b2a5a" stroke-width="3.5"/><path d="M6 32 q-4 -2 -2 -5 M50 32 q4 -2 2 -5" fill="none" stroke="#3b2a5a" stroke-width="3.5" stroke-linecap="round"/><path d="M34 18 q8 -8 14 -4 q-4 8 -14 4" fill="#56d9a8" stroke="#3b2a5a" stroke-width="3"/>',
    bell: '<path d="M10 42 Q12 14 28 12 Q44 14 46 42 Z" fill="#ffc93c" stroke="#3b2a5a" stroke-width="3.5" stroke-linejoin="round"/><circle cx="28" cy="48" r="5" fill="#d47a00" stroke="#3b2a5a" stroke-width="3"/><circle cx="28" cy="9" r="3.5" fill="#ffc93c" stroke="#3b2a5a" stroke-width="3"/>',
    star: '<path d="M28 6 L34 22 L51 23 L38 34 L42 51 L28 42 L14 51 L18 34 L5 23 L22 22 Z" fill="#ffc93c" stroke="#3b2a5a" stroke-width="3.5" stroke-linejoin="round"/>',
    seven: '<rect x="6" y="6" width="44" height="44" rx="12" fill="#ff7eb3" stroke="#3b2a5a" stroke-width="3.5"/><text x="28" y="42" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="36" fill="#fff" stroke="#3b2a5a" stroke-width="2">7</text>',
    diamond: '<path d="M14 12 H42 L52 26 L28 52 L4 26 Z" fill="#5cb8ff" stroke="#3b2a5a" stroke-width="3.5" stroke-linejoin="round"/><path d="M4 26 H52 M20 12 L16 26 L28 52 L40 26 L36 12" fill="none" stroke="#3b2a5a" stroke-width="2.5" stroke-linejoin="round"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 56 56" class="ricon">' + SVG[n] + '</svg>'; }
  window.ReelIcons = icon;

  /* open(S, host, hooks): host = element; hooks.onChange() to refresh HUD, hooks.onLeave(net) */
  window.Reel = {
    open: function (S, host, hooks) {
      var tier = 0, n = 0, net = 0, state = 'idle', stopped = [], pos = [0, 0, 0], t0 = 0, raf = 0, resTimer = 0, H = 74, dead = false;
      host.innerHTML = '<div class="mini-host">' +
        '<div class="mg-title">REEL STOPPER</div><div class="mg-sub">Pick a bet, press SPIN, then tap STOP three times. Line up three of the same!</div>' +
        '<div class="reels" id="rl"></div>' +
        '<div class="mg-score" id="rmsg">Choose your bet</div>' +
        '<div class="btns" id="rtier" style="width:100%"></div>' +
        '<button class="btn big gold" id="rgo" style="margin:4px 0">SPIN</button>' +
        '<div class="rrow"><span id="rstat"></span><button class="btn small" id="rleave">LEAVE</button></div>' +
        '<div class="rpay" id="rpay"></div></div>';
      var rl = host.querySelector('#rl'), msg = host.querySelector('#rmsg'), go = host.querySelector('#rgo'), stat = host.querySelector('#rstat');
      for (var r = 0; r < 3; r++) { var c = document.createElement('div'); c.className = 'reel'; c.innerHTML = '<div class="rwin"></div>'; rl.appendChild(c); }
      var cols = rl.querySelectorAll('.reel');
      var line = document.createElement('div'); line.className = 'payline'; rl.appendChild(line);
      host.querySelector('#rpay').innerHTML = A.icons.map(function (i) { return '<span class="pchip">' + icon(i) + 'x' + A.mult[i] + '</span>'; }).join('');
      function bet() { return P.arcBet(S, tier); }
      function tiers() {
        var t = host.querySelector('#rtier'); t.innerHTML = '';
        A.tiers.forEach(function (x, i) {
          var b = document.createElement('button'); b.className = 'btn small' + (i === tier ? ' grape' : ''); b.textContent = M(x.b * P.arcScale(S)) + (x.bonus > 1 ? '  +' + Math.round((x.bonus - 1) * 100) + '%' : '');
          b.disabled = state === 'spin'; b.onclick = function () { tier = i; tiers(); upd(); }; t.appendChild(b);
        });
      }
      function upd() { stat.textContent = 'Spin ' + (n + 1) + '  |  Session ' + (net >= 0 ? '+' : '') + M(net) + '  |  Cash ' + M(S.cash); go.textContent = state === 'spin' ? 'STOP' : 'SPIN (' + M(bet()) + ')'; go.className = 'btn big ' + (state === 'spin' ? 'pink' : 'gold'); }
      function draw() {
        for (var i = 0; i < 3; i++) {
          var c = cols[i], cen = Math.round(pos[i]), html = '<div class="rwin"></div>';
          for (var k = cen - 2; k <= cen + 2; k++) html += '<div class="rcell" style="transform:translateY(' + ((pos[i] - k) * H + H) + 'px)">' + icon(A.strips[i][((k % 12) + 12) % 12]) + '</div>';
          c.innerHTML = html;
        }
      }
      function frame() {
        if (dead) return; var t = (performance.now() - t0) / 1000, sp = P.arcSpeed(n, tier);
        for (var i = 0; i < 3; i++) if (stopped[i] == null) pos[i] = t * sp; else pos[i] = stopped[i];
        draw(); raf = requestAnimationFrame(frame);
      }
      function startSpin() {
        if (!P.arcSpinCost(S, tier)) { msg.textContent = 'Not enough cash for that bet'; return; }
        net -= bet(); stopped = []; pos = [0, 0, 0]; state = 'spin'; t0 = performance.now(); msg.textContent = 'Tap STOP on reel 1'; tiers(); upd(); hooks.onChange(); cancelAnimationFrame(raf); frame();
      }
      function stop() {
        var i = stopped.length, t = (performance.now() - t0) / 1000;
        stopped.push(Math.round(t * P.arcSpeed(n, tier))); pos[i] = stopped[i]; draw();
        if (stopped.length < 3) { msg.textContent = 'Tap STOP on reel ' + (stopped.length + 1); return; }
        cancelAnimationFrame(raf); state = 'idle';
        var icons = [0, 1, 2].map(function (j) { return P.arcIconAt(j, stopped[j]); }), res = P.arcPayout(S, icons, tier);
        if (res.pay) { P.arcCollect(S, res.pay); net += res.pay; }
        n++; P.save(S);
        msg.innerHTML = res.kind === 'three' ? '<span class="up">THREE ' + (res.icon === 'cherry' ? 'CHERRIES' : A.names[res.icon].toUpperCase() + 'S') + '! +' + M(res.pay) + '</span>' : res.kind === 'pair' ? 'Two match. Back ' + M(res.pay) : 'No match';
        tiers(); upd(); hooks.onChange();
      }
      go.addEventListener('pointerdown', function (e) { e.preventDefault(); if (state === 'spin') stop(); else startSpin(); });
      host.querySelector('#rleave').onclick = function () { if (state === 'spin') return; dead = true; cancelAnimationFrame(raf); hooks.onLeave(net, n); };
      draw(); tiers(); upd();
      return function () { dead = true; cancelAnimationFrame(raf); };
    }
  };
})();
