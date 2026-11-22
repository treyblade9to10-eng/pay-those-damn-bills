/* Skill mini-games. Mini.run(kind, host, done(quality 0..1)) */
(function () {
  'use strict';
  var Mini = {};
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function raf(fn) { var id, on = true; (function loop(t) { if (!on) return; fn(t); id = requestAnimationFrame(loop); })(0); return function () { on = false; cancelAnimationFrame(id); }; }

  /* ---- Car Wash: tap when the marker is in the zone ---- */
  function wash(host, done) {
    var round = 0, total = 0, N = 5, stop = null;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'CAR WASH'), sub = el('div', 'mg-sub', 'Tap SCRUB when the marker is in the gold zone');
    var track = el('div', 'wash-track'), zone = el('div', 'wash-zone'), mark = el('div', 'wash-mark');
    track.appendChild(zone); track.appendChild(mark);
    var score = el('div', 'mg-score', 'Scrub 1 of ' + N), btn = el('button', 'btn big gold', 'SCRUB');
    host.appendChild(title); host.appendChild(sub); host.appendChild(track); host.appendChild(score); host.appendChild(btn);
    var pos = 0, dir = 1, speed, zc, zw, locked = false;
    function setup() {
      speed = 0.9 + round * 0.35; zw = 0.26 - round * 0.03; zc = 0.2 + Math.random() * 0.6;
      zone.style.left = (zc - zw / 2) * 100 + '%'; zone.style.width = zw * 100 + '%'; pos = 0; dir = 1; locked = false;
    }
    setup();
    var last = performance.now();
    stop = raf(function (t) {
      var now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (locked) return;
      pos += dir * speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
      mark.style.left = pos * 100 + '%';
    });
    function tap(e) {
      e.preventDefault(); if (locked) return; locked = true;
      var d = Math.abs(pos - zc), q = Math.max(0, 1 - Math.max(0, d - zw / 2 * 0.4) / (zw * 1.1));
      if (d <= zw / 2) q = Math.max(q, 0.75 + 0.25 * (1 - d / (zw / 2)));
      total += q; round++;
      score.textContent = (q > 0.85 ? 'Perfect scrub!' : q > 0.5 ? 'Nice.' : 'Missed it.') + '  (' + round + '/' + N + ')';
      if (round >= N) { stop(); setTimeout(function () { done(total / N); }, 700); }
      else setTimeout(setup, 450);
    }
    btn.addEventListener('pointerdown', tap);
    return function () { stop && stop(); };
  }

  /* ---- Register: make change ---- */
  function register(host, done) {
    var N = 5, i = 0, total = 0, timer = null;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'CORNER STORE REGISTER'), sub = el('div', 'mg-sub', 'Give the right change. Faster = more pay.');
    var cust = el('div', 'reg-cust'), bar = el('div', 'reg-bar'), fill = el('div', 'reg-fill'); bar.appendChild(fill);
    var opts = el('div', 'reg-opts'), res = el('div', 'mg-score', '');
    host.appendChild(title); host.appendChild(sub); host.appendChild(cust); host.appendChild(bar); host.appendChild(opts); host.appendChild(res);
    function fm(c) { return '$' + (c / 100).toFixed(2); }
    function next() {
      if (i >= N) { setTimeout(function () { done(total / N); }, 600); return; }
      var price = 100 + Math.floor(Math.random() * 1800), tendered = [500, 1000, 2000][price < 500 ? 0 : price < 1000 ? 1 : 2];
      if (tendered < price) tendered = 2000;
      var change = tendered - price, set = {}; set[change] = 1;
      var deltas = [-100, 100, -10, 10, -50, 50, -5, 5, 200, -200];
      while (Object.keys(set).length < 3) { var d = deltas[Math.floor(Math.random() * deltas.length)], v = change + d; if (v > 0) set[v] = 1; }
      var list = Object.keys(set).map(Number).sort(function () { return Math.random() - 0.5; });
      cust.innerHTML = '<div>Customer ' + (i + 1) + ' of ' + N + '</div><div class="reg-line">Total <b>' + fm(price) + '</b></div><div class="reg-line">They hand you <b>' + fm(tendered) + '</b></div><div class="reg-q">Change?</div>';
      opts.innerHTML = ''; var t0 = performance.now(), limit = 9000, answered = false;
      list.forEach(function (v) {
        var b = el('button', 'btn opt', fm(v));
        b.addEventListener('pointerdown', function (e) {
          e.preventDefault(); if (answered) return; answered = true; clearInterval(timer);
          var left = Math.max(0, 1 - (performance.now() - t0) / limit);
          if (v === change) { total += 0.6 + 0.4 * left; res.textContent = 'Correct!'; b.classList.add('ok'); }
          else { res.textContent = 'Wrong. It was ' + fm(change); b.classList.add('bad'); }
          i++; setTimeout(next, 700);
        });
        opts.appendChild(b);
      });
      clearInterval(timer);
      timer = setInterval(function () {
        var f = Math.max(0, 1 - (performance.now() - t0) / limit); fill.style.width = f * 100 + '%';
        if (f <= 0 && !answered) { answered = true; clearInterval(timer); res.textContent = 'Too slow. It was ' + fm(change); i++; setTimeout(next, 700); }
      }, 50);
    }
    next();
    return function () { clearInterval(timer); };
  }

  /* ---- Shelves: memory pattern ---- */
  function shelves(host, done) {
    var R = 5, round = 0, seq = [], inp = 0, cancelled = false, busy = true, tiles = [], names = ['Soda', 'Chips', 'Milk', 'Candy', 'Bread', 'Fruit', 'Snacks', 'Gum', 'Soap'];
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'STOCK THE SHELVES'), sub = el('div', 'mg-sub', 'Watch the order, then repeat it'), grid = el('div', 'shelf-grid'), score = el('div', 'mg-score', '');
    host.appendChild(title); host.appendChild(sub); host.appendChild(grid); host.appendChild(score);
    for (var k = 0; k < 9; k++) (function (k) {
      var t = el('button', 'shelf-tile', names[k]); t.addEventListener('pointerdown', function (e) { e.preventDefault(); press(k); }); grid.appendChild(t); tiles.push(t);
    })(k);
    function flash(k, ms, cls) { tiles[k].classList.add(cls || 'lit'); setTimeout(function () { tiles[k].classList.remove(cls || 'lit'); }, ms); }
    function startRound() {
      if (cancelled) return;
      if (round >= R) { setTimeout(function () { done(1); }, 500); return; }
      seq = []; for (var j = 0; j < 3 + round; j++) seq.push(Math.floor(Math.random() * 9));
      score.textContent = 'Round ' + (round + 1) + ' of ' + R + ' - watch'; busy = true; inp = 0;
      seq.forEach(function (k, idx) { setTimeout(function () { if (!cancelled) flash(k, 420); }, 700 + idx * 650); });
      setTimeout(function () { if (!cancelled) { busy = false; score.textContent = 'Your turn'; } }, 700 + seq.length * 650);
    }
    function press(k) {
      if (busy || cancelled) return;
      if (k === seq[inp]) {
        flash(k, 200, 'ok'); inp++;
        if (inp >= seq.length) { busy = true; round++; score.textContent = 'Nailed it'; setTimeout(startRound, 800); }
      } else {
        busy = true; flash(k, 500, 'bad'); score.textContent = 'Wrong shelf.';
        var q = Math.max(0.15, round / R); setTimeout(function () { done(q); }, 800);
      }
    }
    startRound();
    return function () { cancelled = true; };
  }

  Mini.run = function (kind, host, done) {
    var cleanup = ({ wash: wash, register: register, shelves: shelves })[kind](host, function (q) { cleanup && cleanup(); done(q); });
    return cleanup;
  };
  window.Mini = Mini;
})();
