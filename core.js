/* PAY THOSE DAMN BILLS - core game logic (no DOM). Works in browser and node. */
(function (root) {
  'use strict';
  var SAVE_KEY = 'ptdb_save_v1', BEST_KEY = 'ptdb_best_v1';

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function gauss() { var u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function r5(n) { return Math.max(5, Math.round(n / 5) * 5); }
  function money(n) { var neg = n < 0; n = Math.abs(Math.round(n)); return (neg ? '-$' : '$') + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* ---------- fake companies ---------- */
  var COMPANIES = [
    { sym: 'SNX', name: 'Snaxly Foods', vol: 0.035, drift: 0.003, price: 42 },
    { sym: 'HVR', name: 'Hoverboard Heroes', vol: 0.12, drift: 0.007, price: 18 },
    { sym: 'GYR', name: 'Gigabyte Gyros', vol: 0.05, drift: 0.003, price: 65 },
    { sym: 'LLM', name: 'Llama Logistics', vol: 0.03, drift: 0.004, price: 120 },
    { sym: 'NOO', name: 'Nebula Noodles', vol: 0.06, drift: 0.002, price: 27 },
    { sym: 'TRB', name: 'Turbo Toasters', vol: 0.14, drift: 0.009, price: 9 },
    { sym: 'PXP', name: 'Pixel Pets Inc.', vol: 0.13, drift: 0.008, price: 33 },
    { sym: 'SUN', name: 'Sunny Solar Co.', vol: 0.045, drift: 0.003, price: 80 },
    { sym: 'BNK', name: 'Big Bunny Bank', vol: 0.02, drift: 0.003, price: 150 },
    { sym: 'WAF', name: 'Waffle World', vol: 0.04, drift: 0.003, price: 54 },
    { sym: 'GHO', name: 'Ghostly Gadgets', vol: 0.11, drift: 0.007, price: 22 },
    { sym: 'BLB', name: 'Bubble Blimp Air', vol: 0.10, drift: 0.006, price: 38 },
    { sym: 'YET', name: 'Yeti Ice Cream', vol: 0.065, drift: 0.003, price: 31 },
    { sym: 'RKT', name: 'Rocket Raccoon Labs', vol: 0.18, drift: 0.016, price: 12 },
    { sym: 'MEM', name: 'Meme Machine Co.', vol: 0.22, drift: 0.022, price: 6 },
    { sym: 'DRG', name: 'Dragon Egg Mining', vol: 0.2, drift: 0.019, price: 15 }
  ];
  var HEAD_UP = ['{n} announces a surprise partnership', '{n} beats expectations', '{n} launches a hit product', '{n} CEO does a viral dance, sales jump'];
  var HEAD_DN = ['{n} recalls a product', '{n} loses a big customer', '{n} warehouse floods', '{n} CEO caught napping on a live stream'];

  /* ---------- bills ---------- */
  var BILL_TYPES = [
    { n: 'Phone Bill', w: 0.6, dl: 4 }, { n: 'Wi-Fi', w: 0.75, dl: 5 }, { n: 'Electric', w: 1.0, dl: 5 },
    { n: 'Water', w: 0.7, dl: 4 }, { n: 'Grocery Tab', w: 0.9, dl: 3 }, { n: 'Parking Ticket', w: 0.8, dl: 3 },
    { n: 'Car Payment', w: 1.5, dl: 6 }, { n: 'Insurance', w: 1.3, dl: 6 }, { n: 'Dentist', w: 1.2, dl: 5 },
    { n: 'Student Loan', w: 1.6, dl: 7 }, { n: 'Vet Bill', w: 1.1, dl: 4 }, { n: 'Gym Fees', w: 0.5, dl: 5 },
    { n: 'Streaming Combo', w: 0.55, dl: 4 }, { n: 'Hospital Bill', w: 1.9, dl: 7 }
  ];
  function budgetFor(day) { return 55 * Math.pow(1.12, day - 1); }

  var UPG = {
    shoes: { name: 'Comfy Shoes', desc: '+1 max energy per day', base: 140, mult: 1.7, max: 10 },
    skills: { name: 'Hustle Skills', desc: '+18% pay on every hustle', base: 110, mult: 1.65, max: 10 },
    luck: { name: 'The Foreseer', desc: 'Boosted luck: lucky hustles, better events, a daily vision', base: 300, mult: 2.1, max: 5 },
    analyst: { name: 'Analyst Subscription', desc: 'Research tips get more accurate', base: 450, mult: 2.2, max: 3 }
  };
  function upgCost(S, k) { return r5(UPG[k].base * Math.pow(UPG[k].mult, S.up[k])); }
  function coffeeCost(S) { return r5(15 + S.day * 2.5); }

  var HUSTLES = {
    wash:    { name: 'Cloud Car Wash',        desc: 'Time your scrubs',            base: 22,  unlock: 1,  mg: 'wash', p: { n: 5, s: 1 } },
    register:{ name: 'Gumdrop Shop Register', desc: 'Count change fast',           base: 24,  unlock: 1,  mg: 'register', p: { n: 5 } },
    shelves: { name: 'Candy Shelf Stocker',   desc: 'Remember the pattern',        base: 26,  unlock: 1,  mg: 'shelves', p: { r: 5, start: 3 } },
    lemon:   { name: 'Lemonade Stand',        desc: 'Pour to the line, let go',    base: 36,  unlock: 4,  mg: 'fill', p: { n: 4, s: 1 } },
    recycle: { name: 'Recycling Sort',        desc: 'Left or right, fast',         base: 46,  unlock: 7,  mg: 'sort', p: { n: 12, s: 1 } },
    pest:    { name: 'Gremlin Patrol',        desc: 'Bonk the gremlins',           base: 60,  unlock: 10, mg: 'whack', p: { n: 10, s: 1 } },
    tutor:   { name: 'Math Tutor for Goblins',desc: 'Answer before they giggle',   base: 78,  unlock: 14, mg: 'quiz', p: { n: 6, s: 1 } },
    monster: { name: 'Monster Truck Wash',    desc: 'Faster and tinier targets',   base: 100, unlock: 18, mg: 'wash', p: { n: 6, s: 1.7 } },
    bakery:  { name: 'Fancy Bakery Register', desc: 'Big orders, big change',      base: 125, unlock: 22, mg: 'register', p: { n: 6, big: 1 } },
    mega:    { name: 'Giant Mega Mart',       desc: 'Long shelf patterns',         base: 155, unlock: 26, mg: 'shelves', p: { r: 6, start: 5 } },
    dragon:  { name: 'Dragon Dentist',        desc: 'Steady hands, big teeth',     base: 190, unlock: 30, mg: 'fill', p: { n: 5, s: 1.8 } }
  };
  function unlocked(S, k) { return S.day >= HUSTLES[k].unlock; }

  var EVENTS = [
    { t: 'You found cash in an old jacket.', fn: function (S) { return +r5(S.billBudget * 0.35); } },
    { t: 'Grandma sent you birthday money.', fn: function (S) { return +r5(S.billBudget * 0.6); } },
    { t: 'You sold stuff on a marketplace app.', fn: function (S) { return +r5(S.billBudget * 0.45); } },
    { t: 'Your bike got a flat tire. Repair shop.', fn: function (S) { return -r5(S.billBudget * 0.3); } },
    { t: 'You bought a pricey snack. Impulse buy.', fn: function (S) { return -r5(S.billBudget * 0.2); } },
    { t: 'A friend needed a loan. You covered lunch.', fn: function (S) { return -r5(S.billBudget * 0.25); } },
    { t: 'Phone screen cracked. Ouch.', fn: function (S) { return -r5(S.billBudget * 0.5); } },
    { t: 'Neighbor paid you to walk their dog.', fn: function (S) { return +r5(S.billBudget * 0.3); } }
  ];

  function newState() {
    var S = {
      day: 1, cash: 200, energy: 10, up: { shoes: 0, skills: 0, analyst: 0, luck: 0 }, coffees: 0,
      strikes: 0, clean: 0, over: false, overWhy: '', bills: [], nextId: 1,
      stocks: {}, nextRet: {}, news: [], tip: null, researched: false,
      stats: { earned: 0, paid: 0, billsPaid: 0, hustles: 0, trades: 0, peak: 200, late: 0 },
      billBudget: budgetFor(1), bestSeen: false
    };
    COMPANIES.forEach(function (c) {
      S.stocks[c.sym] = { price: c.price, hist: [c.price], shares: 0, cost: 0 };
    });
    rollNext(S);
    addBill(S, 'Phone Bill', 45, 3);
    addBill(S, 'Wi-Fi', 60, 5);
    return S;
  }
  function maxEnergy(S) { return 10 + S.up.shoes; }
  function addBill(S, name, amt, dueIn) {
    S.bills.push({ id: S.nextId++, name: name, amt: amt, paid: 0, due: S.day + dueIn, late: false });
  }
  function rollNext(S) {
    S.nextRet = {};
    COMPANIES.forEach(function (c) {
      var r = c.drift + c.vol * gauss();
      var cur = S.stocks[c.sym].price;
      r += (c.price - cur) / c.price * 0.012; // mild pull toward base
      var ev = Math.random() < (c.vol > 0.1 ? 0.07 : 0.035);
      if (ev) r += (Math.random() < 0.5 ? -1 : 1) * rnd(0.12, 0.28);
      var cap = c.vol > 0.1 ? 0.85 : 0.6; S.nextRet[c.sym] = Math.max(-cap * 0.8, Math.min(cap, r));
    });
  }
  function net(S) {
    var t = S.cash;
    for (var k in S.stocks) t += S.stocks[k].shares * S.stocks[k].price;
    return t;
  }
  function owed(S) { var t = 0; S.bills.forEach(function (b) { t += b.amt - b.paid; }); return t; }

  /* ---------- actions ---------- */
  function hustlePay(S, kind, quality) {
    var q = Math.max(0, Math.min(1, quality));
    var p = HUSTLES[kind].base * (0.4 + q * 1.1) * (1 + 0.18 * S.up.skills);
    return Math.round(p);
  }
  function spendEnergy(S, n) { if (S.over || S.energy < n) return false; S.energy -= n; return true; }
  function finishHustle(S, kind, quality) {
    var pay = hustlePay(S, kind, quality);
    S.lastLucky = Math.random() < 0.08 * S.up.luck;
    if (S.lastLucky) pay = Math.round(pay * 1.6);
    S.cash += pay; S.stats.earned += pay; S.stats.hustles++;
    trackPeak(S);
    return pay;
  }
  function trackPeak(S) { var n = net(S); if (n > S.stats.peak) S.stats.peak = n; }
  function payBill(S, id, amount) {
    var b = S.bills.filter(function (x) { return x.id === id; })[0];
    if (!b || S.over) return 0;
    var left = b.amt - b.paid;
    var a = Math.min(Math.floor(amount), left, Math.floor(S.cash));
    if (a <= 0) return 0;
    S.cash -= a; b.paid += a; S.stats.paid += a;
    if (b.paid >= b.amt) { S.bills = S.bills.filter(function (x) { return x.id !== id; }); S.stats.billsPaid++; }
    return a;
  }
  function buyUpgrade(S, k) {
    if (S.up[k] >= UPG[k].max) return false;
    var c = upgCost(S, k); if (S.cash < c) return false;
    S.cash -= c; S.up[k]++; if (k === 'shoes') S.energy += 1; return true;
  }
  function buyCoffee(S) {
    var c = coffeeCost(S);
    if (S.cash < c || S.coffees >= 3) return false;
    S.cash -= c; S.coffees++; S.energy += 3; return true;
  }
  var TRADE_FEE = 2;
  function buyStock(S, sym, n) {
    var s = S.stocks[sym]; n = Math.floor(n);
    if (n <= 0) return false;
    var cost = n * s.price + TRADE_FEE;
    if (cost > S.cash) return false;
    S.cash -= cost; s.cost += n * s.price; s.shares += n; S.stats.trades++; return true;
  }
  function sellStock(S, sym, n) {
    var s = S.stocks[sym]; n = Math.floor(n);
    if (n <= 0 || n > s.shares || S.cash + n * s.price < TRADE_FEE) return false;
    var avg = s.cost / s.shares;
    S.cash += n * s.price - TRADE_FEE; s.cost -= avg * n; s.shares -= n;
    if (s.shares === 0) s.cost = 0;
    S.stats.trades++; trackPeak(S); return true;
  }
  function tipAcc(S) { return Math.min(0.97, [0.62, 0.74, 0.84, 0.92][S.up.analyst] + 0.03 * S.up.luck); }
  function research(S, sym) {
    if (!spendEnergy(S, 1)) return null;
    var acc = tipAcc(S);
    var up = S.nextRet[sym] > 0, said = Math.random() < acc ? up : !up;
    S.tip = { sym: sym, day: S.day, up: said };
    return S.tip;
  }


  /* ---------- Reel Stopper (skill arcade: NO randomness, timing decides) ---------- */
  var ARC = {
    unlock: 3, entry: 4, N: 12,
    icons: ['cherry', 'lemon', 'bell', 'star', 'seven', 'diamond'],
    names: { cherry: 'Cherry', lemon: 'Lemon', bell: 'Bell', star: 'Star', seven: 'Lucky 7', diamond: 'Diamond' },
    mult: { cherry: 1.2, lemon: 1.55, bell: 2.0, star: 5, seven: 6.5, diamond: 8 },
    tiers: [{ b: 1, bonus: 1.0, speed: 1.0 }, { b: 5, bonus: 1.1, speed: 1.1 }, { b: 10, bonus: 1.25, speed: 1.25 }],
    pairBack: 0.4
  };
  // each reel is blocks of icons in fixed order, rotated differently per reel (always the same: no luck)
  (function () {
    var base = ['cherry','cherry','cherry','cherry','lemon','lemon','lemon','bell','bell','star','seven','diamond'];
    ARC.strips = [0, 5, 9].map(function (r) { return base.map(function (_, i) { return base[(i + r) % 12]; }); });
  })();
  function arcScale(S) { return Math.max(1, Math.round(budgetFor(S.day) / 55)); }
  function arcBet(S, tier) { return ARC.tiers[tier].b * arcScale(S); }
  function arcSpeed(n, tier) { return (12 + 1.9 * n) * ARC.tiers[tier].speed; } // slots per second
  function arcIconAt(reel, pos) { var N = ARC.N; return ARC.strips[reel][((Math.round(pos) % N) + N) % N]; }
  function arcPayout(S, icons, tier) {
    var bet = arcBet(S, tier);
    if (icons[0] === icons[1] && icons[1] === icons[2]) return { kind: 'three', icon: icons[0], pay: Math.round(bet * ARC.mult[icons[0]] * ARC.tiers[tier].bonus) };
    if (icons[0] === icons[1] || icons[1] === icons[2] || icons[0] === icons[2]) return { kind: 'pair', pay: Math.round(bet * ARC.pairBack) };
    return { kind: 'miss', pay: 0 };
  }
  function arcEnter(S) { if (S.day < ARC.unlock) return false; return spendEnergy(S, ARC.entry); }
  function arcSpinCost(S, tier) { var b = arcBet(S, tier); if (S.cash < b) return false; S.cash -= b; return true; }
  function arcCollect(S, pay) { S.cash += pay; S.stats.earned += pay; trackPeak(S); }

  /* ---------- day rollover ---------- */
  function endDay(S) {
    var sum = { lines: [], late: [], moves: [], event: null, news: [], day: S.day, over: false };
    if (S.over) return sum;
    // bills due today that are unpaid -> late
    var anyLate = false;
    S.bills.forEach(function (b) {
      if (b.due <= S.day) {
        anyLate = true; S.stats.late++;
        var fee = r5((b.amt - b.paid) * 0.2);
        b.amt += fee; b.due = S.day + 2; b.late = true; S.strikes++;
        sum.late.push({ name: b.name, fee: fee });
      }
    });
    if (anyLate) S.clean = 0; else S.clean++;
    if (S.clean >= 7 && S.strikes > 0) { S.strikes--; S.clean = 0; sum.lines.push('Seven clean days. One strike removed.'); }
    if (S.strikes >= 3) {
      S.over = true; S.overWhy = 'Three strikes. Your landlord, the bank and the power company all gave up on you.';
      sum.over = true; finalize(S); return sum;
    }
    // stocks move
    S.news = [];
    COMPANIES.forEach(function (c) {
      var s = S.stocks[c.sym], r = S.nextRet[c.sym];
      var np = Math.max(1, Math.round(s.price * (1 + r) * 100) / 100);
      sum.moves.push({ sym: c.sym, from: s.price, to: np, pct: (np / s.price - 1) * 100 });
      s.price = np; s.hist.push(np); if (s.hist.length > 20) s.hist.shift();
      if (Math.abs(r) > Math.max(0.11, c.vol * 1.8)) S.news.push((r > 0 ? pick(HEAD_UP) : pick(HEAD_DN)).replace('{n}', c.name));
    });
    sum.news = S.news.slice();
    rollNext(S);
    // new day
    S.day++; S.energy = maxEnergy(S); S.coffees = 0; S.tip = null;
    S.billBudget = budgetFor(S.day);
    spawnBills(S, sum);
    Object.keys(HUSTLES).forEach(function (k) { if (HUSTLES[k].unlock === S.day) sum.lines.push('NEW HUSTLE UNLOCKED: ' + HUSTLES[k].name + '!'); });
    if (S.up.luck > 0) {
      var vs = pick(COMPANIES).sym, vu = S.nextRet[vs] > 0;
      S.tip = { sym: vs, day: S.day, up: Math.random() < tipAcc(S) ? vu : !vu, vision: true };
    }
    if (Math.random() < 0.4 + 0.03 * S.up.luck) {
      var good = Math.random() < 0.5 + 0.07 * S.up.luck, pool = EVENTS.filter(function (x) { return (x.fn({ billBudget: 100 }) > 0) === good; });
      var e = pick(pool), amt = e.fn(S);
      if (amt < 0) amt = -Math.min(-amt, Math.max(0, S.cash)); // events never push cash below zero
      S.cash += amt; sum.event = { t: e.t, amt: amt };
    }
    trackPeak(S);
    save(S);
    return sum;
  }
  function spawnBills(S, sum) {
    var B = S.billBudget, shrink = Math.floor(S.day / 10);
    function mk(t, mult, force) {
      var dl = Math.max(2, t.dl - shrink);
      var amt = r5(t.w * B * mult * rnd(0.9, 1.15));
      addBill(S, t.n, amt, dl);
      sum.lines.push('New bill: ' + t.n + ' ' + money(amt) + ', due in ' + dl + ' days.');
    }
    var bigDay = S.day % 7 === 0 || S.day % 14 === 0;
    if (S.day > 2 && !bigDay && Math.random() < 0.3) { sum.lines.push('No new bills today. Nice!'); sum.free = true; return; }
    mk(pick(BILL_TYPES), 1);
    if (S.day > 8 && Math.random() < Math.min(0.7, 0.05 * (S.day - 8))) mk(pick(BILL_TYPES), 1);
    if (S.day > 20 && Math.random() < 0.35) mk(pick(BILL_TYPES), 1.1);
    if (S.day % 7 === 0) {
      var rent = r5(B * 3.4), d = Math.max(3, 7 - shrink);
      addBill(S, 'Rent', rent, d); sum.lines.push('RENT is here: ' + money(rent) + ', due in ' + d + ' days.');
    }
    if (S.day % 14 === 0) {
      var tax = r5(B * 4), d2 = Math.max(4, 8 - shrink);
      addBill(S, 'Taxes', tax, d2); sum.lines.push('TAXES: ' + money(tax) + ', due in ' + d2 + ' days.');
    }
  }
  function finalize(S) {
    var best = loadBest();
    var rec = { days: S.day, peak: Math.round(S.stats.peak) };
    var isBest = !best || S.day > best.days;
    if (isBest) { try { localStorage.setItem(BEST_KEY, JSON.stringify(rec)); } catch (e) {} }
    S.bestSeen = isBest;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }
  function save(S) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
  function loadSave() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!s || s.over) return null;
      COMPANIES.forEach(function (c) { if (!s.stocks[c.sym]) s.stocks[c.sym] = { price: c.price, hist: [c.price], shares: 0, cost: 0 }; });
      if (COMPANIES.some(function (c) { return s.nextRet[c.sym] == null; })) rollNext(s);
      return s;
    } catch (e) { return null; }
  }
  function risk(c) { return c.vol >= 0.17 ? 'CHAOS' : c.vol >= 0.1 ? 'WILD' : c.vol >= 0.05 ? 'BOUNCY' : 'CALM'; }
  function loadBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY)); } catch (e) { return null; } }

  root.PTDB = {
    ARC: ARC, arcScale: arcScale, arcBet: arcBet, arcSpeed: arcSpeed, arcIconAt: arcIconAt, arcPayout: arcPayout, arcEnter: arcEnter, arcSpinCost: arcSpinCost, arcCollect: arcCollect, risk: risk, COMPANIES: COMPANIES, UPG: UPG, HUSTLES: HUSTLES, unlocked: unlocked, tipAcc: tipAcc, TRADE_FEE: TRADE_FEE,
    newState: newState, maxEnergy: maxEnergy, net: net, owed: owed, money: money,
    spendEnergy: spendEnergy, finishHustle: finishHustle, hustlePay: hustlePay, payBill: payBill,
    buyUpgrade: buyUpgrade, upgCost: upgCost, buyCoffee: buyCoffee, coffeeCost: coffeeCost,
    buyStock: buyStock, sellStock: sellStock, research: research, endDay: endDay,
    save: save, loadSave: loadSave, loadBest: loadBest, budgetFor: budgetFor
  };
  if (typeof module !== 'undefined') module.exports = root.PTDB;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
