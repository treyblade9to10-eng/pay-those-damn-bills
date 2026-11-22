(function () {
  'use strict';
  var P = window.PTDB, $ = function (id) { return document.getElementById(id); };
  var S = null, tab = 'bills', miniStop = null, toastT = null;
  var screen = $('screen'), modal = $('modal');

  function h(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild || d; }
  function toast(t) { var e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('show'); }, 1500); }
  function showModal(html) { modal.hidden = false; modal.innerHTML = '<div class="mbox">' + html + '</div>'; return modal.firstChild; }
  function closeModal() { modal.hidden = true; modal.innerHTML = ''; }
  var M = P.money;
  function dueText(b) { var d = b.due - S.day; return d <= 0 ? 'DUE TODAY' : d === 1 ? 'Due tomorrow' : 'Due in ' + d + ' days'; }

  /* ---------- HUD ---------- */
  function hud() {
    $('hud').hidden = false; $('nav').hidden = false;
    $('hDay').textContent = S.day; $('hCash').textContent = M(S.cash);
    var st = $('hStrk'); st.textContent = S.strikes + '/3'; st.className = 'val' + (S.strikes ? ' red' : '');
    var mx = P.maxEnergy(S); $('hEn').textContent = S.energy + '/' + mx + ' ENERGY';
    $('hEnFill').style.width = Math.min(100, S.energy / mx * 100) + '%';
    Array.prototype.forEach.call(document.querySelectorAll('#nav button'), function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
  }

  /* ---------- start / how to ---------- */
  function start() {
    $('hud').hidden = true; $('nav').hidden = true;
    var best = P.loadBest(), sv = P.loadSave();
    screen.innerHTML = '<div style="padding-top:8vh"><h1 class="title">Pay Those<br><b>Damn</b><br>Bills</h1>' +
      '<p style="margin-top:16px">Hustle for cash. Trade fake stocks. Beat the deadline. Every bill is bigger than the last.</p>' +
      (best ? '<div class="card soon"><div class="sub">Best run</div><div class="nm">' + best.days + ' days</div><div class="sub">Peak net worth ' + M(best.peak) + '</div></div>' : '') +
      (sv ? '<button class="btn big gold" id="bCont">CONTINUE (DAY ' + sv.day + ')</button>' : '') +
      '<button class="btn big ' + (sv ? '' : 'gold') + '" id="bNew">NEW GAME</button>' +
      '<button class="btn big" id="bHow">HOW TO PLAY</button></div>';
    $('bNew').onclick = function () { if (sv && !confirm('Start over? Your saved run will be erased.')) return; S = P.newState(); tab = 'bills'; P.save(S); go(); howTo(); };
    if (sv) $('bCont').onclick = function () { S = sv; go(); };
    $('bHow').onclick = howTo;
  }
  function howTo() {
    var m = showModal('<h3>How it works</h3>' +
      '<div class="line"><b>Bills</b> have an amount and a deadline. Pay them in full before the day they are due or you get a late fee and a strike. 3 strikes and you are done. Seven clean days wipe one strike.</div>' +
      '<div class="line"><b>Energy</b> pays for every hustle and research. At zero you head to bed and a new day starts. Pay your bills first.</div>' +
      '<div class="line"><b>Hustles</b> are skill games. Do them well and you earn more.</div>' +
      '<div class="line"><b>Market</b> is made-up companies. Prices move up and down every day. You can lose money, and a trade fee costs $2 every time.</div>' +
      '<div class="line"><b>Shop</b> upgrades make you stronger. Bills keep growing, so you need them.</div>' +
      '<button class="btn big gold" id="mOk">LET\'S GO</button>');
    m.querySelector('#mOk').onclick = closeModal;
  }

  /* ---------- tabs ---------- */
  function go() { closeModal(); render(); }
  function render() {
    if (!S) return start();
    hud();
    ({ bills: renderBills, hustle: renderHustle, market: renderMarket, shop: renderShop })[tab]();
  }
  document.getElementById('nav').addEventListener('click', function (e) {
    var t = e.target.dataset && e.target.dataset.tab; if (!t) return; tab = t; screen.scrollTop = 0; render();
  });

  function renderBills() {
    var list = S.bills.slice().sort(function (a, b) { return a.due - b.due; });
    var html = '<div class="stat3"><div><div class="sub">Total owed</div><div class="big dn">' + M(P.owed(S)) + '</div></div><div><div class="sub">Net worth</div><div class="big">' + M(P.net(S)) + '</div></div></div>';
    if (!list.length) html += '<div class="card"><div class="nm">No bills right now</div><div class="sub">Enjoy it. They will be back.</div></div>';
    list.forEach(function (b) {
      var left = b.amt - b.paid, d = b.due - S.day, cls = b.late ? 'late' : d <= 0 ? 'urgent' : d <= 1 ? 'urgent' : d <= 2 ? 'soon' : '';
      html += '<div class="card ' + cls + '"><div class="row"><div><div class="nm">' + b.name + (b.late ? '<span class="tag">LATE</span>' : '') + '</div><div class="sub ' + (d <= 1 ? 'red' : '') + '">' + dueText(b) + '</div></div><div class="amt">' + M(left) + '</div></div>' +
        (b.paid ? '<div class="bar"><i style="width:' + b.paid / b.amt * 100 + '%"></i></div>' : '') +
        '<div class="btns"><button class="btn small ' + (S.cash >= left ? 'green' : '') + '" data-pay="' + b.id + '" data-all="1">PAY ALL</button><button class="btn small" data-pay="' + b.id + '">PAY SOME</button></div></div>';
    });
    html += '<button class="btn big gold" id="bSleep">GO TO BED (END DAY)</button>';
    screen.innerHTML = html;
    Array.prototype.forEach.call(screen.querySelectorAll('[data-pay]'), function (btn) {
      btn.onclick = function () {
        var id = +btn.dataset.pay, b = S.bills.filter(function (x) { return x.id === id; })[0], left = b.amt - b.paid;
        if (btn.dataset.all) {
          if (S.cash < left) return toast('Not enough cash. You have ' + M(S.cash));
          P.payBill(S, id, left); toast(b.name + ' paid'); P.save(S); render();
        } else payPartial(b);
      };
    });
    $('bSleep').onclick = sleepConfirm;
  }
  function payPartial(b) {
    var left = b.amt - b.paid, m = showModal('<h3>Pay ' + b.name + '</h3><div class="sub">Left to pay ' + M(left) + ' - You have ' + M(S.cash) + '</div><input class="num" id="pIn" type="number" inputmode="numeric" min="1" value="' + Math.min(left, Math.floor(S.cash)) + '"><div class="btns"><button class="btn" id="pNo">CANCEL</button><button class="btn gold" id="pYes">PAY</button></div>');
    m.querySelector('#pNo').onclick = closeModal;
    m.querySelector('#pYes').onclick = function () {
      var v = +m.querySelector('#pIn').value, got = P.payBill(S, b.id, v);
      closeModal(); if (!got) toast('Could not pay that'); else toast('Paid ' + M(got)); P.save(S); render();
    };
  }
  function sleepConfirm() {
    var risky = S.bills.filter(function (b) { return b.due <= S.day; });
    if (risky.length) {
      var m = showModal('<h3>Hold up</h3><p>' + risky.length + ' bill' + (risky.length > 1 ? 's are' : ' is') + ' due today and still unpaid. If you sleep now you get a strike and a 20% fee.</p><div class="btns"><button class="btn" id="sNo">GO BACK</button><button class="btn red" id="sYes">SLEEP ANYWAY</button></div>');
      m.querySelector('#sNo').onclick = closeModal; m.querySelector('#sYes').onclick = sleep;
    } else sleep();
  }

  /* ---------- hustle ---------- */
  function renderHustle() {
    var html = '<h2>Hustles</h2><p class="sub">Each one costs 1 energy. Better play = more cash.</p>';
    Object.keys(P.HUSTLES).forEach(function (k) {
      var H = P.HUSTLES[k], lo = P.hustlePay(S, k, 0), hi = P.hustlePay(S, k, 1);
      html += '<div class="card"><div class="row"><div><div class="nm">' + H.name + '</div><div class="sub">' + H.desc + '</div></div><div class="amt">' + M(lo) + '-' + M(hi) + '</div></div><button class="btn big gold" style="margin-bottom:0" data-h="' + k + '"' + (S.energy < 1 ? ' disabled' : '') + '>WORK (1 ENERGY)</button></div>';
    });
    if (S.energy < 1) html += '<button class="btn big" id="hDone">OUT OF ENERGY. SLEEP</button>';
    screen.innerHTML = html;
    Array.prototype.forEach.call(screen.querySelectorAll('[data-h]'), function (b) { b.onclick = function () { playHustle(b.dataset.h); }; });
    if ($('hDone')) $('hDone').onclick = sleepConfirm;
  }
  function playHustle(kind) {
    if (!P.spendEnergy(S, 1)) return toast('No energy left');
    hud();
    var m = showModal('<div class="mini-host" id="mh"></div>');
    miniStop = window.Mini.run(kind, m.querySelector('#mh'), function (q) {
      miniStop = null;
      var pay = P.finishHustle(S, kind, q); P.save(S);
      var verdict = q > 0.85 ? 'Excellent' : q > 0.55 ? 'Solid' : q > 0.3 ? 'Meh' : 'Rough shift';
      var m2 = showModal('<h3>' + verdict + '</h3><div class="amt" style="font-size:44px">+' + M(pay) + '</div><div class="btns"><button class="btn" id="rBack">BACK</button>' + (S.energy > 0 ? '<button class="btn gold" id="rAgain">AGAIN (1 ENERGY)</button>' : '') + '</div>');
      hud();
      m2.querySelector('#rBack').onclick = function () { closeModal(); render(); if (S.energy <= 0) outOfEnergy(); };
      var ag = m2.querySelector('#rAgain'); if (ag) ag.onclick = function () { playHustle(kind); };
    });
  }
  function outOfEnergy() {
    var due = S.bills.filter(function (b) { return b.due <= S.day + 1; }).length;
    var m = showModal('<h3>You are wiped out</h3><p>No energy left. The day is over once you go to bed.' + (due ? ' You have ' + due + ' bill' + (due > 1 ? 's' : '') + ' due today or tomorrow.' : '') + '</p><div class="btns"><button class="btn gold" id="oBills">PAY BILLS FIRST</button><button class="btn" id="oSleep">SLEEP</button></div>');
    m.querySelector('#oBills').onclick = function () { closeModal(); tab = 'bills'; render(); };
    m.querySelector('#oSleep').onclick = sleepConfirm;
  }

  /* ---------- market ---------- */
  function spark(hist, up) {
    var mn = Math.min.apply(0, hist), mx = Math.max.apply(0, hist), w = 90, hh = 34, n = hist.length;
    var pts = hist.map(function (v, i) { return (n < 2 ? w : i / (n - 1) * w).toFixed(1) + ',' + (hh - 3 - (mx === mn ? 0.5 : (v - mn) / (mx - mn)) * (hh - 6)).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 90 34"><polyline fill="none" stroke="' + (up ? '#2fbf71' : '#e5383b') + '" stroke-width="2.5" points="' + pts + '"/></svg>';
  }
  function renderMarket() {
    var html = '<h2>Fake Stock Market</h2><p class="sub">Made-up companies. $' + P.TRADE_FEE + ' fee per trade. Prices can drop.</p>';
    if (S.news.length) html += '<div class="tip"><b>NEWS</b><br>' + S.news.join('<br>') + '</div>';
    if (S.tip) { var cn = P.COMPANIES.filter(function (c) { return c.sym === S.tip.sym; })[0]; html += '<div class="tip"><b>ANALYST</b>: ' + cn.name + ' looks like it goes <b class="' + (S.tip.up ? 'up' : 'dn') + '">' + (S.tip.up ? 'UP' : 'DOWN') + '</b> tomorrow. Not guaranteed.</div>'; }
    P.COMPANIES.forEach(function (c) {
      var s = S.stocks[c.sym], prev = s.hist.length > 1 ? s.hist[s.hist.length - 2] : s.price, pct = (s.price / prev - 1) * 100;
      html += '<div class="card" data-s="' + c.sym + '"><div class="row"><div><div class="nm">' + c.sym + ' <span class="sub">' + c.name + '</span></div><div class="shares">' + (s.shares ? s.shares + (s.shares === 1 ? ' share' : ' shares') + ' - worth ' + M(s.shares * s.price) : 'You own none') + '</div></div>' + spark(s.hist, pct >= 0) +
        '<div style="text-align:right"><div class="amt">' + M(s.price) + '</div><div class="sub ' + (pct >= 0 ? 'green' : 'red') + '">' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%</div></div></div></div>';
    });
    screen.innerHTML = html;
    Array.prototype.forEach.call(screen.querySelectorAll('[data-s]'), function (c) { c.onclick = function () { stockModal(c.dataset.s); }; });
  }
  function stockModal(sym) {
    var c = P.COMPANIES.filter(function (x) { return x.sym === sym; })[0], s = S.stocks[sym];
    var pl = s.shares ? s.shares * s.price - s.cost : 0;
    var m = showModal('<h3>' + sym + '</h3><div class="sub">' + c.name + '</div><div class="row"><div class="amt" style="font-size:40px">' + M(s.price) + '</div><div>' + spark(s.hist, s.hist[s.hist.length - 1] >= s.hist[0]) + '</div></div>' +
      '<div class="line">Cash ' + M(S.cash) + '  |  Shares ' + s.shares + (s.shares ? '  |  <span class="' + (pl >= 0 ? 'up' : 'dn') + '">' + (pl >= 0 ? '+' : '') + M(pl) + '</span>' : '') + '</div>' +
      '<div class="sub" style="margin-top:8px">Buy</div><div class="btns"><button class="btn small" data-b="1">1</button><button class="btn small" data-b="5">5</button><button class="btn small" data-b="10">10</button><button class="btn small green" data-b="max">MAX</button></div>' +
      '<div class="sub" style="margin-top:8px">Sell</div><div class="btns"><button class="btn small" data-t="1">1</button><button class="btn small" data-t="5">5</button><button class="btn small" data-t="10">10</button><button class="btn small red" data-t="all">ALL</button></div>' +
      '<button class="btn big" id="rs"' + (S.energy < 1 ? ' disabled' : '') + '>ASK THE ANALYST (1 ENERGY)</button><button class="btn big gold" id="xx" style="margin-top:0">DONE</button>');
    function again() { hud(); renderMarket(); stockModal(sym); }
    Array.prototype.forEach.call(m.querySelectorAll('[data-b]'), function (b) {
      b.onclick = function () { var n = b.dataset.b === 'max' ? Math.floor((S.cash - P.TRADE_FEE) / s.price) : +b.dataset.b; if (!P.buyStock(S, sym, n)) toast('Not enough cash'); else { toast('Bought ' + n); P.save(S); } again(); };
    });
    Array.prototype.forEach.call(m.querySelectorAll('[data-t]'), function (b) {
      b.onclick = function () { var n = b.dataset.t === 'all' ? s.shares : +b.dataset.t; if (!P.sellStock(S, sym, n)) toast('Nothing to sell'); else { toast('Sold ' + n); P.save(S); } again(); };
    });
    m.querySelector('#rs').onclick = function () { var t = P.research(S, sym); if (t) { P.save(S); closeModal(); render(); toast('Analyst says ' + (t.up ? 'UP' : 'DOWN')); if (S.energy <= 0) outOfEnergy(); } };
    m.querySelector('#xx').onclick = function () { closeModal(); render(); };
  }

  /* ---------- shop ---------- */
  function renderShop() {
    var html = '<h2>Shop</h2><p class="sub">Bills only get bigger. Get stronger.</p>';
    Object.keys(P.UPG).forEach(function (k) {
      var u = P.UPG[k], lvl = S.up[k], maxed = lvl >= u.max, c = P.upgCost(S, k);
      html += '<div class="card"><div class="row"><div><div class="nm">' + u.name + '</div><div class="sub">' + u.desc + ' - Level ' + lvl + '/' + u.max + '</div></div><div class="amt">' + (maxed ? 'MAX' : M(c)) + '</div></div>' +
        (maxed ? '' : '<button class="btn big ' + (S.cash >= c ? 'gold' : '') + '" style="margin-bottom:0" data-u="' + k + '">BUY</button>') + '</div>';
    });
    html += '<div class="card"><div class="row"><div><div class="nm">Coffee</div><div class="sub">+3 energy today - ' + S.coffees + '/3 used</div></div><div class="amt">' + M(P.coffeeCost(S)) + '</div></div><button class="btn big" style="margin-bottom:0" id="cof"' + (S.coffees >= 3 ? ' disabled' : '') + '>DRINK UP</button></div>';
    screen.innerHTML = html;
    Array.prototype.forEach.call(screen.querySelectorAll('[data-u]'), function (b) { b.onclick = function () { if (P.buyUpgrade(S, b.dataset.u)) { toast('Upgraded'); P.save(S); render(); } else toast('Not enough cash'); }; });
    $('cof').onclick = function () { if (P.buyCoffee(S)) { toast('+3 energy'); P.save(S); render(); } else toast('Not enough cash'); };
  }

  /* ---------- day rollover ---------- */
  function sleep() {
    closeModal();
    var sum = P.endDay(S), html = '<h3>Day ' + sum.day + ' is over</h3>';
    if (sum.late.length) sum.late.forEach(function (l) { html += '<div class="line dn">LATE: ' + l.name + ' +' + M(l.fee) + ' fee. Strike!</div>'; });
    if (sum.over) { return gameOver(html); }
    sum.lines.forEach(function (l) { html += '<div class="line">' + l + '</div>'; });
    if (sum.event) html += '<div class="line ' + (sum.event.amt >= 0 ? 'up' : 'dn') + '">' + sum.event.t + ' ' + (sum.event.amt >= 0 ? '+' : '') + M(sum.event.amt) + '</div>';
    sum.news.forEach(function (n) { html += '<div class="line">News: ' + n + '</div>'; });
    var held = sum.moves.filter(function (m) { return S.stocks[m.sym].shares; });
    held.forEach(function (m) { html += '<div class="line ' + (m.pct >= 0 ? 'up' : 'dn') + '">' + m.sym + ' ' + (m.pct >= 0 ? '+' : '') + m.pct.toFixed(1) + '%</div>'; });
    html += '<button class="btn big gold" id="nd">START DAY ' + S.day + '</button>';
    var m = showModal(html); m.querySelector('#nd').onclick = function () { tab = 'bills'; screen.scrollTop = 0; go(); };
    hud();
  }
  function gameOver(prefix) {
    var best = P.loadBest(), st = S.stats;
    var m = showModal((prefix || '') + '<h3 style="color:var(--red)">GAME OVER</h3><p>' + S.overWhy + '</p>' +
      '<div class="line">Days survived: <b>' + S.day + '</b>' + (S.bestSeen ? ' <span class="up">NEW BEST</span>' : '') + '</div>' +
      '<div class="line">Bills paid: <b>' + st.billsPaid + '</b> (' + M(st.paid) + ')</div><div class="line">Hustles worked: <b>' + st.hustles + '</b>, earned ' + M(st.earned) + '</div>' +
      '<div class="line">Trades: <b>' + st.trades + '</b></div><div class="line">Peak net worth: <b>' + M(st.peak) + '</b></div>' +
      '<button class="btn big gold" id="again">TRY AGAIN</button>');
    $('hud').hidden = true; $('nav').hidden = true;
    m.querySelector('#again').onclick = function () { S = null; closeModal(); start(); };
  }

  window.addEventListener('pagehide', function () { if (S && !S.over) P.save(S); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.__ptdb = { get S() { return S; }, render: render };
  start();
})();
