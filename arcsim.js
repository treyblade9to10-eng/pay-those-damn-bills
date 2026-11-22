// skilled-player model: jitter sigma_t seconds; picks best-EV icon; leaves when EV<1
var P=require('./core.js');global.localStorage={getItem(){},setItem(){},removeItem(){}};
function erf(x){var t=1/(1+0.3275911*Math.abs(x));var y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);return x>=0?y:-y}
var W={cherry:4,lemon:3,bell:2,star:1,seven:1,diamond:1};
for (var sig of [0.06,0.09,0.13]) for (var tier of [0,1,2]) {
  var net=0,n=0,line=[];
  for(n=0;n<40;n++){var s=P.arcSpeed(n,tier),sd=sig*s,best=0,bi;
    for(var ic in W){var p=erf(W[ic]/2/(sd*1.4142));var ev=P.ARC.mult[ic]*P.ARC.tiers[tier].bonus*p*p*p+(1-p*p*p)*0.15*P.ARC.pairBack;if(ev>best){best=ev;bi=ic}}
    if(best<1)break;net+=best-1;line.push(bi[0]+best.toFixed(2));}
  console.log('sigma',sig,'tier',tier,'spins',n,'net bets',net.toFixed(2),line.join(' ').slice(0,60));
}
