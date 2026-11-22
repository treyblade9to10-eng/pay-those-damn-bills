// node sim.js [runs] [quality] [upgrade 0/1]  -> how many days a bot survives
var P = require('./core.js');
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
var runs = +process.argv[2] || 200, Q = +(process.argv[3] || 0.7), UP = process.argv[4] !== '0';
function best(S){var b='wash',m=0;for(var k in P.HUSTLES){if(P.unlocked(S,k)&&P.HUSTLES[k].base>m){m=P.HUSTLES[k].base;b=k}}return b}
function play() {
  var S = P.newState();
  for (var guard = 0; guard < 400 && !S.over; guard++) {
    // buy upgrades when comfortable
    if (UP) for (var k of ['skills', 'shoes', 'luck']) {
      while (S.up[k] < P.UPG[k].max && S.cash > P.upgCost(S, k) + P.owed(S) * 0.6 && S.day < 80) { if (!P.buyUpgrade(S, k)) break; }
    }
    while (S.energy > 0) { var q = Math.max(0, Math.min(1, Q + (Math.random() - 0.5) * 0.4)); P.finishHustle(S, best(S), q); S.energy--; }
    S.bills.slice().sort((a, b) => a.due - b.due).forEach(b => P.payBill(S, b.id, S.cash));
    P.endDay(S);
  }
  return S;
}
var ds = [], strikes = 0;
for (var i = 0; i < runs; i++) ds.push(play().day);
ds.sort((a, b) => a - b);
console.log('Q', Q, 'upgrades', UP, 'days survived: min', ds[0], 'median', ds[ds.length >> 1], 'p90', ds[Math.floor(ds.length * .9)], 'max', ds[ds.length - 1]);
