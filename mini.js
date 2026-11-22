/* Skill mini-games. Mini.run(kind, host, done(quality 0..1)) */
(function () {
  'use strict';
  var Mini = {};
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function raf(fn) { var id, on = true; (function loop(t) { if (!on) return; fn(t); id = requestAnimationFrame(loop); })(0); return function () { on = false; cancelAnimationFrame(id); }; }

  /* ---- Car Wash: tap when the marker is in the zone ---- */
  function wash(host, done, p) {
    var round = 0, total = 0, N = p.n || 5, stop = null, SP = p.s || 1;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'CAR WASH'), sub = el('div', 'mg-sub', 'Tap SCRUB when the marker is in the gold zone');
    var track = el('div', 'wash-track'), zone = el('div', 'wash-zone'), mark = el('div', 'wash-mark');
    track.appendChild(zone); track.appendChild(mark);
    var score = el('div', 'mg-score', 'Scrub 1 of ' + N), btn = el('button', 'btn big gold', 'SCRUB');
    host.appendChild(title); host.appendChild(sub); host.appendChild(track); host.appendChild(score); host.appendChild(btn);
    var pos = 0, dir = 1, speed, zc, zw, locked = false;
    function setup() {
      speed = (0.9 + round * 0.35) * SP; zw = Math.max(0.09, (0.26 - round * 0.03) / (SP > 1 ? 1 + (SP - 1) * 0.6 : 1)); zc = 0.2 + Math.random() * 0.6;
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
  function register(host, done, p) {
    var N = p.n || 5, BIG = p.big, i = 0, total = 0, timer = null;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'CORNER STORE REGISTER'), sub = el('div', 'mg-sub', 'Give the right change. Faster = more pay.');
    var cust = el('div', 'reg-cust'), bar = el('div', 'reg-bar'), fill = el('div', 'reg-fill'); bar.appendChild(fill);
    var opts = el('div', 'reg-opts'), res = el('div', 'mg-score', '');
    host.appendChild(title); host.appendChild(sub); host.appendChild(cust); host.appendChild(bar); host.appendChild(opts); host.appendChild(res);
    function fm(c) { return '$' + (c / 100).toFixed(2); }
    function next() {
      if (i >= N) { setTimeout(function () { done(total / N); }, 600); return; }
      var price = BIG ? 1500 + Math.floor(Math.random() * 7500) : 100 + Math.floor(Math.random() * 1800), tendered = BIG ? [5000, 10000][price < 5000 ? 0 : 1] : [500, 1000, 2000][price < 500 ? 0 : price < 1000 ? 1 : 2];
      if (tendered < price) tendered = BIG ? 10000 : 2000;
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
  function shelves(host, done, p) {
    var R = p.r || 5, ST = p.start || 3, round = 0, seq = [], inp = 0, cancelled = false, busy = true, tiles = [], names = ['Soda', 'Chips', 'Milk', 'Candy', 'Bread', 'Fruit', 'Snacks', 'Gum', 'Soap'];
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
      seq = []; for (var j = 0; j < ST + round; j++) seq.push(Math.floor(Math.random() * 9));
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

  /* ---- Lemonade / Dragon Dentist: hold to fill, release on the line ---- */
  function fill(host, done, p) {
    var N = p.n || 4, SP = p.s || 1, round = 0, total = 0, level = 0, holding = false, target = 0, locked = false, stop = null;
    host.innerHTML = '';
    var title = el('div', 'mg-title', p.s > 1.5 ? 'DRAGON DENTIST' : 'LEMONADE STAND'), sub = el('div', 'mg-sub', 'Hold POUR. Let go right on the line.');
    var cup = el('div', 'fill-cup'), liq = el('div', 'fill-liq'), line = el('div', 'fill-line'); cup.appendChild(liq); cup.appendChild(line);
    var score = el('div', 'mg-score', 'Cup 1 of ' + N), btn = el('button', 'btn big gold', 'HOLD TO POUR');
    host.appendChild(title); host.appendChild(sub); host.appendChild(cup); host.appendChild(score); host.appendChild(btn);
    function setup() { level = 0; target = 0.45 + Math.random() * 0.45; locked = false; line.style.bottom = target * 100 + '%'; liq.style.height = '0%'; }
    setup();
    var last = performance.now();
    stop = raf(function () { var now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (holding && !locked) { level = Math.min(1.05, level + dt * 0.55 * SP); liq.style.height = Math.min(100, level * 100) + '%'; } });
    function down(e) { e.preventDefault(); if (!locked) holding = true; }
    function up(e) {
      if (!holding || locked) return; holding = false; locked = true;
      var d = Math.abs(level - target), q = Math.max(0, 1 - d / (0.22 / Math.max(1, SP * 0.8)));
      total += q; round++; score.textContent = (q > 0.85 ? 'Perfect pour!' : q > 0.45 ? 'Close enough.' : level > target ? 'Spilled over.' : 'Barely any.') + '  (' + round + '/' + N + ')';
      if (round >= N) { stop(); setTimeout(function () { done(total / N); }, 700); } else setTimeout(setup, 650);
    }
    btn.addEventListener('pointerdown', down); window.addEventListener('pointerup', up);
    return function () { stop && stop(); window.removeEventListener('pointerup', up); };
  }

  /* ---- Recycling sort: swipe-less, two big buttons ---- */
  function sort(host, done, p) {
    var N = p.n || 12, i = 0, good = 0, items = [['Soda can', 0], ['Newspaper', 1], ['Tin can', 0], ['Cardboard box', 1], ['Juice can', 0], ['Magazine', 1], ['Cereal box', 1], ['Bean can', 0], ['Envelope', 1], ['Metal lid', 0]], timer = null, cur = 0, t0 = 0, answered = false, limit = 2600;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'RECYCLING SORT'), sub = el('div', 'mg-sub', 'Metal goes LEFT. Paper goes RIGHT.');
    var item = el('div', 'sort-item', ''), bar = el('div', 'reg-bar'), fillb = el('div', 'reg-fill'); bar.appendChild(fillb);
    var row = el('div', 'reg-opts'), bl = el('button', 'btn opt', 'METAL'), br = el('button', 'btn opt', 'PAPER'); row.appendChild(bl); row.appendChild(br);
    var score = el('div', 'mg-score', '');
    host.appendChild(title); host.appendChild(sub); host.appendChild(item); host.appendChild(bar); host.appendChild(row); host.appendChild(score);
    function next() {
      if (i >= N) { clearInterval(timer); setTimeout(function () { done(good / N); }, 500); return; }
      var it = items[Math.floor(Math.random() * items.length)]; cur = it[1]; item.textContent = it[0]; answered = false; t0 = performance.now(); limit = 2600 / (p.s || 1);
    }
    function ans(side) { if (answered) return; answered = true; if (side === cur) { good++; score.textContent = 'Nice'; } else score.textContent = 'Oops'; i++; setTimeout(next, 220); }
    bl.addEventListener('pointerdown', function (e) { e.preventDefault(); ans(0); }); br.addEventListener('pointerdown', function (e) { e.preventDefault(); ans(1); });
    timer = setInterval(function () { var f = Math.max(0, 1 - (performance.now() - t0) / limit); fillb.style.width = f * 100 + '%'; if (f <= 0 && !answered) { answered = true; score.textContent = 'Too slow'; i++; setTimeout(next, 220); } }, 40);
    next();
    return function () { clearInterval(timer); };
  }

  /* ---- Gremlin Patrol: bonk targets ---- */
  function whack(host, done, p) {
    var N = p.n || 10, spawned = 0, hit = 0, timers = [], cancelled = false, S = p.s || 1;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'GREMLIN PATROL'), sub = el('div', 'mg-sub', 'Bonk every gremlin before it hides'), grid = el('div', 'shelf-grid'), score = el('div', 'mg-score', 'Gremlins bonked: 0 / ' + N), holes = [];
    host.appendChild(title); host.appendChild(sub); host.appendChild(grid); host.appendChild(score);
    for (var k = 0; k < 9; k++) (function (k) { var h = el('button', 'hole', ''); h.addEventListener('pointerdown', function (e) { e.preventDefault(); if (h.classList.contains('up')) { h.classList.remove('up'); h.classList.add('bonk'); hit++; score.textContent = 'Gremlins bonked: ' + hit + ' / ' + N; setTimeout(function () { h.classList.remove('bonk'); }, 200); } }); grid.appendChild(h); holes.push(h); })(k);
    function spawn() {
      if (cancelled) return;
      if (spawned >= N) { timers.push(setTimeout(function () { if (!cancelled) done(hit / N); }, 900)); return; }
      var h = holes[Math.floor(Math.random() * 9)]; spawned++; h.classList.add('up');
      timers.push(setTimeout(function () { h.classList.remove('up'); }, 900 / S));
      timers.push(setTimeout(spawn, 760 / S));
    }
    timers.push(setTimeout(spawn, 500));
    return function () { cancelled = true; timers.forEach(clearTimeout); };
  }

  /* ---- Math tutor ---- */
  function quiz(host, done, p) {
    var N = p.n || 6, i = 0, total = 0, timer = null;
    host.innerHTML = '';
    var title = el('div', 'mg-title', 'MATH TUTOR'), sub = el('div', 'mg-sub', 'Pick the right answer before the timer runs out');
    var q = el('div', 'reg-cust'), bar = el('div', 'reg-bar'), fillb = el('div', 'reg-fill'); bar.appendChild(fillb); var opts = el('div', 'reg-opts'), res = el('div', 'mg-score', '');
    host.appendChild(title); host.appendChild(sub); host.appendChild(q); host.appendChild(bar); host.appendChild(opts); host.appendChild(res);
    function next() {
      if (i >= N) { clearInterval(timer); setTimeout(function () { done(total / N); }, 500); return; }
      var a = 6 + Math.floor(Math.random() * 14 + i * 2), b = 3 + Math.floor(Math.random() * 9), op = Math.random() < 0.5 ? '+' : (Math.random() < 0.5 ? '-' : 'x'), ans;
      if (op === 'x') { a = 3 + Math.floor(Math.random() * 10); ans = a * b; } else if (op === '+') ans = a + b; else { ans = a - b; }
      q.innerHTML = '<div>Question ' + (i + 1) + ' of ' + N + '</div><div class="reg-line"><b>' + a + ' ' + op + ' ' + b + ' = ?</b></div>';
      var set = {}; set[ans] = 1; while (Object.keys(set).length < 3) set[ans + [-3, -2, -1, 1, 2, 3, 10, -10][Math.floor(Math.random() * 8)]] = 1;
      var list = Object.keys(set).map(Number).sort(function () { return Math.random() - 0.5; }); opts.innerHTML = '';
      var t0 = performance.now(), limit = 8000 / (p.s || 1), answered = false;
      list.forEach(function (v) { var bt = el('button', 'btn opt', String(v)); bt.addEventListener('pointerdown', function (e) { e.preventDefault(); if (answered) return; answered = true; var left = Math.max(0, 1 - (performance.now() - t0) / limit); if (v === ans) { total += 0.6 + 0.4 * left; res.textContent = 'Correct!'; bt.classList.add('ok'); } else { res.textContent = 'Nope. It was ' + ans; bt.classList.add('bad'); } i++; setTimeout(next, 650); }); opts.appendChild(bt); });
      clearInterval(timer);
      timer = setInterval(function () { var f = Math.max(0, 1 - (performance.now() - t0) / limit); fillb.style.width = f * 100 + '%'; if (f <= 0 && !answered) { answered = true; res.textContent = 'Too slow. It was ' + ans; i++; setTimeout(next, 650); } }, 50);
    }
    next();
    return function () { clearInterval(timer); };
  }

  var GAMES = { wash: wash, register: register, shelves: shelves, fill: fill, sort: sort, whack: whack, quiz: quiz };
  Mini.run = function (mg, p, host, done) {
    var cleanup = GAMES[mg](host, function (q) { cleanup && cleanup(); done(q); }, p || {});
    return cleanup;
  };
  window.Mini = Mini;
})();
