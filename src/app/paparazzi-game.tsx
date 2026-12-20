"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { defaultCopy } from "@/lib/customization";

// Logika rozgrywki

type CoinKind = "coin" | "blue" | "shield" | "magnet" | "slow" | "double";
type RunnerObject = { lane: number; depth: number; kind: "camera" | CoinKind; checked?: boolean; elevated?: boolean };
type Action = "left" | "right" | "jump";
type RunnerWorld = {
  lane: number; position: number; jump: number; buffered: number; elapsed: number;
  next: number; distance: number; objects: RunnerObject[]; row: number; route: number;
  coins: number; passed: number; level: number; pickup: number; streak: number;
  flight: number; shield: number; magnet: number; slow: number; double: number; grace: number;
  blueSpawned: boolean; pairDebt: number; turnDebt: number; bonus: number; effect: CoinKind | "save" | "series" | null;
  effectTime: number; lastPoints: number; lastLane: number;
};

const HIT = .94;
const JUMP = .76;
const SERIES = 5;
const PRIZE = 75;

const freshWorld = (): RunnerWorld => ({
  lane: 1, position: 1, jump: 0, buffered: 0, elapsed: 0, next: .53, distance: 0,
  row: 0, route: 1, coins: 0, passed: 0, level: 1, pickup: 0, streak: 0,
  flight: 0, shield: 0, magnet: 0, slow: 0, double: 0, grace: 0,
  blueSpawned: false, pairDebt: .38, turnDebt: .15, bonus: 0, effect: null, effectTime: 0, lastPoints: 0, lastLane: 1,
  objects: [
    { lane: 1, depth: .62, kind: "coin" }, { lane: 0, depth: .62, kind: "camera" },
    { lane: 1, depth: .39, kind: "coin" }, { lane: 1, depth: .15, kind: "camera" },
    { lane: 2, depth: .15, kind: "coin" },
  ],
});

const runnerScore = (w: RunnerWorld) => Math.floor(w.elapsed * 5 + w.coins * 25 + w.passed * 10 + w.bonus);

function runnerSpeed(level: number) {
  const extra = Math.max(0, level - 10);
  return .305 + .015 * Math.min(9, Math.max(0, level - 1)) + .042 * extra + .0004 * extra ** 2;
}

function steer(w: RunnerWorld, action: Action) {
  if (action !== "jump") {
    w.lane = Math.max(0, Math.min(2, w.lane + (action === "left" ? -1 : 1)));
  } else if (!w.flight) {
    if (!w.jump) w.jump = JUMP;
    else if (w.jump < .13) w.buffered = .14;
  }
}

// Każdy poziom skraca przerwę między rzędami i zwiększa udział zmian pasa oraz par.
function pressure(level:number) {
  const n = Math.max(0, level - 1);
  return {
    gap: .48 + .76 / (1 + .066*n + .003*n*n),
    pairs: .8 * n / (n+9),
    turns: .43 + .54 * n / (n+9),
  };
}
function racePace(level:number) {
  const pace=runnerSpeed(level);
  const extra=Math.max(0,pace-.55);
  return Math.min(pace,.55) + .69*extra/(.69+extra);
}

function spawn(w: RunnerWorld, random: () => number) {
  const roll = random();
  const turn = random();
  const pace=pressure(w.level);
  const previous=w.route;
  w.turnDebt+=pace.turns;
  if (w.turnDebt >= 1) {
    w.turnDebt--;
    w.route = previous === 1 ? (turn < .5 ? 0 : 2) : 1;
  }
  const route = w.route;
  const rollLane=random();
  // Przy zmianie toru coraz częściej trzeba naprawdę zejść z poprzedniego pasa.
  const lane = previous!==route && rollLane<pace.turns ? previous :
    (route + (rollLane < .5 ? 1 : 2)) % 3;
  let kind: CoinKind = "coin";
  if (w.level >= 10 && !w.flight && (!w.blueSpawned || roll < .075)) {
    kind = "blue";
    w.blueSpawned = true;
  } else if (roll >= .15 && roll < .39) {
    kind = (["shield", "magnet", "slow", "double"] as const)[Math.floor(random() * 4)];
  }
  const elevated = kind === "coin" && w.row % 4 === 1 && w.level >= 2 && w.level < 10;
  w.pairDebt+=pace.pairs;
  const pair = !elevated && w.pairDebt>=1;
  if(pair) w.pairDebt--;
  w.objects.push({ lane: elevated ? route : lane, depth: 0, kind: "camera" });
  if (pair) w.objects.push({ lane: 3 - lane - route, depth: 0, kind: "camera" });
  w.objects.push({ lane: route, depth: 0, kind, elevated });
  w.row++;
  w.next += pace.gap;
}

function collect(w: RunnerWorld, o: RunnerObject, multiplier: number, jumping: boolean) {
  const kind = o.kind;
  if (kind === "camera") return;
  const inReach = o.lane === w.lane && (!o.elevated || jumping || w.flight);
  if (!inReach && !(w.magnet && kind !== "blue" && Math.abs(o.lane - w.lane) <= 1)) {
    w.streak = 0;
    return;
  }
  w.coins++;
  w.streak++;
  const series = w.streak % SERIES === 0;
  w.lastPoints = (25 + (series ? PRIZE : 0)) * multiplier;
  w.lastLane = o.lane;
  w.bonus += w.lastPoints - 25;
  w.pickup = 1;
  if (kind !== "coin" || series) {
    w.effect = kind === "coin" ? "series" : kind;
    w.effectTime = 1.15;
  }
  if (kind === "blue") { w.flight = 8; w.jump = 0; w.buffered = 0; w.grace = .85; }
  if (kind === "shield") w.shield = 12;
  if (kind === "magnet") w.magnet = 7;
  if (kind === "slow") w.slow = 5;
  if (kind === "double") w.double = 8;
}

function advanceRunner(w: RunnerWorld, dt: number, random: () => number = Math.random) {
  const step = Math.max(0, Math.min(dt, .04));
  w.elapsed += step;
  const nextLevel = 1 + Math.floor(w.elapsed / 12);
  if(nextLevel!==w.level) {
    w.next *= pressure(nextLevel).gap / pressure(w.level).gap;
    w.level=nextLevel;
  }
  w.position += (w.lane - w.position) * (1 - Math.exp(-step * 25));
  const wasFlying = w.flight > 0;
  w.bonus += 15 * Math.min(step, w.flight);
  for (const key of ["flight", "shield", "magnet", "slow", "double", "grace", "effectTime"] as const) {
    w[key] = Math.max(0, w[key] - step);
  }
  const movement = step * (w.slow > 0 ? .62 : 1);
  w.jump = Math.max(0, w.jump - movement);
  w.buffered = Math.max(0, w.buffered - movement);
  if (wasFlying && !w.flight) { w.grace = 1.4; w.jump = 0; }
  if (!w.jump && w.buffered) { w.jump = JUMP; w.buffered = 0; }
  if (!w.effectTime) w.effect = null;
  w.pickup = Math.max(0, w.pickup - step * 1.65);
  const speed = racePace(w.level);
  w.distance += movement * speed;
  w.next -= movement;
  if (w.next <= 0) spawn(w, random);

  const multiplier = (w.flight ? 4 : 1) * (w.double ? 2 : 1);
  const jumping = !w.flight && w.jump > .105 && w.jump < JUMP - .095;
  for (const o of w.objects) {
    o.depth += movement * speed;
    if (o.checked || o.depth < HIT) continue;
    o.checked = true;
    if (o.kind !== "camera") {
      collect(w, o, multiplier, jumping);
      continue;
    }
    if (o.lane === w.lane && !w.grace && !jumping) {
      if (!w.shield) return true;
      w.shield = 0;
      w.grace = .85;
      w.effect = "save";
      w.effectTime = 1;
    } else {
      w.passed++;
      w.bonus += 10 * (multiplier - 1);
    }
  }
  w.objects = w.objects.filter(o => !o.checked || (o.kind === "camera" && o.depth < 1.12));
  return false;
}

// Rysowanie planszy i postaci

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const tau = Math.PI * 2;
const { sin, cos, abs, min, max } = Math;

function gradient(c: Ctx, x: number, y: number, u: number, v: number, ...colors: string[]) {
  const g = c.createLinearGradient(x,y,u,v);
  colors.forEach((s,i) => g.addColorStop(i / (colors.length - 1),s));
  return g;
}
function box(c: Ctx, x: number, y: number, w: number, h: number, fill: Paint, radius = 0) {
  c.fillStyle = fill;
  if (!radius) { c.fillRect(x,y,w,h); return; }
  c.beginPath(); c.roundRect(x,y,w,h,radius); c.fill();
}
function oval(c: Ctx, x: number, y: number, r: number, h: number, fill: Paint) {
  c.fillStyle = fill; c.beginPath(); c.ellipse(x,y,r,h,0,0,tau); c.fill();
}
function glow(c: Ctx, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x,y,0,x,y,radius);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+"00");
  box(c,x-radius,y-radius,radius*2,radius*2,g);
}
function poly(c: Ctx, fill: Paint, ...a: number[]) {
  c.fillStyle = fill; c.beginPath(); c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2) c.lineTo(a[i],a[i+1]);
  c.closePath(); c.fill();
}
function line(c: Ctx, paint: Paint, width: number, ...a: number[]) {
  c.lineWidth = width; c.strokeStyle = paint; c.beginPath(); c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2) c.lineTo(a[i],a[i+1]);
  c.stroke();
}
function shine(c: Ctx, x: number, y: number, r: number, fill="#fffadc") {
  poly(c,fill,x-r,y,x-r*.14,y-r*.14,x,y-r*1.35,x+r*.14,y-r*.14,x+r,y,x+r*.14,y+r*.14,x,y+r*1.35,x-r*.14,y+r*.14);
}
function star(c: Ctx, x: number, y: number, r: number, fill: Paint) {
  c.fillStyle=fill; c.beginPath();
  for(let i=0;i<10;i++) {
    const p = i*tau/10, d = i%2 ? r*.46 : r;
    c.lineTo(x+d*sin(p),y-d*cos(p));
  }
  c.closePath(); c.fill();
}

function palm(c: Ctx, x: number, y: number, size: number, side: number) {
  c.save(); c.translate(x,y); c.scale(size*side,size);
  const ink="#1b1129";
  c.fillStyle=ink; c.beginPath(); c.moveTo(-4,130); c.quadraticCurveTo(-4,37,8,0);
  c.quadraticCurveTo(1,45,5,130); c.fill(); c.translate(8,0);
  for (let i=0;i<10;i++) {
    c.save(); c.rotate((i%5)*.49-1.02);
    c.scale(i>=5?1:-1,1);
    const length=39+sin(i*4)*10;
    c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(length*.6,-20,length,10);
    for(let n=10;n>=0;n--) {
      const t=n/11, u=length*t, v=t*(t*50-40);
      c.lineTo(u+3,v+sin(t*3)*11); c.lineTo(u,v+1);
    }
    c.fill(); c.restore();
  }
  c.restore();
}

function theatre(c: Ctx, edge: number, side: number) {
  c.save(); c.translate(edge*side,0); c.scale(side,1);
  const k = min(1,edge/400);
  c.scale(k,1);
  const dark="#170f22", gold="#ffbd60";
  box(c,-115,42,120,165,dark);
  for(let i=0;i<4;i++) {
    box(c,-94+i*9,37-i*9,120-i*9,105,"#30172c");
    line(c,"#ffa25f",1.6,-95+i*9,115,-95+i*9,37-i*9,5,37-i*9);
  }
  for(let i=0;i<10;i++) box(c,-87+i*10,50,3,62,i%2 ? "#803442" : "#ff9060");
  poly(c,dark,-169,104,10,57,10,148,-169,154);
  poly(c,gradient(c,0,89,0,152,"#7f2335","#dc4349","#681731"),-165,110,5,68,5,136,-165,151);
  for(const n of [0,5,37,42]) {
    const rise=40 - n*.55;
    line(c,gold,1.3,-165,108+n,5,108+n-rise);
    for(let j=0;j<20;j++) {
      const x=-161+j*8.6,y=108+n-(j+.4)*rise/20;
      glow(c,x,y,6,"#ff8b38a0"); oval(c,x,y,1.35,1.35,"#fff9c1");
    }
  }
  c.save(); c.translate(-87,115); c.transform(side,-.17*side,0,1,0,0);
  c.textAlign="center"; c.font="bold 22px Georgia, serif"; c.fillStyle="#fff0b0"; c.shadowColor="#ffb745"; c.shadowBlur=6;
  c.fillText(side<0?"G A L A":"CINEMA",0,8,115); c.restore();
  for(let j=0;j<9;j++) box(c,-160+j*19,153,13,39,j%3===0 ? gold : "#b54833");
  c.restore();
}

function skyline(c: Ctx, edge: number, air: boolean) {
  const sky=air ? ["#070e37","#225290","#5ec9df","#f2ced0"] : ["#100d2b","#402059","#ac446d","#ff8260","#ffcd7c"];
  box(c,-edge,0,edge*2,500,gradient(c,0,0,0,air?400:154,...sky));
  glow(c,0,150,185,air?"#87ecff99":"#ffa7519e");
  for(let i=0;i<155;i++) {
    const x=(i*163.7)%(edge*2)-edge, y=8+(i*19.7)%(air?247:90);
    if(i%13===0) shine(c,x,y,2.4);
    else oval(c,x,y,.35+i%3*.2,.75,"#ffe7c0b5");
  }
  const moon=min(edge*.38,185);
  glow(c,moon,60,55,"#ffd99866");
  oval(c,moon,60,18,18,gradient(c,0,42,0,78,"#fffcea","#ffc981"));
  for (let i=0;i<35;i++) {
    const x=(i*89.4)%(edge*2)-edge, y=64+i*19%65;
    poly(c,"#ffbf882c",x-55,y,x+12,y-2,x+45,y);
  }
  if(!air) {
    for(let band=0;band<2;band++) {
      const fill=band ? "#60304e":"#a04058";
      for(let x=-edge;x<edge;x+=7) {
        const y=114+band*14+sin(x*.036+band)*6+cos(x*.072)*2+sin(x*.25);
        box(c,x,y,8,172-y,fill);
      }
    }
    c.save();
    const scale=min(1,edge/300);
    c.scale(scale,scale); c.translate(0,109/scale); c.rotate(-.05);
    c.font="900 22px Arial, sans-serif"; c.textAlign="center";
    for(const [i,s] of [..."HOLLYWOOD"].entries()) {
      const x=(i-4)*20;
      box(c,x-4,0,1.5,20,"#51233d"); box(c,x+3,0,1.5,20,"#51233d");
      c.fillStyle="#6a2143"; c.fillText(s,x,3);
      c.fillStyle="#fff4cc"; c.fillText(s,x,0);
    }
    c.restore();
  }
  for(let band=0;band<3;band++) {
    const base=air ? 385+band*62 : 160+band*6;
    for(let i=-48;i<48;i++) {
      const width=(air?33:15)+band*6, x=i*width+band*7;
      if(abs(x)>edge+width) continue;
      const h= (air ? 44+(i*71+4000)%95 : 14+min(1,abs(x)/230)*((i*37+4000)%55)) + band*5;
      const y=base-h, fill=(air?["#516999","#283965","#141c46"]:["#552540","#371e37","#23152d"])[band];
      box(c,x,y,width+1,h+1,fill); box(c,x+4,y-4,width-9,6,fill);
      if (i%3===0) {
        box(c,x+7,y-14,1,12,fill);
        oval(c,x+7,y-14,1,1,"#ff654d");
      }
      for(let row=0;row<h-5;row+=6) for(let j=3;j<width-3;j+=5) {
        if(sin(i*47+j+row*6)>.06) box(c,x+j,y+row+4,2,2.5,(i+j)%3===0?"#ffe998":"#ff9569aa");
      }
    }
  }
  if(air) return;
  box(c,-edge,161,edge*2,345,gradient(c,0,159,0,500,"#421835","#1f1327","#0e0b19"));
  for(const side of [-1,1]) {
    const reach=min(1,edge/410);
    palm(c,side*142*reach,104,.58*reach,side);
    palm(c,side*215*reach,69,.96*reach,side);
    theatre(c,edge,side);
    palm(c,side*(edge-165*reach),38,1.24*reach,side);
    for(let i=0;i<edge/10;i++) {
      const x=side*(min(62,edge*.22)+i*10),y=144+sin(i*49+side)*8+i%4*3;
      const shade=["#301329","#180e21","#231126"][i%3];
      oval(c,x,y,5.5,7,shade);
      box(c,x-10,y+5,20,69,shade,8);
      if(i%3===1) { box(c,x-8,y-5,16,8,"#100e1a"); box(c,x-4,y-4,5,2,"#f8cea4"); }
      if(i%4===0) line(c,shade,4,x+7,y+24,x+15,y+9,x+9,y-9);
    }
    box(c,-edge,180,edge*2,53,gradient(c,0,180,0,229,"#21102600","#241126"));
  }
}

const scenery = new WeakMap<HTMLCanvasElement, { air: boolean; paper: HTMLCanvasElement }>();
function backdrop(c: Ctx, edge: number, air: boolean, t: number) {
  let layer=scenery.get(c.canvas);
  if(!layer || layer.air!==air || layer.paper.width!==c.canvas.width || layer.paper.height!==c.canvas.height) {
    const paper=document.createElement("canvas");
    paper.width=c.canvas.width; paper.height=c.canvas.height;
    const brush=paper.getContext("2d")!;
    brush.setTransform(c.getTransform());
    skyline(brush,edge,air);
    layer={air,paper}; scenery.set(c.canvas,layer);
  }
  c.drawImage(layer.paper,-edge,0,edge*2,500);
  c.save(); c.globalCompositeOperation="lighter";
  for(const side of [-1,1]) {
    for(let i=0;i<2;i++) {
      const origin=side*edge*(.4+i*.29), end=origin+edge*(.45*sin(t*.42+i*2+side)-side*.23);
      const beam=gradient(c,0,0,0,164,"#ffeeb11a","#ffe2bd37","#ffe4910b");
      poly(c,beam,origin-2,164,origin+2,164,end+45,0,end-45,0);
    }
    if(!air) for(let i=0;i<4;i++) {
      const x=side*edge*(.42+.162*i), y=142+i*17%35;
      const r= max(0,cos(t*3.1+i*3.9+side*2.7))**18;
      if(r>.02) { glow(c,x,y,36*r,"#b8e3ffc0"); shine(c,x,y,16*r); }
    }
  }
  c.restore();
}

const pathY=(p:number)=>159+246*p;
const spread=(p:number)=>.19+.81*p;
function track(c: Ctx, edge: number, lane: number, distance: number, air: boolean, t: number) {
  const x=(p:number)=>1.5*lane*spread(p);
  const a=x(0), b=x(1.4);
  const carpet=air ? ["#b6faff05","#392c9620","#207aa13a"] : ["#ff7156","#c02041","#950f33","#630d2c"];
  poly(c,gradient(c,0,159,0,506,...carpet),-a,159,a,159,b,504,-b,504);
  if(!air) {
    for(let i=0;i<64;i++) {
      const n=(i*17%65)/32-1;
      line(c,i%2?"#ffdca30a":"#3004200d",.4+i%4*.48,n*a,159,n*b,504);
    }
  }
  for(const s of [-1,1]) {
    const color=air?"#b5fbff":"#ffce79";
    poly(c,air?"#71cfff1c":"#ff73461a",s*a,159,s*b,504,s*b*.56,504,s*a*.56,159);
    for(const n of [1,.963,.333]) {
      const col=n===.333 ? (air?"#d3fbff8a":"#ffb09070") : color;
      line(c,col,n===1?2:1,s*a*n,159,s*b*n,504);
    }
    for(let i=0;i<18;i++) {
      const p=((i/18+distance/1.26)%1)**1.72*1.41, y=pathY(p), k=spread(p);
      const ox=s*x(p);
      line(c,air?"#c0faff90":"#ffcb8c66",k*2,ox/3,y,ox/3+s*k*2.7,y+6*k);
      oval(c,ox*.982,y,k*1.6,k*1.3,color);
      if(air) {
        const cloud=s*(140+(i*123)%edge);
        oval(c,cloud,y,72*k,12*k,"#c4faff28");
        oval(c,cloud-8,y-7*k,34*k,13*k,"#c4faff1c");
      } else {
        const tx=ox+s*(24+i%4*22)*k;
        line(c,"#ffbf6a30",2.5*k,tx,y,tx+s*13*k,y+14*k);
      }
    }
    if(air) continue;
    let lastX=0,lastY=0;
    for(let i=0;i<9;i++) {
      const p=((i+(distance*2.6)%1)/8)**1.8*1.42;
      const k=spread(p)*1.13, px=s*(x(p)+12*k), y=pathY(p), top=y-52*k;
      if(i) {
        c.beginPath(); c.moveTo(lastX,lastY+6*k);
        c.quadraticCurveTo((lastX+px)/2,(lastY+top)/2+38*k,px,top+7*k);
        c.strokeStyle="#430920"; c.lineWidth=7*k; c.stroke();
        c.strokeStyle="#ef3952"; c.lineWidth=3*k; c.stroke();
      }
      lastX=px; lastY=top;
      const gold=gradient(c,px-4*k,0,px+4*k,0,"#83452a","#ffeab0","#d78437","#66301f");
      oval(c,px,y,12*k,4*k,"#bb642b"); oval(c,px,y-2*k,10*k,3*k,"#ffcf73");
      box(c,px-3.5*k,top,7*k,52*k,gold);
      oval(c,px,top,6*k,6*k,gold); oval(c,px-1.6*k,top-2*k,2.4*k,2.4*k,"#fff4be");
      glow(c,px,top,19*k,"#ffaa3670");
      if((i-Math.floor(distance*2.6))%2===0) {
        const fx=px+s*62*k;
        c.save(); c.translate(fx,y); c.scale(k*s,k);
        oval(c,0,8,56,9,"#120a1b99");
        line(c,"#100b1b",18,-12,-36,-20,2,-33,2);
        line(c,"#100b1b",18,16,-36,25,2,13,2);
        poly(c,"#0e0b19",-32,-27,-28,-78,-8,-101,14,-102,31,-80,38,-27);
        poly(c,"#573244",-18,-96,-3,-77,4,-94,10,-90,-2,-62);
        oval(c,0,-115,15,20,"#160d20");
        box(c,-25,-128,45,5,"#291528",2); box(c,-13,-141,27,15,"#160d20",4);
        line(c,"#3d2233",14,18,-79,-9,-64,-23,-104);
        box(c,-38,-122,37,23,"#100e20",4); box(c,-30,-131,13,7,"#ffdfa2",1);
        oval(c,-36,-111,9,10,"#503445"); oval(c,-37,-111,6,7,"#0b0a15");
        const flash=max(0,sin(t*4.2+i*11+s*3))**18;
        if(flash>.04) { glow(c,-26,-129,46*flash,"#fffddaee"); shine(c,-26,-129,24*flash); }
        c.restore();
      }
    }
  }
}

const colors={coin:"#ffbb29",blue:"#009dff",magnet:"#09c68b",shield:"#9751ff",slow:"#ff4997",double:"#ff6725"};
function coin(c: Ctx, kind: CoinKind, t: number) {
  const gold=kind==="coin", base=colors[kind];
  c.translate(0,-29+sin(t*5)*3);
  glow(c,0,0,43,base+"ad");
  if(gold) c.scale(.72+.28*abs(cos(t*3)),1);
  oval(c,0,2,20,20,gold?"#a9480e":"#27153f");
  oval(c,0,0,20,20,gradient(c,-8,-14,8,18,"#ffffed",base,"#fff9c9"));
  oval(c,0,0,16.7,16.7,gradient(c,0,-16,0,13,gold?"#b7560e":"#31154d",base));
  oval(c,0,1,14.7,14.7,base);
  const white="#fffbd8";
  if(gold) { star(c,0,1,12,"#c26512"); star(c,0,-1,12,white); }
  if(kind==="blue") poly(c,white,-13,4,0,-10,13,4,4,1,0,11,-4,1);
  if(kind==="magnet") {
    c.beginPath(); c.arc(0,1,7,0,Math.PI); c.strokeStyle=white; c.lineWidth=5; c.stroke();
    for(const side of [-1,1]) box(c,side*7-2.5,-8,5,10,white);
  }
  if(kind==="shield") poly(c,white,-10,-6,0,-11,10,-6,8,4,0,12,-8,4);
  if(kind==="slow") { oval(c,0,0,11,11,white); line(c,base,3,0,-8,0,0,6,4); }
  if(kind==="double") { c.fillStyle=white; c.textAlign="center"; c.font="bold 17px Arial"; c.fillText("×2",0,6); }
  shine(c,12,-15,5+sin(t*5)*2);
}

function camera(c: Ctx, t: number, air: boolean) {
  const dark="#101024";
  if(air) {
    c.translate(0,-4+sin(t*6)*3);
    line(c,dark,4,-21,-8,21,-8,26,-12); line(c,dark,3,-12,-12,-12,-19,11,-19,11,-9);
    poly(c,dark,-8,-21,-39,-36,-49,-48,-43,-51,-30,-39,-3,-35);
    oval(c,0,-33,27,19,dark);
    poly(c,gradient(c,0,-48,0,-30,"#ed4561","#832535"),-20,-30,-14,-47,6,-51,20,-43,26,-30);
    poly(c,"#9fe4ff",3,-47,16,-43,23,-32,5,-32);
    line(c,dark,4,0,-51,0,-58);
    const rotor=cos(t*35)*43;
    line(c,dark,3,-rotor,-58,rotor,-58); oval(c,0,-58,45,2,"#f3fcff5e");
    oval(c,-41,-43,3,3,"#ff4551");
    glow(c,16,-20,22,"#ffefcc99"); shine(c,16,-20,8);
    return;
  }
  const metal=gradient(c,0,-61,0,-22,"#f9d5a5","#756275","#20172a");
  for(const s of [-1,0,1]) {
    line(c,dark,6,0,-28,s*20,0);
    line(c,"#cca790",1.3,-1,-25,s*20-1,-3);
  }
  box(c,-22,-62,19,12,dark,2); box(c,-19,-60,13,7,"#ffdda7",1);
  box(c,12,-56,12,7,dark,2);
  box(c,-30,-52,60,31,metal,5); box(c,-29,-45,58,23,dark,3);
  box(c,-25,-42,10,16,"#423348",2);
  oval(c,5,-36,18,18,dark); oval(c,5,-36,15,15,metal);
  oval(c,5,-36,12,12,"#16162d"); oval(c,5,-36,8,8,"#3a456b");
  oval(c,6,-35,6,6,"#080e20"); oval(c,1,-40,3,3,"#9eedff");
  oval(c,22,-46,2.6,2.6,"#ff3653");
  const flash=5+14*max(0,sin(t*6))**6;
  glow(c,-12,-57,flash*2,"#fff5b599"); shine(c,-12,-57,flash);
}

// A back-facing runner. Elbows counter the stride and knees tuck during the jump.
function runner(c: Ctx, w: RunnerWorld, t: number, idle: boolean) {
  const air=w.flight>0, jump=sin(Math.PI*w.jump/JUMP);
  const stride=idle || air ? 0 : sin(w.distance*44);
  const tilt=(w.lane-w.position)*.24;
  if(!air) oval(c,0,0,28-jump*9,7-jump*3,"#300b22a8");
  else for(const s of [-1,1]) {
    poly(c,"#5bfaffbe",s*10-5,-7,s*10+5,-7,s*10,31+sin(25*t)*7);
    glow(c,s*10,0,20,"#6fffffaa");
  }
  c.translate(0,-jump*94 - (air?8+sin(t*4)*4:idle?sin(t*2)*1.5:abs(stride)*4));
  c.rotate(tilt);
  if(w.shield || w.grace) {
    glow(c,0,-45,65,w.shield?"#bc85ffab":"#fff7b485");
    c.beginPath(); c.ellipse(0,-45,40,58,0,0,tau);
    c.strokeStyle=w.shield?"#eccaff":"#fff6b8"; c.lineWidth=2; c.stroke();
  }
  c.lineCap="round"; c.lineJoin="round";
  const jacket=gradient(c,-24,-74,17,-22,"#fffdec","#fff0c8","#dbb59b","#fffbe5");
  for (const s of [-1,1]) {
    const phase=stride*s, knee=s*(8+6*jump), foot=s*(8+4*jump)+phase*3;
    const y=-6-max(0,phase)*19-jump*(s<0?15:7);
    line(c,"#130f21",11,s*7,-37,knee,-21-phase*5,foot,y);
    line(c,"#433246",2,s*10,-34,knee+s*3,-23-phase*5,foot+s*3,y);
    line(c,"#090916",10,foot,y,foot+s*4,y+1);
    line(c,phase>.2?"#cb9156":"#50404a",2.7,foot-2,y+4,foot+s*6,y+4);
    const ex=s*(22+8*jump),ey=-46-phase*7-jump*12, hand=s*(19+16*jump+(air?15:0));
    const hy=ey+(air?-6:idle?13:6+phase*12)-jump*18;
    line(c,"#653247",12,s*13,-63,ex,ey,hand,hy);
    line(c,jacket,10,s*13,-63,ex,ey,hand,hy);
    oval(c,hand,hy+2,4.2,5,"#db8855");
  }
  poly(c,"#25172b",-17,-68,0,-73,17,-68,14,-34,2,-29,-14,-33);
  poly(c,jacket,-17,-66,-6,-71,6,-71,17,-66,12,-47,15,-32,2,-34,0,-40,-3,-34,-15,-32,-12,-47);
  line(c,"#bb8874",1,0,-65,0,-41);
  poly(c,"#b32540",3,-67,-8,-58,-22,-55+stride*3,-31,-48+stride*5,-24,-58,-7,-67);
  box(c,-7,-79,14,13,"#af5334",4); box(c,-10,-71,20,5,"#e03941",2);
  oval(c,0,-83,15,15,"#f39f66");
  for(const s of [-1,1]) oval(c,s*14,-81,3,5,"#e6965b");
  const hair=gradient(c,-9,-101,7,-76,"#794135","#2c1622","#110f1b");
  oval(c,0,-88,15.8,15.4,hair);
  poly(c,hair,-15,-86,-19,-94,-13,-93,-12,-101,-5,-99,6,-105,4,-101,14,-98,16,-88,11,-76,4,-72,-8,-74);
  line(c,"#915138",1.6,-12,-94,-7,-98,1,-99);
  line(c,"#552d2a",1.6,2,-96,9,-94,12,-90);
}

function drawRunnerScene(c: Ctx, w: RunnerWorld, idleTime?: number) {
  const scale=c.canvas.height/500, edge=c.canvas.width/(scale*2);
  const lane=min(182,edge*.52), actor=min(1.05,.72+edge*.00068);
  const air=w.flight>0, idle=idleTime!==undefined, t=idleTime??w.elapsed;
  c.setTransform(scale,0,0,scale,c.canvas.width/2,0);
  backdrop(c,edge,air,t);
  track(c,edge,lane,w.distance,air,t);
  const offset=idle ? 34 : 34*max(0,1-w.elapsed*2.7);
  const floor=(p:number)=>pathY(p)-(offset+(air?35:0))*p;
  const near=w.objects.find(o=>o.kind==="camera" && !o.checked && o.lane===w.lane && o.depth>.63);
  if(near && !w.grace) {
    const x=(w.lane-1)*lane;
    const k=min(1,(near.depth-.63)*5);
    c.save(); c.globalAlpha=k;
    const marker=gradient(c,0,floor(.52),0,floor(1.1),"#ff444400","#ff693760","#ffa046cc");
    poly(c,marker,(x-lane*.38)*spread(.52),floor(.52),(x+lane*.38)*spread(.52),floor(.52),
      (x+lane*.38)*spread(1.1),floor(1.1),(x-lane*.38)*spread(1.1),floor(1.1));
    for(const s of [-1,1]) line(c,"#ffc778",2,x+s*lane*.37,floor(1),x+s*lane*.26,floor(1));
    c.restore();
  }
  for(const o of w.objects) {
    const d=o.depth/HIT, p=d**1.72, k=(.36+.72*p)*actor;
    const x=lane*(o.lane-1)*spread(p);
    c.save(); c.translate(x,floor(p)); c.scale(k,k);
    if(o.checked) c.globalAlpha=max(0,1-(d-1)*7);
    if(!air && !o.elevated) oval(c,0,1,o.kind==="camera"?29:17,5,"#55051c80");
    if(o.elevated) c.translate(0,-65);
    if(o.kind==="camera") camera(c,t+o.lane,air);
    else coin(c,o.kind,t+o.lane);
    c.restore();
  }
  const player=(w.position-1)*lane;
  c.save(); c.translate(player,floor(1)); c.scale(actor,actor); runner(c,w,t,idle); c.restore();
  if(w.pickup>0) {
    c.save();
    const x=(w.lastLane-1)*lane, y=floor(1)-56, u=1-w.pickup;
    c.globalAlpha=min(1,w.pickup*3);
    for(let i=0;i<13;i++) {
      const r=28+u*(34+i%3*13);
      shine(c,x+cos(i*2.4)*r,y+sin(i*2.4)*r-40*u,5*w.pickup,"#fff4a8");
    }
    c.font="bold 23px Arial"; c.textAlign="center"; c.lineWidth=4; c.lineJoin="round";
    c.strokeStyle="#46162c"; c.fillStyle="#fff6bb";
    const text="+"+w.lastPoints;
    c.strokeText(text,x,y-54-42*u); c.fillText(text,x,y-54-42*u);
    c.restore();
  }
  box(c,-edge,0,edge*2,90,gradient(c,0,0,0,90,"#080619c9","#0b072100"));
  box(c,-edge,425,edge*2,75,gradient(c,0,425,0,500,"#10091800","#10091880"));
}

// Style ograniczone do gry

const gameCss = `
.gh-pap-section {
  --pale: #f7d99d;
  --ivory: #fff3da;
  padding: clamp(32px,5vw,82px) 4vw 36px;
  color: var(--ivory);
  text-align: center;
  font: 15px/1.5 Arial, sans-serif;
  background: radial-gradient(ellipse at 50% 50%, #461b29 0, #241217 49%, #160f10 77%);
}
.gh-pap-section * { box-sizing: border-box }
.gh-pap-section h2 {
  margin: 13px 0 11px;
  font: 400 clamp(36px,4.6vw,65px)/1.07 Georgia,serif;
  letter-spacing: -.042em;
  text-wrap: balance;
}
.gh-pap-section em { color: var(--pale); font-weight: normal }
.gh-pap-kicker {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  font: bold 10px/1.4 Arial,sans-serif;
  letter-spacing: .24em;
  color: var(--pale);
  text-transform: uppercase;
}
.gh-pap-kicker::before, .gh-pap-kicker::after {
  content: "";
  width: 58px;
  height: 1px;
  background: linear-gradient(90deg, transparent,#dfa355);
}
.gh-pap-kicker::after { transform: rotate(180deg) }
.gh-pap-intro { margin: 0 auto 25px; padding: 0 8px; color: #cebcaf; text-wrap: balance }
.gh-pap-console {
  position: relative;
  margin: auto;
  max-width: 1030px;
  border: 1px solid #d5ab69;
  border-radius: 14px;
  background: #100d18;
  box-shadow: 0 0 0 4px #241319, 0 0 0 5px #b2834b4d, 0 23px 65px #07030999;
  font-variant-numeric: tabular-nums;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  overflow: hidden;
}
.gh-pap-scene { position: relative; isolation: isolate; height: clamp(340px, min(49vw,68svh),520px) }
.gh-pap-scene canvas { display: block; width: 100%; height: 100% }
.gh-pap-console button {
  display: inline-flex; align-items: center; justify-content: center; gap: 10px;
  margin: 0; border: 0; font: bold 14px/1.2 Arial,sans-serif; color: inherit;
  background: none; cursor: pointer; touch-action: manipulation;
  transition: background-color .15s, filter .15s, transform .15s;
}
.gh-pap-console button:focus-visible, .gh-pap-console:focus-visible, .gh-pap-help summary:focus-visible { outline: 2px solid #fff0b0; outline-offset: -3px }
.gh-pap-console button:active:enabled { transform: scale(.96) }
.gh-pap-top {
  position: absolute; z-index: 3; inset: 14px 18px auto;
  display: flex; justify-content: space-between; align-items: flex-start;
  pointer-events: none; text-shadow: 0 2px 6px #160918;
}
.gh-pap-best,.gh-pap-tools,.gh-pap-coins,.gh-pap-streak,.gh-pap-level { display: flex; align-items: center; gap: 8px }
.gh-pap-best,.gh-pap-level { min-height: 40px; font-size: 13px; font-weight: bold; color: var(--pale) }
.gh-pap-best b { color: white; font-size: 19px }
.gh-pap-tools button {
  width: 42px; height: 42px; padding: 0; border-radius: 50%; pointer-events: auto;
  background: #100e23a8; border: 1px solid #ffde9e66;
}
.gh-pap-level {
  position: relative; margin-right: 10px; min-height: 32px;
  border-bottom: 2px solid #fff2d457;
}
.gh-pap-level i { position: absolute; bottom: -2px; left: 0; width: 100%; height: 2px; transform-origin: left; background: #ffce75 }
.gh-pap-numbers { text-align: left; line-height: 1; font-weight: 700 }
.gh-pap-numbers strong { font: bold 29px/1.1 Arial,sans-serif; letter-spacing: .025em; color: white }
.gh-pap-coins { color: #ffdc7f; font-size: 16px; margin-top: 4px; gap: 5px }
.gh-pap-coins svg { width: 16px }
.gh-pap-streak { gap: 5px; margin-left: 5px }
.gh-pap-streak i { transform: rotate(45deg); height: 7px; width: 7px; border: 1px solid #ffdc99ba; background: #2b112a }
.gh-pap-streak i[data-lit="true"] { background: #ffda7c; box-shadow: 0 0 6px #ffae00 }
.gh-pap-bonuses {
  position: absolute; left: 6px; right: 6px; bottom: 10px; pointer-events: none;
  display: flex; justify-content: center; flex-wrap: wrap; gap: 4px;
}
.gh-pap-bonuses span {
  font: bold 12px/1.2 Arial,sans-serif; padding: 6px 10px;
  background: #130d20ed; border: 1px solid currentColor; border-radius: 14px;
}
.gh-pap-blue { color: #91dbff }
.gh-pap-shield { color: #d3a6ff }
.gh-pap-magnet { color: #86edbe }
.gh-pap-slow { color: #ffa5d1 }
.gh-pap-double { color: #ffba82 }
.gh-pap-ready, .gh-pap-end {
  position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
  justify-content: flex-end; padding-bottom: 4%;
}
.gh-pap-ready { padding-bottom: min(2.4%,21px) }
.gh-pap-end {
  justify-content: center; padding: 30px 0 0; gap: 24px;
  background: radial-gradient(ellipse,#170a21db,#0d091bc7); backdrop-filter: blur(4px);
}
.gh-pap-summary { font-size: 15px; color: #efdecb }
.gh-pap-summary strong { display: block; font: 400 clamp(55px,6vw,80px)/1.2 Georgia,serif; color: var(--ivory); margin: 4px 0 }
.gh-pap-summary small { font-size: .4em; font-style: italic }
.gh-pap-summary b { margin: 0 5px; color: var(--pale) }
.gh-pap-console .gh-pap-start {
  position: relative; min-height: 54px; min-width: 190px; padding: 12px 30px;
  border: 1px solid #ffecab; border-radius: 7px;
  background: linear-gradient(170deg,#ffefbf,#ffc666 72%,#efa94a);
  box-shadow: inset 0 0 0 3px #ffd783,inset 0 0 0 4px #a9632c8a,0 4px #9f4b24,0 8px 26px #24051eab;
  color: #341419; font: bold 15px/1.2 Arial,sans-serif; text-transform: uppercase; letter-spacing: .1em;
}
.gh-pap-console .gh-pap-start:focus-visible { outline-offset: 6px }
.gh-pap-console .gh-pap-start svg { width: 16px }
.gh-pap-controls {
  display: grid; grid-template-columns: repeat(3,1fr); align-items: center;
  background: linear-gradient(#2c1923,#170f17); border-top: 1px solid #dfac6261;
}
.gh-pap-controls button { min-height: 55px; border-radius: 0; color: var(--ivory); touch-action: none }
.gh-pap-controls button + button { border-left: 1px solid #c7a67444 }
.gh-pap-controls svg { color: var(--pale) }
.gh-pap-controls button:disabled { cursor: default; opacity: .78 }
.gh-pap-controls button:active:enabled { background: #804039 }
.gh-pap-help { max-width: 720px; margin: 21px auto 0; font-size: 14px; color: #d1c2b9; position: relative }
.gh-pap-help summary { width: fit-content; margin: auto; padding: 7px 15px; color: var(--pale); cursor: pointer; font-weight: 600 }
.gh-pap-help p { text-align: left; margin: 10px 0 }
@media (hover:hover) {
  .gh-pap-console button:hover:enabled { background-color: #58313b; filter: brightness(1.13) }
  .gh-pap-console .gh-pap-start:hover { transform: translateY(-2px) }
}
@media (max-width: 730px) {
  .gh-pap-scene { height: clamp(365px,58svh,495px) }
  .gh-pap-section { padding-inline: 3.2vw }
  .gh-pap-intro { font-size: 14px; margin-bottom: 19px }
  .gh-pap-top { inset: 10px 10px auto }
  .gh-pap-numbers strong { font-size: 23px }
  .gh-pap-level { margin-right: 3px; font-size: 12px }
  .gh-pap-tools { gap: 5px }
  .gh-pap-controls button { gap: 5px; font-size: 13px; padding: 6px 2px }
  .gh-pap-ready { padding-bottom: 5% }
  .gh-pap-console .gh-pap-start { min-height: 49px; min-width: 166px; font-size: 14px }
}
@media (max-height: 500px) and (orientation: landscape) {
  .gh-pap-scene { height: calc(100svh - 60px) }
  .gh-pap-console { max-width: 190svh }
  .gh-pap-controls button { min-height: 44px }
  .gh-pap-ready { padding-bottom: 1.5% }
  .gh-pap-console .gh-pap-start { min-height: 40px; padding-block: 8px }
  .gh-pap-end { gap: 12px }
}
@media (prefers-reduced-motion: reduce) {
  .gh-pap-console button { transition: none }
  .gh-pap-end { backdrop-filter: none }
}
`;

// Interfejs i sterowanie

type Status = "ready" | "playing" | "paused" | "over";
const BEST_KEY = "hollywood-gala-paparazzi-best";
const icons = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
  pause: "M8 5v14M16 5v14",
  cup: "M6 4h12v5a6 6 0 0 1-12 0z M6 6H2q0 6 5 6m11-6h4q0 6-5 6 M12 15v5m-4 0h8",
  play: "M6 4l13 8-13 8z", coin: "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
  left: "M20 12H4m7-7-7 7 7 7", right: "M4 12h16m-7-7 7 7-7 7", jump: "M12 20V4m-7 7 7-7 7 7",
};
function Icon({ name }: { name: keyof typeof icons }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill={name==="play" || name==="coin"?"currentColor":"none"} aria-hidden="true">
    <path d={icons[name]} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={name==="pause"?4:1.9}/>
  </svg>;
}
function readBest() {
  try { return Math.max(0,Number(localStorage.getItem(BEST_KEY)) || 0); } catch { return 0; }
}
const effects = ["blue","shield","magnet","slow","double"] as const;
function snapshot(w: RunnerWorld) {
  return {
    score: runnerScore(w), coins: w.coins, level: w.level, streak: w.streak,
    blue: Math.ceil(w.flight), shield: Math.ceil(w.shield), magnet: Math.ceil(w.magnet),
    slow: Math.ceil(w.slow), double: Math.ceil(w.double), effect: w.effect,
    progress: w.elapsed%12/12, seconds: Math.floor(w.elapsed),
  };
}
const keys: Record<string, Action> = {
  ArrowLeft:"left", ArrowRight:"right", ArrowUp:"jump", " ":"jump", a:"left", d:"right", w:"jump",
};

function ClassicRunner({copy}: {copy: typeof defaultCopy}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const area=useRef<HTMLDivElement>(null);
  const world=useRef<RunnerWorld>(freshWorld());
  const pointer=useRef<{id:number; x:number; y:number} | null>(null);
  const resumeAt=useRef(0);
  const audio=useRef<AudioContext | null>(null);
  const [sound,setSound]=useState(false);
  const [status,setStatus]=useState<Status>("ready");
  const [stats,setStats]=useState(()=>snapshot(freshWorld()));
  const [best,setBest]=useState(0);
  const [record,setRecord]=useState(false);
  const labels={blue:copy.gameFlight,shield:copy.gameShield,magnet:copy.gameMagnet,slow:copy.gameSlow,double:copy.gameDouble};
  const playing=status==="playing", ready=status==="ready", over=status==="over";

  function chime(notes:number[], seconds=.1) {
    const ctx=audio.current;
    if(!ctx || ctx.state!=="running") return;
    notes.forEach((note,i)=>{
      const start=ctx.currentTime+i*seconds*.64;
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.frequency.value=note;
      osc.type="sine";
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(.085,start+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,start+seconds);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(start); osc.stop(start+seconds+.01);
    });
  }
  function toggleSound() {
    try {
      if(sound) { void audio.current?.suspend(); setSound(false); }
      else {
        const ctx=audio.current??new AudioContext();
        audio.current=ctx;
        void ctx.resume().then(()=>{ setSound(true); chime([523,784]); }).catch(()=>setSound(false));
      }
    } catch { setSound(false); }
    area.current?.focus({preventScroll:true});
  }
  useEffect(()=>{
    const id=requestAnimationFrame(()=>setBest(readBest()));
    return ()=>{ cancelAnimationFrame(id); void audio.current?.close(); };
  },[]);

  function act(action: Action) {
    if(!playing) return;
    const w=world.current;
    const wasJumping=w.jump;
    steer(w,action);
    if(!wasJumping && w.jump) chime([262,392],.075);
  }
  useEffect(()=>{
    const screen=canvas.current, ctx=screen?.getContext("2d",{alpha:false});
    if(!screen || !ctx) return;
    let frame=0, previous=0, shown=-1, visible=false;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const render=(time:number)=>drawRunnerScene(ctx,world.current,ready ? (reduced?0:time/1000) : undefined);
    const resize=new ResizeObserver(()=>{
      const dpr=Math.min(window.devicePixelRatio || 1,2);
      screen.width=Math.max(1,Math.round(screen.clientWidth*dpr));
      screen.height=Math.max(1,Math.round(screen.clientHeight*dpr));
      render(performance.now());
    });
    resize.observe(screen);
    const tick=(time:number)=>{
      if(!visible) return;
      if(ready) {
        if(time-previous>40) { render(time); previous=time; }
      } else if(playing) {
        if(time<resumeAt.current) {
          previous=0;
          frame=requestAnimationFrame(tick);
          return;
        }
        const w=world.current, coins=w.coins, shield=w.shield, level=w.level;
        let remaining=Math.min(.1,(time-(previous||time))/1000);
        previous=time;
        let hit=false;
        while(remaining>0 && !hit) {
          const step=Math.min(remaining,1/90);
          hit=advanceRunner(w,step); remaining-=step;
        }
        if(hit) chime([349,277,196,131],.2);
        else if(w.coins>coins) {
          if(w.streak%SERIES===0) chime([784,988,1175,1568],.135);
          else chime([[660,784,880,988,1175][(w.streak-1)%SERIES]],.14);
        } else if(shield && !w.shield && w.effect==="save") chime([294,440]);
        else if(w.level>level) chime([523,659,784]);
        if(hit || time-shown>=65 || w.coins!==coins || level!==w.level) {
          setStats(snapshot(w)); shown=time;
        }
        render(time);
        if(hit) {
          const score=runnerScore(w), previousBest=readBest();
          setRecord(score>previousBest);
          setBest(Math.max(score,previousBest));
          if(score>previousBest) {
            try { localStorage.setItem(BEST_KEY,String(score)); } catch { /* Private browsing. */ }
          }
          setStatus("over");
          return;
        }
      }
      frame=requestAnimationFrame(tick);
    };
    const pause=()=>{ if(playing) setStatus("paused"); };
    const onVisibility=()=>{ if(document.hidden) pause(); };
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      cancelAnimationFrame(frame);
      if(!visible) { pause(); return; }
      previous=0;
      if(playing || (ready && !reduced)) frame=requestAnimationFrame(tick);
    });
    observer.observe(screen);
    document.addEventListener("visibilitychange",onVisibility);
    window.addEventListener("blur",pause); window.addEventListener("gh-rules",pause);
    return ()=>{
      cancelAnimationFrame(frame); resize.disconnect(); observer.disconnect(); pointer.current=null;
      document.removeEventListener("visibilitychange",onVisibility);
      window.removeEventListener("blur",pause); window.removeEventListener("gh-rules",pause);
    };
  },[playing,ready]);

  function start() {
    if(status!=="paused") {
      world.current=freshWorld(); setStats(snapshot(world.current)); setRecord(false);
      chime([392,523,659],.12);
    } else resumeAt.current=performance.now()+450;
    setStatus("playing");
    area.current?.focus({preventScroll:true});
    area.current?.scrollIntoView({block:"center",behavior:"instant"});
  }
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const key=e.key.length===1 ? e.key.toLowerCase() : e.key;
    if(e.altKey || e.ctrlKey || e.metaKey || (e.target instanceof HTMLButtonElement && (key===" " || key==="Enter"))) return;
    if(playing && keys[key]) {
      e.preventDefault(); if(!e.repeat) act(keys[key]);
    } else if((key==="p" || key==="Escape") && (playing || status==="paused")) {
      e.preventDefault(); if(!e.repeat) { if(playing) setStatus("paused"); else start(); }
    } else if(!playing && (key===" " || key==="Enter")) {
      e.preventDefault(); if(!e.repeat) start();
    }
  }
  function gesture(e:PointerEvent<HTMLCanvasElement>, release=false) {
    const from=pointer.current;
    if(!from || from.id!==e.pointerId) return;
    const x=e.clientX-from.x,y=e.clientY-from.y;
    if(Math.abs(x)>19 && Math.abs(x)>Math.abs(y)) act(x<0?"left":"right");
    else if(y< -18 || (release && Math.abs(y)<16 && Math.abs(x)<16)) act("jump");
    else if(!release) return;
    pointer.current=null;
  }

  return <section className="gh-pap-section" id="gh-classic" aria-labelledby="paparazzi-title">
    <style>{gameCss}</style>
    <div className="gh-pap-kicker">{copy.gameKicker}</div>
    <h2 id="paparazzi-title">{copy.gameTitle.endsWith("paparazzi") ?
      <>{copy.gameTitle.slice(0,-9)}<em>paparazzi</em></>:copy.gameTitle}</h2>
    <p className="gh-pap-intro">{copy.gameIntro}</p>
    <div className="gh-pap-console" ref={area} onKeyDown={onKey} tabIndex={0} role="group" aria-labelledby="paparazzi-title">
      <div className="gh-pap-scene">
        <canvas ref={canvas} width="1000" height="500" aria-label={copy.gameHelp} style={{touchAction:playing?"none":"pan-y"}}
          onPointerDown={e=>{
            if(!playing || !e.isPrimary || e.button!==0) return;
            e.currentTarget.setPointerCapture(e.pointerId); pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};
          }} onPointerMove={e=>gesture(e)} onPointerUp={e=>gesture(e,true)} onPointerCancel={()=>{pointer.current=null;}}/>
        <div className="gh-pap-top">
          {playing ? <div className="gh-pap-numbers">
            <strong aria-label={copy.gameScore+" "+stats.score}>{String(stats.score).padStart(5,"0")}</strong>
            <div className="gh-pap-coins" aria-label={copy.gameCoins+" "+stats.coins}><Icon name="coin"/>{stats.coins}
              <span className="gh-pap-streak">{Array.from({length:SERIES},(_,i)=>
                <i key={i} data-lit={i<stats.streak%SERIES || (stats.effect==="series" && stats.streak!==0)}/>)}</span>
            </div>
          </div> : <div className="gh-pap-best"><Icon name="cup"/>{copy.gameBest} <b>{best}</b></div>}
          <div className="gh-pap-tools">
            {playing && <div className="gh-pap-level">{copy.gameLevel} {stats.level}<i style={{transform:"scaleX("+stats.progress+")"}}/></div>}
            <button type="button" onClick={toggleSound} aria-label="Dźwięk" title={sound?"Wycisz":"Włącz dźwięk"} aria-pressed={sound}><Icon name={sound?"sound":"mute"}/></button>
            {playing && <button type="button" aria-label={copy.gamePause} title={copy.gamePause+" (P)"} onClick={()=>setStatus("paused")}><Icon name="pause"/></button>}
          </div>
        </div>
        {playing && <div className="gh-pap-bonuses">
          {stats.level>1 && stats.progress<.14 && <span key={stats.level}>Poziom {stats.level} · tempo ×{(racePace(stats.level)/racePace(1)).toFixed(2).replace(".",",")} · gęstsze blokady</span>}
          {stats.effect==="series" && <span>Seria ×{stats.streak} · +{PRIZE}</span>}
          {stats.effect==="save" && <span>Tarcza uratowała Cię!</span>}
          {effects.map(key=>stats[key]>0 && <span key={key} className={"gh-pap-" + key}>{labels[key]}{key==="blue"?" ×4":""} · {stats[key]} s</span>)}
        </div>}
        {!playing && <div className={ready ? "gh-pap-ready" : "gh-pap-end"}>
          {!ready && <div role="status" className="gh-pap-summary">
            <div className="gh-pap-kicker">{over && record?"Nowy rekord":over?copy.gameOver:copy.gamePause}</div>
            <strong>{stats.score} <small>pkt</small></strong>
            <div>{copy.gameLevel} {stats.level} <b>·</b> {copy.gameCoins} {stats.coins} <b>·</b> {Math.floor(stats.seconds/60)}:{String(stats.seconds%60).padStart(2,"0")}</div>
          </div>}
          <button type="button" className="gh-pap-start" onClick={start}><Icon name="play"/>{ready?copy.gameStart:over?copy.gameRestart:copy.gameResume}</button>
        </div>}
      </div>
      <div className="gh-pap-controls">
        {([["left",copy.gameLeft],["jump",stats.blue>0 && playing?copy.gameFlight:copy.gameJump],["right",copy.gameRight]] as const).map(([action,label])=>
          <button key={action} type="button" disabled={!playing || (action==="jump" && stats.blue>0)}
            onPointerDown={e=>{ if(e.button===0) {e.preventDefault(); act(action);} }}
            onClick={e=>{if(e.detail===0) act(action);}}>
            <Icon name={action}/>{label}</button>)}
      </div>
    </div>
    <details className="gh-pap-help">
      <summary>Jak grać?</summary>
      <p>{copy.gameHelp} Kliknij planszę, żeby skoczyć. P lub Esc wstrzymuje grę.</p>
      <p>{copy.gameRewards} Każde {SERIES} monet z rzędu daje dodatkowe {PRIZE} punktów. Monety nad aparatami złapiesz w skoku. Możesz też ominąć aparat i przerwać serię.</p>
      <p>{copy.gamePowerHelp}</p>
    </details>
  </section>;
}


// DUBLER — zegar planu biegnie wyłącznie w ruchu. Współrzędne sceny 960 × 600.
type Spot = { x:number; y:number };
type Screen = "poster" | "live" | "pause" | "caught" | "wrap" | "cover";
type Prop = Spot & { r:number; kind:"palm"|"pool"|"table"|"column" };
type Lens = Spot & { base:number; arc:number; rate:number; radius:number; half:number; rail:number; phase:number };
type SetPlan = {
  title:string; floor:string; carpet:string; neon:string; tip:string;
  stars:Spot[]; props:Prop[]; lenses:Lens[];
};
const spot=(x:number,y:number):Spot=>({x,y});
const prop=(x:number,y:number,r:number,kind:Prop["kind"]="palm"):Prop=>({x,y,r,kind});
function lens(x:number,y:number,deg:number,arc:number,rate:number,radius:number,half:number,rail=0,phase=0):Lens {
  return {x,y,base:deg*tau/360,arc:arc*tau/360,rate,radius,half:half*tau/360,rail,phase};
}
const sets:SetPlan[]=[
  {
    title:"Hotel Aurora", floor:"#273244", carpet:"#8f1736", neon:"#ffc26e",
    tip:"Zbierz 3 złote gwiazdy i dotrzyj do wyjścia VIP. Gdy stoisz, czas też stoi.",
    stars:[spot(175,147),spot(476,458),spot(779,146)],
    props:[prop(245,302,42),prop(476,246,64,"pool"),prop(708,304,42),prop(153,465,32,"table"),prop(804,459,32,"table")],
    lenses:[lens(310,73,92,55,.93,327,18),lens(636,529,-95,65,.93,346,19,0,1.3)]
  },{
    title:"Klub Szafir",floor:"#132e43",carpet:"#234887",neon:"#62dbff",
    tip:"Kolumny zasłaniają obiektywy. Schowaj się za jedną, żeby zgubić celownik.",
    stars:[spot(156,460),spot(384,135),spot(590,464),spot(806,144)],
    props:[prop(252,218,49,"column"),prop(252,388,36,"table"),prop(480,298,58,"pool"),
      prop(708,212,36,"table"),prop(708,382,49,"column"),prop(118,102,32),prop(852,510,32)],
    lenses:[lens(90,203,22,55,.94,337,19),lens(530,65,90,52,1.22,302,22,118,2.4),lens(827,425,193,58,.92,385,20,0,.7)]
  },{
    title:"Ogród na dachu",floor:"#133936",carpet:"#12635c",neon:"#7cffc4",
    tip:"Fotografowie na szynach zmieniają pozycję. Spójrz na trasę przed ruchem.",
    stars:[spot(156,136),spot(296,467),spot(656,132),spot(795,464)],
    props:[prop(277,174,45),prop(680,426,45),prop(472,301,71,"pool"),prop(483,100,30,"table"),
      prop(477,498,30,"table"),prop(155,352,35),prop(810,248,35)],
    lenses:[lens(242,525,-84,49,1.38,344,22,132,.3),lens(681,75,93,45,1.13,340,21,140,1.9),
      lens(480,300,0,180,.93,405,20,0,.2)]
  },{
    title:"Kino Imperial",floor:"#39213f",carpet:"#8d245a",neon:"#ff91cc",
    tip:"Każda gwiazda odnawia jednego dublera. Użyj go jeszcze przed wejściem w światło.",
    stars:[spot(150,459),spot(365,116),spot(483,304),spot(615,472),spot(801,138)],
    props:[prop(194,216,39),prop(782,384,39),prop(346,295,47,"column"),prop(622,311,47,"column"),
      prop(510,130,38,"table"),prop(447,477,38,"table")],
    lenses:[lens(290,522,-86,74,1.17,355,23),lens(681,78,101,77,1.02,375,21,0,1),
      lens(66,120,40,47,1.36,372,20,0,2.2),lens(889,467,215,55,1.39,355,23,0,4.1)]
  },{
    title:"Bal pod gwiazdami",floor:"#231934",carpet:"#aa2639",neon:"#ffce69",
    tip:"Ostatnia scena. Wybierz kolejność gwiazd, oszukaj obiektywy i zgarnij okładkę.",
    stars:[spot(130,131),spot(226,468),spot(482,137),spot(713,470),spot(832,134)],
    props:[prop(216,282,40,"column"),prop(744,282,40,"column"),prop(480,310,67,"pool"),
      prop(336,165,36),prop(622,165,36),prop(379,436,30,"table"),prop(582,436,30,"table")],
    lenses:[lens(286,62,90,55,1.3,370,23,116,1),lens(676,62,94,58,1.3,370,23,116,4),
      lens(482,536,-90,76,1.48,402,23,168,2.3),lens(480,310,0,180,1.22,434,20,0,2.6),
      lens(886,393,187,57,1.1,324,20,0,.3)]
  }
];
const VIP=spot(891,300);
const distance=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v:number,lo:number,hi:number)=>min(hi,max(lo,v));
const maskTime=1.35;
const doubleCost=180;
type CaptureEvent="star"|"mask"|"photo"|"open"|"clear";
function beginTake(index:number,single=false) {
  const set=sets[index];
  return {index,set,limit:single?1:3,actor:spot(76,300),clock:0,walk:0,focus:0,hits:0,safe:0,
    found:set.stars.map(()=>false),count:0,charge:true,mask:0,ghost:spot(0,0),distracted:[] as Lens[],won:false,
    trail:[] as Spot[],fx:[] as (Spot & {age:number;type:CaptureEvent})[],flash:0,
    points:0,tricks:0};
}
type Take=ReturnType<typeof beginTake>;
function exposureTime(w:Take) { return .97-w.index*.1; }
function cameraPose(w:Take,l:Lens) {
  const x=l.x+sin(w.clock*.88+l.phase)*l.rail, y=l.y;
  const angle=w.mask>0 && w.distracted.includes(l) ? Math.atan2(w.ghost.y-y,w.ghost.x-x) :
    l.base+(l.arc>3 ? w.clock*l.rate+l.phase : l.arc*sin(w.clock*l.rate+l.phase));
  return {x,y,angle};
}
// Analytic ray intersections are shared by the beams, the focus meter and the cover.
function beamLength(p:Spot,dx:number,dy:number,range:number,props:Prop[]) {
  let nearest=range;
  if(dx>0) nearest=min(nearest,(934-p.x)/dx);
  if(dx<0) nearest=min(nearest,(26-p.x)/dx);
  if(dy>0) nearest=min(nearest,(568-p.y)/dy);
  if(dy<0) nearest=min(nearest,(32-p.y)/dy);
  for(const a of props) {
    const x=a.x-p.x, y=a.y-p.y, along=x*dx+y*dy, cross=x*dy-y*dx;
    if(along<=0 || abs(cross)>=a.r || x*x+y*y<a.r*a.r) continue;
    nearest=min(nearest,along-Math.sqrt(a.r*a.r-cross*cross));
  }
  return nearest;
}
function sees(w:Take,l:Lens) {
  if((w.mask>0 && w.distracted.includes(l)) || w.safe>0) return false;
  const p=cameraPose(w,l), d=distance(p,w.actor);
  if(d<1) return true;
  const dx=(w.actor.x-p.x)/d,dy=(w.actor.y-p.y)/d;
  return dx*cos(p.angle)+dy*sin(p.angle)>=cos(l.half) && d<=beamLength(p,dx,dy,l.radius,w.set.props);
}
function flare(w:Take,p:Spot,type:CaptureEvent) {
  w.fx.push({x:p.x,y:p.y,age:0,type});
}
function bodyDouble(w:Take) {
  if(!w.charge || w.mask>0 || w.hits>=w.limit || w.won) return false;
  const nearby=w.set.lenses.filter(l=>{
    const p=cameraPose(w,l), d=distance(p,w.actor);
    return d<l.radius && (d<1 || d<=beamLength(p,(w.actor.x-p.x)/d,(w.actor.y-p.y)/d,l.radius,w.set.props)+1);
  });
  if(!nearby.length) return false;
  w.distracted=nearby;
  w.ghost={...w.actor};
  w.mask=maskTime; w.charge=false; w.focus=0; w.tricks++;
  flare(w,w.ghost,"mask"); return true;
}
function takeStep(w:Take,dir:Spot,dt:number) {
  const magnitude=Math.hypot(dir.x,dir.y);
  if(w.won || w.hits>=w.limit || !magnitude || dt<=0) return;
  const dx=dir.x/magnitude,dy=dir.y/magnitude;
  const stride=dt*153*min(1,magnitude);
  const a=w.actor;
  const next=spot(clamp(a.x+dx*stride,49,911),clamp(a.y+dy*stride,60,540));
  for (const p of w.set.props) {
    const d=distance(next,p), r=p.r+15;
    if(d<r && d>0) {
      next.x=p.x+(next.x-p.x)*r/d;
      next.y=p.y+(next.y-p.y)*r/d;
    }
  }
  next.x=clamp(next.x,49,911); next.y=clamp(next.y,60,540);
  const travel=distance(next,a);
  if(travel<.001) return;
  w.clock+=dt; w.walk+=travel; w.actor=next;
  if(!w.trail.length || distance(w.trail[0],a)>5) {
    w.trail.unshift(a); if(w.trail.length>13) w.trail.pop();
  }
  w.safe=max(0,w.safe-dt); w.mask=max(0,w.mask-dt);
  const seen=w.set.lenses.some(l=>sees(w,l));
  w.focus=clamp(w.focus+(seen?dt/exposureTime(w):-dt*2.7),0,1);
  if(w.focus>=1) {
    w.hits++; w.focus=0; w.flash=1; w.safe=.7;
    flare(w,next,"photo");
    if(w.hits===w.limit) return;
  }
  w.set.stars.forEach((s,i)=>{
    if(!w.found[i] && distance(next,s)<39) {
      w.found[i]=true; w.count++; w.charge=true; w.points+=250;
      flare(w,s,"star");
      if(w.count===w.found.length) flare(w,VIP,"open");
    }
  });
  if(w.count===w.found.length && distance(next,VIP)<43) {
    w.won=true;
    const paceBonus=clamp(Math.round(650-20*w.clock),0,650);
    const stealthBonus=max(0,700-350*w.hits);
    w.points=max(0,w.points+paceBonus+stealthBonus-doubleCost*w.tricks);
    flare(w,VIP,"clear");
  }
}
function stepFilm(w:Take,dir:Spot,dt:number) {
  let left=min(dt,.108);
  while(left>.000001) {
    const tick=min(left,1/100);
    takeStep(w,dir,tick); left-=tick;
  }
}
const awardsKey="gala-hollywood.dubler.1";
function loadAwards():number[] {
  try {
    const raw=JSON.parse(localStorage.getItem(awardsKey)||"[]");
    return sets.map((_,i)=>Number.isInteger(raw[i]) && raw[i]>0 && raw[i]<=4000 ? raw[i] : 0);
  } catch { return sets.map(()=>0); }
}

// Plakat i wydanie specjalne magazynu. Własne ilustracje wektorowe, bez plików zewnętrznych.
const ivory="#fff2cd", brass="#ffca70", ice="#70ffec", danger="#ff4150", ink="#110f22";
function shape(c:Ctx,d:string,fill:Paint) {
  c.fillStyle=fill; c.fill(new Path2D(d));
}
function ring(c:Ctx,p:Spot,r:number,color:Paint,width:number,fraction=1,angle=-tau/4) {
  c.beginPath(); c.arc(p.x,p.y,r,angle,angle+tau*fraction); c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function textAt(c:Ctx,s:string,x:number,y:number,font:string,color:Paint,align:CanvasTextAlign="center",limit=960) {
  c.font=font; c.fillStyle=color; c.textAlign=align; c.fillText(s,x,y,limit);
}
function celebrity(c:Ctx,echo:boolean) {
  const dark=echo?"#132042":"#160e23", shadow=echo?"#24516a":"#692035";
  const skin=echo?"#73f3e3":"#ffad6e", hot=echo?"#52edfa":"#ff573f";
  const light=echo?"#acf9ef":"#ffdf95";
  const tux=echo?gradient(c,0,125,50,365,"#367994","#151e3b"):gradient(c,0,100,30,344,"#fff5ba","#e88856","#7e1d3f");
  // Shoulders, shirt and satin lapels.
  shape(c,"M-60 90L-95 119Q-198 132-256 181L-314 358H318L244 182Q201 138 80 116L51 80Z",dark);
  shape(c,"M-75 105L-95 127Q-211 144-251 188L-287 352H16L-30 177Z",tux);
  shape(c,"M64 103Q214 134 245 184L300 354H-16L33 159Z",tux);
  shape(c,"M-62 102L-146 154L-106 169L-152 189L-4 351L102 199L76 174L112 162L53 110Z",dark);
  shape(c,"M-73 95L-30 166L-9 282L58 128L36 91Z",light);
  poly(c,shadow,-74,97,-35,178,-82,139,-92,123);
  poly(c,shadow,40,104,66,133,18,187,4,150);
  poly(c,shadow,-69,0,43,43,35,119,-18,158,-68,112);
  poly(c,dark,-68,4,35,65,-10,145,-72,108);
  shape(c,"M-96 130L-65 185L-121 149L-151 153Z M60 126L18 225L90 154Z",shadow);
  shape(c,"M-17 172L-59 155L-52 192L-17 181L14 199L21 158Z",dark);
  box(c,-25,168,15,19,shadow,4);
  line(c,hot,4,124,224,177,214);
  poly(c,hot,125,222,140,200,153,208,166,193,177,213);
  // Hair, skin, profile, hard rim lighting.
  shape(c,"M-94 -54Q-99 -142-15 -144L66 -116L76 -39L71 -2L85 33L72 40L68 78L41 116Q3 115-45 87L-85 21Z",skin);
  shape(c,"M-91 -83L31 -94L-39 -33L-25 16L10 34L-6 55L39 108L-29 85L-68 48L-91 10Z",hot);
  shape(c,"M-67 -40L-13 40L-30 75L3 101L-49 84L-77 31Z",shadow);
  poly(c,light,73,-46,70,-8,84,33,66,30,53,-15);
  poly(c,shadow,48,20,45,38,77,38,66,31,56,30);
  poly(c,dark,17,56,39,55,60,54,43,60,29,60);
  poly(c,light,28,66,54,62,38,71);
  poly(c,shadow,18,88,45,102,66,77,42,115,-12,99);
  shape(c,"M-85 12Q-131 -28-110 -91L-127 -112L-99 -109Q-89 -146-51 -152L-67 -173Q-23 -160 23 -187L16 -170Q97 -189 111 -126L104 -133Q117 -97 76 -80L59 -95Q30 -80-3 -84L15 -94Q-49 -95-62 -54L-54 -19L-65 12Z",dark);
  shape(c,"M-110 -91Q-89 -146-39 -143L-49 -159Q-21 -146 22 -175L12 -159Q88 -184 108 -126Q65 -152 34 -143Q-6 -133-47 -135Z",shadow);
  shape(c,"M-90 -116Q-30 -157 38 -147Q88 -169 107 -128Q80 -154 46 -143Q-22 -131-90 -116Z",hot);
  shape(c,"M-68 -21Q-104 -54-96 0Q-86 36-67 28L-71 10Z",hot);
  shape(c,"M-72 -11Q-96 -32-86 3L-78 -3L-75 15Z",shadow);
  // City lights reflected in the glasses.
  line(c,dark,10,-79,-31,-45,-22,69,-32);
  shape(c,"M-54 -35Q-8 -44 28 -34L39 -34L91 -42Q93 10 69 14Q46 17 38 -20L28 -20Q24 15-6 21Q-45 26-54 -35Z",dark);
  const lensFill=gradient(c,0,-34,3,14,echo?"#52edfa":"#ed4d48","#461c50","#15112d");
  shape(c,"M-45 -30Q-12 -37 21 -29Q20 9-9 14Q-41 15-45 -30Z M45 -31L84 -36Q84 7 68 8Q50 9 45 -31Z",lensFill);
  for(const x of [-36,-27,-20,-16,-7,4,51,59,68,73]) {
    const h=7+abs(sin(x*9))*14; box(c,x,-h,5,h,dark);
    line(c,brass,1,x,-h,x+4,-h);
  }
  poly(c,light,-43,-29,-24,-31,-39,-18);
  line(c,light,2,46,-31,81,-36);
  shine(c,81,-35,11,ivory);
}
function posterCamera(c:Ctx,x:number,y:number,k:number,tilt:number) {
  c.save(); c.translate(x,y); c.scale(k,k); c.rotate(tilt);
  const dark="#0c0b19";
  box(c,-105,-50,210,134,dark,12); box(c,-50,-67,86,20,dark,7);
  box(c,-89,-111,59,53,dark,5); box(c,-81,-103,43,24,ivory,2);
  box(c,65,-57,19,8,"#9f3650");
  line(c,"#a44052",3,-105,-34,-105,-46,-32,-46);
  oval(c,6,9,65,65,"#561c35"); oval(c,6,10,60,60,dark);
  ring(c,spot(6,10),48,"#313055",3);
  oval(c,6,10,42,42,gradient(c,0,-40,0,50,"#b4355b","#271e4d","#0a0a17"));
  oval(c,3,9,29,29,dark); oval(c,-11,-4,9,8,"#8cb9d4");
  glow(c,-62,-90,85,"#ffdf917d"); shine(c,-62,-90,41);
  c.restore();
}
function keyArt(c:Ctx,x:number,y:number,k:number) {
  c.save(); c.translate(x,y); c.scale(k,k);
  glow(c,0,0,580,"#ed334bb5");
  oval(c,24,-14,238,238,gradient(c,0,-245,0,148,"#fff3b1","#ffae62","#f73546","#691332"));
  for(let i=0;i<50;i++) {
    const x=(i*173)%948-476,y=21-(i*41)%114;
    box(c,x,y,23,298,"#571a36");
    for(let v=0;v<8;v++) box(c,x+3+(v%3)*6,y+5+7*v,3,2,brass);
  }
  for(const s of [-1,1]) {
    poly(c,"#ffe7a72b",s*195,136,s*200,138,-s*360,-394,-s*476,-394);
    palm(c,s*222,-58,1.34,s);
  }
  c.save(); c.translate(104,1); c.scale(-.95,.96); c.rotate(.06); celebrity(c,true); c.restore();
  c.save(); c.translate(-54,-4); c.rotate(-.07); celebrity(c,false); c.restore();
  posterCamera(c,-293,240,1.07,-.24); posterCamera(c,223,227,1.17,.23);
  posterCamera(c,87,309,.85,-.13);
  c.restore();
}
function poster(c:Ctx,width:number,height:number,portrait:boolean) {
  box(c,0,0,width,height,gradient(c,0,0,width,height,"#0e1020","#501328","#ce3440","#100f26"));
  const x=width*(portrait?.53:.726),y=height*(portrait?.34:.454);
  for(let i=0;i<108;i++) {
    const u=i*249.1%width,v=i*i*35.7%height;
    if(i%11===0) shine(c,u,v,3,ivory);
    else oval(c,u,v,.85,.85,"#ffcb94af");
  }
  keyArt(c,x,y,portrait?min(width/570,height/800):min(width/925,height/549));
  if(!portrait) box(c,0,0,width*.73,height,gradient(c,0,0,width*.73,0,"#0e0e1efe","#150e20fc","#220e1edb","#35112200"));
  box(c,0,0,width,height,gradient(c,0,height*(portrait?.39:.70),0,height,ink+"00","#100e1bd9","#100e19"));
  if(portrait) box(c,0,height*.68,width,height*.32,"#100e19");
  let seed=248;
  for(let i=0;i<13000;i++) {
    seed=(seed*16807)%2147483647;
    const px=seed%width; seed=(seed*16807)%2147483647;
    box(c,px,seed%height,1,1,i%3?"#ffecd10e":"#0000001a");
  }
}
function makeCover(scores:number[],gold=false) {
  const paper=document.createElement("canvas"); paper.width=1080; paper.height=1440;
  const c=paper.getContext("2d"); if(!c) return;
  const total=scores.reduce((a,b)=>a+b,0);
  box(c,0,0,1080,1440,gold?gradient(c,0,0,0,1440,"#110e18","#ac6a28","#150d15"):gradient(c,0,0,0,1440,"#300c21","#fd553d","#130e23"));
  textAt(c,gold?"G A L A   H O L L Y W O O D     /     Z Ł O T E   W Y D A N I E":"G A L A   H O L L Y W O O D      /      W Y D A N I E   S P E C J A L N E",540,78,"bold 25px Arial",ivory);
  textAt(c,"BŁYSK",540,341,"bold 304px Georgia, serif",ivory,"center",988);
  keyArt(c,550,750,1.82);
  box(c,0,925,1080,530,gradient(c,0,925,0,1390,"#0d0a1900","#130d1eea","#100b18"));
  if(gold) {
    c.save(); c.globalCompositeOperation="color";box(c,0,0,1080,1440,"#f6ba50");c.restore();
    for(let i=0;i<5;i++)star(c,438+i*51,1022,22,brass);
    c.strokeStyle=brass;c.lineWidth=7;c.strokeRect(12,12,1056,1416);
  }
  textAt(c,gold?"POZA KADREM":"GWIAZDA NOCY",540,1164,"italic bold 118px Georgia, serif",ivory,"center",970);
  textAt(c,gold?"Jedno ujęcie. Pięć scen. Zero zdjęć.":"Pięć scen. Jedna twarz. Kto był dublerem?",540,1238,"italic 45px Georgia, serif",ivory);
  line(c,brass,2,78,1294,1002,1294);
  textAt(c,"D U B L E R    /    05",78,1360,"bold 30px Arial",brass,"left");
  textAt(c,total+" PKT",997,1360,"bold 40px Arial",ivory,"right");
  c.strokeStyle=brass; c.lineWidth=3; c.strokeRect(27,27,1026,1386);
  const a=document.createElement("a"); a.download=gold?"Blysk-Zlota-Edycja.png":"Blysk-Gala-Hollywood.png"; a.href=paper.toDataURL("image/png"); a.click();
}

// Scenografia. Kosztowne, nieruchome odbicia i dekoracje rysujemy raz na scenę.
const hallCache=new WeakMap<HTMLCanvasElement,{index:number;tall:boolean;paper:HTMLCanvasElement}>();

function stageFloor(c:Ctx,w:Take,tall:boolean) {
  const {floor,carpet,neon}=w.set;
  const edge="#e6ab61";
  box(c,0,0,960,600,"#090d19");
  box(c,18,24,924,552,gradient(c,0,0,940,590,"#101021",floor,"#171727",floor,"#110e21"),24);
  c.save();
  c.beginPath(); c.rect(23,29,914,542); c.clip();
  // Marble inlay, reflections, and the long runner through the ballroom.
  for(let i=-6;i<22;i++) {
    line(c,"#fbd69914",1,i*70,0,i*70+600,600);
    line(c,"#fff1c116",1,i*70,0,i*70-600,600);
  }
  for(const s of [-1,1]) {
    const y=300+s*240;
    line(c,edge+"77",2,48,y,912,y);
    line(c,edge+"44",1,48,y-s*6,912,y-s*6);
    for(let i=0;i<18;i++) {
      const x=75+i*48;
      poly(c,edge+"91",x,y-4,x+4,y,x,y+4,x-4,y);
    }
    for(let i=0;i<5;i++) {
      const x=84+i*198;
      glow(c,x,y,120,neon+"35");
      poly(c,gradient(c,x,y,x,y-s*139,neon+"33",neon+"00"),x-13,y,x+13,y,x+74,y-s*139,x-74,y-s*139);
    }
  }
  if(w.index===2 || w.index===4) {
    for(let i=0;i<116;i++){
      const x=20+(i*137)%920,y=(i*173)%554+22;
      oval(c,x,y,1,1,"#e1fff272");
      if(i%14===1) shine(c,x,y,4,neon);
    }
  }
  box(c,0,222,960,156,gradient(c,0,220,0,380,"#160d21",carpet,carpet,carpet,"#140b1a"));
  for(const y of [228,235,365,372]) line(c,edge+"bd",1.3,0,y,960,y);
  for(let i=0;i<41;i++) for(const y of [243,357]) star(c,12+24*i,y,3.8,brass+"88");
  const center=spot(480,300);
  for(let i=0;i<48;i++) {
    const a=i/48*tau, r=i%2===0?175:148;
    poly(c,"#ffc67412",480+87*cos(a-.1),300+87*sin(a-.1),480+cos(a)*r,300+sin(a)*r,480+87*cos(a+.1),300+87*sin(a+.1));
  }
  for(const r of [90,95,148,174,179]) ring(c,center,r,brass+"55",r===174?2:.85);
  star(c,480,300,93,brass+"30");
  for(const l of w.set.lenses) if(l.rail) {
    line(c,"#080614",8,l.x-l.rail,l.y,l.x+l.rail,l.y);
    line(c,"#df806dbd",1.7,l.x-l.rail,l.y,l.x+l.rail,l.y);
    for(const sign of [-1,1]) oval(c,l.x+sign*l.rail,l.y,5,5,"#ffd194");
  }
  for(const a of w.set.props) {
    const {x,y,r}=a;
    const dx=tall?1:0,dy=tall?0:1;
    oval(c,x+dx*13,y+dy*13,r+4,r+4,"#07061799");
    glow(c,x,y,r*1.72,"#080510e0");
    oval(c,x,y,r+3,r+3,"#100e1a");
    oval(c,x,y,r,r,gradient(c,x-r,y-r,x+r,y+r,"#fff4c2","#bb6d46","#562843","#e79852"));
    oval(c,x,y,r-5,r-5,"#171726");
    if(a.kind==="pool") {
      const sea=gradient(c,x,y-r,x,y+r,"#06324e","#12a0ad","#16334e");
      oval(c,x,y,r-7,r-7,sea);
      for(let j=0;j<20;j++) {
        const angle=j*tau/20;
        const u=x+cos(angle)*(r-15),v=y+sin(angle)*(r-15);
        oval(c,u,v,3,3,"#d4ffffda");
        line(c,"#a4faff73",1,x,y,u,v);
      }
      for(const size of [r-12,r-21,26]) ring(c,a,size,"#c5fcff99",1.5);
      oval(c,x,y,20,20,brass); oval(c,x,y,17,17,"#0a6b8f");
      glow(c,x,y,r,"#80fffcd1"); star(c,x,y,14,ivory);
    } else if(a.kind==="table") {
      oval(c,x,y,r-6,r-6,gradient(c,x-r,y-r,x+r,y+r,"#fff2c4","#bb7292","#803859"));
      for(const side of [-1,1]) {
        oval(c,x+side*13,y,8,8,ivory); oval(c,x+side*13,y,5,5,"#edcc9d");
        oval(c,x+side*10,y+side*13,4,4,"#b42046");
      }
      oval(c,x,y,6,6,"#67234b"); glow(c,x,y,17,"#ffef9af2"); shine(c,x,y,7);
    } else if(a.kind==="palm") {
      for(let j=0;j<15;j++) {
        const u=j*2.39; c.save(); c.translate(x,y); c.rotate(u);
        const size=r*(j<7?1.06:.71);
        shape(c,"M0 0 Q"+(-size*.38)+" "+(-size*.68)+" 0 "+(-size)+" Q"+(size*.45)+" "+(-size*.34)+" 0 0Z",
          gradient(c,0,-size,0,0,j%2?"#4ba77e":"#1c7d66","#053335"));
        line(c,"#a1ee9388",1.2,0,-3,0,-size*.88); c.restore();
      }
      oval(c,x,y,4,4,"#73b685");
    } else {
      for(let j=0;j<16;j++) {
        const u=j/16*tau;
        oval(c,x+cos(u)*(r-10),y+sin(u)*(r-10),6,6,"#9c6654");
      }
      oval(c,x,y,r-11,r-11,gradient(c,x-r,y-r,x+r,y+r,"#fff6ce","#bf8967","#f2deaa"));
      ring(c,a,r-18,"#aa7253",2);
      star(c,x,y,r-22,"#976146");
    }
  }
  c.restore();
  for(let i=0;i<2;i++) {
    c.strokeStyle=i?"#dba364":"#714157"; c.lineWidth=i?2:6;
    c.beginPath(); c.roundRect(21+i*5,27+i*5,918-i*10,546-i*10,18); c.stroke();
  }
  for(let i=0;i<12;i++) for(const side of [-1,1]) {
    const x=57+i*77,y=300+side*281;
    box(c,x-27,y-8,54,16,"#321c30",4);
    box(c,x-22,y-3,44,6,neon,3); glow(c,x,y,42,neon+"66");
  }
  for(const x of [18,942]) for(let i=0;i<8;i++) {
    const y=56+i*70;
    if(abs(y-300)<81) continue;
    box(c,x-12,y-27,24,54,"#563145",3);
    box(c,x-5,y-21,10,42,neon,2); glow(c,x,y,45,neon+"55");
  }
}
function drawLens(c:Ctx,w:Take,l:Lens) {
  const p=cameraPose(w,l),active=sees(w,l),fooled=w.mask>0 && w.distracted.includes(l);
  const color=fooled?ice:active?"#ff6441":danger;
  const dist=fooled?distance(p,w.ghost):l.radius;
  const half=fooled?.06:l.half, angle=p.angle;
  const rays=42;
  c.beginPath(); c.moveTo(p.x,p.y);
  for(let i=0;i<=rays;i++) {
    const a=angle-half+2*half*i/rays,dx=cos(a),dy=sin(a);
    const r=fooled?dist:beamLength(p,dx,dy,dist,w.set.props);
    c.lineTo(p.x+dx*r,p.y+dy*r);
  }
  c.closePath();
  const g=c.createRadialGradient(p.x,p.y,5,p.x,p.y,max(6,dist));
  g.addColorStop(0,color+"d0"); g.addColorStop(.35,color+(active?"ba":"77")); g.addColorStop(1,color+"21");
  c.fillStyle=g; c.fill(); c.strokeStyle=color+(active?"ff":"bb"); c.lineWidth=active?2.6:1.55; c.stroke();
  if(active) {
    c.setLineDash([6,6]); line(c,"#fff1bb",1.8,p.x,p.y,w.actor.x,w.actor.y); c.setLineDash([]);
  }
  
  c.save();c.translate(p.x,p.y);c.rotate(angle);
  oval(c,0,0,26,21,"#1008199c");
  oval(c,-4,0,13,22,"#301c36");
  box(c,6,-14,18,28,"#090b1a",4);
  box(c,14,-11,11,22,"#635173",3);
  box(c,22,-9,6,18,"#130e28",2);
  box(c,25,-7,4,14,color,2);
  oval(c,-7,0,16,16,"#0a0916");
  oval(c,-9,0,12,12,"#4e3552");
  oval(c,-9,0,9,9,"#1b1529");
  line(c,color,2,-1,-11,1,10);
  glow(c,27,0,24,color+"ae");
  c.restore();

}
function lead(c:Ctx,w:Take,p:Spot,ghost:boolean,tall:boolean,walking:boolean) {
  const cyan=ghost || w.safe>0;
  c.save(); c.translate(p.x,p.y);
  if(tall)c.rotate(-Math.PI/2);
  if(ghost) c.globalAlpha=.73;
  const step=ghost||!walking?0:sin(w.walk/5);
  oval(c,0,6,25,11,"#07071891");
  glow(c,0,-6,51,cyan?"#47ffe985":"#fdf2d747");
  ring(c,spot(0,0),24,cyan?ice:"#fff1ca",2);
  for(const s of [-1,1]) {
    line(c,ink,9,s*7,-7,s*8,7+s*step*6);
    line(c,ivory,3,s*8,9+s*step*6,s*12,9+s*step*6);
    line(c,cyan?ice:ivory,9,s*12,-20,s*18,-8-s*step*6);
    oval(c,s*18,-6-s*step*6,4,4,cyan?ice:"#eb8b59");
  }
  poly(c,cyan?ice:"#fff7df",-16,-24,0,-29,16,-24,12,-2,0,-5,-12,-2);
  poly(c,ink,-10,-24,0,-6,10,-24);
  poly(c,"#ed3048",-6,-22,5,-17,5,-23,-6,-17);
  oval(c,0,-34,14,15,cyan?"#8af9ff":"#ffb170");
  shape(c,"M-14 -34Q-21 -48-4 -51L-10 -56Q1 -53 6 -54Q23 -51 13 -34L8 -42L-10 -40Z",ink);
  line(c,ink,3,-14,-35,14,-35);
  for(const s of [-1,1]) {
    oval(c,6*s,-34,5.6,4.4,ink); oval(c,6*s-2,-35,1.3,1.3,ivory);
  }
  if(!ghost) {
    poly(c,ivory,-6,-64,6,-64,0,-57);
    if(w.focus>0) {
      ring(c,spot(0,-15),45,"#140b19b0",8); ring(c,spot(0,-15),45,danger,6,w.focus);
      for(const s of [-1,1]) for(const u of [-1,1]) line(c,ivory,2.7,s*34,-15+u*21,s*34,-15+u*34,s*21,-15+u*34);
    }
  } else ring(c,spot(0,-15),40,ice,4,w.mask/maskTime);
  c.restore();
}
function drawTake(c:Ctx,w:Take,tall:boolean,t:number,moving:boolean) {
  const {width,height}=c.canvas;
  const k=width/(tall?600:960);
  c.setTransform(1,0,0,1,0,0);
  let layer=hallCache.get(c.canvas);
  if(!layer || layer.index!==w.index || layer.tall!==tall || layer.paper.width!==width || layer.paper.height!==height) {
    const paper=document.createElement("canvas"); paper.width=width; paper.height=height;
    const b=paper.getContext("2d")!;
    b.setTransform(k,0,0,height/(tall?960:600),0,0);
    if(tall){ b.translate(600,0); b.rotate(Math.PI/2); }
    stageFloor(b,w,tall);
    layer={index:w.index,tall,paper}; hallCache.set(c.canvas,layer);
  }
  c.drawImage(layer.paper,0,0);
  c.save();
  c.scale(k,height/(tall?960:600));
  if(tall){ c.translate(600,0); c.rotate(Math.PI/2); }
  const open=w.count===w.found.length, exitColor=open?ice:"#e4b58a";
  box(c,853,248,105,104,"#130f1f",6);
  for(const side of [-1,1]) {
    box(c,860,300+49*side-3,100,6,exitColor,3);
    box(c,936,side===-1?251:300,13,49,open?"#55fff399":"#79334a");
    if(open) line(c,ice,4,914,300+side*18,932,300);
  }
  if(open) glow(c,890,300,90,"#46ffe56d");
  c.save();c.translate(888,300); if(tall)c.rotate(-Math.PI/2);
  textAt(c,"VIP",0,10,"bold 25px Georgia",exitColor);
  if(!open) {
    box(c,-8,-22,16,11,exitColor,2); ring(c,spot(0,-22),5,exitColor,3,.5,Math.PI);
  } else shine(c,0,-23,10,ice);
  c.restore();
  for(const l of w.set.lenses) drawLens(c,w,l);
  w.set.stars.forEach((s,i)=>{
    const {x,y}=s;
    if(w.found[i]) { star(c,x,y,15,"#ffdb8d60"); return; }
    const a=sin(3*t+i);
    glow(c,x,y,67,"#ffca44aa");
    ring(c,s,33+2*a,"#ffe7a498",1.3);
    ring(c,s,28,brass,2,.75,t*1.5+i);
    oval(c,x,y,24,24,"#9c521f"); oval(c,x,y-2,24,24,"#ffcd5f");
    oval(c,x,y-1,20,20,"#c96a21");
    c.save(); c.translate(x,y); if(tall)c.rotate(-tau/4);
    star(c,0,-2,19,ivory); shine(c,17,-20,7+a*2); c.restore();
  });
  if(moving) for(let j=0;j<w.trail.length;j++) {
    const p=w.trail[j],r=4*(1-j/14);
    oval(c,p.x,p.y,r,r,w.mask>0?"#8bffe3ac":"#fff7b566");
  }
  if(w.mask>0) lead(c,w,w.ghost,true,tall,false);
  lead(c,w,w.actor,false,tall,moving);
  for(const fx of w.fx) {
    const r=fx.age/.72, col=fx.type==="photo"?danger:fx.type==="mask"||fx.type==="open"?ice:brass;
    c.save();c.translate(fx.x,fx.y); if(tall)c.rotate(-tau/4);
    c.globalAlpha=clamp(1-r,0,1);
    ring(c,spot(0,0),25+62*r,col,3);
    for(let i=0;i<16;i++) {
      const u=i*2.4,d=(48+(i%5)*12)*Math.sqrt(r);
      shine(c,cos(u)*d,sin(u)*d+32*r*r,5*(1-r),col);
    }
    const label={photo:"PSTRYK!",mask:"DUBLER",star:"+250",open:"VIP",clear:""}[fx.type];
    const y=-32-r*33;
    c.lineWidth=5;c.strokeStyle=ink;c.font="bold 23px Arial";c.textAlign="center";c.strokeText(label,0,y);
    textAt(c,label,0,y,"bold 23px Arial",ivory);
    c.restore();
  }
  c.restore();
  if(w.flash>0) box(c,0,0,width,height,"rgba(255,235,200,"+(w.flash*.32)+")");
}

// Klisza przechowuje wyłącznie sterowanie ostatniej próby, bez zapisu obrazu.
type Cut={dir:Spot;dt:number;double?:boolean};
type DubState=Screen|"replay";
function slate(w:Take) {
  return {index:w.index,limit:w.limit,stars:w.count,charge:w.charge,mask:w.mask,focus:w.focus,hits:w.hits,
    points:w.points,clock:w.clock,safe:w.safe,tricks:w.tricks};
}
function fromScreen(v:Spot,tall:boolean) {
  return tall?spot(v.y,-v.x):v;
}
function playCue(ctx:AudioContext|null,notes:number[],duration=.115,kind:OscillatorType="sine",vol=.065) {
  if(ctx?.state!=="running") return;
  notes.forEach((f,i)=>{
    const at=ctx.currentTime+i*duration*.58;
    const wave=ctx.createOscillator(),amp=ctx.createGain();
    wave.type=kind; wave.frequency.value=f;
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(vol,at+.008);
    amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
    wave.connect(amp);amp.connect(ctx.destination);
    wave.start(at);wave.stop(at+duration+.01);
  });
}
function sceneHint(stats:ReturnType<typeof slate>) {
  if(stats.focus>.02) return stats.charge?"W kadrze! Włącz dublera lub zejdź z czerwonego pola.":"W kadrze! Zejdź z czerwonego pola.";
  if(stats.mask>0) return "Patrzą na dublera. Masz wolną drogę!";
  if(stats.safe>0) return "Złapali Cię! Trzecie zdjęcie kończy próbę.";
  if(stats.stars===sets[stats.index].stars.length) return "Wyjście VIP otwarte. Dotrzyj do niego!";
  if(!stats.charge) return "Złap gwiazdę, żeby odzyskać dublera.";
  if(stats.stars>0) return "Dubler odciąga obiektywy. Gwiazdy go odnawiają.";
  return sets[stats.index].tip;
}
const padNum=(n:number)=>String(n).padStart(2,"0");
const movements:Record<string,Spot>={
  ArrowUp:spot(0,-1),ArrowDown:spot(0,1),ArrowLeft:spot(-1,0),ArrowRight:spot(1,0),
  w:spot(0,-1),s:spot(0,1),a:spot(-1,0),d:spot(1,0),
};
function steerFrame(keys:Set<string>,pointer:Spot|null,stick:Spot|null,w:Take,tall:boolean) {
  const vec=spot(0,0);
  for(const key of keys) {
    const d=movements[key]; if(d){vec.x+=d.x;vec.y+=d.y;}
  }
  if(vec.x || vec.y) return fromScreen(vec,tall);
  if(stick) return fromScreen(stick,tall);
  if(!pointer) return vec;
  const target=tall?spot(pointer.y,600-pointer.x):pointer;
  const d=distance(target,w.actor);
  return d<4?vec:spot((target.x-w.actor.x)/min(d,14),(target.y-w.actor.y)/min(d,14));
}
type Finger={id:number;map:Spot|null;stick:Spot|null};
function Dubler({active}:{active:boolean}) {
  const [phase,setPhase]=useState<DubState>("poster");
  const [scores,setScores]=useState<number[]>(()=>sets.map(()=>0));
  const [stats,setStats]=useState(()=>slate(beginTake(0)));
  const [sound,setSound]=useState(false);
  const [gold,setGold]=useState(false);
  const [stickPos,setStickPos]=useState(()=>spot(0,0));
  const canvas=useRef<HTMLCanvasElement>(null), area=useRef<HTMLDivElement>(null);
  const soundCtx=useRef<AudioContext|null>(null);
  const take=useRef<Take|null>(null),film=useRef<Cut[]>([]);
  const buttons=useRef(new Set<string>()), finger=useRef<Finger|null>(null);
  const firstLocked=scores.findIndex(n=>!n), complete=firstLocked<0;
  const progress=complete?0:firstLocked;
  const playing=phase==="live", replay=phase==="replay", menu=phase==="poster";
  const set=sets[stats.index];
  const single=stats.limit===1;

  function clearInput() {
    buttons.current.clear(); finger.current=null;
    setStickPos(spot(0,0));
  }
  function focusGame() {
    area.current?.focus({preventScroll:true});
  }
  function nextScreen(to:DubState) {
    clearInput(); setPhase(to);
    if(to==="live" || to==="replay") {
      focusGame();
      requestAnimationFrame(()=>area.current?.scrollIntoView({block:"center",behavior:"instant"}));
    }
  }
  function newScene(index:number,oneShot=false) {
    const w=beginTake(index,oneShot); take.current=w;
    setStats(slate(w)); film.current=[];
    playCue(soundCtx.current,[220,329.63,440,554.37],.14);
    nextScreen("live");
  }
  function callDouble() {
    const w=take.current;
    if(!playing || !w || !bodyDouble(w)) return;
    if(film.current.length<18000) film.current.push({dir:spot(0,0),dt:0,double:true});
    setStats(slate(w));playCue(soundCtx.current,[880,659,440,330],.1,"triangle");
    focusGame();
  }
  function replayLast() {
    if(!take.current || !film.current.length) return;
    setStats(slate(beginTake(take.current.index,single)));nextScreen("replay");
  }
  function toggleAudio() {
    try {
      if(sound) { void soundCtx.current?.suspend(); setSound(false); }
      else {
        const ctx=soundCtx.current??new AudioContext(); soundCtx.current=ctx;
        void ctx.resume().then(()=>{setSound(true);playCue(ctx,[440,554.37,659]);}).catch(()=>setSound(false));
      }
    } catch {setSound(false);}
    focusGame();
  }

  function endReplay() {
    const w=take.current;
    if(w) { setStats(slate(w));nextScreen(w.won?"wrap":"caught"); }
  }
  function onKey(e:KeyboardEvent<HTMLDivElement>,down:boolean) {
    const code=e.key.length===1?e.key.toLowerCase():e.key;
    if(!down){ buttons.current.delete(code);return; }
    if(e.ctrlKey||e.altKey||e.metaKey) return;
    if((code===" "||code==="Enter") && e.target instanceof HTMLButtonElement) return;
    if(playing && movements[code]) { e.preventDefault();buttons.current.add(code);return; }
    if(e.repeat) return;
    if(code===" " && playing) {e.preventDefault();callDouble();}
    else if(code==="p" || code==="Escape") {
      if(playing || phase==="pause") { e.preventDefault();nextScreen(playing?"pause":"live"); }
      else if(replay) endReplay();
    } else if(code==="Enter") {
      if(menu) newScene(progress);
      if(phase==="pause") nextScreen("live");
      if(phase==="caught") newScene(single?0:stats.index,single);
      if(phase==="wrap") { if(stats.index===sets.length-1)nextScreen("cover");else newScene(stats.index+1,single); }
    }
  }
  function point(e:PointerEvent<HTMLElement>,joystick:boolean,start:boolean) {
    if(!playing || (e.pointerType==="mouse" && e.button!==0 && start)) return;
    if(start) {
      if(finger.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);focusGame();
    } else if(finger.current?.id!==e.pointerId) return;
    const r=e.currentTarget.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    const tall=r.height>r.width;
    if(joystick) {
      const px=2*x-1,py=2*y-1,d=Math.hypot(px,py);
      const stick=d<.13?spot(0,0):spot(px/max(.65,d),py/max(.65,d));
      finger.current={id:e.pointerId,map:null,stick};setStickPos(stick);
    } else finger.current={id:e.pointerId,stick:null,map:spot(x*(tall?600:960),y*(tall?960:600))};
  }
  function release(e:PointerEvent<HTMLElement>) {
    if(finger.current?.id!==e.pointerId)return;
    finger.current=null;setStickPos(spot(0,0));
  }

  useEffect(()=>{
    const id=requestAnimationFrame(()=>{
      setScores(loadAwards());
      try {setGold(localStorage.getItem(awardsKey+".gold")==="1");} catch { /* Pamięć wyłączona. */ }
    });
    return ()=>{ cancelAnimationFrame(id); void soundCtx.current?.close(); };
  },[]);
  useEffect(()=>{
    const screen=canvas.current,ctx=screen?.getContext("2d",{alpha:false});
    if(!screen || !ctx) return;
    const finishedTake=take.current;
    const w=replay?beginTake(finishedTake?.index??0,finishedTake?.limit===1):finishedTake;
    let frame=0,last=0,painted=0,hud=0,tall=false,visible=false,advance=0,cut=0,done=false;
    const low=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pauseOnLeave=()=>{
      if(done) return;
      buttons.current.clear();finger.current=null;setStickPos(spot(0,0));
      if(playing)setPhase("pause");
      if(replay && finishedTake){setStats(slate(finishedTake));setPhase(finishedTake.won?"wrap":"caught");}
    };
    if(!active) {
      const stop=requestAnimationFrame(pauseOnLeave);
      return ()=>cancelAnimationFrame(stop);
    }
    function render(time:number,moving:boolean) {
      if(!ctx || !screen || !screen.width || !screen.height) return;
      if(menu || phase==="cover") {
        const {width,height}=screen;
        ctx.setTransform(1,0,0,1,0,0);
        const ratio=width/height,vh=tall?660:540;
        ctx.scale(height/vh,height/vh);poster(ctx,vh*ratio,vh,tall);
      } else if(w) drawTake(ctx,w,tall,low?0:time/1000,moving);
    }
    const size=new ResizeObserver(()=>{
      if(screen.clientWidth<1 || screen.clientHeight<1)return;
      const dpr=min(window.devicePixelRatio||1,2);
      screen.width=Math.round(screen.clientWidth*dpr);screen.height=Math.round(screen.clientHeight*dpr);
      tall=screen.height>screen.width;
      finger.current=null; setStickPos(spot(0,0));render(performance.now(),false);
    });
    size.observe(screen);
    if(!w || (!playing&&!replay))return ()=>size.disconnect();
    const tick=(time:number)=>{
      if(!visible || done) return;
      const dt=last?min(.095,max(0,(time-last)/1000)):0;
      last=time;
      const before=w.clock, stars=w.count, hits=w.hits;
      if(replay) {
        advance+=dt*1.35;
        while(cut<film.current.length && advance>=film.current[cut].dt) {
          const action=film.current[cut++];advance-=action.dt;
          if(action.double)bodyDouble(w);
          else stepFilm(w,action.dir,action.dt);
        }
      } else {
        const dir=steerFrame(buttons.current,finger.current?.map??null,finger.current?.stick??null,w,tall);
        stepFilm(w,dir,dt);
        if(w.clock>before && film.current.length<18000) film.current.push({dir,dt});
      }
      const moving=w.clock>before;
      if(w.hits>hits) playCue(soundCtx.current,[147,104],.125,"sawtooth",.04);
      else if(w.count>stars) playCue(soundCtx.current,w.count===w.found.length?[659,830,988,1318]:[659,988],.16);
      else if(w.focus>.12 && Math.floor(w.clock*6)!==Math.floor(before*6)) playCue(soundCtx.current,[277+110*w.focus],.068,"sine",.038);
      else if(moving && Math.floor(before*2.6)!==Math.floor(w.clock*2.6)) playCue(soundCtx.current,[[110,165,130.81,164.81,110,220,196,146.83][Math.floor(w.clock*2.6)%8]],.155,"triangle",.024);
      if(low)w.flash=0;
      else w.flash=max(0,w.flash-dt*4.8);
      for(const effect of w.fx)effect.age+=dt;
      w.fx=w.fx.filter(effect=>effect.age<.72);
      if(moving || w.fx.length || time-painted>=(low?240:65)) { render(time,moving);painted=time; }
      if((moving && time-hud>60) || stars!==w.count || hits!==w.hits) { setStats(slate(w));hud=time; }
      if((replay && cut>=film.current.length) || w.won || w.hits>=w.limit) {
        done=true; render(time,false);
        if(replay && finishedTake) {
          setStats(slate(finishedTake));setPhase(finishedTake.won?"wrap":"caught");
        } else {
          setStats(slate(w));buttons.current.clear();finger.current=null;setStickPos(spot(0,0));
          if(w.won) {
            playCue(soundCtx.current,[523,659,784,1046],.22);
            if(w.limit===1 && w.index===sets.length-1) {
              setGold(true);
              try { localStorage.setItem(awardsKey+".gold","1"); } catch { /* Pozostaje w sesji. */ }
            }
            const saved=loadAwards();
            setScores(old=>{
              const next=old.map((n,i)=>max(n,saved[i],i===w.index?w.points:0));
              return next;
            });
            saved[w.index]=max(saved[w.index],w.points);
            try {localStorage.setItem(awardsKey,JSON.stringify(saved));} catch { /* Pamięć sesji wystarczy. */ }
          }
          setPhase(w.won?"wrap":"caught");
        }
        return;
      }
      frame=requestAnimationFrame(tick);
    };
    const observer=new IntersectionObserver(([item])=>{
      visible=item.isIntersecting;last=0;cancelAnimationFrame(frame);
      if(!visible) pauseOnLeave(); else frame=requestAnimationFrame(tick);
    });
    observer.observe(screen);
    const visibility=()=>{if(document.hidden)pauseOnLeave();};
    window.addEventListener("blur",pauseOnLeave); window.addEventListener("gh-rules",pauseOnLeave);
    document.addEventListener("visibilitychange",visibility);
    return ()=>{
      cancelAnimationFrame(frame);size.disconnect();observer.disconnect();
      window.removeEventListener("blur",pauseOnLeave); window.removeEventListener("gh-rules",pauseOnLeave);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[active,phase,menu,playing,replay]);

  const lastStage=stats.index===sets.length-1;
  const paused=phase==="pause",won=phase==="wrap",lost=phase==="caught";
  const front=menu||phase==="cover";
  const best=scores.reduce((a,b)=>a+b,0);
  return <div className="db-root" hidden={!active}>
    <div className={"db-frame "+(front?"db-front":"db-board")} ref={area} tabIndex={0} role="group" aria-label="Dubler"
      onKeyDown={e=>onKey(e,true)} onKeyUp={e=>onKey(e,false)}
      onBlur={e=>{ if(!e.currentTarget.contains(e.relatedTarget)) clearInput(); }}>
      {!front && <header className="db-bar">
        <div className="db-place"><span>{replay?"POWTÓRKA":single?"JEDNO UJĘCIE":"SCENA "+padNum(stats.index+1)+" / 05"}</span><b>{set.title}</b></div>
        <div className="db-counter" title="Zebrane gwiazdy"><Icon name="coin"/>{stats.stars}/{set.stars.length}</div>
        <div className="db-shots" title={single?"Pierwsze zdjęcie kończy wyzwanie":"Trzecie zdjęcie kończy próbę"} aria-label={"Zdjęcia paparazzi "+stats.hits+" z "+stats.limit}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>
          <span>{stats.hits}/{stats.limit}</span>
        </div>
        <button type="button" className="db-tool" onClick={toggleAudio} title="Dźwięk" aria-label="Dźwięk" aria-pressed={sound}><Icon name={sound?"sound":"mute"}/></button>
        {playing && <button className="db-tool" type="button" onClick={()=>nextScreen("pause")} aria-label="Pauza"><Icon name="pause"/></button>}
      </header>}
      <div className="db-view">
        <canvas ref={canvas} width="960" height="600" aria-label="Dubler. Zbierz gwiazdy i dotrzyj do VIP. Strzałki lub WASD sterują postacią. Spacja przywołuje dublera."
          onPointerDown={e=>point(e,false,true)} onPointerMove={e=>point(e,false,false)}
          onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} style={{touchAction:playing?"none":"pan-y"}}/>
        {front && <div className="db-poster">
          <div className="db-stamp">{menu?"Gala Hollywood  /  Noc premiery":gold?"Złote wydanie":"Wydanie specjalne"}</div>
          <h2>{menu?"DUBLER":"BŁYSK"}</h2>
          {menu ? <>
            <p>Zbierz gwiazdy i dotrzyj do wyjścia VIP. Kiedy stoisz, czas staje. Gdy ruszasz, paparazzi polują.</p>
            <div className="db-actions">
              <button type="button" className="db-action" onClick={()=>newScene(progress)}><Icon name="play"/>{complete?"Zagraj od nowa":progress?"Graj dalej":"Zagraj"}</button>
              {complete && <button type="button" className="db-text" onClick={()=>nextScreen("cover")}>Okładka</button>}
            </div>
            <div className="db-reel" aria-label="Wybór sceny"><span>Sceny</span>
              {sets.map((loc,i)=><button type="button" key={loc.title} aria-label={"Scena "+(i+1)+" "+loc.title} title={loc.title}
                disabled={!complete && i>progress} data-done={scores[i]>0} onClick={()=>newScene(i)}>{padNum(i+1)}</button>)}
            </div>
          </>:<>
            <p>{gold?"Złota okładka jest Twoja!":"Jesteś na okładce!"} Suma rekordów wynosi <b>{best} pkt</b>. {!gold && "Przejdź wszystkie sceny bez zdjęcia, żeby zdobyć złote wydanie."}</p>
            <div className="db-actions">
              <button className="db-action" type="button" onClick={()=>makeCover(scores,gold)}>Pobierz okładkę</button>
              <button className="db-text" type="button" onClick={()=>nextScreen("poster")}>Menu</button>
            </div>
            <button type="button" className="db-text db-challenge" onClick={()=>newScene(0,true)}>Wyzwanie „Jedno ujęcie”</button>
          </>}
        </div>}
        {(paused||won||lost) && <div className="db-wrap">
          <div role="status">
            <div className="db-stamp">{set.title} · {padNum(stats.index+1)} / 05</div>
            <h3>{paused?"Pauza":lost?single?"Złapali Cię!":"Masz trzy zdjęcia!":single && lastStage?"Złota okładka!":!stats.hits?"Bez wpadki!":lastStage?"Noc jest Twoja!":"Scena zaliczona!"}</h3>
            {paused ? <p>{single?"Pierwsze zdjęcie kończy całe wyzwanie.":"Trzy zdjęcia kończą próbę."} Dubler odciąga pobliskie aparaty za 180 pkt. Gwiazda odnawia jego moc.</p>:
              lost?<p>{single?"Wyzwanie zaczynasz od pierwszej sceny. Twoje rekordy są bezpieczne.":"Gdy pojawi się celownik, zatrzymaj czas i użyj dublera albo schowaj się za przeszkodą."}</p>:
              <p><b>{stats.points} pkt</b> · {stats.clock.toFixed(1).replace(".",",")} s · Zdjęcia {stats.hits}/{stats.limit}</p>}
          </div>
          <button type="button" className="db-action" onClick={()=>{
            if(paused)nextScreen("live");
            else if(lost)newScene(single?0:stats.index,single);
            else if(lastStage)nextScreen("cover");
            else newScene(stats.index+1,single);
          }}><Icon name="play"/>{paused?"Wznów":lost?"Jeszcze raz":lastStage?"Zobacz okładkę":"Następna scena"}</button>
          <div className="db-links">
            {won && !single && <button type="button" className="db-text" onClick={()=>newScene(stats.index)}>Popraw wynik</button>}
            {!paused && <button type="button" className="db-text" onClick={replayLast}>Powtórka</button>}
            <button type="button" className="db-text" onClick={()=>nextScreen("poster")}>Menu</button>
          </div>
        </div>}
      </div>
      {!front && <div className="db-controls">
        {replay?<><span className="db-rec">● &nbsp; {stats.clock.toFixed(1)} s</span><button type="button" className="db-text" onClick={endReplay}>Zamknij powtórkę</button></>:<>
          <div className="db-key">WASD <span>/</span> ← ↑ ↓ →</div>
          <div className="db-stick" aria-hidden="true" onPointerDown={e=>point(e,true,true)} onPointerMove={e=>point(e,true,false)}
            onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
            <i style={{transform:"translate("+stickPos.x*17+"px,"+stickPos.y*17+"px)"}}/>
          </div>
          <div className="db-hint" data-alarm={stats.focus>0}>{sceneHint(stats)}</div>
          <button className="db-double" type="button" disabled={!playing || !stats.charge || stats.mask>0}
            onClick={()=>callDouble()} aria-label="Użyj dublera">
            {stats.mask>0?"Dubler · "+stats.mask.toFixed(1)+" s":stats.charge?"Dubler":"Brak mocy"}
            {stats.mask===0 && stats.charge && <kbd>Spacja</kbd>}
          </button>
        </>}
      </div>}
    </div>
    <details className="db-rules"><summary>Jak grać w Dublera?</summary>
      <p>Przytrzymaj palec lub mysz na planszy i prowadź postać. Możesz też użyć joysticka, strzałek lub WASD. Puść sterowanie, aby zatrzymać czas. P lub Esc włącza pauzę.</p>
      <p>Zbierz wszystkie złote gwiazdy i wejdź do VIP. Wyjdź z czerwonego pola, zanim zapełni się celownik. Trzecie zdjęcie kończy próbę. Każdą scenę możesz powtarzać.</p>
      <p>Spacja lub przycisk „Dubler” zostawia świetlną kopię na miejscu i odciąga na chwilę pobliskie aparaty. Koszt to 180 pkt. Każda gwiazda przywraca jeden ładunek. Im krótszy czas w ruchu i mniej zdjęć, tym więcej punktów.</p>
    </details>
  </div>;
}


// Wszystkie gry zachowują własne rekordy. Zmiana gry ukrywa i pauzuje poprzednią.
const cinemaCss=`
.gh-cine {
  padding: clamp(32px,5vw,70px) 3.6% 34px;
  background: radial-gradient(ellipse at 50% 32%,#351523,#150f14 74%);
  color: #fff1d2;
  font: 15px/1.45 Arial,Helvetica,sans-serif;
  text-align: center;
  --db-gold:#ffcf80;
  --db-ivory:#fff2da;
  --db-border:#ffcb803b;
  --db-aqua:#76f6df;
}
.gh-cine *, .gh-cine *::before, .gh-cine *::after { box-sizing:border-box }
.gh-cine [hidden] { display:none !important }
.gh-cine .gh-pap-section { padding:9px 0 0;background:none }
.gh-cine .gh-pap-section h2 { font-size:clamp(34px,4.2vw,56px) }
.gh-cine .gh-pap-section .gh-pap-kicker { display:none }
.gh-choice { display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:14px 21px;margin:0 auto 23px }
.gh-choice > span { text-transform:uppercase; font: bold 10px/1.3 Arial; letter-spacing:.25em; color:#d5b798 }
.gh-choice > div { display:flex;align-items:stretch; border-radius:35px; border:1px solid #e6ba764d; padding:4px; background:#0e0a11 }
.gh-choice button, .db-root button {
  appearance:none; border:none; color:inherit; font:inherit; background:none;
  padding:0; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;
  gap:9px; text-align:center; touch-action:manipulation; -webkit-tap-highlight-color:transparent;
}
.gh-choice button { border-radius:30px; min-height:42px;padding:8px 19px;font-weight:600; font-size:14px; color:#e7d8cb }
.gh-choice button[aria-pressed=true] { background:var(--db-ivory);color:#28151c }
.gh-choice svg,.db-root svg { display:block;flex-shrink:0 }
.db-root [disabled] { cursor:default }
.gh-choice button:focus-visible, .db-root button:focus-visible,.db-root summary:focus-visible { outline:2px solid #fff4bc;outline-offset:3px }
.db-frame {
  position:relative; isolation:isolate; margin:0 auto; overflow:hidden;
  box-shadow:0 24px 60px #06051180,0 0 0 4px #19101b,0 0 0 5px #efb96726;
  border-radius:16px; border:1px solid #e3b9768f;
  background:#100e1a; color:var(--db-ivory); font-variant-numeric:tabular-nums;
  -webkit-user-select:none;user-select:none;outline:none;
}
.db-frame:focus-visible { border-color:#ffdc91 }
.db-front { max-width:1030px }
.db-board { width:min(100%,1030px,max(555px,calc(160svh - 260px))) }
.db-view { position:relative; aspect-ratio:8/5 }
.db-view canvas { position:absolute; inset:0;display:block;width:100%;height:100% }
.db-front .db-view { aspect-ratio:auto;height:clamp(438px,51vw,565px) }
.db-poster { position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:left;padding:30px 6.4%;pointer-events:none }
.db-poster button { pointer-events:auto }
.db-stamp {
  display:flex; align-items:center; gap:12px; color:var(--db-gold); font:bold clamp(9px,1vw,12px)/1.4 Arial;
  text-transform:uppercase;letter-spacing:.21em;
}
.db-stamp::before { content:"";width:31px;height:2px;background:#ff5463 }
.db-poster h2 {
  margin:12px 0 18px -3px;
  font: italic 1000 clamp(56px,8.35vw,94px)/1 "Arial Black",Arial,Helvetica,sans-serif;
  letter-spacing:-.068em; color:#fff1cf;
  text-shadow:-3px 4px #ed304b, -6px 7px #710f34, 3px -1px #46b6bb;
  transform:skewX(-3deg) scaleY(1.09);transform-origin:left center;
}
.db-poster p { font:400 clamp(15px,1.52vw,18px)/1.52 Arial; max-width:min(375px,47%);margin:0 0 24px;color:#ebd9ce;text-wrap:pretty }
.db-poster p b { color:#ffdd9c }
.db-actions,.db-links,.db-reel { display:flex; align-items:center; justify-content:center; gap:17px }
.db-poster .db-challenge {margin-top:12px;color:var(--db-aqua)}
.db-frame .db-action {
  min-height:52px; min-width:155px; color:#250f19; border:1px solid #ffedbe; border-radius:7px; padding:13px 25px;
  background:linear-gradient(115deg,#ffecc2,#ffc56e); box-shadow:0 4px #984926,0 9px 25px #07021870;
  font:bold 15px/1.25 Arial; letter-spacing:.04em;
}
.db-reel { margin-top:32px;gap:7px }
.db-reel span { margin-right:6px; color:#d7bda5;font:bold 10px Arial;letter-spacing:.2em;text-transform:uppercase }
.db-reel button { width:42px;height:42px;border:1px solid #ebc7a682;border-radius:5px;font:700 14px Arial; background:#200d1f9e }
.db-reel button:disabled { color:#bdb2be;border-color:#fff2eb27;background:#170f1b84 }
.db-reel button[data-done=true] { color:var(--db-aqua);border-color:#76f6df9c }
.db-bar,.db-controls { display:flex; align-items:center; gap:16px;padding:9px 17px;background:#14121f }
.db-bar { min-height:64px;border-bottom:1px solid var(--db-border) }
.db-place { display:flex; flex-direction:column; text-align:left;gap:4px; margin-right:auto }
.db-place span { color:var(--db-gold);font:bold 10px/1.1 Arial;letter-spacing:.15em }
.db-place b { color:var(--db-ivory);font:500 19px/1.13 Georgia,serif }
.db-bar .db-tool { width:40px;height:40px;border-radius:50%;background:#27202e; border:1px solid #ffe6aa38 }
.db-counter,.db-shots { display:flex;gap:6px;align-items:center;color:var(--db-gold);font-size:16px;font-weight:bold }
.db-shots {color:#ff8f94;margin-right:6px}
.db-controls { min-height:72px;justify-content:space-between;border-top:1px solid var(--db-border) }
.db-key { font:bold 12px/1.3 Arial;color:#ecd9bf;white-space:nowrap;letter-spacing:.05em }
.db-key span {opacity:.5;margin-inline:4px}
.db-hint { color:#daceda; font:14px/1.36 Arial;max-width:480px; text-wrap:balance }
.db-hint[data-alarm=true] { color:#ff9b9f; font-weight:bold }
.db-controls .db-double { font:bold 14px Arial; padding:10px 15px;flex-shrink:0; min-height:46px;color:#0b2831;background:var(--db-aqua);border:1px solid #afffef;border-radius:6px }
.db-double kbd { border:1px solid #15404361;font:600 11px/1 Arial; padding:4px 6px;border-radius:4px }
.db-controls .db-double:disabled {color:#a6e2dd;background:#172b32;border-color:#8efee35c }
.db-stick { display:none;width:62px;height:62px;flex-shrink:0;touch-action:none;position:relative;place-items:center; border-radius:50%;border:1px solid #fff5c669;background:#090914 }
.db-stick i { width:30px;height:30px; border-radius:50%;background:radial-gradient(circle at 30% 20%,#fff5ce,#d9ae75);box-shadow:0 3px 8px #0009 }
.db-frame .db-text { min-height:42px;padding:4px; font:bold 14px Arial; color:#ffe0b0; text-decoration:underline; text-underline-offset:5px; text-decoration-color:#ffe0b04a }
.db-wrap { position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:18px;background:radial-gradient(ellipse,#150d21ee,#110c1acd);backdrop-filter:blur(4px);padding:12px }
.db-wrap .db-stamp {justify-content:center}
.db-wrap .db-stamp::before {display:none}
.db-wrap h3 { margin:13px 0 10px; font:italic 400 clamp(33px,4.9vw,61px)/1.04 Georgia,serif; color:var(--db-ivory) }
.db-wrap p { font:16px/1.48 Arial; color:#f0d7c8; margin:0 auto 6px; max-width:455px; text-wrap:balance }
.db-wrap p b {color:#ffda8b}
.db-rec {font:bold 14px Arial;color:#fe9299}
.db-rules { max-width:720px; margin:19px auto 0; position:relative;color:#e3cfc5;font:14px/1.5 Arial }
.db-rules summary { cursor:pointer; color:#f5d399; width:fit-content; padding:8px 15px;margin:auto;font-weight:600 }
.db-rules p { text-align:left;margin:10px auto }
@media(hover:hover) {
  .db-root button:hover:enabled,.gh-choice button:hover { filter:brightness(1.14) }
  .db-root .db-text:hover {color:white}
  .db-reel button:hover:enabled,.db-bar .db-tool:hover { border-color:var(--db-gold) }
  .db-frame .db-action:hover { transform:translateY(-2px) }
}
@media(pointer:coarse),(max-width:740px) {
  .db-key,.db-double kbd {display:none}
  .db-stick { display:grid }
  .db-controls { padding:6px 10px;gap:9px }
  .db-hint {font-size:13px}
}
@media(max-width:740px) {
  .gh-cine {padding-inline:3%}
  .gh-choice { flex-direction:column;gap:10px;margin-bottom:16px }
  .gh-choice button { padding:8px 12px;font-size:13px;gap:6px }
  .gh-choice button svg { width:16px }
  .db-bar {padding:6px 9px;gap:8px;min-height:57px}
  .db-place b {font-size:15px}
  .db-place span {font-size:9px}
  .db-bar .db-tool { width:36px;height:36px;flex-shrink:0 }
  .db-counter,.db-shots { font-size:14px; gap:3px; margin:0 }
  .db-counter svg,.db-shots svg { width:16px }
  .db-controls .db-double { font-size:13px; padding:7px 10px; min-height:49px }
  .db-wrap { gap:12px }
  .db-wrap p { font-size:14px }
  .db-poster { padding-inline:4.7% }
  .db-poster h2 { font-size:8.5vw }
}
@media(max-width:620px) {
  .db-front { max-width:465px }
  .db-front .db-view {height:clamp(550px,152vw,712px)}
  .db-poster { justify-content:flex-end;align-items:center; text-align:center;padding:0 12px 24px; background:linear-gradient(transparent 40%,#100e19cb 57%,#100e19 72%) }
  .db-poster h2 {font-size:clamp(49px,13.8vw,72px); margin:7px 0 12px}
  .db-poster p { font-size:14px;line-height:1.38;max-width:365px;text-wrap:balance;margin-bottom:15px }
  .db-stamp {font-size:9px;letter-spacing:.16em}
  .db-stamp::before { display:none }
  .db-frame .db-action {min-height:46px;min-width:132px;padding:11px 18px;font-size:14px}
  .db-reel {margin-top:20px;gap:6px}
  .db-reel button {width:39px;height:39px}
  .db-reel span {font-size:9px}
  .db-links,.db-actions { gap:12px }
  .db-links .db-text { font-size:13px }
}
@media(max-width:620px) and (orientation:portrait) {
  .db-board {width:min(100%,max(260px,calc(62.5svh - 96px)))}
  .db-board .db-view {aspect-ratio:5/8}
}
@media(max-width:360px) {
  .gh-choice button {padding:7px 8px;font-size:12px}
  .db-bar {gap:5px;padding:6px}
  .db-place b {font-size:13px}
  .db-hint {font-size:11.5px}
  .db-controls {gap:6px;padding:5px 6px}
  .db-stick {width:53px;height:53px}
  .db-controls .db-double {padding:6px;font-size:12px}
  .db-reel span {display:none}
}
@media(max-height:520px) and (orientation:landscape) {
  .db-board { width:min(100%,max(320px,calc(160svh - 191px))) }
  .db-bar,.db-controls { min-height:44px;padding:4px 8px;gap:7px }
  .db-place span {display:none}
  .db-place b {font-size:14px}
  .db-stick {width:46px;height:46px}
  .db-hint {font-size:11px}
  .db-controls .db-double {min-height:40px;font-size:12px;padding:7px}
  .db-wrap {gap:6px}
  .db-wrap h3 {margin:5px 0;font-size:29px}
  .db-wrap p {font-size:13px}
  .db-frame .db-action {min-height:38px;padding:8px 15px}
}
`;




function Negative({active}:{active:boolean}){
  const iframe=useRef<HTMLIFrameElement>(null);
  const [big,expand]=useState(false);
  useEffect(()=>{
    const pause=()=>iframe.current?.contentWindow?.postMessage("negative-pause","*");
    const receive=(e:MessageEvent)=>{
      if(e.source!==iframe.current?.contentWindow||!active)return;
      if(e.data==="negative-expand")expand(v=>!v);
    };
    if(!active)pause();
    window.addEventListener("message",receive);
    window.addEventListener("gh-rules",pause);
    return ()=>{window.removeEventListener("message",receive);window.removeEventListener("gh-rules",pause);};
  },[active]);
  return <div hidden={!active} className={"gh-negative"+(big?" gh-neg-big":"")}>
    <iframe ref={iframe} loading="lazy" srcDoc={negativeDoc} title="Ostatni błysk • Gala Hollywood" allowFullScreen />
    {big&&<button type="button" aria-label="Zamknij duży widok" onClick={()=>expand(false)}>×</button>}
  </div>;
}
const rules={
  negative:[
    "Odzyskaj nagrania z Kamery A i B, udowodnij że Wiktor Kord podmienił diament „Łza Oceanu” na szklaną replikę i dotrzyj na galę.",
    "WASD — ruch. Obracaj kamerę przeciągając myszą (LPM lub PPM — góra=góra, dół=dół!) albo strzałkami. Podwójny klik lub L włącza tryb FPS. V zmienia widok TPP / FPP (oczy Maksa i kokpit 3D!). R — spojrzenie za siebie.",
    "W aucie: W/S gaz i hamulec, A/D skręt, Shift = NITRO, Spacja = DRIFT, T = radio (4 stacje). K = Tryb Foto (zapis PNG).",
    "Gdy reporterzy, drony lub helikopter VOX namierzają Cię — użyj błysku EMP (Q), wtop się w tłum (C) albo schowaj w budynku. M otwiera mapę i Tablicę Dowodów."
  ],
  dubler:["Ruszaj się strzałkami, WASD lub palcem. Kiedy stoisz, czas staje. Zaplanuj przejście między aparatami.",
    "Zbierz wszystkie gwiazdy i dojdź do VIP. Uciekaj z czerwonego pola, zanim aparat zrobi zdjęcie.",
    "Spacja lub „Dubler” zostawia kopię, która odciąga pobliskie aparaty za 180 pkt. Gwiazda odnawia moc."],
  classic:["Co 12 sekund tempo rośnie, a blokady są gęstsze. Strzałkami ← → zmieniasz pas, a ↑ lub spacją skaczesz.",
    "Na telefonie przesuń palcem w bok lub w górę. Możesz też użyć przycisków pod grą.",
    "Zbieraj monety i bonusy. Za każde pięć monet z rzędu dostajesz dodatkowe punkty. Po monety nad aparatami wyskakuj."]
};
export function PaparazziGame({copy}:{copy:typeof defaultCopy & {moduleGameClassic?:string;moduleGameDubler?:string;moduleGameNegative?:string}}){
  const [selected,choose]=useState<keyof typeof rules>("classic");
  const help=useRef<HTMLDialogElement>(null);
  const enabled={classic:copy.moduleGameClassic!=="false",dubler:copy.moduleGameDubler!=="false",negative:copy.moduleGameNegative!=="false"};
  const visible=(["classic","dubler","negative"] as const).filter(key=>enabled[key]);
  if(copy.moduleGame==="false"||!visible.length)return null;
  const mode=enabled[selected]?selected:visible[0];
  const games={negative:"Ostatni błysk 3D",dubler:"Dubler",classic:copy.gameTitle};
  function openHelp(){window.dispatchEvent(new Event("gh-rules"));help.current?.showModal();}
  return <section className="gh-cine" id="game" aria-label="Gry na gali"
    onKeyDown={e=>{if(e.key==="?"&&!help.current?.open){e.preventDefault();openHelp();}}}>
    <style>{cinemaCss+galleryCss}</style>
    <div className="gh-choice">
      <span>{visible.length>1?"Wybierz grę":games[mode]}</span>
      <div role="group" aria-label={visible.length>1?"Wybierz grę":"Zasady gry"}>
        {visible.length>1 && visible.map(key=><button type="button" key={key} aria-pressed={mode===key}
          aria-label={games[key]} onClick={()=>{if(mode!==key){window.dispatchEvent(new Event("gh-rules"));choose(key);}}}>
          {key==="classic"?<><span className="gh-long">{games[key]}</span><span className="gh-short">Ucieczka</span></>:games[key]}
        </button>)}
        <button type="button" className="gh-faq" aria-label={"Jak grać? "+games[mode]} title="Szybkie zasady" onClick={openHelp}>?</button>
      </div>
    </div>
    <dialog ref={help} className="gh-quick" aria-labelledby="gh-quick-title" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
      <div><small>JAK GRAĆ?</small><h3 id="gh-quick-title">{games[mode]}</h3>
        <ol>{rules[mode].map(s=><li key={s}>{s}</li>)}</ol>
        <button type="button" className="gh-accept" onClick={()=>help.current?.close()}>Jasne!</button>
      </div>
    </dialog>
    {enabled.negative && <Negative active={mode==="negative"}/>}
    {enabled.dubler && <Dubler active={mode==="dubler"}/>}
    {enabled.classic && <div hidden={mode!=="classic"}><ClassicRunner copy={copy}/></div>}
  </section>;
}

const galleryCss=`
.gh-cine .gh-short{display:none}
.gh-choice button.gh-faq{width:42px;padding:0;justify-content:center;align-items:center;font:bold 21px Georgia;color:#ffdd93;background:#39252e;margin-left:4px}
.gh-quick{padding:0;border:1px solid #dcb16880;border-radius:20px;background:#1f1422;color:#fff4db;max-width:min(445px,92vw);text-align:left;margin:auto}
.gh-quick::backdrop{background:#0e0812d9}
.gh-quick>div{padding:clamp(20px,4vw,34px)}
.gh-quick h3{margin:6px 0 16px;font:bold 29px/1.1 Georgia;color:#ffedc5}
.gh-quick ol{padding:0 0 0 20px;line-height:1.55;margin:0 0 24px}
.gh-quick li{padding-left:6px;margin-bottom:12px}
.gh-quick li::marker{font-weight:bold;color:#ffcb78}

.gh-quick button{background:#ffcf80;color:#181021;font:bold 15px Arial;border:0;border-radius:10px;padding:12px 26px;cursor:pointer}
.gh-negative{position:relative;max-width:1220px;margin:auto;background:#0b0b17;border:1px solid #ffc98150;border-radius:17px;overflow:hidden;box-shadow:0 12px 58px #06040b66}
.gh-negative iframe{display:block;width:100%;height:clamp(460px,73svh,810px);border:none}
.gh-negative.gh-neg-big{position:fixed;inset:0;max-width:none;z-index:2147483645;border:none;border-radius:0}
.gh-neg-big iframe{height:100dvh}
.gh-neg-big>button{position:absolute;right:9px;bottom:50%;border:1px solid #ffe6b4;color:#fff4db;font-size:23px;background:#100b1ad6;border-radius:5px;width:36px;height:36px}
@media(max-width:760px){.gh-cine .gh-short{display:inline}.gh-cine .gh-long{display:none}.gh-negative iframe{height:clamp(505px,76svh,780px)}.gh-neg-big iframe{height:100dvh}}
@media(max-width:490px){.gh-choice button{font-size:clamp(11px,3.3vw,13px);padding:5px 2.45vw;min-height:38px}.gh-choice button.gh-faq{width:35px;font-size:18px}}
@media(max-height:520px) and (orientation:landscape){.gh-negative iframe{height:96dvh}.gh-neg-big iframe{height:100dvh}}
`;

// Dokument gry działa we własnym kontekście. Nie pobiera zasobów z sieci.
const negativeDoc=`<!doctype html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Ostatni błysk • Gala Hollywood (Ultra Edition)</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:root{
  color-scheme:dark;
  --gold:#ffda87;
  --gold-deep:#e69b3d;
  --milk:#fff4e2;
  --muted:#cbc3dc;
  --panel:#121024eb;
  --panel-solid:#141229;
  --surface:#211d38d9;
  --surface-hover:#312a4de8;
  --border:#ffdfaa2e;
  --border-strong:#ffda877a;
  --pink:#ff5c8a;
  --cyan:#4ff0f8;
  --green:#55eca8;
  --red:#ff4558;
  --amber:#ffb142;
  --shadow-lg:0 28px 85px rgba(4,2,16,.78);
  --shadow-md:0 12px 34px rgba(5,3,20,.6);
  --blur:blur(14px);
}
html,body{
  width:100%;
  height:100%;
  margin:0;
  padding:0;
  background:#090814;
  color:var(--milk);
  font:14px/1.48 "Segoe UI",system-ui,-apple-system,Arial,sans-serif;
  overflow:hidden;
  user-select:none;
  -webkit-user-select:none;
}
button,input,select{
  font:inherit;
  accent-color:var(--gold);
}
button,select{
  display:inline-flex;
  gap:7px;
  align-items:center;
  justify-content:center;
  min-height:40px;
  border-radius:11px;
  padding:9px 16px;
  border:1px solid var(--border);
  background:var(--surface);
  color:var(--milk);
  font-weight:700;
  cursor:pointer;
  line-height:1.2;
  transition:transform .12s ease,background-color .15s ease,border-color .15s ease,filter .15s ease,box-shadow .15s ease;
}
button:focus-visible,select:focus-visible,input:focus-visible{
  outline:2px solid var(--cyan);
  outline-offset:2px;
}
button:active:not(:disabled){
  transform:translateY(1px) scale(.985);
}
@media(hover:hover){
  button:hover:not(:disabled){
    background:var(--surface-hover);
    border-color:var(--border-strong);
    filter:brightness(1.1);
  }
}
button.go{
  background:linear-gradient(135deg,#ffe9a8 0%,#ffcb66 55%,#f09d42 100%);
  color:#23111c;
  border-color:#fff2cc88;
  box-shadow:0 6px 24px rgba(255,176,72,.32),inset 0 1px 0 rgba(255,255,255,.55);
  text-transform:uppercase;
  letter-spacing:.06em;
  font-size:13px;
}
button.go:hover:not(:disabled){
  filter:brightness(1.08);
  box-shadow:0 8px 30px rgba(255,186,84,.48),inset 0 1px 0 rgba(255,255,255,.7);
  border-color:#fff6da;
}
button.secondary{
  background:rgba(18,16,38,.78);
  backdrop-filter:var(--blur);
  border-color:rgba(255,255,255,.18);
}
button.danger{
  background:rgba(110,22,42,.75);
  border-color:rgba(255,92,138,.45);
  color:#ffd6e2;
}
button.small{
  font-size:12px;
  min-height:33px;
  padding:6px 12px;
  border-radius:9px;
}
button.pill{
  border-radius:999px;
  min-height:32px;
  padding:5px 12px;
  font-size:12px;
}
button.active-opt{
  background:linear-gradient(135deg,rgba(255,218,135,.26),rgba(255,92,138,.22));
  border-color:var(--gold);
  color:#fff8e6;
  box-shadow:0 0 14px rgba(255,218,135,.2);
}
button:disabled{
  opacity:.48;
  cursor:default;
}
[hidden]{
  display:none!important;
}

/* ---------- CANVAS LAYERS ---------- */
canvas.stage{
  position:absolute;
  inset:0;
  width:100%;
  height:100%;
  display:block;
  outline:0;
  touch-action:none;
}
#world{
  z-index:1;
}
#view{
  z-index:2;
  cursor:grab;
}
#view.locked{
  cursor:none;
}
#view:active{
  cursor:grabbing;
}

/* ---------- TOP TOOLBAR ---------- */
#top{
  position:absolute;
  top:11px;
  right:54px;
  z-index:8;
  display:flex;
  gap:6px;
  align-items:center;
}
#top button,#wide{
  width:38px;
  height:38px;
  min-height:38px;
  padding:0;
  background:rgba(14,12,30,.78);
  backdrop-filter:var(--blur);
  border:1px solid rgba(255,223,170,.28);
  border-radius:10px;
  box-shadow:var(--shadow-md);
}
#top button.cam-btn{
  width:auto;
  padding:0 11px;
  gap:5px;
  font-size:11px;
  font-weight:800;
  letter-spacing:.08em;
  color:var(--gold);
}
#top button.cam-btn span{
  color:var(--milk);
  opacity:.8;
  font-weight:700;
}
#wide{
  position:absolute;
  top:11px;
  right:11px;
  z-index:8;
  display:grid;
  place-items:center;
}
#top svg,#wide svg{
  width:19px;
  height:19px;
  fill:none;
  stroke:currentColor;
  stroke-width:1.9;
  stroke-linecap:round;
  stroke-linejoin:round;
}

/* ---------- PERF / TELEMETRY BADGE ---------- */
#perf{
  position:absolute;
  top:55px;
  right:11px;
  z-index:7;
  padding:5px 9px;
  border-radius:8px;
  background:rgba(10,8,22,.74);
  border:1px solid rgba(79,240,248,.28);
  color:var(--cyan);
  font:700 10.5px/1.35 ui-monospace,Consolas,monospace;
  letter-spacing:.04em;
  pointer-events:none;
  text-align:right;
  text-shadow:0 1px 2px #000;
}

/* ---------- VOX BREAKING NEWS TICKER ---------- */
#ticker{
  position:absolute;
  left:12px;
  right:150px;
  top:128px;
  z-index:6;
  max-width:440px;
  display:flex;
  align-items:center;
  gap:0;
  overflow:hidden;
  border-radius:7px;
  background:rgba(24,6,18,.86);
  border:1px solid rgba(255,92,138,.52);
  box-shadow:0 6px 22px rgba(255,40,90,.2);
  pointer-events:none;
  animation:tickerIn .25s ease;
}
@keyframes tickerIn{
  from{opacity:0;transform:translateY(-6px)}
  to{opacity:1;transform:translateY(0)}
}
#ticker b{
  flex-shrink:0;
  padding:4px 8px;
  background:linear-gradient(135deg,#ff3465,#c41446);
  color:#fff;
  font:900 10px/1.2 Arial,sans-serif;
  letter-spacing:.12em;
  text-transform:uppercase;
}
#ticker span{
  padding:4px 10px;
  color:#ffe3ec;
  font:700 11px/1.2 Arial,sans-serif;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}

/* ---------- CAMERA FLASHBACK / MODE TOAST ---------- */
#camBadge{
  position:absolute;
  left:50%;
  top:64px;
  transform:translateX(-50%);
  z-index:7;
  padding:5px 14px;
  border-radius:999px;
  background:rgba(12,10,28,.82);
  border:1px solid rgba(255,218,135,.48);
  color:var(--gold);
  font:800 11px/1.2 Arial,sans-serif;
  letter-spacing:.14em;
  text-transform:uppercase;
  pointer-events:none;
  box-shadow:0 8px 24px rgba(0,0,0,.45);
  transition:opacity .25s ease;
}

/* ---------- ACTION PROMPT ---------- */
#action{
  position:absolute;
  left:50%;
  transform:translateX(-50%);
  bottom:34px;
  z-index:7;
  max-width:min(440px,86vw);
  box-shadow:0 8px 28px rgba(255,172,62,.35),0 2px 10px rgba(0,0,0,.55);
  padding:10px 22px;
  border-radius:999px;
}
#keys{
  position:absolute;
  bottom:7px;
  left:0;
  right:0;
  z-index:6;
  text-align:center;
  pointer-events:none;
  color:#fff8ea;
  text-shadow:0 1px 4px #000,0 0 10px rgba(0,0,0,.9);
  font-weight:700;
  font-size:11.5px;
  letter-spacing:.03em;
}

/* ---------- MOBILE TOUCH CONTROLS ---------- */
#touch{
  position:absolute;
  inset:0;
  z-index:7;
  pointer-events:none;
}
#touch>*{
  pointer-events:auto;
  touch-action:none;
  position:absolute;
}
#pad{
  bottom:16px;
  left:14px;
  width:108px;
  height:108px;
  border:1.5px solid rgba(255,244,226,.52);
  background:radial-gradient(circle,rgba(25,20,52,.45),rgba(10,8,24,.72));
  backdrop-filter:blur(8px);
  border-radius:50%;
  box-shadow:0 6px 24px rgba(0,0,0,.5);
}
#thumb{
  position:absolute;
  top:32px;
  left:32px;
  width:42px;
  height:42px;
  background:radial-gradient(circle at 30% 30%,#fff9e6,#f0b965);
  box-shadow:0 3px 12px rgba(0,0,0,.55);
  border-radius:50%;
}
#touch button{
  width:56px;
  min-height:48px;
  font-size:11px;
  font-weight:800;
  padding:2px;
  border-radius:14px;
  background:rgba(16,13,34,.82);
  backdrop-filter:blur(8px);
  border:1px solid rgba(255,218,135,.32);
}
#flash{right:10px;bottom:76px;border-color:rgba(255,218,135,.55);color:var(--gold)}
#leap{right:72px;bottom:16px}
#rush{right:10px;bottom:16px;color:var(--cyan)}
#camTouch{right:72px;bottom:76px;font-size:10px;color:var(--pink)}
#crouchTouch{right:134px;bottom:16px;font-size:10px}
body.mobile #action{bottom:140px;padding:8px 16px;min-height:38px;font-size:13px}

/* ---------- OVERLAY PANELS ---------- */
#panel{
  position:absolute;
  inset:0;
  z-index:20;
  overflow:auto;
  display:flex;
  padding:clamp(12px,2.8vw,32px);
  background:radial-gradient(ellipse at 50% 35%,rgba(14,10,32,.62),rgba(5,3,16,.84));
  backdrop-filter:blur(7px);
  overscroll-behavior:contain;
}
#panel.home{
  background:linear-gradient(90deg,rgba(8,6,22,.82) 0%,rgba(12,8,28,.45) 38%,rgba(10,6,24,.06) 72%,rgba(8,6,20,.28) 100%);
  backdrop-filter:none;
  padding:0 5.5%;
  pointer-events:auto;
}
#panel.dialogue{
  background:linear-gradient(transparent 10%,rgba(10,8,28,.12) 38%,rgba(6,4,22,.92));
  backdrop-filter:none;
}
#panel.dialogue article{
  margin:auto auto 6px;
  width:min(680px,100%);
  background:rgba(14,12,30,.92);
  backdrop-filter:var(--blur);
  border-color:rgba(255,218,135,.34);
}
#panel.options article{
  width:min(760px,100%);
  max-height:92vh;
  display:flex;
  flex-direction:column;
  padding:clamp(16px,2.6vw,28px);
}
#panel.home article{
  background:none;
  box-shadow:none;
  border:0;
  margin:auto 0;
  padding:20px 0;
  width:min(500px,92%);
  backdrop-filter:none;
}
article{
  margin:auto;
  width:min(610px,100%);
  background:var(--panel);
  backdrop-filter:var(--blur);
  border:1px solid var(--border);
  border-radius:20px;
  padding:clamp(18px,3.4vw,34px);
  box-shadow:var(--shadow-lg),inset 0 1px 0 rgba(255,255,255,.08);
}
article p{
  margin:9px 0 14px;
  color:#ede6f4;
}
h1,h2,h3{
  margin:0;
  line-height:1.05;
  letter-spacing:-.04em;
}
h2{
  font-size:clamp(24px,3.6vw,36px);
  background:linear-gradient(120deg,#fff7e6 20%,#ffd788 100%);
  -webkit-background-clip:text;
  background-clip:text;
  color:transparent;
}
h3{
  font-size:17px;
  margin:14px 0 6px;
  color:var(--gold);
  letter-spacing:-.01em;
}
small,.eyebrow{
  display:block;
  color:var(--gold);
  font-size:10.5px;
  letter-spacing:.18em;
  text-transform:uppercase;
  font-weight:800;
  margin-bottom:8px;
}
.eyebrow{
  display:flex;
  align-items:center;
  gap:12px;
  color:#ffe3b3;
  letter-spacing:.32em;
}
.eyebrow:before{
  content:"";
  width:38px;
  height:2px;
  background:linear-gradient(90deg,var(--pink),var(--gold));
  box-shadow:0 0 10px var(--pink);
}
h1{
  font:italic 1000 clamp(54px,min(9.6vw,15vh),118px)/.85 "Arial Black",Arial,sans-serif;
  letter-spacing:-.075em;
  transform:skewX(-5deg);
  margin:16px 0 14px -4px;
  color:#fff8ea;
  text-shadow:
    -3px 4px 0 #d62258,
    -6px 8px 0 #48153b,
    3px -1px 0 rgba(79,240,248,.65),
    0 18px 46px rgba(0,0,0,.65);
}
h1 em{
  color:var(--pink);
  font-style:inherit;
  text-shadow:
    -3px 4px 0 #5b0d32,
    0 0 32px rgba(255,92,138,.55);
}
.home p{
  max-width:390px;
  font-size:clamp(14px,1.7vw,16.5px);
  text-shadow:0 2px 10px rgba(4,2,18,.95);
  font-weight:500;
  line-height:1.45;
  color:#f5ecfa;
}
.home .tagline-badges{
  display:flex;
  flex-wrap:wrap;
  gap:6px;
  margin:12px 0 4px;
}
.home .tagline-badges span{
  padding:4px 9px;
  border-radius:999px;
  font:800 10px/1.2 Arial,sans-serif;
  letter-spacing:.1em;
  text-transform:uppercase;
  color:var(--milk);
  background:rgba(16,12,34,.7);
  border:1px solid rgba(255,218,135,.32);
  backdrop-filter:blur(6px);
}
.home .tagline-badges span.hot{
  border-color:rgba(255,92,138,.55);
  color:#ffbfd1;
}
.home .tagline-badges span.cool{
  border-color:rgba(79,240,248,.5);
  color:#bdfaff;
}
.home .row{margin-top:12px}
.row{
  display:flex;
  align-items:center;
  gap:8px;
  flex-wrap:wrap;
  margin-top:16px;
}
.row.spread{justify-content:space-between}
.stack{display:grid;gap:8px}
blockquote{
  border-left:3px solid var(--pink);
  background:linear-gradient(90deg,rgba(255,92,138,.12),rgba(255,92,138,.02));
  margin:12px 0;
  padding:11px 15px;
  border-radius:0 11px 11px 0;
}
blockquote b{
  display:block;
  font-size:11px;
  letter-spacing:.14em;
  color:var(--pink);
  margin-bottom:4px;
}
.hint{
  color:var(--muted);
  font-size:12.5px;
  line-height:1.45;
}
#panel .reply{
  font-size:clamp(16px,2.2vw,21px);
  margin:8px 0 6px;
  line-height:1.42;
  color:#fff8ee;
}
#panel .portrait{
  float:left;
  border-radius:16px;
  width:68px;
  height:68px;
  margin:0 16px 8px 0;
  background:#2d2648;
  border:2px solid rgba(255,218,135,.4);
  box-shadow:0 8px 20px rgba(0,0,0,.45);
}
.dialogue .row{clear:both;justify-content:flex-end}

/* ---------- TABBED SETTINGS UI ---------- */
.tabs{
  display:flex;
  gap:5px;
  flex-wrap:wrap;
  margin:12px 0 10px;
  padding:4px;
  border-radius:13px;
  background:rgba(8,6,20,.65);
  border:1px solid rgba(255,255,255,.09);
}
.tabs button{
  flex:1 1 auto;
  min-height:34px;
  padding:6px 12px;
  border:1px solid transparent;
  background:transparent;
  color:var(--muted);
  font-size:12px;
  letter-spacing:.04em;
  border-radius:9px;
}
.tabs button[aria-selected="true"]{
  background:linear-gradient(135deg,rgba(255,218,135,.22),rgba(255,92,138,.18));
  border-color:rgba(255,218,135,.55);
  color:#fff8ea;
}
.opt-scroll{
  overflow-y:auto;
  max-height:56vh;
  padding-right:6px;
  margin-bottom:4px;
  scrollbar-width:thin;
  scrollbar-color:#ffda8755 transparent;
}
.preset-row{
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(88px,1fr));
  gap:6px;
  margin:8px 0 14px;
}
.preset-row button{
  min-height:38px;
  padding:6px 8px;
  font-size:11.5px;
  flex-direction:column;
  gap:2px;
}
.preset-row button small{
  font-size:9px;
  margin:0;
  letter-spacing:.08em;
  color:var(--muted);
  font-weight:700;
}
.preset-row button.active-opt small{
  color:var(--gold);
}
.opt-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px 16px;
  margin:8px 0;
}
.opt-card{
  background:rgba(255,255,255,.035);
  border:1px solid rgba(255,255,255,.08);
  border-radius:12px;
  padding:10px 12px;
  display:flex;
  flex-direction:column;
  gap:6px;
}
.opt-card.full{
  grid-column:1/-1;
}
.opt-head{
  display:flex;
  justify-content:space-between;
  align-items:center;
  font-size:12px;
  font-weight:700;
  color:#f5ede0;
}
.opt-head output,.opt-head span.val{
  color:var(--gold);
  font:800 12px ui-monospace,Consolas,monospace;
}
.opt-card select{
  width:100%;
  min-height:34px;
  padding:5px 10px;
  font-size:12.5px;
  border-radius:8px;
  background:#1b1734;
  border-color:rgba(255,255,255,.16);
}
.slider{
  display:grid;
  grid-template-columns:130px 1fr 48px;
  gap:10px;
  align-items:center;
  margin:8px 0;
  font-size:12.5px;
  font-weight:600;
}
.slider output{
  text-align:right;
  color:var(--gold);
  font:800 12px ui-monospace,Consolas,monospace;
}
input[type=range]{
  width:100%;
  height:5px;
  border-radius:4px;
  cursor:pointer;
}
.toggle-row{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  padding:8px 11px;
  border-radius:10px;
  background:rgba(255,255,255,.035);
  border:1px solid rgba(255,255,255,.075);
  font-size:12.5px;
  font-weight:600;
  cursor:pointer;
}
.toggle-row input[type=checkbox]{
  width:18px;
  height:18px;
  cursor:pointer;
}
.opt-section-title{
  font:800 10px/1.2 Arial,sans-serif;
  letter-spacing:.18em;
  text-transform:uppercase;
  color:var(--cyan);
  margin:14px 0 6px;
  padding-bottom:4px;
  border-bottom:1px solid rgba(79,240,248,.22);
}
.vram-bar{
  margin-top:8px;
  display:flex;
  align-items:center;
  gap:10px;
  font-size:11px;
  color:var(--muted);
}
.vram-bar .track{
  flex:1;
  height:7px;
  background:rgba(255,255,255,.09);
  border-radius:4px;
  overflow:hidden;
}
.vram-bar .fill{
  height:100%;
  border-radius:4px;
  background:linear-gradient(90deg,var(--green),var(--gold),var(--pink));
  transition:width .25s ease;
}

/* ---------- TUNING MINIGAME ---------- */
#track{
  height:40px;
  border-radius:10px;
  background:linear-gradient(90deg,#251d36,#3b2b4a,#251d36);
  border:1px solid rgba(255,255,255,.15);
  position:relative;
  margin:22px 0;
  overflow:visible;
}
#track span{
  position:absolute;
  left:35.5%;
  width:29%;
  height:100%;
  border-radius:6px;
  background:linear-gradient(90deg,#b86927,#ffda78,#b86927);
  box-shadow:0 0 22px rgba(255,204,95,.45);
}
#needle{
  position:absolute;
  top:-8px;
  bottom:-8px;
  width:6px;
  border-radius:4px;
  background:#fff;
  box-shadow:0 0 16px #fff,0 0 6px var(--cyan);
}

/* ---------- MAP & JOURNAL ---------- */
#atlas{
  display:block;
  width:min(100%,52vh);
  height:auto;
  margin:8px auto;
  border-radius:14px;
  border:1px solid var(--border);
  box-shadow:0 12px 32px rgba(0,0,0,.55);
}
#journal{
  max-height:38vh;
  overflow:auto;
  padding-right:6px;
}
#journal p{
  border-top:1px solid rgba(255,255,255,.11);
  padding-top:8px;
  font-size:13.5px;
}
.pause-stats{
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(108px,1fr));
  gap:8px;
  margin:12px 0;
}
.pause-stats div{
  padding:9px 10px;
  border-radius:11px;
  background:rgba(255,255,255,.04);
  border:1px solid rgba(255,255,255,.08);
  text-align:center;
}
.pause-stats b{
  display:block;
  font-size:18px;
  color:var(--gold);
}
.pause-stats span{
  font-size:10.5px;
  color:var(--muted);
  text-transform:uppercase;
  letter-spacing:.08em;
}
.kbd{
  display:inline-block;
  padding:2px 6px;
  border-radius:5px;
  background:rgba(255,255,255,.1);
  border:1px solid rgba(255,255,255,.22);
  font:800 10.5px ui-monospace,Consolas,monospace;
  color:var(--gold);
  margin:0 2px;
}

/* ---------- RESPONSIVE ---------- */
@media(max-width:680px){
  .opt-grid{grid-template-columns:1fr}
  .slider{grid-template-columns:96px 1fr 42px;gap:7px}
}
@media(max-width:570px){
  body{font-size:13.5px}
  .home h1{font-size:clamp(46px,15vw,76px)}
  #panel.home{background:linear-gradient(180deg,rgba(8,6,22,.55),rgba(10,7,26,.82))}
  .home .row{gap:6px}
  .home button{font-size:12.5px;padding:9px 12px}
  .home p{max-width:290px}
  #top button,#wide{width:32px;height:33px;min-height:33px}
  #top button.cam-btn{padding:0 7px;font-size:10px}
  #top{right:47px;gap:4px}
  #keys{font-size:10px;padding:0 8px}
  #ticker{top:122px;right:12px}
}
@media(max-height:450px){
  #panel{padding:8px}
  article{padding:14px 18px}
  h1{font-size:48px;margin:6px 0}
  .home p{font-size:12.5px;margin:4px 0}
  .home .eyebrow{font-size:9.5px;margin-bottom:4px}
  #panel.home article{padding:8px 0}
  .row{margin-top:9px}
  body.mobile #action{bottom:18px;max-width:48%}
  button{font-size:12px;min-height:34px;padding:7px 11px}
}

</style>
</head>
<body>
<canvas class="stage" id="world"></canvas>
<canvas class="stage" id="view" tabindex="0" aria-label="Ostatni błysk • trójwymiarowa ucieczka przed paparazzi"></canvas>
<div id="top" hidden>
  <button id="camSwitch" class="cam-btn" aria-label="Zmień kamerę (V)" title="Zmień widok FPP / TPP (V)">TPP <span>[V]</span></button>
  <button id="gfxQuick" aria-label="Ustawienia grafiki" title="Ustawienia grafiki i kamery"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg></button>
  <button id="map" aria-label="Mapa i dziennik" title="Mapa i dziennik (M)"><svg viewBox="0 0 24 24"><path d="M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17m6-14v17"/></svg></button>
  <button id="pause" aria-label="Pauza" title="Pauza (Esc)"><svg viewBox="0 0 24 24"><path stroke-width="3.6" d="M8 5v14m8-14v14"/></svg></button>
</div>
<div id="perf" hidden></div>
<div id="ticker" hidden><b>VOX LIVE</b><span id="tickerText"></span></div>
<div id="camBadge" hidden></div>
<div id="keys" hidden></div>
<div id="touch" hidden>
  <div id="pad"><div id="thumb"></div></div>
  <button id="crouchTouch">Skra.</button>
  <button id="camTouch">Widok</button>
  <button id="flash">Błysk</button>
  <button id="leap">Skok</button>
  <button id="rush">Bieg</button>
</div>
<button class="go" id="action" hidden></button>
<div id="panel" hidden></div>
<button id="wide" title="Powiększ grę" aria-label="Powiększ grę"><svg viewBox="0 0 24 24"><path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/></svg></button>
<script>
(()=>{
"use strict";
// --- MODULE: 03_data_world.js ---
// ============================================================================
// 03_data_world.js — Rdzeń matematyczny, dzielnice, spójna fabuła thrillera, dowody
// ============================================================================

const PI = Math.PI;
const TAU = 2 * PI;
const DEG = PI / 180;
const { sin, cos, tan, abs, min, max, floor, ceil, round, sqrt, hypot, atan2, exp, pow, log, random } = Math;

const clamp = (v, a, b) => max(a, min(b, v));
const smooth = (a, b, t) => a + (b - a) * t;
const lerp = smooth;
const damp = (a, b, lambda, dt) => smooth(a, b, 1 - exp(-lambda * dt));
const rad = a => atan2(sin(a), cos(a));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};
const point = (x, z, y = 0) => ({ x, z, y });
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const dist3 = (a, b) => hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
const offset = (p, x, z, y = 0) => point(p.x + x, p.z + z, (p.y || 0) + y);

function randomSeries(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function hash2(x, z) {
  const s = sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - floor(s);
}
function v3(x, y, z) { return [x, y, z]; }
function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vcross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vnorm(a) {
  const l = hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

const CREAM = "#fff2d4";
const GOLD = "#ffcf66";
const PINK = "#ff4e82";
const BLUE = "#48ecfa";
const MINT = "#55efa8";
const AMBER = "#ff9d42";
const VIOLET = "#b06cff";
const RED = "#ff354d";
const INK = "#111022";
const SLATE = "#23253d";

const districts = ["Złote Wybrzeże", "Wzgórza Miramar", "Śródmieście", "Neonowa Aleja", "Dzielnica Mediów"];
const districtAtmosphere = [
  { sunTint: [1.0, 0.78, 0.56], neonBoost: 0.9, hazeBias: [255, 178, 138] },
  { sunTint: [1.0, 0.80, 0.62], neonBoost: 0.75, hazeBias: [222, 168, 152] },
  { sunTint: [0.96, 0.72, 0.60], neonBoost: 1.15, hazeBias: [195, 140, 170] },
  { sunTint: [0.88, 0.58, 0.76], neonBoost: 1.65, hazeBias: [172, 102, 168] },
  { sunTint: [0.78, 0.66, 0.90], neonBoost: 1.45, hazeBias: [130, 118, 185] }
];
const palette = ["#ff8d5c", "#5be6b8", "#ffca5c", "#ff528e", "#55ccff"];
const paletteAlt = ["#ffd27d", "#8ef7d6", "#ff8fa3", "#4ff0f8", "#b38aff"];
const facadePalette = [
  "#f0d4c2", "#f5d8b8", "#d2e2e8", "#e8cdd8", "#d2dae8", "#e8d2db", "#f0d2bc",
  "#e6dcd2", "#cddde3", "#e6ccc2", "#dfd4e6", "#eddcc8"
];
const trimPalette = ["#fff4e4", "#ffe4c8", "#e0f2ff", "#ffe6ef", "#e4ecff", "#fff0de"];

const names = [
  "Latarnia", "Przystań 7", "Hotel Aurora", "Klub Żeglarski", "Lody Palma", "Ocean FM", "Molo",
  "Villa Sol", "Poczta", "Foto Iris", "Warsztat Reno", "Targ Rybny", "Archiwum", "Kino Fala",
  "Willa Vela", "Galeria", "Kawiarnia Rosa", "Dworzec", "Apteka", "Klub Éden", "Winyle",
  "Ogród Róż", "Willa Rity", "Pasaż Lux", "Grand Hotel", "Skyline", "Teatr Luna", "Drukarnia",
  "Taras Mirage", "Muzeum", "Sąd", "Studio B", "Radio Prąd", "Montażownia", "Wieża Vox",
  "Obserwatorium", "Restauracja Oliwa", "Lotnisko", "Pałac Gali", "Dach 39", "Plan zdjęciowy", "Serwerownia"
];
const siteStyles = [
  "lighthouse", "marina", "artdeco", "yachtclub", "beachbar", "radio", "pier",
  "villa", "civic", "gallery", "garage", "market", "archive", "cinema",
  "villa", "museum", "cafe", "station", "pharmacy", "club", "vinyl",
  "garden", "villa", "arcade", "artdeco", "skyscraper", "theatre", "press",
  "terrace", "dome", "courthouse", "studio", "radio", "studio", "voxtower",
  "observatory", "restaurant", "airport", "palace", "skyscraper", "studio", "server"
];

const sites = names.map((name, i) => {
  const col = i % 7, row = floor(i / 7);
  const zone = row === 0 ? 0 : col < 2 ? 1 : col > 3 && row >= 4 ? 4 : col > 3 ? 3 : 2;
  const h = [11, 9, 25, 17, 29][zone] + (i * 17 % 6) * 2.4 + (i === 25 || i === 34 || i === 39 ? 14 : 0) + (i === 38 ? 8 : 0);
  const s = {
    i, name, zone, style: siteStyles[i], h,
    ...point((col - 3) * 80, row * 80 - 200),
    accent: palette[zone], accentAlt: paletteAlt[zone],
    facade: facadePalette[(i * 3 + zone) % facadePalette.length],
    trim: trimPalette[(i + zone) % trimPalette.length],
    hasHelipad: [24, 25, 31, 34, 37, 38, 39, 41].includes(i),
    hasPool: [2, 7, 14, 22, 24, 28].includes(i),
    hasFountain: [21, 29, 30, 38].includes(i),
    hasBillboard: [5, 13, 19, 24, 25, 26, 31, 32, 34, 38, 41].includes(i)
  };
  s.front = offset(s, 0, -14.5);
  s.back = offset(s, 0, 14.5);
  s.park = offset(s, -9, -28);
  s.kiosk = offset(s, 18, -20);
  s.seat = offset(s, -17, -20);
  s.stop = offset(s, 23, -31);
  return s;
});

// ============================================================================
// Obsada
// ============================================================================
const cast = {
  Ida: ["Ida", "menedżerka Maksa", "f"],
  Leon: ["Leon", "recepcjonista Hotelu Aurora", "m"],
  Saba: ["Saba", "ratowniczka przy molo", "f"],
  Jan: ["Jan", "szyper z Przystani 7", "m"],
  Lila: ["Lila", "operatorka Kamery B", "f"],
  Rita: ["Rita", "reżyserka filmu", "f"],
  Bruno: ["Bruno", "mechanik i kierowca", "m"],
  Sara: ["Sara", "kuratorka muzeum", "f"],
  Iwo: ["Iwo", "kurier VOX", "m"],
  Ada: ["Ada", "DJ-ka Klubu Éden", "f"],
  Noel: ["Noel", "szef ochrony VIP", "m"],
  Olga: ["Olga", "dźwiękowczyni w radiu", "f"],
  Nina: ["Nina", "kaskaderka i partnerka Maksa", "f"],
  Eryk: ["Eryk", "montażysta", "m"],
  Wiktor: ["Wiktor Kord", "szef imperium VOX", "m"],
  Maks: ["Maks", "główny aktor • Ty", "m"],
  Eliza: ["Eliza", "prowadząca Galę", "f"]
};

// Tablica Dowodów — pokazuje graczowi, JAK łączy się cała zagadka!
const CASE_EVIDENCE = [
  { ch: 0, title: "Włamanie o 00:14", desc: "Ktoś w garniturze wszedł w nocy do pokoju Maksa i wykradł kartę z nagraniem próby." },
  { ch: 1, title: "Kurier Iwo i skrytka 14", desc: "Zalany telefon kuriera ujawnił imię Iwa oraz notatkę od reżyserki Rity o drugiej kamerze." },
  { ch: 2, title: "Furgonetka VOX 83 i replika", desc: "Monitoring potwierdza: Wiktor Kord był pod willą Rity i kupił szklaną kopię diamentu." },
  { ch: 3, title: "Karta z Kamery A", desc: "Nagranie z kina pokazuje, jak Maks oddaje prawdziwy diament Ninie — ale film się urywa." },
  { ch: 4, title: "Przepustka do Studia B", desc: "Dzięki Adzie i Radiu Prąd zdobywasz kurtkę technika i bezpieczne przejście dachami." },
  { ch: 5, title: "Kamera B + ścieżka dźwiękowa", desc: "Słychać samego Korda: „Nina wyszła. Podmień kamień”. Prawdziwa „Łza Oceanu” jest u Niny." },
  { ch: 6, title: "Kopia w muzeum i sabotaż VOX", desc: "Dowody trafiają do policji. Fałszywy materiał „Vox • skrót” zostaje skasowany z serwera." },
  { ch: 7, title: "Finał na czerwonym dywanie", desc: "Całe miasto ogląda prawdę na żywo podczas otwarcia gali. Wiktor Kord zostaje zatrzymany." }
];

const talk = (id, who, line, reply, answer, out = false) => ({ id, who, line, reply, answer, kind: "talk", room: !out, title: "Porozmawiaj • " + cast[who][0] });
const find = (id, title, detail, room = false) => ({ id, title, detail, room, kind: "find" });
const solve = (id, title, question, options, right, detail, room = true) => ({ id, title, question, options, right, detail, room, kind: "solve" });
const tune = (id, title, detail, room = true) => ({ id, title, detail, room, kind: "tune" });
const road = (x, z, title, kind = "pass") => ({ pos: point(x, z), title, kind });
const roof = (id, title, detail) => ({ id, title, detail, kind: "roof", roof: true });
const ride = (id, title) => ({ id, title, kind: "ride" });

// Spójna, sensowna, filmowa kampania (8 rozdziałów!)
const chapters = [
  {
    name: "Kadr z hotelu", hour: 17.25, heat: 1, weather: "sunset",
    intro: "Dziś o 23:00 premiera „Ostatniego błysku”. Podczas wczorajszej próby zniknął diament „Łza Oceanu”. Portal VOX Wiktora Korda opublikował przycięte zdjęcie, na którym rzekomo go kradnę. Muszę odzyskać pełne nagranie, zanim zostanę aresztowany na oczach całego miasta.",
    call: "Maks, sprawdź najpierw recepcję w Hotelu Aurora. Z twojego pokoju zniknęła karta pamięci z próby. Ktoś musiał w nocy wjechać na twoje piętro — dowiedz się kto.",
    steps: [
      talk(2, "Leon", "Sprawdziłem rejestr windy. O 00:14 na pana piętro wjechał tylko jeden człowiek — niby serwisant klimatyzacji. Bardzo mu się spieszyło.", "Zostawił po sobie jakiś ślad?", "Na zewnątrz przy pralni upuścił czerwony kwit z numerem nabrzeża. Sprawdź go, zanim zdmuchnie go wiatr."),
      find(2, "Podnieś czerwony kwit", "Na kwicie jest godzina 00:14 i pieczątka: kotwica z siódemką. To Przystań 7 przy latarni — tam trzymają łodzie ekipy VOX."),
      solve(1, "Sprawdź księgę Przystani 7", "Który znak widniał na kwicie z hotelu?", ["Kotwica z siódemką", "Czarna róża", "Dwa klucze"], 0, "Znak pasuje! Nabrzeże numer 7 wynajmuje szyper Jan — stoi przy Latarni."),
      talk(0, "Jan", "Ten facet w garniturze? Nie wyglądał na hydraulika. Wyskoczył z motorówki VOX i popędził w stronę deptaka.", "Wiesz, dokąd biegł?", "Gdy się potknął, przy budce z lodami wypadł mu twardy futerał na aparat. Nie wrócił po niego.", true),
      find(4, "Przeszukaj futerał przy budce", "W podszewce jest identyfikator VOX i częstotliwość radiowa używana przez ich kurierów. Trzeba jej posłuchać w Ocean FM."),
      tune(5, "Podsłuchaj pasmo VOX w Ocean FM", "Słychać głos Wiktora Korda: „Zdjęcie Maksa idzie na okładkę. Kartę z próby przekaż przy molo naszemu człowiekowi”."),
      talk(3, "Saba", "Tak, widziałam gościa z logo VOX przy molo! Wyciągał kartę, ale wypłoszyła go policja. Jego telefon wpadł do wody.", "Masz ten telefon?", "Zaczepił się przy boi ratunkowej na brzegu. Przynieś go, może karta nie jest jedynym śladem.", true),
      find(6, "Odzyskaj telefon z molo", "Wyświetlacz błyska pod wpływem słonej wody. W środku są wiadomości kuriera — muszę je natychmiast odczytać u Lili w Foto Iris.")
    ]
  },
  {
    name: "Sól w obiektywie", hour: 18.0, heat: 1, weather: "golden",
    intro: "Mam telefon kuriera VOX, który wyniósł moje nagranie z hotelu. Jest zalany, więc muszę go podłączyć do czytnika u Lili — kiedyś pracowała dla Korda i wie, jak odzyskać takie dane.",
    call: "Jedź do Foto Iris. Lila zna szyfrowanie VOX. Tylko ona wyciągnie z tego telefonu nazwisko człowieka, który ma twoją kartę.",
    steps: [
      talk(9, "Lila", "Ten model nie ruszy na zwykłym USB po kąpieli w oceanie. Muszę podać zasilanie przez stare złącze serwisowe.", "Gdzie dostanę taki przewód?", "Na Targu Rybnym mają identyczne kable do portowych wag elektronicznych. Przynieś mi jeden."),
      find(11, "Kup przewód serwisowy na targu", "Sprzedawca dał ci dokładnie tę wtyczkę i suchy woreczek na telefon. Wracaj szybko do Foto Iris."),
      tune(9, "Zczytaj pamięć telefonu", "Ekran ożywa! Ostatni SMS wysłał kurier Iwo: „Mam nagranie. Reszta klucza czeka w skrytce nr 14 na poczcie. Auto: czerwone coupe”."),
      talk(10, "Bruno", "Czerwone coupe? Pamiętam dobrze! Wczoraj wymieniałem mu pękniętą szybę — mam go na kamerze z warsztatu.", "Znasz kierowcę?", "To Iwo, rozwozi fotki dla tabloidów. Zaraz po warsztacie pojechał prosto na pocztę.", true),
      find(8, "Znajdź skrytki na poczcie", "Jedna ze skrytek ma świeże zadrapanie czerwonym lakierem — dokładnie z auta Iwa!", true),
      solve(8, "Otwórz skrytkę kurierską", "Który numer był w SMS-ie z telefonu?", ["7", "14", "40"], 1, "W środku leży paragon z Kawiarni Rosa i odręczna notatka Rity: „Maks, na planie były DWIE kamery! Chodź do mnie”."),
      talk(16, "Rita", "Nie wierz Kordowi. Sama reżyserowałam tę scenę — widziałam, jak oddajesz diament Ninie. Ktoś po prostu wyciął drugą połowę filmu.", "Mamy całe nagranie z drugiej kamery?", "Kamera B stała wprost na sejf! Dokumenty mam w willi, ale zgubiłam klucz pod Kinowym Neonem Fali."),
      find(13, "Odszukaj klucz Rity przy kinie", "Jest! Brelok w kształcie klapsa filmowego. Czas jechać na Wzgórza Miramar do willi Rity.")
    ]
  },
  {
    name: "Dom z widokiem", hour: 18.75, heat: 2, weather: "dusk",
    intro: "Rita potwierdziła moją wersję — na planie była druga kamera. Ale ludzie Korda już zorientowali się, że węszę przy skrytkach. W mieście pojawiają się pierwsi paparazzi.",
    call: "Uważaj na aparaty! Gdy namierzają cię reporterzy, użyj błysku EMP (Q), wtop się w tłum (C) albo schowaj w środku budynku.",
    steps: [
      find(22, "Zabierz plan zdjęć z willi Rity", "Wszystko czarno na białym: Kamera A filmowała mnie. Kamera B patrzyła prosto na sejf. Operatorką była Lila!", true),
      roof(22, "Sprawdź monitoring na dachu willi", "Na nagraniu z dachu widać ciemną furgonetkę VOX. Podjechała tu tuż przed nami — rejestracja kończy się na 83."),
      find(21, "Sprawdź rejestr w Ogrodzie Róż", "W skrzynce ochrony osiedla leży kopia listy pojazdów wpuszczanych na wzgórza."),
      solve(14, "Ustal właściciela furgonetki", "Który numer stał pod willą Rity?", ["Vox 38", "Taxi 18", "Vox 83"], 2, "VOX 83 należy bezpośrednio do Wiktora Korda! Był też dzisiaj pod Galerią."),
      talk(15, "Sara", "Kord wynajął salę na próbę aukcji i… zamówił u jubilera idealnie szklany odlew diamentu. Mówił, że to tylko do ustawienia świateł.", "Został po tym jakiś papier?", "Rachunek podpisał własnym nazwiskiem! Złożyłam go w Archiwum."),
      find(12, "Zabezpiecz rachunek za replikę", "Mam podpis Korda na fakturze za szklaną kopię „Łzy Oceanu” dzień przed kradzieżą! To koronny dowód motywu.", true),
      tune(7, "Zlokalizuj nadajnik auta Iwa", "Sygnał VOX właśnie się uaktywnił! Iwo jedzie przez miasto w stronę drukarni — ma przy sobie oryginalną kartę z Kamery A."),
      talk(10, "Bruno", "Łap kluczyki do mojego GT. Iwo ucieka w stronę wschodniego bulwaru — trzymaj się złotych bramek na trasie i nie pozwól mu uciec!", "A co z paparazzi?", "Wciśnij Shift na prostych — odpalisz nitro i zostawisz ich w chmurze dymu!", true)
    ]
  },
  {
    name: "Czerwone światła", hour: 19.4, heat: 3, weather: "rain",
    intro: "Zaczyna padać, a Iwo pędzi przez miasto z moją kartą pamięci. Muszę go dogonić samochodem Bruna i wyprzedzić ludzi Korda.",
    call: "Wsiądź do auta (E). W/S gaz i hamulec, A/D skręt, Shift = NITRO, Spacja = DRIFT. Przełącz widok na kokpit FPP klawiszem V, jeśli chcesz poczuć prędkość!",
    steps: [
      ride(10, "Wsiądź do GT Bruna"),
      road(40, -160, "Ruszaj na wschód — pierwsza bramka"),
      road(120, -160, "Trzymaj się mokrego wybrzeża"),
      road(120, -80, "Skręć w stronę dzielnicy klubowej"),
      road(200, -80, "Goni cię VOX — odpal nitro na prostej!"),
      road(200, 0, "Przetnij Neonową Aleję"),
      road(280, 0, "Omiń teatr i skręć w prawo"),
      road(280, 80, "Zablokuj Iwa za drukarnią!"),
      talk(27, "Iwo", "Nie nagrywaj mnie! Kord nie chciał mi zapłacić — miałem oddać mu kartę i zniknąć. Nie wiedziałem, że cię wrobią w kradzież!", "Gdzie jest oryginalna karta?", "Schowałem ją w projektorze w Kinie Fala. Oryginał jest czysty, ale Kord i tak trzyma zmontowaną kopię na serwerze.", true),
      tune(13, "Odtwórz kartę w Kinie Fala", "Na ekranie widać, jak oddaję diament Ninie… po czym obraz się urywa. To oczyszcza mnie, ale rzuca podejrzenie na Ninę! Muszę zdobyć Kamerę B ze Studia B.")
    ]
  },
  {
    name: "Lista gości", hour: 20.3, heat: 3, weather: "neon",
    intro: "Kamera A dowodzi mojej niewinności, ale bez Kamery B ludzie oskarżą Ninę. Nie wydam jej. Drugie nagranie leży w Studiu B — tylko jak wejść tam obok obstawy Korda?",
    call: "Studio B korzysta z obsługi technicznej Klubu Éden. Pogadaj z Noelem przy wejściu — załatwi ci przepustkę i kurtkę technika.",
    steps: [
      talk(19, "Noel", "Kord obstawił główną bramę Studia B. Wpuszczają tylko ekipę z naszym identyfikatorem. Pomóż naszej DJ-ce, to dostaniesz wejściówkę.", "Czego potrzebuje Ada?", "Zepsuła jej się kopia płyty otwarcia — przynieś zielony winyl „Fala powrotna” ze sklepu Winyle.", true),
      find(20, "Odbierz zielony winyl", "Na okładce widnieje zachód słońca nad zatoką: „Fala powrotna”. Wracaj do Klubu Éden.", true),
      talk(19, "Ada", "Ratujesz mi set! Została tylko drobnostka — mój mikser się rozjechał przed wejściem na żywo. Złapiesz równy rytm?", "Jasne, znam ten sprzęt.", "Zatrzymaj wskazówkę trzy razy w złotym polu, a dam ci hasło do naszych ludzi w Radiu Prąd."),
      tune(19, "Zsynchronizuj mikser w Édenie", "Bas wraca na cały parkiet! Ada mówi: „Człowiek z radia zostawił ci kopertę w teatrze Luna”."),
      find(26, "Odbierz kopertę w Teatrze Luna", "W kopercie leży krótka instrukcja: „Jeśli wysłała cię Ada, podaj w Radiu Prąd tytuł zielonej płyty”.", true),
      solve(32, "Podaj hasło w Radiu Prąd", "Jak nazywała się płyta Ady?", ["Fala powrotna", "Niebieska fala", "Noc nad zatoką"], 0, "Ochroniarz wręcza ci przepustkę i kurtkę technika! W tłumie trudniej cię teraz rozpoznać."),
      talk(30, "Olga", "Ulica przed Studiem B jest już zamknięta przez furgonetki VOX. Jedyna czysta droga prowadzi po dachach.", "Gdzie zacząć?", "Wjedź windą na dach wieżowca Skyline. Stamtąd działa stara kolejka techniczna.", true),
      roof(25, "Uruchom kolejkę na dachu Skyline", "Gondola serwisowa wciąż wisi na sprawnej linie. Czas przelecieć ponad głowami reporterów.")
    ]
  },
  {
    name: "Ponad miastem", hour: 21.1, heat: 4, weather: "night",
    intro: "Drony VOX przeczesują dachy między wieżowcami. Używam zagłuszacza — razem z moim błyskiem (Q) potrafi uciszyć elektronikę na pięć sekund.",
    call: "Przeleć gondolą nad aleją do Grand Hotelu, a potem prosto do Studia B. W środku czeka Lila z obrazem z Kamery B.",
    steps: [
      { ...roof(25, "Przeleć gondolą do Grand Hotelu", ""), kind: "cable", to: 24 },
      roof(24, "Weź zapasową baterię EMP", "Nowe ogniwo skraca czas ładowania błysku z 11 do 7.5 sekundy!"),
      { ...roof(24, "Przeleć gondolą na północ", ""), kind: "cable", to: 31 },
      roof(31, "Odłącz zagłuszacz na dachu Studia B", "Nadajnik VOX wyłączony. Możesz zjechać windą do montażowni Studia B."),
      talk(31, "Lila", "Przepraszam, Maks. Sprzedałam Kordowi tamto pierwsze zdjęcie — obiecał, że to tylko zapowiedź premiery.", "Gdzie jest surowy plik z Kamery B?", "Mam cały obraz! Ale bez ścieżki dźwiękowej to tylko niemy film — Olga ukryła audio w Radiu Prąd."),
      tune(32, "Oczyść ścieżkę dźwiękową Olgi", "W głośnikach rozlega się wyraźny głos Korda: „Nina już wyszła. Szybko, podmień diament na szklaną kopię”."),
      talk(33, "Eryk", "Gdy Kord wszedł do reżyserki, od razu zgrałem jego wejście. Ale nie wiem, gdzie ukrył prawdziwą „Łzę Oceanu”!", "A ktoś wie?", "Nina znalazła skrytkę na planie zdjęciowym i właśnie idzie ją zabezpieczyć! Sprawdź to natychmiast."),
      talk(40, "Nina", "Mam prawdziwy diament i nienaruszoną plombę! Przeniosę go prosto do sejfu Gali. Ty zajmij się Kordem.", "Nie chcę, żeby znowu zwalił winę na ciebie.", "Zmontuj oba nagrania z dźwiękiem. Wtedy nikt nie zakwestionuje, kto stał przy sejfie.", true),
      tune(33, "Połącz Kamerę A, B i audio", "Dowód kompletny! Na ekranie widać wszystko — jak oddaję kamień Ninie i jak Kord podmienia go na szkło. Ale VOX nadal planuje emisję skrótu.")
    ]
  },
  {
    name: "Wydanie specjalne", hour: 22.05, heat: 5, weather: "storm",
    intro: "Nadchodzi burza i godzina otwarcia gali. Wiktor Kord chce puścić swój kłamliwy montaż równo o 22:30. Najpierw oddam oryginał policji i kuratorce w Muzeum — potem skasuję jego kopię w Wieży VOX.",
    call: "Masz maksymalny poziom poszukiwań! Drony, furgonetki i helikopter VOX są już w powietrzu. Działaj szybko.",
    steps: [
      talk(29, "Sara", "Kopia dowodowa jest bezpieczna — właśnie wysyłam ją na żywo do wydziału policji. Kord już nie ucieknie.", "Kto puści nagranie na gali?", "Tylko prowadząca Eliza w Pałacu Gali. Spotkasz ją pod lotniskiem, zanim ruszy transmisja."),
      find(29, "Zdeponuj pełne nagranie w Muzeum", "Protokół podpisany! Nawet jeśli mnie zatrzymają, prawda wyjdzie na jaw.", true),
      talk(37, "Eliza", "Wierzę ci, Maks. Puszczę obie kamery zamiast reklam. Ale jeśli VOX zdąży wyemitować swój skrót, zapanuje chaos.", "Jak zatrzymać ich serwer?", "Wejdź zapasowym przejściem przez drukarnię — zdobędziesz identyfikator techniczny do wieży.", true),
      find(27, "Odbierz identyfikator techniczny", "Na odwrocie napisano: „Automat emisyjny — Linia 3”. Ruszaj do Wieży VOX.", true),
      solve(34, "Odłącz emisję automatyczną", "Którą linię wskazywał identyfikator?", ["Linię 1", "Linię 2", "Linię 3"], 2, "Automat gaśnie! Teraz wyłącz jeszcze zapasową antenę na dachu i wejdź do serwerowni."),
      roof(34, "Wyłącz antenę zapasową VOX", "Sygnał zanika. Twój telefon dzwoni — to sam Wiktor Kord. Czeka na ciebie w sąsiednim budynku serwerowni."),
      talk(41, "Wiktor", "Spóźniłeś się, Maks. Ludzie pamiętają tylko pierwszą stronę. Sprostowania nikt nie czyta.", "A oglądają prawdę na żywo?", "Przekonajmy się. Moi ludzie właśnie zamknęli wszystkie drogi do Pałacu Gali."),
      tune(41, "Zhakuj kolejkę serwerową VOX", "Na liście widnieją trzy pliki emisyjne. Fałszywy montaż Korda nazywa się dokładnie: „Vox • skrót”."),
      solve(41, "Usuń fałszywy montaż", "Który plik chcesz bezpowrotnie skasować?", ["Archiwum miasta", "Vox • skrót", "Kronika gali"], 1, "FAŁSZYWKA SKASOWANA! Teraz pędź na czerwony dywan, zanim Eliza wyjdzie na scenę!")
    ]
  },
  {
    name: "Czerwony dywan", hour: 22.85, heat: 5, weather: "finale",
    intro: "Nina jest już w Pałacu Gali z prawdziwym diamentem. Fałszywy materiał VOX nie istnieje. Ostatnie minuty do premiery — Kord rzucił na ulicę wszystko, co ma!",
    call: "Most przy gali jest zablokowany! Jedź objazdem przez port i promenadę nad zatoką. Gdy wsiądziesz do auta, rusza zegar. Pędź!",
    steps: [
      ride(41, "Wsiądź do auta pod serwerownią"),
      road(280, 160, "Wyjedź na wschodnią obwodnicę"),
      road(280, 0, "Zjedź na południe obok teatru"),
      road(280, -160, "Miń wschodnią blokadę VOX"),
      road(120, -160, "Skręć w stronę portu"),
      road(40, -240, "Wjedź na bulwar nad oceanem"),
      road(-120, -240, "Nitro przez całą promenadę!"),
      road(-280, -240, "Odbij na zachód przy latarni"),
      road(-280, -80, "Wspinaj się przez Wzgórza Miramar"),
      road(-280, 80, "Zgub ostatni patrol i helikopter"),
      road(-120, 80, "Skręć przy Muzeum"),
      road(-120, 160, "Ostatni zakręt przy Sądzie"),
      road(-40, 160, "Zaparkuj przed Pałacem Gali!"),
      talk(38, "Eliza", "Wchodzimy na żywo za dziesięć sekund! Mam diament od Niny. Masz pełny materiał z obu kamer?", "Tak. Puść obie kamery z dźwiękiem — bez cięć.", "Światła na ekran! Panie i panowie, dziś po raz pierwszy zobaczycie prawdę o „Ostatnim błysku”.", true)
    ]
  }
];

const finale = [
  ["Eliza", "Oto pierwsze ujęcie — Maks oddaje diament Ninie. A teraz Kamera B, nagrana dokładnie cztery sekundy później."],
  ["Nina", "Widać, jak zamykam sejf i wychodzę. Spójrzcie na odbicie w szkle: to Wiktor Kord wkłada do środka szklaną replikę."],
  ["Ida", "Policja ma już rachunek za odlew i zeznania kuriera. Kord został zatrzymany przy wyjściu VIP. Aukcja rusza!"],
  ["Maks", "Całą noc uciekałem przed obiektywami. Teraz staję na czerwonym dywanie obok Niny. Tym razem w pełnym kadrze."]
];

const postcards = [
  "Na odwrocie mapy ktoś zaznaczył skałę, która znika w czasie przypływu.",
  "Zdjęcie regat. Jan trzyma puchar, a na szyi ma trzy koła ratunkowe.",
  "Goście z pokoju 404 dziękują recepcji za odnalezienie zaginionego pokoju.",
  "Pierwszą łódź klubu zbudowano z dekoracji po filmie o piratach.",
  "Lody o smaku kwasu chlebowego. Sprzedano dwie porcje. Obie zamówił właściciel.",
  "Prezenterzy puszczają szum fal, kiedy w studiu ktoś parzy kawę.",
  "Kartka pachnie solą. Na zdjęciu mewa kradnie gofra w chwili zaręczyn.",
  "W tym domu kręcono wszystkie sceny zimowe. Śnieg zrobiono z papieru.",
  "Najstarszy list do gwiazdy wrócił po czterdziestu latach. Adresat odpisał.",
  "Pierwszy aparat Lili miał pękniętą soczewkę. Każda latarnia wygląda na zdjęciach jak gwiazda.",
  "Bruno przechowuje wszystkie złamane kluczyki. Zimą ozdabia nimi choinkę.",
  "Zdjęcie zwycięzcy konkursu na najładniejszą makrelę. Nikt nie pamięta imienia rybaka.",
  "Między kartkami leży bilet na pierwszy pokaz kina Fala. Jeszcze bez numeru miejsca.",
  "Podczas nocnych seansów widownia sama dogrywa odgłosy burzy.",
  "Projekt willi miał kształt żagla, ale sąsiedzi skarżyli się na cień.",
  "Sara zostawiła puste miejsce na ścianie. To podobno portret fotografa.",
  "Stolik pod zegarem jest o pięć minut do przodu. Tak sobie życzyli kelnerzy.",
  "Nocny autobus zatrzymuje się tu nawet w święta. Kierowca przywozi gazety.",
  "Najczęstsze zamówienie aktorów to plaster na otarcia od nowych butów.",
  "Ada zagrała pierwszy koncert dla trzech osób. Dwie wróciły następnego dnia.",
  "Okładkę pierwszej płyty Ady wydrukowano odwrotnie. Dziś to biały kruk.",
  "Każdą odmianę róż nazwano tu imieniem jednej z kaskaderek.",
  "Rita trzyma w szafie klaps z każdej ukończonej produkcji. Brakuje tylko jednego.",
  "W pasażu kręcono pościg. Najdroższym rekwizytem był tort przypadkowego klienta.",
  "Portier zna imiona wszystkich gości i ani jednego numeru telefonu.",
  "Gondola pierwotnie woziła na dach ciężkie szpule filmowe.",
  "Duch teatru jest na liście płac. Podpisuje się po każdej premierze.",
  "Litery z pierwszej maszyny drukarskiej ułożono w zdanie „Sprawdź źródło”.",
  "Na zdjęciu widać dwie zatoki. Druga jest odbiciem w szklanej balustradzie.",
  "W tej gablocie był kiedyś pierwszy reflektor filmowy w mieście.",
  "Schody przed sądem pojawiły się w dziewięciu filmach. Nigdy jako schody przed sądem.",
  "Na marginesie planu sceny ołówkiem zapisano „Sprawdzić drugą kamerę”.",
  "Radio od lat transmituje dźwięk deszczu. Podobno pierwszy raz naprawdę padało.",
  "Eryk sklejał tu kiedyś zwiastuny nożyczkami i taśmą.",
  "Pierwsze logo Vox było odciskiem szklanki z sokiem na białej kartce.",
  "Z dachu widać figurę łabędzia. Astronom twierdzi, że to układ świateł portu.",
  "Sekretny składnik lemoniady to lód z herbaty miętowej.",
  "Ktoś odręcznie dopisał na tablicy odlotów bezpośredni lot do Katowic.",
  "Próbkę czerwonego dywanu noszono przez tydzień w butach, żeby wybrać miękki materiał.",
  "Na parapecie wyryto cyfry liczby pi. Ktoś dotarł do trzytysięcznej.",
  "Nina ćwiczyła tu pierwszy skok. Zaczynała od wysokości krawężnika.",
  "Za szafą serwerową pracownicy odkryli gniazdo. Koty znalazły najcieplejsze miejsce w mieście."
];

const professions = [
  ["student informatyki", "Notatki mokre, kawa zimna. Rekurencję zrozumiem jutro.", "Jeśli otworzą uczelnię nad morzem, przenoszę się od razu."],
  ["kurierka", "W tej uliczce są dwa numery siedem.", "Mam paczkę do hotelu, potem idę na premierę."],
  ["muzyk uliczny", "Stroję gitarę do szumu fal.", "Na bis zawsze gram coś nowego."],
  ["lekarka", "Wracam po dyżurze. Daj mi minutę spokoju.", "W automacie jest zimna woda."],
  ["kwiaciarz", "Wożę tysiąc białych róż do Pałacu Gali.", "Nina zawsze zostawia jedną na planie."],
  ["turystka", "Fotografuję tylko stare neony.", "O, to ty z filmu! Spokojnie, nie robię zdjęcia."],
  ["biegacz", "Udaję, że goni mnie pies.", "Jeszcze jedno kółko i do domu."],
  ["kelnerka", "Wszyscy chcą stolik z widokiem na zachód.", "Po zmianie wracam do moich dwóch kotów."],
  ["taksówkarz", "Kiedyś woziłem gwiazdy, dziś głównie ich bagaże.", "Wsiądź w sportowe coupe pod hotelem!"],
  ["florystka", "Plotę wianki na afterparty.", "Świetne światło dziś na plaży."],
  ["kinoman", "Najlepsze sceny dają po napisach.", "W Kinie Fala grają świetne klasyki."],
  ["reporterka", "Kord tnie wszystko, co nie pasuje do tytułu. Dlatego odeszłam.", "Nie ufaj przyciętym zdjęciom."],
  ["sprzedawca", "Została tylko woda kokosowa.", "Po gali otwieram drugi punkt."],
  ["architektka", "Ten bulwar projektowała moja babcia.", "Spójrz czasem w górę — te fasady to sztuka."],
  ["wędkarz", "Dziś biorą głównie mewy.", "O świcie przy pomoście pływają delfiny."],
  ["wiolonczelistka", "Jeszcze próba generalna przed galą.", "W pałacu jest za dużo schodów na futerał."]
];

const ambientQuotes = [
  "To Maks?!", "Gala już o 23!", "Świetny zachód…", "Vox znowu kłamie!",
  "Gdzie moje okulary?", "Ale wóz!", "Włącz Radio Prąd!", "Kawa na wynos!",
  "Ktoś widział Ninę?", "Selfie przy neonie!", "Róże na premierę!", "Ale błysnęło!"
];
const panicQuotes = [
  "O rety, paparazzi!", "Uważaj z autem!", "Z drogi!", "Ale prędkość!",
  "To ten aktor!", "Gonią go!", "Schowaj się!", "Aparaty!"
];

const firstNames = [
  "Alan", "Marta", "Kaj", "Lucy", "Karol", "Maja", "Dawid", "Julia",
  "Paweł", "Pola", "Oskar", "Zoe", "Leonard", "Laura", "Tomek", "Iza",
  "Emil", "Kinga", "Kamil", "Ewa", "Aleks", "Mika", "Filip", "Zuza",
  "Rafał", "Anna", "Wojtek", "Marysia", "Artur", "Daria", "Olaf", "Hania",
  "Borys", "Klara", "Natan", "Nadia", "Kuba", "Lena", "Bruno", "Nina"
];
const surnames = ["Lis", "Sowa", "Kruk", "Biel", "Kot", "Wilk", "Mewa", "Zając"];
const colors = [
  "#1a2947", "#c93852", "#f5be52", "#2daaa8", "#f4dfc9", "#7c72b8", "#c87846", "#4e8d7c",
  "#e85d75", "#3c6cb0", "#e69a5c", "#9b4f82", "#358f67", "#d94f3d", "#58a8cc", "#d4b44a"
];
const skinTones = ["#e6b18c", "#915846", "#f8ccb0", "#b27050", "#c9926b", "#704235", "#f0ba94"];
const hairPalette = ["#2b1c2c", "#5e2f24", "#ebc06e", "#1d1526", "#8c4a32", "#473545", "#d99152", "#2e4152"];

const voxTickers = [
  "VOX: Aktor Maks poszukiwany do komentarza w sprawie diamentu.",
  "PILNE: Ekipa reporterska kieruje się do dzielnicy %Z%.",
  "VOX LIVE: Zgłoszono błyski aparatów w pobliżu %S%.",
  "NA ŻYWO: Helikopter stacji monitoruje główny bulwar.",
  "ALARM MEDIALNY: Maks ucieka sportowym autem — trwa pościg!",
  "POGOŃ: Drony zwiadowcze przeczesują dachy i parkingi."
];

const carSpecs = [
  { id: "coupe", name: "Flash GT Coupe", maxSpd: 31, accel: 20, turn: 2.35, w: 2.02, h: 1.38, l: 4.38, col: "#e63b3b", hero: true },
  { id: "cabrio", name: "Miramar Spider", maxSpd: 29, accel: 19, turn: 2.45, w: 1.98, h: 1.18, l: 4.25, col: "#f7be3d" },
  { id: "suv", name: "Canyon LUX SUV", maxSpd: 23, accel: 14, turn: 1.85, w: 2.28, h: 1.86, l: 4.82, col: "#2e4866" },
  { id: "taxi", name: "Gala Taxi", maxSpd: 24, accel: 15, turn: 2.05, w: 2.00, h: 1.50, l: 4.45, col: "#f2be35" },
  { id: "limo", name: "VIP Stretch", maxSpd: 22, accel: 12, turn: 1.45, w: 2.15, h: 1.55, l: 6.40, col: "#1b1c2e" },
  { id: "voxvan", name: "Vox News Van", maxSpd: 25, accel: 15, turn: 1.80, w: 2.24, h: 2.15, l: 5.10, col: "#2a1633" },
  { id: "police", name: "Patrol Interceptor", maxSpd: 30, accel: 19, turn: 2.30, w: 2.08, h: 1.52, l: 4.65, col: "#1d2740" },
  { id: "truck", name: "Port Cargo", maxSpd: 18, accel: 10, turn: 1.40, w: 2.42, h: 2.60, l: 5.80, col: "#b55d47" },
  { id: "scooter", name: "Neon Scooter", maxSpd: 22, accel: 18, turn: 2.90, w: 0.84, h: 1.18, l: 2.10, col: "#ff5c8a" },
  { id: "sportgt", name: "Apex Venom", maxSpd: 34, accel: 22, turn: 2.50, w: 2.08, h: 1.24, l: 4.52, col: "#30d6eb" }
];

const CAMERA_MODES = [
  { id: "tpp_close", short: "TPP • B", label: "TPP Blisko (ramię)", desc: "Dynamiczna kamera przez ramię jak w GTA VI" },
  { id: "tpp_std", short: "TPP", label: "TPP Standard", desc: "Klasyczny, płynny widok z trzeciej osoby" },
  { id: "tpp_wide", short: "TPP • W", label: "TPP Kinowy", desc: "Szeroki kadr akcji — świetny do pościgów" },
  { id: "fpp", short: "FPP", label: "Pierwsza osoba (FPP)", desc: "Widok z oczu Maksa i pełny kokpit auta" },
  { id: "hood", short: "MASKA", label: "FPP Maska / Kadr", desc: "W aucie widok znad maski, pieszo blisko oczu" }
];

const GRAPHICS_PRESETS = [
  { id: "low", name: "Niska", sub: "Max FPS", vals: { renderScale: 0.72, shadows: 0, reflections: 0, bloom: 0, drawDist: 0, crowdDensity: 0, weatherFx: 0, toneMap: 0, vignette: 0.30, chroma: 0.0, grain: 0.0, motionBlur: 0, aa: false, pbrDetail: 0, fpsCap: 0 } },
  { id: "medium", name: "Średnia", sub: "Płynna", vals: { renderScale: 0.92, shadows: 1, reflections: 1, bloom: 1, drawDist: 1, crowdDensity: 1, weatherFx: 1, toneMap: 1, vignette: 0.44, chroma: 0.16, grain: 0.06, motionBlur: 0, aa: true, pbrDetail: 1, fpsCap: 0 } },
  { id: "high", name: "Wysoka", sub: "Zalecana", vals: { renderScale: 1.0, shadows: 2, reflections: 2, bloom: 2, drawDist: 2, crowdDensity: 2, weatherFx: 2, toneMap: 1, vignette: 0.48, chroma: 0.24, grain: 0.10, motionBlur: 1, aa: true, pbrDetail: 2, fpsCap: 0 } },
  { id: "ultra", name: "Ultra", sub: "GTA VI", vals: { renderScale: 1.2, shadows: 3, reflections: 3, bloom: 3, drawDist: 3, crowdDensity: 3, weatherFx: 2, toneMap: 1, vignette: 0.52, chroma: 0.34, grain: 0.12, motionBlur: 2, aa: true, pbrDetail: 2, fpsCap: 0 } },
  { id: "cinema", name: "Kinowa", sub: "4K Look", vals: { renderScale: 1.35, shadows: 3, reflections: 3, bloom: 3, drawDist: 3, crowdDensity: 3, weatherFx: 2, toneMap: 2, vignette: 0.62, chroma: 0.46, grain: 0.20, motionBlur: 2, aa: true, pbrDetail: 2, fpsCap: 0 } }
];

const DEFAULT_PREFS = {
  voice: 80, music: 42, fx: 78, radioOn: true,
  quality: 2, preset: "high",
  renderScale: 1.0, shadows: 2, reflections: 2, bloom: 2, drawDist: 2, crowdDensity: 2, weatherFx: 2, toneMap: 1, pbrDetail: 2,
  aa: true, motionBlur: 1, vignette: 0.48, chroma: 0.24, grain: 0.10, brightness: 1.04, contrast: 1.06, saturation: 1.14,
  showFps: false, fpsCap: 0,
  camMode: 1, fov: 68, sensitivity: 1.0, invertY: false, headBob: true, camShake: 0.85,
  pointerLock: false, // Wyłączone domyślnie żeby myszka ZAWSZE działała od razu nawet w iframe!
  dynFov: true, autoCenterCar: true,
  hints: true, liveTitle: true, tickerOn: true, subtitles: true, optTab: "gfx"
};

function estimateGpuLoad(p) {
  let score = (p.renderScale - 0.5) * 34 + p.shadows * 11 + p.reflections * 9 + p.bloom * 8 + p.drawDist * 7 + p.crowdDensity * 6 + p.weatherFx * 4 + p.pbrDetail * 6 + p.motionBlur * 4 + (p.aa ? 5 : 0);
  return clamp(round(score), 10, 100);
}

// --- MODULE: 04_physics_ai.js ---
// ============================================================================
// 04_physics_ai.js — Kolizje, nawigacja, 340 NPC, 128 aut, pościgi VOX, cząsteczki
// ============================================================================

const blocks = [];
const props = [];
const wall = (x, z, w, d, h) => blocks.push({ x, z, w: w / 2, d: d / 2, h });

for (const s of sites) {
  wall(s.x, s.z, 30, 26, s.h);
  for (const sign of [-1, 1]) {
    const p = offset(s, sign * 24, 15);
    p.h = 5.2 + (s.i * 13 + (sign + 1) * 5) % 17;
    p.sign = sign;
    p.kind = (s.i + sign + 1) % 4;
    props.push(p);
    if (p.kind < 3) wall(p.x, p.z, 10, 16, p.h);
  }
}

function nearest(p) {
  const col = clamp(round(p.x / 80) + 3, 0, 6);
  const row = clamp(round((p.z + 200) / 80), 0, 5);
  return sites[col + 7 * row];
}

function obstruct(x, z, r = 0.35, y = 0) {
  if (abs(x) > 296 - r || z > 258 - r || z < -274 + r) return true;
  const s = nearest({ x, z });
  if (abs(x - s.x) < 15 + r && abs(z - s.z) < 13 + r && y < s.h) return true;
  if (abs(abs(x - s.x) - 24) < 5 + r && abs(z - s.z - 15) < 8 + r) {
    const q = props[2 * s.i + (x > s.x ? 1 : 0)];
    return q.kind < 3 && y < q.h;
  }
  return false;
}

function clearLine(a, b) {
  const d = dist(a, b);
  const n = max(1, ceil(d / 1.8));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (obstruct(smooth(a.x, b.x, t), smooth(a.z, b.z, t), 0, smooth(a.y || 0, b.y || 0, t))) {
      return false;
    }
  }
  return true;
}

// Siatka nawigacji (BFS) z bezpiecznym marginesem przy ścianach
const NW = 147, NH = 133;
const cell = i => point((i % NW) * 4 - 292, floor(i / NW) * 4 - 272);
const navGrid = new Uint8Array(NW * NH);
for (let i = 0; i < navGrid.length; i++) {
  const p = cell(i);
  navGrid[i] = +!obstruct(p.x, p.z, 1.8);
}

function snap(p) {
  const ox = clamp(round((p.x + 292) / 4), 0, NW - 1);
  const oz = clamp(round((p.z + 272) / 4), 0, NH - 1);
  const o = ox + NW * oz;
  let k = o, d = Infinity;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const n = o + i * NW + j;
      if (n < 0 || n >= navGrid.length || !navGrid[n]) continue;
      const cost = dist(cell(n), p);
      if (cost < d && clearLine(p, cell(n))) { k = n; d = cost; }
    }
  }
  return k;
}

const navFrom = new Int32Array(navGrid.length);
const navQueue = new Int32Array(navGrid.length);

function route(a, b) {
  if (clearLine(a, b)) return [a, b];
  const start = snap(a), end = snap(b);
  let head = 0, tail = 1;
  navQueue[0] = start;
  navFrom.fill(-1);
  navFrom[start] = start;
  while (head < tail && navFrom[end] === -1) {
    const i = navQueue[head++];
    for (const n of [i + NW, i - NW, i + 1, i - 1]) {
      if (n < 0 || n >= navGrid.length || !navGrid[n] || navFrom[n] !== -1 || abs((n % NW) - (i % NW)) > 1) continue;
      navQueue[tail++] = n;
      navFrom[n] = i;
    }
  }
  if (navFrom[end] === -1) return [a, b];
  const result = [b];
  let prev = 0;
  for (let i = end; i !== start; i = navFrom[i]) {
    const delta = navFrom[i] - i;
    if (delta !== prev) result.push(cell(i));
    prev = delta;
  }
  result.push(cell(start), a);
  return result.reverse();
}

// ============================================================================
// Tłum NPC — 340 żywych mieszkańców (skalowane ustawieniem Gęstość NPC)
// ============================================================================
const MAX_FOLK = 340;
const DENSITY_FOLK = [110, 185, 265, 340];
const DENSITY_TRAFFIC = [42, 72, 102, 128];

const folk = Array.from({ length: MAX_FOLK }, (_, i) => {
  const rng = randomSeries(9001 + i * 7919);
  // Większa gęstość przy głównych hotspotach: Hotel Aurora, Klub Éden, Kino Fala, Pałac Gali, Plaża
  let siteIdx = i % 42;
  if (i >= 168 && i < 252) {
    const hotspots = [2, 6, 13, 16, 19, 24, 26, 28, 29, 31, 34, 38, 40];
    siteIdx = hotspots[i % hotspots.length];
  } else if (i >= 252) {
    siteIdx = (i * 5) % 42;
  }
  const s = sites[siteIdx];
  const jobIdx = i % professions.length;
  const side = i % 2 ? 1 : -1;
  const spread = 22 + floor(rng() * 11);
  const home = offset(s, side * (6 + floor(rng() * 10)), -16 - floor(rng() * 6));
  const loop = i % 5 === 0
    // Spacerowicze na przedpolu budynku / plaży
    ? [
      offset(s, -spread * 0.7, -20),
      offset(s, spread * 0.7, -20),
      offset(s, spread * 0.75, -16),
      offset(s, -spread * 0.75, -16),
      offset(s, 0, -22),
      home
    ]
    : [
      home,
      offset(s, side * spread, -26),
      offset(s, side * spread, 27),
      offset(s, -side * spread, 27),
      offset(s, -side * spread, -26),
      offset(s, side * 11, -22)
    ];
  const j = (i * 17 + floor(i / 42)) % loop.length;
  const startP = loop[j];
  const isVip = siteIdx === 38 || siteIdx === 24 || siteIdx === 19 || (i % 19 === 0);
  const hasPhone = (i % 7 === 0) || (jobIdx === 5 || jobIdx === 16 || jobIdx === 23);
  return {
    x: startP.x + (rng() - 0.5) * 2.5,
    z: startP.z + (rng() - 0.5) * 2.5,
    y: 0,
    loop,
    j: (j + 1) % loop.length,
    i,
    name: firstNames[i % firstNames.length] + " " + surnames[floor(i / firstNames.length) % surnames.length],
    job: professions[jobIdx],
    jobIdx,
    gender: i % 2 ? "f" : "m",
    angle: rng() * TAU,
    targetAngle: 0,
    walking: false,
    wait: rng() * 6,
    panic: 0,
    phone: hasPhone,
    vip: isVip,
    selfie: 0,
    wave: 0,
    quote: "",
    quoteTime: 0,
    style: i,
    walkPhase: rng() * TAU,
    scale: 0.93 + rng() * 0.14,
    speedBase: jobIdx === 6 ? 3.8 : 1.45 + rng() * 0.65,
    home: s
  };
});

function activeFolkLimit() {
  return DENSITY_FOLK[clamp(prefs.crowdDensity, 0, 3)];
}
function activeTrafficLimit() {
  return DENSITY_TRAFFIC[clamp(prefs.crowdDensity, 0, 3)];
}

let crowdStealth = false;
let nearbyCrowdCount = 0;

function daily(n, dt) {
  const d = dist(n, G.p);
  if (n.quoteTime > 0) n.quoteTime -= dt;
  if (n.panic > 0) n.panic = max(0, n.panic - dt);
  if (n.selfie > 0) n.selfie = max(0, n.selfie - dt);
  if (n.wave > 0) n.wave = max(0, n.wave - dt);

  // Reakcja paniki na rozpędzone auto lub bliski pościg paparazzi
  const carNear = G.car !== null && abs(G.velocity) > 8 && d < 12;
  const chaseNear = G.focus > 0.35 && d < 14;
  if ((carNear || (chaseNear && n.i % 3 === 0)) && !G.room && !G.roof) {
    n.panic = 3.2;
    n.wait = 0;
    const away = bearing(G.p, n);
    n.angle = away;
    const fleeSpd = carNear ? 5.6 : 4.2;
    const nx = n.x + sin(away) * fleeSpd * dt;
    const nz = n.z + cos(away) * fleeSpd * dt;
    if (!obstruct(nx, n.z, 0.35)) n.x = nx;
    if (!obstruct(n.x, nz, 0.35)) n.z = nz;
    n.walking = true;
    n.walkPhase += dt * fleeSpd * 3.1;
    if (!n.quoteTime && d < 11 && (n.i % 5 === 0)) {
      n.quote = panicQuotes[n.i % panicQuotes.length];
      n.quoteTime = 2.6;
    }
    return;
  }

  // Reakcja fanów i ludzi z telefonami przy przejściu obok Maksa
  if (d < 9.5 && d > 2.2 && !G.room && !G.roof && G.car === null && n.phone && G.ch >= 2 && n.i % 4 === 0 && !n.selfie) {
    n.selfie = 3.4;
    n.wait = 2.2;
    n.angle = bearing(n, G.p);
  }

  // Oczekiwanie na przystanku / ławce / rozmowie
  if (n.wait > 0) {
    n.wait -= dt;
    n.walking = false;
    if (d < 6) {
      n.targetAngle = bearing(n, G.p);
      n.angle += rad(n.targetAngle - n.angle) * min(1, dt * 6);
    }
    if (d < 13 && (G.car !== null || G.focus > 0.25)) n.wait = 0;
    else return;
  }

  if (d > 1.0 && d < 2.9 && G.car === null && !G.room && !G.roof && G.focus < 0.2) {
    n.walking = false;
    n.targetAngle = bearing(n, G.p);
    n.angle += rad(n.targetAngle - n.angle) * min(1, dt * 8);
    if (n.i % 8 === 0 && !n.wave) n.wave = 1.6;
    return;
  }

  const b = n.loop[n.j];
  const db = dist(n, b);
  if (db < 0.65) {
    n.wait = n.j === 0 ? 11 + (n.i % 6) : n.j === 5 ? 6 : 1.5 + (n.i % 5);
    n.j = (n.j + 1) % n.loop.length;
    return;
  }

  n.walking = true;
  n.targetAngle = bearing(n, b);
  n.angle += rad(n.targetAngle - n.angle) * min(1, dt * 7);
  const spd = (d < 14 && (G.focus > 0.25 || G.car !== null))
    ? 4.6
    : rain()
      ? n.speedBase * 1.32
      : n.speedBase;
  const step = min(db, dt * spd);
  const nx = n.x + sin(n.angle) * step;
  const nz = n.z + cos(n.angle) * step;
  if (!obstruct(nx, n.z, 0.3)) n.x = nx;
  if (!obstruct(n.x, nz, 0.3)) n.z = nz;
  n.walkPhase += dt * spd * 3.0;
}

// ============================================================================
// Ruch uliczny — 128 różnorodnych pojazdów (10 typów nadwozi)
// ============================================================================
const MAX_TRAFFIC = 128;
const trafficSpecPool = [0, 1, 2, 3, 3, 4, 5, 6, 7, 8, 8, 9, 2, 3, 0, 1];
const traffic = Array.from({ length: MAX_TRAFFIC }, (_, i) => {
  const specIdx = trafficSpecPool[i % trafficSpecPool.length];
  const spec = carSpecs[specIdx];
  const axis = i % 2;
  const dir = i % 4 < 2 ? 1 : -1;
  const lane = ((i * 17) % 7) * 80 - 240;
  const k = ((i * 71) % 560) - 280;
  const hue = specIdx === 3 ? "#f5be35"
    : specIdx === 5 ? "#261533"
      : specIdx === 6 ? "#18233c"
        : specIdx === 4 ? "#161724"
          : colors[i % colors.length];
  return {
    i,
    specIdx,
    spec,
    axis,
    dir,
    lane,
    k,
    hue,
    baseSpeed: spec.id === "truck" ? 7 + (i % 4)
      : spec.id === "limo" ? 8 + (i % 4)
        : spec.id === "scooter" ? 13 + (i % 6)
          : spec.id === "sportgt" ? 14 + (i % 6)
            : 9 + ((i * 7) % 9),
    speedNow: 10,
    braking: false,
    honkCool: 0,
    wheelSpin: 0,
    x: 0,
    z: 0,
    y: 0,
    angle: 0
  };
});

function driveTraffic(c, dt, allCount) {
  if (c.honkCool > 0) c.honkCool -= dt;
  const red = (floor(G.time / 8) + c.axis) % 2 === 0;
  const gap = c.axis ? ((c.k + 280) % 80 + 80) % 80 : ((c.k + 320) % 80 + 80) % 80;
  let stop = red && (c.dir > 0 ? (gap > 68 && gap < 73) : (gap < 12 && gap > 7));

  // Unikanie kolizji z graczem
  const dp = dist(c, G.p);
  if (!stop && dp < 9.5 && !G.room && !G.roof) {
    const dirVecX = sin(c.angle), dirVecZ = cos(c.angle);
    const dx = G.p.x - c.x, dz = G.p.z - c.z;
    const ahead = dx * dirVecX + dz * dirVecZ;
    const side = abs(dx * dirVecZ - dz * dirVecX);
    if (ahead > 1.0 && ahead < 8.5 && side < 2.6) {
      stop = true;
      if (c.honkCool <= 0 && dp < 8 && phase === "play") {
        c.honkCool = 3.5;
        hornSfx(dp, sin(bearing(G.p, c) - G.yaw));
      }
    }
  }

  // Proste zachowanie dystansu od poprzedzającego auta na tym samym pasie
  if (!stop && dp < 120) {
    for (let j = (c.i + 1) % allCount; j !== c.i; j = (j + 1) % allCount) {
      if (j % 3 !== c.i % 3) continue; // lekkie przyspieszenie
      const o = traffic[j];
      if (o.axis !== c.axis || o.dir !== c.dir || o.lane !== c.lane) continue;
      const ahead = (o.k - c.k) * c.dir;
      if (ahead > 0 && ahead < 10.5) { stop = true; break; }
      if (j > c.i + 16) break;
    }
  }

  c.braking = stop;
  const targetSpd = stop ? 0 : c.baseSpeed;
  c.speedNow = damp(c.speedNow, targetSpd, stop ? 9 : 3.2, dt);
  c.k += dt * c.dir * c.speedNow;
  c.wheelSpin += dt * c.speedNow * 2.6;

  const limit = c.axis ? 253 : 290;
  if (abs(c.k) > limit) c.k = -Math.sign(c.k) * (limit - 1.5);
  c.x = c.axis ? c.lane + 40 + c.dir * 3.1 : c.k;
  c.z = c.axis ? c.k : c.lane - c.dir * 3.1;
  c.angle = c.axis ? (c.dir === 1 ? 0 : PI) : c.dir * PI / 2;
}

// ============================================================================
// System cząsteczek i efektów (pula 900 cząsteczek + ślady opon)
// ============================================================================
const MAX_PARTICLES = 900;
const particles = [];
const skidMarks = [];
const MAX_SKIDS = 260;

function spawnParticle(x, y, z, vx, vy, vz, life, size, col, kind = "smoke") {
  if (particles.length >= MAX_PARTICLES) particles.shift();
  particles.push({ x, y, z, vx, vy, vz, life, maxLife: life, size, col, kind });
}

function spawnBurst(x, y, z, count, col, spd = 5, life = 0.65, size = 0.35, kind = "spark") {
  if (prefs.weatherFx === 0) count = ceil(count * 0.4);
  for (let i = 0; i < count; i++) {
    const a = random() * TAU;
    const up = random() * spd * 0.9;
    const r = random() * spd;
    spawnParticle(x, y, z, sin(a) * r, up, cos(a) * r, life * (0.6 + random() * 0.6), size * (0.7 + random() * 0.6), col, kind);
  }
}

function addSkid(x, z, a, alpha = 0.55) {
  if (skidMarks.length >= MAX_SKIDS) skidMarks.shift();
  skidMarks.push({ x, z, a, alpha });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.kind === "spark") p.vy -= 14 * dt;
    else if (p.kind === "smoke") { p.size += dt * 1.4; p.vx *= 0.94; p.vz *= 0.94; p.vy += dt * 0.8; }
    else if (p.kind === "confetti") { p.vy = -1.6 + sin(runTime * 4 + i) * 0.5; p.vx += sin(runTime * 3 + i) * dt * 1.2; }
    else if (p.kind === "splash") { p.vy -= 9 * dt; }
    else if (p.kind === "flame") { p.size *= 0.94; }
  }

  // Konfetti wokół Pałacu Gali
  if (!G.room && prefs.weatherFx >= 1 && dist(G.p, sites[38]) < 56 && random() < (prefs.weatherFx === 2 ? 0.55 : 0.25)) {
    const s = sites[38];
    const confColors = [GOLD, PINK, BLUE, CREAM];
    spawnParticle(
      s.x + (random() - 0.5) * 32,
      8 + random() * 8,
      s.z - 21 + (random() - 0.5) * 14,
      (random() - 0.5) * 1.8, -1.5, (random() - 0.5) * 1.8,
      3.5, 0.22, confColors[floor(random() * 4)], "confetti"
    );
  }

  // Rozbryzgi deszczu na ziemi i dachach aut
  if (rain() && !G.room && prefs.weatherFx >= 1) {
    const splashCount = prefs.weatherFx === 2 ? 4 : 2;
    for (let i = 0; i < splashCount; i++) {
      const rx = G.p.x + (random() - 0.5) * 44;
      const rz = G.p.z + (random() - 0.5) * 44;
      spawnParticle(rx, (G.roof ? G.roof.h : 0) + 0.08, rz, (random() - 0.5) * 1.1, 1.8 + random() * 1.2, (random() - 0.5) * 1.1, 0.28, 0.14, "#b8dcff", "splash");
    }
  }

  // Delikatne pyłki / bokeh we wnętrzach
  if (G.room && prefs.weatherFx >= 1 && random() < 0.25) {
    spawnParticle(
      (random() - 0.5) * 16, 0.8 + random() * 3.8, (random() - 0.5) * 16,
      (random() - 0.5) * 0.25, 0.15 + random() * 0.2, (random() - 0.5) * 0.25,
      3.2, 0.12, random() > 0.5 ? GOLD : BLUE, "mote"
    );
  }

  // Zanikanie śladów opon
  if (skidMarks.length > 0 && frameN % 20 === 0) {
    for (let i = skidMarks.length - 1; i >= 0; i--) {
      skidMarks[i].alpha -= 0.015;
      if (skidMarks[i].alpha <= 0.02) skidMarks.splice(i, 1);
    }
  }
}

// Błyskawice w burzy (rozdział 6 i okazjonalnie 3)
let lightning = 0;
let nextBolt = 7;
function updateWeather(dt) {
  if (lightning > 0) lightning = max(0, lightning - dt * 3.4);
  if (G.ch === 6 && !G.room) {
    nextBolt -= dt;
    if (nextBolt <= 0) {
      lightning = 0.85 + random() * 0.35;
      nextBolt = 6 + random() * 12;
      thunderSfx();
    }
  }
}

// ============================================================================
// Lokacje celów, interakcji i warunki pogodowe
// ============================================================================
const lobby = point(0, -8), rear = point(0, 8), lift = point(7, 5), desk = point(-4, 3);
const roofExit = s => offset(s, 7, 5, s.h);
const roofSpot = s => offset(s, -6, -5, s.h);
const outdoor = s => offset(s, 5, -21);

function task() { return chapters[G.ch].steps[G.step]; }
function isGate() { return task().kind === "pass"; }
function rain() { return G.ch === 3 || G.ch === 6; }
function threat() { return chapters[G.ch].heat; }
function roadsign(p) { return districts[nearest(p).zone]; }
function hour() {
  const h = (chapters[G.ch].hour + G.step * 0.04 + min(0.3, G.time / 10800)) % 24;
  return String(floor(h)).padStart(2, "0") + ":" + String(floor(h * 60) % 60).padStart(2, "0");
}
function taskName() {
  const t = task();
  return t.title + (t.id !== undefined ? " • " + sites[t.id].name : "");
}

function place(t = task()) {
  if (t.pos) return t.pos;
  const s = sites[t.id];
  if (t.room) return desk;
  if (t.roof) return roofSpot(s);
  if (t.kind === "ride") return G.cars[t.id];
  return outdoor(s);
}
function goal() {
  const t = task(), s = sites[t.id];
  if (isGate() && G.car === null && !G.room && !G.roof) {
    return G.cars.reduce((a, b) => dist(G.p, a) < dist(G.p, b) ? a : b);
  }
  if (G.room) {
    if (t.id !== G.room.i) return lobby;
    if (t.roof) return lift;
    return t.room ? desk : lobby;
  }
  if (G.roof) return t.roof && t.id === G.roof.i ? place() : roofExit(G.roof);
  if (t.room || t.roof) return dist(G.p, s.back) + 1 < dist(G.p, s.front) ? s.back : s.front;
  return place();
}
function here(t = task()) {
  if (G.room) return !!t.room && t.id === G.room.i;
  if (G.roof) return !!t.roof && t.id === G.roof.i;
  return !t.room && !t.roof;
}
function instruction() {
  const t = task();
  if (G.car !== null && !isGate() && dist(G.p, goal()) < 11) return "Wysiądź z auta";
  if (G.room && !here()) return t.roof && G.room.i === t.id ? "Wjedź windą na dach" : "Wyjdź na ulicę";
  if (G.roof && !here()) return "Zjedź windą na parter";
  if (!here()) return "Wejdź • " + sites[t.id].name;
  if (isGate() && G.car === null) return "Wsiądź do auta przy budynku";
  return t.title;
}

function findNear() {
  const p = G.p, t = task(), s = G.room || G.roof || nearest(p);
  const all = [];
  function add(pos, title, act, range = 3.2, priority = 0) {
    const d = dist(p, pos);
    if (d <= range) all.push({ d, pos, title, act, priority });
  }
  if (G.car !== null) {
    add(p, "Wysiądź z auta", () => leaveCar());
    return all[0];
  }
  if (here() && !isGate()) add(place(), t.title, mission, 3.9, 5);
  if (G.room) {
    add(lobby, "Wyjdź na ulicę", () => exitRoom(false));
    add(rear, "Wyjdź na tyły", () => exitRoom(true));
    add(lift, "Winda na dach", () => goUp(), 3.4, t.roof ? 3 : 0);
    add(point(-7, -3), "Zagraj na pianinie", piano, 2.5);
    add(point(-7.3, 0.1), "Obejrzyj pocztówkę", collectPostcard, 2.5);
    add(point(5, -3), "Obejrzyj wiadomości", news, 2.6);
  } else if (G.roof) {
    add(roofExit(s), "Winda na parter", () => enter(s, "lift"), 3.6);
  } else {
    for (const a of sites) {
      if (dist(p, a) > 40) continue;
      add(a.front, "Wejdź • " + a.name, () => enter(a, "front"), 3.6, 2);
      add(a.back, "Tylne drzwi • " + a.name, () => enter(a, "back"), 3.6, 2);
      add(a.kiosk, "Napój • odzyskaj siły", drink, 3.1);
      add(a.seat, "Usiądź i odpocznij", sit, 3.1);
      add(a.stop, "Sprawdź połączenia", bus, 3.4);
    }
    G.cars.forEach((v, i) => {
      if (dist(p, v) < 6) {
        const spec = carSpecs[v.specIdx || 0];
        add(v, "Wsiądź • " + spec.name, () => takeCar(i), 4.5, isGate() ? 4 : 1);
      }
    });
    const lim = activeFolkLimit();
    for (let i = 0; i < lim; i++) {
      const n = folk[i];
      if (dist(p, n) < 3.0) add(n, "Rozmawiaj • " + n.name, () => chat(n), 2.9);
    }
  }
  return all.filter(a => a.title).sort((a, b) => b.priority - a.priority || a.d - b.d)[0];
}

// ============================================================================
// Paparazzi & Pościgi VOX (7 klas przeciwników!)
// ============================================================================
// Typy: 0=fotograf pieszy, 1=sprinter, 2=skuter, 3=dron, 4=helikopter, 5=furgonetka VOX, 6=teleobiektyw dachowy
let tickerMsg = "";
let tickerTime = 0;
let nearMissCool = 0;
let comboCount = 0;
let comboTimer = 0;
let paparazziFlashPos = null;
let paparazziFlashTime = 0;
let chaseCooldownShown = false;

function showTicker(msg, dur = 5.5) {
  if (!prefs.tickerOn) return;
  tickerMsg = msg;
  tickerTime = dur;
}

function spawnPursuer() {
  const p = G.p;
  const heat = threat();
  for (let k = 0; k < 14; k++) {
    const a = G.yaw + (random() - 0.5) * 5.2;
    const d = 24 + random() * 14;
    const b = offset(p, sin(a) * d, cos(a) * d);
    if (obstruct(b.x, b.z, 1.1) || !clearLine(p, b)) continue;
    let type = G.signal++ % min(6, heat + 1);
    if (G.car !== null && heat >= 2 && random() < 0.45) type = 5; // VOX furgonetka/interceptor
    if (heat >= 4 && !G.press.some(x => x.type === 4) && random() < 0.35) type = 4; // Helikopter
    if (heat >= 3 && random() < 0.25) type = 3; // Dron
    if (G.roof && type < 3) type = 3;
    const y = type === 4 ? 14 : type === 3 ? 6.5 : 0;
    G.press.push({
      x: b.x, z: b.z, y,
      type,
      angle: a + PI,
      alert: 9,
      blind: 0,
      last: { ...p },
      next: 0,
      way: [],
      seed: random() * TAU,
      flashTimer: 1.5 + random() * 2.5,
      sirenPhase: random() * TAU,
      nearMissDone: false
    });
    if (G.press.length >= 2 && tickerTime <= 0) {
      const template = voxTickers[floor(random() * voxTickers.length)];
      showTicker(template.replace("%Z%", roadsign(G.p)).replace("%S%", nearest(G.p).name), 6);
    }
    break;
  }
}

function hazards(dt) {
  const heat = threat();
  G.spawnIn -= dt;
  const maxPress = 3 + heat * 2 + (prefs.crowdDensity >= 2 ? 2 : 0);
  const aerial = G.roof !== null;
  if (G.spawnIn <= 0 && G.press.length < maxPress) {
    if (!aerial) spawnPursuer();
    else if (heat >= 3) {
      G.press.push({
        x: G.p.x + (random() > 0.5 ? 18 : -18),
        z: G.p.z + (random() > 0.5 ? 14 : -14),
        y: (G.roof.h || 0) + 5.5,
        type: G.press.some(x => x.type === 4) ? 3 : 4,
        angle: 0, alert: 6, blind: 0, last: { ...G.p }, next: 0, way: [],
        seed: random() * TAU, flashTimer: 2, sirenPhase: random() * TAU, nearMissDone: false
      });
    }
    G.spawnIn = max(1.6, 5.2 - heat * 0.62);
  }

  // Wtopienie w tłum — gdy ≥3 NPC blisko, a gracz nie biegnie ani nie jedzie autem
  nearbyCrowdCount = 0;
  if (G.car === null && !G.room && !G.roof && G.speed < 5.2) {
    const lim = activeFolkLimit();
    for (let i = 0; i < lim; i++) {
      if (dist(folk[i], G.p) < 5.5) nearbyCrowdCount++;
      if (nearbyCrowdCount >= 3) break;
    }
  }
  crowdStealth = nearbyCrowdCount >= 3 && G.safe <= 0;

  let risk = 0;
  let anySeeing = false;
  G.press = G.press.filter(n => dist(n, G.p) < 88 && (n.type >= 3 || abs(n.y - G.p.y) < 3.5));

  for (const n of G.press) {
    n.sirenPhase += dt * 11;
    if (n.blind > 0) {
      n.blind = max(0, n.blind - dt);
      if (n.type === 3 && random() < 0.25) {
        spawnParticle(n.x, n.y + 4.5, n.z, (random() - 0.5) * 2, 1.5, (random() - 0.5) * 2, 0.35, 0.14, BLUE, "spark");
      }
      continue;
    }

    const air = n.type === 3 || n.type === 4;
    const isCar = n.type === 5;
    const d = dist(n, G.p);
    const baseRange = [20, 24, 28, 34, 46, 36, 40][n.type] || 22;
    const range = baseRange * (G.slow ? 0.54 : 1) * (crowdStealth ? 0.62 : 1) * (G.ch >= 5 ? 0.88 : 1);
    const seen = d < range && (air || clearLine(n, G.p));

    if (seen) {
      anySeeing = true;
      n.last = { ...G.p };
      n.alert = 6.5;
      n.way = [];
      // Paparazzi błyskają fleszem co chwilę gdy namierzają Maksa!
      n.flashTimer -= dt;
      if (n.flashTimer <= 0 && d < 26 && !air) {
        n.flashTimer = 1.6 + random() * 2.1;
        paparazziFlashPos = { x: n.x, y: (n.y || 0) + 1.65, z: n.z };
        paparazziFlashTime = 0.22;
        if (d < 16) {
          glint = max(glint, 0.14);
          shutterSfx(d, sin(bearing(G.p, n) - G.yaw));
        }
      }
    } else {
      n.alert -= dt;
    }

    n.next -= dt;
    if (!seen && n.next <= 0 && !air) {
      n.way = route(n, n.last).slice(1);
      n.next = 1.4;
    }
    if (n.way[0] && dist(n, n.way[0]) < 1.8) n.way.shift();
    const dest = n.way[0] || n.last;

    if (n.alert < -7) { n.x += 220; continue; }
    if (n.alert <= 0) {
      n.angle += dt * 1.1;
    } else if (d > (isCar ? 6 : 3.2) || !seen) {
      const targetAngle = bearing(n, dest);
      n.angle += rad(targetAngle - n.angle) * min(1, dt * (isCar ? 4.2 : 8));
      const spd = [2.9, 5.1, 8.8, 7.2, 11.2, 12.6, 0.2][n.type] * dt;
      const nx = n.x + sin(n.angle) * spd;
      const nz = n.z + cos(n.angle) * spd;
      const radCol = isCar ? 1.25 : 0.4;
      if (air || !obstruct(nx, n.z, radCol)) n.x = nx;
      if (air || !obstruct(n.x, nz, radCol)) n.z = nz;
    }
    if (air) n.y = damp(n.y, (G.roof?.h || 0) + (n.type === 4 ? 14 : 6.2), 2.5, dt);

    // Near-miss combo przy szybkim wyminięciu reportera autem!
    if (G.car !== null && abs(G.velocity) > 14 && d < 5.2 && !n.nearMissDone && !air && nearMissCool <= 0) {
      n.nearMissDone = true;
      nearMissCool = 1.2;
      comboCount++;
      comboTimer = 4.5;
      G.rep = min(100, G.rep + 3);
      tone(660 + min(4, comboCount) * 90, 0.14, 0, 0.06);
      toast("OMINĄŁEŚ REPORTERA ×" + comboCount + " • +3 rep!", 1.8);
    }

    if (!seen || G.safe > 0) continue;
    const lockDist = [13, 15, 18, 22, 27, 21, 28][n.type] || 14;
    if (d < lockDist) {
      const mult = (crowdStealth ? 0.52 : 1) * (G.slow ? 0.65 : 1);
      risk += (0.31 + 0.048 * n.type) * mult;
    }
  }

  if (nearMissCool > 0) nearMissCool -= dt;
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) comboCount = 0;
  }
  if (paparazziFlashTime > 0) paparazziFlashTime = max(0, paparazziFlashTime - dt);

  G.focus = clamp(G.focus + dt * (risk ? min(0.95, risk) : -0.62), 0, 1);

  if (!anySeeing && G.press.length > 0 && G.focus < 0.05 && !chaseCooldownShown && G.chase > 4) {
    chaseCooldownShown = true;
    toast("Poza kadrem — paparazzi Cię zgubili!", 2.2);
  }
  if (anySeeing) {
    G.chase = (G.chase || 0) + dt;
    chaseCooldownShown = false;
  } else {
    G.chase = max(0, (G.chase || 0) - dt);
  }

  if (G.focus >= 1) {
    G.rep = max(0, G.rep - 25);
    G.safe = 6.5;
    G.focus = 0;
    G.lastPhoto = 2.4;
    // Reporterzy muszą wysłać materiał — zyskujesz chwilowy oddech
    G.press = G.press.filter(n => dist(G.p, n) > 29);
    G.spawnIn = 5.2;
    glint = 0.78;
    shake = 0.35;
    shutterBigSfx();
    showTicker("MAMY GO! Ekskluzywne zdjęcie Maksa już na głównej VOX!", 5.5);
    toast("Zdjęcie trafiło do Vox • −25 reputacji. Użyj błysku (Q) lub wejdź do budynku!", 3.6);
    if (!G.rep) transition("fail");
  }
}

// ============================================================================
// Zbieranie dynamicznych świateł (do 16 jednocześnie w shaderze WebGL!)
// ============================================================================
// Format: pos[i*4] = (x,y,z,radius), col[i*4] = (r,g,b,intensity)
const MAX_DYN_LIGHTS = 16;
const dynLightPos = new Float32Array(MAX_DYN_LIGHTS * 4);
const dynLightCol = new Float32Array(MAX_DYN_LIGHTS * 4);
let dynLightCount = 0;

function pushDynLight(x, y, z, radius, r, g, b, intensity) {
  if (dynLightCount >= MAX_DYN_LIGHTS || intensity <= 0.02) return;
  const k = dynLightCount * 4;
  dynLightPos[k] = x;
  dynLightPos[k + 1] = y;
  dynLightPos[k + 2] = z;
  dynLightPos[k + 3] = radius;
  dynLightCol[k] = r;
  dynLightCol[k + 1] = g;
  dynLightCol[k + 2] = b;
  dynLightCol[k + 3] = intensity;
  dynLightCount++;
}

function collectDynamicLights() {
  dynLightCount = 0;
  // 1. Błysk EMP / lampy aparatu Maksa
  if (G.lampTime > 0) {
    const f = G.lampTime / 0.34;
    pushDynLight(G.p.x, G.p.y + 1.8, G.p.z, 34, 0.92, 0.98, 1.0, 6.5 * f);
  }
  // 2. Błysk flesza paparazzi
  if (paparazziFlashTime > 0 && paparazziFlashPos) {
    const f = paparazziFlashTime / 0.22;
    pushDynLight(paparazziFlashPos.x, paparazziFlashPos.y, paparazziFlashPos.z, 22, 1.0, 0.95, 0.85, 4.5 * f);
  }
  // 3. Błyskawica nad miastem
  if (lightning > 0.05) {
    pushDynLight(G.p.x + 15, 65, G.p.z + 20, 140, 0.72, 0.85, 1.0, lightning * 5.0);
  }
  // 4. Światła we wnętrzu
  if (G.room) {
    const s = G.room;
    const ac = rgb(palette[s.zone]);
    pushDynLight(0, 4.4, 0, 18, 1.0, 0.88, 0.65, 2.2);
    pushDynLight(-6, 2.4, -3.5, 11, ac[0] / 255, ac[1] / 255, ac[2] / 255, 1.5);
    pushDynLight(5, 2.2, -3.8, 10, 1.0, 0.32, 0.55, 1.3);
    pushDynLight(4, 2.8, 7.5, 11, 0.35, 0.88, 1.0, 1.4);
    pushDynLight(7, 2.5, 6, 8, 1.0, 0.82, 0.42, 1.2);
    return;
  }
  // 5. Reflektory samochodu gracza + światła stopu
  if (G.car !== null) {
    const fx = sin(G.heading), fz = cos(G.heading);
    pushDynLight(G.p.x + fx * 3.4, G.p.y + 1.0, G.p.z + fz * 3.4, 24, 1.0, 0.95, 0.82, 2.6 + (dark * 1.6));
    pushDynLight(G.p.x - fx * 2.5, G.p.y + 0.9, G.p.z - fz * 2.5, 9, 1.0, 0.14, 0.25, G.braking ? 2.4 : 0.9);
    if (G.nitroActive) {
      pushDynLight(G.p.x - fx * 2.8, G.p.y + 0.5, G.p.z - fz * 2.8, 10, 0.25, 0.85, 1.0, 3.0);
    }
  }
  // 6. Szperacze helikopterów, koguty VOX i drony
  for (const n of G.press) {
    if (dynLightCount >= MAX_DYN_LIGHTS - 5) break;
    if (dist(n, G.p) > 55) continue;
    if (n.type === 4 && n.blind <= 0) {
      pushDynLight(n.x, 1.8, n.z, 22, 1.0, 0.92, 0.72, 3.4);
    } else if (n.type === 5) {
      const redBlue = sin(n.sirenPhase) > 0;
      pushDynLight(n.x, 2.4, n.z, 18, redBlue ? 1.0 : 0.2, 0.25, redBlue ? 0.45 : 1.0, 2.8);
    } else if (n.type === 3) {
      pushDynLight(n.x, n.y + 2, n.z, 14, 1.0, 0.25, 0.52, n.blind > 0 ? 0.8 : 2.1);
    }
  }
  // 7. Najbliższe latarnie i neony budynków
  const s = nearest(G.p);
  const neonStrength = 0.8 + dark * 1.85;
  const ac = rgb(palette[s.zone]);
  pushDynLight(s.x, 4.2, s.z - 15.5, 22, ac[0] / 255, ac[1] / 255, ac[2] / 255, neonStrength);
  for (const a of [-1, 1]) {
    if (dynLightCount >= MAX_DYN_LIGHTS) break;
    pushDynLight(s.x + a * 31, 5.2, s.z - 30, 24, 1.0, 0.82, 0.52, 0.45 + dark * 1.9);
  }
  // Pałac Gali — złote i różowe reflektory!
  const palace = sites[38];
  if (dist(G.p, palace) < 65 && dynLightCount < MAX_DYN_LIGHTS) {
    pushDynLight(palace.x, 7.5, palace.z - 22, 34, 1.0, 0.84, 0.42, 2.6);
  }
}

// ============================================================================
// Fizyka ruchu gracza i samochodów (Drift, Nitro, Zawieszenie, Kolizje)
// ============================================================================
function movement(dt) {
  const held = k => controls.keys.has(k);
  let x = (+held("KeyD") - +held("KeyA")) + controls.stickX;
  let z = (+held("KeyW") - +held("KeyS")) + controls.stickZ;
  const turn = +held("ArrowRight") - +held("ArrowLeft");
  const pitch = +held("ArrowUp") - +held("ArrowDown");
  const sens = prefs.sensitivity || 1.0;
  const invY = prefs.invertY ? -1 : 1;

  // POPRAWIONA OŚ PIONOWA: ruch myszą w GÓRĘ (dragY < 0) zmniejsza tilt = patrzenie w GÓRĘ!
  // Strzałka w GÓRĘ (pitch > 0) również zmniejsza tilt = patrzenie w GÓRĘ!
  G.tilt = clamp(G.tilt + controls.dragY * 0.0032 * sens * invY - pitch * dt * 1.05, -0.62, 0.90);
  const drive = G.car !== null;
  let dx = 0, dz = 0;

  if (drive) {
    const carObj = G.cars[G.car];
    const spec = carSpecs[carObj.specIdx || 0];
    const handbrake = held("Space");
    const wantNitro = (held("ShiftLeft") || held("ShiftRight") || held("Run")) && z > 0.05 && G.energy > 4;
    G.nitroActive = wantNitro;
    G.braking = z < -0.1 || handbrake;

    if (wantNitro) {
      G.energy = max(0, G.energy - dt * 24);
      const fx = sin(G.yaw), fz = cos(G.yaw);
      spawnParticle(G.p.x - fx * 2.25, G.p.y + 0.36, G.p.z - fz * 2.25, -fx * 5 + (random() - 0.5) * 0.8, 0.2 + random() * 0.5, -fz * 5 + (random() - 0.5) * 0.8, 0.22, 0.24, random() > 0.4 ? BLUE : CREAM, "flame");
    } else {
      G.energy = min(100, G.energy + dt * 11);
    }

    const boostMul = wantNitro ? 1.38 : 1.0;
    const maxFwd = spec.maxSpd * boostMul;
    const accelForce = spec.accel * (wantNitro ? 1.65 : 1.0);
    const drag = handbrake ? 3.8 : z ? 0.52 : 2.35;
    G.velocity += dt * (clamp(z, -1, 1) * accelForce - G.velocity * drag);
    G.velocity = clamp(G.velocity, -11, maxFwd);

    const steerInput = clamp(x + turn, -1, 1);
    G.steerAngle = damp(G.steerAngle || 0, steerInput, 11, dt);
    const speedFactor = min(1, abs(G.velocity) / 4.2);
    const turnRate = (abs(G.velocity) > 18 ? spec.turn * 0.72 : spec.turn) * (handbrake ? 1.48 : 1.0);
    const revSign = G.velocity < -0.5 ? -1 : 1;
    const yawDelta = dt * steerInput * turnRate * speedFactor * revSign;
    G.yaw += yawDelta;

    // Drift i poślizg boczny
    G.driftAmt = handbrake && abs(G.velocity) > 7 && abs(steerInput) > 0.2
      ? min(1, (G.driftAmt || 0) + dt * 4)
      : max(0, (G.driftAmt || 0) - dt * 3.5);
    const slip = G.driftAmt * steerInput * 0.28;
    const moveYaw = G.yaw - slip;

    if (prefs.autoCenterCar && abs(G.velocity) > 2 && !drag) {
      G.heading = damp(G.heading, G.yaw, 9, dt);
    }
    G.heading = G.yaw;
    G.slow = false;
    dx = sin(moveYaw) * G.velocity * dt;
    dz = cos(moveYaw) * G.velocity * dt;
    G.wheelSpin = (G.wheelSpin || 0) + dt * G.velocity * 2.4;

    // Dym z opon i czarne ślady podczas driftu
    if ((G.driftAmt > 0.25 || (handbrake && abs(G.velocity) > 10)) && !G.room) {
      const rx = cos(G.yaw), rz = -sin(G.yaw);
      const fx = sin(G.yaw), fz = cos(G.yaw);
      for (const s of [-1, 1]) {
        const wx = G.p.x - fx * 1.35 + rx * s * 0.92;
        const wz = G.p.z - fz * 1.35 + rz * s * 0.92;
        addSkid(wx, wz, G.yaw, 0.55);
        if (random() < 0.65) {
          spawnParticle(wx, 0.14, wz, (random() - 0.5) * 1.2, 0.8 + random() * 0.8, (random() - 0.5) * 1.2, 0.65, 0.38, "#e6dce8", "smoke");
        }
      }
      tireScreechSfx(G.driftAmt);
    }
    // Pochył nadwozia w zakręcie
    G.bodyRoll = damp(G.bodyRoll || 0, steerInput * clamp(abs(G.velocity) / 22, 0, 1) * 0.085, 8, dt);
    G.bodyPitch = damp(G.bodyPitch || 0, clamp(z * 0.035 - (handbrake ? 0.06 : 0), -0.08, 0.06), 7, dt);
  } else {
    G.nitroActive = false;
    G.braking = false;
    G.driftAmt = 0;
    G.yaw += dt * turn * 2.45 + controls.dragX * 0.0038 * sens;
    const size = max(1, hypot(x, z));
    x /= size; z /= size;
    G.slow = held("KeyC") || held("Crouch");
    const run = !G.slow && hypot(x, z) > 0.1 && (held("ShiftLeft") || held("ShiftRight") || held("Run")) && G.energy > 0;
    if (G.energy < 1) G.tired = true;
    if (G.energy > 24) G.tired = false;
    const sprint = run && !G.tired;
    G.sprinting = sprint;
    G.energy = clamp(G.energy + dt * (sprint ? -7.5 : 10.5), 0, 100);
    const pace = (G.room ? 4.1 : G.slow ? 2.55 : sprint ? 8.9 : 4.95) * dt;
    dx = (x * cos(G.yaw) + z * sin(G.yaw)) * pace;
    dz = (z * cos(G.yaw) - x * sin(G.yaw)) * pace;
    if (hypot(dx, dz) > 0.001) {
      G.heading += rad(atan2(dx, dz) - G.heading) * min(1, dt * 15);
    }
  }

  controls.dragX = controls.dragY = 0;
  const p = G.p, ox = p.x, oz = p.z;

  if (G.room) {
    const free = (rx, rz) => !(
      (rx < -6.5 && rz > -5.3 && rz < -3.76) ||
      (rx > 3.37 && rx < 6.65 && rz > -4.85 && rz < -3.86) ||
      (rx < -1.68 && rx > -6.3 && rz > 3.88 && rz < 5.64) ||
      (rx > 5.16 && rz > 5.9) ||
      (abs(rx) > 6.9 && rz > -0.04 && rz < 5.1) ||
      (rx < -2.6 && rz > 6.56)
    );
    if (free(p.x + dx, p.z)) p.x = clamp(p.x + dx, -8.6, 8.6);
    if (free(p.x, p.z + dz)) p.z = clamp(p.z + dz, -8.6, 8.6);
  } else if (G.roof) {
    p.x = clamp(p.x + dx, G.roof.x - 14.2, G.roof.x + 14.2);
    p.z = clamp(p.z + dz, G.roof.z - 12.2, G.roof.z + 12.2);
  } else {
    const r = drive ? 1.25 : 0.38;
    let collided = false;
    if (!obstruct(p.x + dx, p.z, r)) p.x += dx; else collided = true;
    if (!obstruct(p.x, p.z + dz, r)) p.z += dz; else collided = true;
    if (drive && collided && abs(G.velocity) > 7) {
      shake = max(shake, 0.22);
      spawnBurst(p.x + sin(G.yaw) * 1.6, 0.7, p.z + cos(G.yaw) * 1.6, 12, GOLD, 7, 0.45, 0.14, "spark");
      impactSfx(abs(G.velocity));
    }
  }

  G.speed = hypot(p.x - ox, p.z - oz) / max(0.0001, dt);
  G.meters += G.speed * dt;
  G.walk += dt * G.speed * 2.15;

  if (drive) {
    if (G.speed < abs(G.velocity) * 0.35) G.velocity *= 0.62;
    G.cars[G.car].x = p.x;
    G.cars[G.car].z = p.z;
    G.cars[G.car].y = p.y;
    G.cars[G.car].angle = G.yaw;
  }

  if (!G.ground) {
    G.vy -= 17.5 * dt;
    p.y += G.vy * dt;
    const floorY = G.roof?.h || 0;
    if (p.y <= floorY) {
      G.ground = true;
      p.y = floorY;
      G.landDip = 0.22;
      if (!G.room) tone(95, 0.08, 0, 0.05);
    }
  }
  if (G.landDip > 0) G.landDip = max(0, G.landDip - dt * 1.5);
}

// --- MODULE: 05_textures.js ---
// ============================================================================
// 05_textures.js — Proceduralne tekstury PBR 512×512 (asfalt, fasady, marmur, piasek, woda, drewno)
// Zero plików zewnętrznych — wszystkie tekstury generowane w locie do WebGLTexture!
// ============================================================================

const texBank = {};
let texReady = false;

function mkCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function uploadTexture(glCtx, canvasEl, repeat = true, anisoExt = null) {
  const tex = glCtx.createTexture();
  glCtx.bindTexture(glCtx.TEXTURE_2D, tex);
  glCtx.texImage2D(glCtx.TEXTURE_2D, 0, glCtx.RGBA, glCtx.RGBA, glCtx.UNSIGNED_BYTE, canvasEl);
  glCtx.generateMipmap(glCtx.TEXTURE_2D);
  glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_S, repeat ? glCtx.REPEAT : glCtx.CLAMP_TO_EDGE);
  glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_T, repeat ? glCtx.REPEAT : glCtx.CLAMP_TO_EDGE);
  glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MIN_FILTER, glCtx.LINEAR_MIPMAP_LINEAR);
  glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MAG_FILTER, glCtx.LINEAR);
  if (anisoExt) {
    const maxA = min(8, glCtx.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4);
    glCtx.texParameterf(glCtx.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxA);
  }
  return tex;
}

// 1. Realistyczny asfalt z kruszywem, pęknięciami, śladami opon i subtelną wilgocią
function genAsphaltTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const img = g.createImageData(512, 512), d = img.data;
  const rng = randomSeries(10101);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const n1 = sin(x * 0.049) * cos(y * 0.049) * 8;
      const n2 = sin(x * 0.14 + y * 0.09) * 5;
      const grit = (rng() - 0.5) * 26;
      const spark = rng() > 0.985 ? 28 : 0;
      const base = clamp(50 + n1 + n2 + grit + spark, 24, 108);
      d[i] = base;
      d[i + 1] = clamp(base + 1, 24, 110);
      d[i + 2] = clamp(base + 9, 28, 120);
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // Lekkie pasy zużycia opon
  for (const lane of [95, 165, 345, 415]) {
    const gr = g.createLinearGradient(lane - 28, 0, lane + 28, 0);
    gr.addColorStop(0, "rgba(18,18,24,0)");
    gr.addColorStop(0.5, "rgba(14,14,22,0.28)");
    gr.addColorStop(1, "rgba(18,18,24,0)");
    g.fillStyle = gr;
    g.fillRect(lane - 28, 0, 56, 512);
  }
  // Subtelne pęknięcia asfaltu i łaty smołowe
  g.strokeStyle = "rgba(18,17,22,0.52)";
  g.lineWidth = 1.4;
  for (let k = 0; k < 14; k++) {
    let cx = rng() * 512, cy = rng() * 512;
    g.beginPath();
    g.moveTo(cx, cy);
    for (let s = 0; s < 12; s++) {
      cx += (rng() - 0.5) * 28;
      cy += (rng() - 0.5) * 28;
      g.lineTo(cx, cy);
    }
    g.stroke();
  }
  return c;
}

// 2. Realistyczny chodnik z płyt kamiennych / betonu Miami Beach
function genSidewalkTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const rng = randomSeries(20202);
  g.fillStyle = "#b8a89d";
  g.fillRect(0, 0, 512, 512);
  const cols = 4, rows = 4;
  const tw = 512 / cols, th = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const shade = 166 + floor((rng() - 0.5) * 26);
      const warm = floor((rng() - 0.5) * 14);
      g.fillStyle = "rgb(" + (shade + warm) + "," + (shade - 4 + warm * 0.4) + "," + (shade - 12) + ")";
      g.fillRect(k * tw + 3, r * th + 3, tw - 6, th - 6);
      // Delikatny szum na płycie
      for (let p = 0; p < 160; p++) {
        const px = k * tw + 4 + rng() * (tw - 8);
        const py = r * th + 4 + rng() * (th - 8);
        g.fillStyle = rng() > 0.5 ? "rgba(255,248,236,0.09)" : "rgba(40,32,28,0.09)";
        g.fillRect(px, py, 2 + rng() * 3, 2 + rng() * 3);
      }
      // Fuga z lekkim cieniem
      g.strokeStyle = "rgba(58,48,46,0.58)";
      g.lineWidth = 3;
      g.strokeRect(k * tw + 1.5, r * th + 1.5, tw - 3, th - 3);
      g.strokeStyle = "rgba(255,246,232,0.22)";
      g.lineWidth = 1;
      g.strokeRect(k * tw + 4, r * th + 4, tw - 8, th - 8);
    }
  }
  return c;
}

// 3. Realistyczna tekstura fasady szklanego wieżowca (zasłony, pokoje, odbicia, ramy!)
function genGlassTowerTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const rng = randomSeries(30303);
  g.fillStyle = "#182436";
  g.fillRect(0, 0, 512, 512);
  const cols = 8, rows = 8;
  const cw = 512 / cols, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // Pas między kondygnacjami (spandrel)
    g.fillStyle = "#26344a";
    g.fillRect(0, r * rh, 512, 12);
    g.fillStyle = "#3a4c66";
    g.fillRect(0, r * rh + 12, 512, 2);
    for (let k = 0; k < cols; k++) {
      const x = k * cw + 4, y = r * rh + 14;
      const w = cw - 8, h = rh - 18;
      const lit = rng();
      if (lit > 0.56) {
        // Wnętrze oświetlonego apartamentu / biura
        const warm = rng();
        const topC = warm > 0.65 ? "#f5c582" : warm > 0.3 ? "#a6d8ed" : "#f29fb5";
        const botC = warm > 0.65 ? "#6e432d" : warm > 0.3 ? "#2b4d63" : "#4d233a";
        const wg = g.createLinearGradient(x, y, x, y + h);
        wg.addColorStop(0, topC);
        wg.addColorStop(0.55, botC);
        wg.addColorStop(1, "#141a26");
        g.fillStyle = wg;
        g.fillRect(x, y, w, h);
        // Żaluzje / zasłony
        if (rng() > 0.45) {
          g.fillStyle = "rgba(18,22,34,0.45)";
          g.fillRect(x, y, w * (0.25 + rng() * 0.2), h);
          g.fillRect(x + w * 0.78, y, w * 0.22, h);
        }
        // Sylwetka biurka / lampy
        g.fillStyle = "rgba(255,244,214,0.32)";
        g.fillRect(x + w * 0.38, y + h * 0.16, w * 0.24, 4);
        g.fillStyle = "rgba(14,16,28,0.5)";
        g.fillRect(x + w * 0.1, y + h * 0.68, w * 0.8, h * 0.32);
      } else {
        // Ciemna szyba odbijająca niebo zachodu słońca!
        const wg = g.createLinearGradient(x, y, x + w, y + h);
        wg.addColorStop(0, "#3b5278");
        wg.addColorStop(0.45, "#1f2e47");
        wg.addColorStop(1, "#121a2b");
        g.fillStyle = wg;
        g.fillRect(x, y, w, h);
        // Diagonalny blik na szkle
        g.fillStyle = "rgba(255,198,168,0.09)";
        g.beginPath();
        g.moveTo(x, y + h * 0.5);
        g.lineTo(x + w * 0.65, y);
        g.lineTo(x + w, y);
        g.lineTo(x + w * 0.25, y + h);
        g.closePath();
        g.fill();
      }
      // Rama aluminiowa
      g.strokeStyle = "#111722";
      g.lineWidth = 2.5;
      g.strokeRect(x, y, w, h);
    }
  }
  return c;
}

// 4. Tekstura fasady Art Deco / Hotel Miami (tynk, okiennice, gzymsy, loggie)
function genStuccoFacadeTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const rng = randomSeries(40404);
  g.fillStyle = "#e6d8cc";
  g.fillRect(0, 0, 512, 512);
  // Ziarnistość tynku
  for (let i = 0; i < 6500; i++) {
    const px = rng() * 512, py = rng() * 512;
    g.fillStyle = rng() > 0.5 ? "rgba(255,250,240,0.12)" : "rgba(120,96,86,0.08)";
    g.fillRect(px, py, 2 + rng() * 3, 2 + rng() * 3);
  }
  const cols = 4, rows = 4;
  const cw = 512 / cols, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // Gzyms poziomy między piętrami
    g.fillStyle = "#f2e7dc";
    g.fillRect(0, r * rh, 512, 10);
    g.fillStyle = "rgba(80,58,52,0.22)";
    g.fillRect(0, r * rh + 10, 512, 5);
    for (let k = 0; k < cols; k++) {
      const wx = k * cw + 28, wy = r * rh + 28;
      const ww = cw - 56, wh = rh - 44;
      // Wnęka okienna z cieniem
      g.fillStyle = "rgba(62,42,40,0.34)";
      g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // Szyba
      const isLit = rng() > 0.54;
      const wg = g.createLinearGradient(wx, wy, wx, wy + wh);
      if (isLit) {
        wg.addColorStop(0, "#ffe4ad");
        wg.addColorStop(0.55, "#b86b49");
        wg.addColorStop(1, "#3d2224");
      } else {
        wg.addColorStop(0, "#3b4f6e");
        wg.addColorStop(0.6, "#1f2b3d");
        wg.addColorStop(1, "#121824");
      }
      g.fillStyle = wg;
      g.fillRect(wx, wy, ww, wh);
      // Krzyż okienny / szprosy
      g.fillStyle = "#f5ece0";
      g.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      g.fillRect(wx, wy + wh * 0.45, ww, 4);
      // Parapet i barierka balkonu
      g.fillStyle = "#dfd2c4";
      g.fillRect(wx - 8, wy + wh - 2, ww + 16, 10);
      g.strokeStyle = "rgba(38,34,46,0.65)";
      g.lineWidth = 2;
      g.strokeRect(wx - 6, wy + wh * 0.65, ww + 12, wh * 0.35);
      for (let b = 0; b <= 5; b++) {
        const bx = wx - 4 + (b / 5) * (ww + 8);
        g.beginPath(); g.moveTo(bx, wy + wh * 0.65); g.lineTo(bx, wy + wh); g.stroke();
      }
    }
  }
  return c;
}

// 5. Polerowany żyłkowany marmur (wnętrza hoteli i pałacu gali)
function genMarbleTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const img = g.createImageData(512, 512), d = img.data;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const t = sin(x * 0.025 + y * 0.018 + sin(x * 0.06 - y * 0.04) * 2.1);
      const vein = pow(abs(t), 0.25);
      const tileEdge = (x % 128 < 2 || y % 128 < 2) ? 0.72 : 1.0;
      const r = clamp((198 + 42 * vein) * tileEdge, 0, 255);
      const gr = clamp((178 + 38 * vein) * tileEdge, 0, 255);
      const b = clamp((166 + 34 * vein) * tileEdge, 0, 255);
      d[i] = r; d[i + 1] = gr; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// 6. Ciepły piasek z falami wiatru
function genSandTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const img = g.createImageData(512, 512), d = img.data;
  const rng = randomSeries(60606);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const ripple = sin(y * 0.14 + sin(x * 0.03) * 2.4) * 10;
      const grain = (rng() - 0.5) * 18;
      d[i] = clamp(228 + ripple + grain, 180, 252);
      d[i + 1] = clamp(188 + ripple * 0.8 + grain, 140, 224);
      d[i + 2] = clamp(134 + ripple * 0.6 + grain, 90, 174);
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// 7. Deski molo / promenady
function genWoodTex() {
  const c = mkCanvas(512, 512), g = c.getContext("2d");
  const rng = randomSeries(70707);
  g.fillStyle = "#7a533c";
  g.fillRect(0, 0, 512, 512);
  const planks = 8, ph = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const shade = 112 + floor((rng() - 0.5) * 32);
    g.fillStyle = "rgb(" + (shade + 22) + "," + (shade - 6) + "," + (shade - 28) + ")";
    g.fillRect(0, p * ph + 2, 512, ph - 4);
    for (let k = 0; k < 28; k++) {
      g.fillStyle = rng() > 0.5 ? "rgba(255,220,185,0.06)" : "rgba(38,20,12,0.12)";
      g.fillRect(0, p * ph + 2 + rng() * (ph - 4), 512, 1 + rng() * 2);
    }
    g.fillStyle = "rgba(26,14,10,0.65)";
    g.fillRect(0, p * ph, 512, 3);
  }
  return c;
}

// 8. Tekstura czerwonego dywanu / tkaniny welurowej
function genCarpetTex() {
  const c = mkCanvas(256, 256), g = c.getContext("2d");
  const rng = randomSeries(80808);
  g.fillStyle = "#961538";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    g.fillStyle = rng() > 0.5 ? "rgba(255,90,120,0.09)" : "rgba(40,4,18,0.14)";
    g.fillRect(rng() * 256, rng() * 256, 2, 2);
  }
  // Delikatny złoty wzór art deco
  g.strokeStyle = "rgba(255,212,120,0.22)";
  g.lineWidth = 2;
  for (let i = 0; i < 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 32); g.lineTo(i, 64); g.stroke();
  }
  return c;
}

function initAllTextures(glCtx) {
  const aniso = glCtx.getExtension("EXT_texture_filter_anisotropic") ||
                glCtx.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
  texBank.asphalt = uploadTexture(glCtx, genAsphaltTex(), true, aniso);
  texBank.sidewalk = uploadTexture(glCtx, genSidewalkTex(), true, aniso);
  texBank.glass = uploadTexture(glCtx, genGlassTowerTex(), true, aniso);
  texBank.stucco = uploadTexture(glCtx, genStuccoFacadeTex(), true, aniso);
  texBank.marble = uploadTexture(glCtx, genMarbleTex(), true, aniso);
  texBank.sand = uploadTexture(glCtx, genSandTex(), true, aniso);
  texBank.wood = uploadTexture(glCtx, genWoodTex(), true, aniso);
  texBank.carpet = uploadTexture(glCtx, genCarpetTex(), true, aniso);
  texReady = true;
}

// --- MODULE: 05b_shaders.js ---
// ============================================================================
// 05b_shaders.js — WebGL PBR z 8 teksturami 512px, cieniami PCF, Bloom, ACES
// POPRAWKA: Idealna synchronizacja kąta pitch nieba ze światem 3D!
// ============================================================================

const VERT_STRIDE = 14; // x,y,z, nx,ny,nz, r,g,b, u,v, matId, extra, ao

const SKY_VS = \`
attribute vec2 aPos;
varying vec2 vUv;
void main(){
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
\`;

const SKY_FS = \`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uDark;
uniform float uRain;
uniform float uYaw;
uniform float uPitch;
uniform float uFovScale;
uniform float uRoll;
uniform float uLightning;
uniform vec3 uFog;
uniform vec3 uSunDir;
uniform float uRoom;

float hash(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p){
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for(int i = 0; i < 5; i++){
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

void main(){
  if(uRoom > 0.5){
    vec3 indoor = mix(vec3(0.07, 0.05, 0.11), vec3(0.14, 0.09, 0.17), vUv.y);
    gl_FragColor = vec4(indoor, 1.0);
    return;
  }

  vec2 ndc = vUv * 2.0 - 1.0;
  float aspect = uRes.x / max(1.0, uRes.y);
  // Odwrotny Dutch roll dla idealnej zgodności z WORLD_VS
  float cr = cos(-uRoll), sr = sin(-uRoll);
  vec2 rxy = vec2(ndc.x * aspect * uFovScale, ndc.y * uFovScale);
  rxy = vec2(rxy.x * cr - rxy.y * sr, rxy.x * sr + rxy.y * cr);

  vec3 dirLocal = normalize(vec3(rxy.x, rxy.y, 1.0));
  // POPRAWIONY ZNAK uPitch: +uPitch = patrzenie w dół (identycznie jak WORLD_VS!)
  float cp = cos(uPitch), sp = sin(uPitch);
  vec3 dirP = vec3(
    dirLocal.x,
    dirLocal.y * cp - dirLocal.z * sp,
    dirLocal.y * sp + dirLocal.z * cp
  );
  float cy = cos(uYaw), sy = sin(uYaw);
  vec3 rd = normalize(vec3(
    dirP.x * cy + dirP.z * sy,
    dirP.y,
    -dirP.x * sy + dirP.z * cy
  ));

  float h = clamp(rd.y, -0.35, 1.0);
  float skyT = pow(max(0.0, h), 0.52);

  // Żywa, realistyczna paleta GTA VI (Leonida / Vice City golden hour -> magenta -> noc)
  vec3 dayZen = vec3(0.18, 0.34, 0.68);
  vec3 dayMid = vec3(0.76, 0.48, 0.62);
  vec3 dayHor = vec3(1.0, 0.68, 0.44);

  vec3 niteZen = vec3(0.025, 0.04, 0.12);
  vec3 niteMid = vec3(0.14, 0.10, 0.28);
  vec3 niteHor = vec3(0.32, 0.18, 0.38);

  vec3 zen = mix(dayZen, niteZen, uDark);
  vec3 mid = mix(dayMid, niteMid, uDark);
  vec3 hor = mix(dayHor, niteHor, uDark);
  if(uRain > 0.1){
    vec3 storm = vec3(0.12, 0.14, 0.23);
    zen = mix(zen, storm * 0.7, uRain * 0.75);
    mid = mix(mid, storm * 1.15, uRain * 0.68);
    hor = mix(hor, vec3(0.28, 0.26, 0.38), uRain * 0.68);
  }

  vec3 col = mix(hor, mid, smoothstep(-0.01, 0.26, h));
  col = mix(col, zen, smoothstep(0.20, 0.85, skyT));

  // Realistyczna łuna Mie scattering wokół słońca / księżyca
  vec3 sunDir = normalize(uSunDir);
  float sunDot = max(0.0, dot(rd, sunDir));
  float mie = pow(sunDot, 6.0) * (1.0 - uRain * 0.72);
  vec3 sunCol = mix(vec3(1.0, 0.72, 0.42), vec3(0.65, 0.84, 1.0), smoothstep(0.55, 0.95, uDark));
  col += sunCol * mie * mix(0.75, 0.28, uDark);
  col += sunCol * pow(sunDot, 48.0) * 0.95 * (1.0 - uRain * 0.88);

  // Tarcza słońca / księżyca
  float disc = smoothstep(0.9962, 0.9980, sunDot) * (1.0 - uRain * 0.9);
  if(disc > 0.01 && h > -0.02){
    vec3 core = mix(vec3(1.5, 1.25, 0.85), vec3(1.2, 1.28, 1.4), smoothstep(0.55, 0.95, uDark));
    col = mix(col, core, disc);
  }

  // Realistyczne chmury FBM z podświetlonymi brzegami
  if(h > 0.008){
    vec2 cuv = rd.xz / (h + 0.18) * 1.15 + vec2(uTime * 0.011, uTime * 0.005);
    float c1 = fbm(cuv * 1.1);
    float c2 = fbm(cuv * 2.4 - vec2(uTime * 0.015, 0.0));
    float cl = smoothstep(0.45 - uRain * 0.18, 0.80, c1 * 0.70 + c2 * 0.36);
    float rim = smoothstep(0.32, 0.65, 1.0 - c2);
    vec3 clDark = mix(vec3(0.44, 0.30, 0.44), vec3(0.09, 0.09, 0.18), uDark);
    vec3 clLit = mix(vec3(1.08, 0.74, 0.56), vec3(0.52, 0.30, 0.52), uDark);
    vec3 clCol = mix(clDark, clLit, clamp(pow(sunDot, 1.8) * 0.9 + rim * 0.35, 0.0, 1.0));
    col = mix(col, clCol, cl * smoothstep(0.008, 0.15, h) * (0.68 + uRain * 0.28));
  }

  // Gwiazdy w nocy
  if(uDark > 0.22 && h > 0.05){
    vec2 starUv = vec2(atan(rd.x, rd.z) * 20.0, h * 40.0);
    vec2 id = floor(starUv);
    vec2 gv = fract(starUv) - 0.5;
    float rnd = hash(id);
    if(rnd > 0.885){
      float tw = 0.65 + 0.35 * sin(uTime * 2.4 + rnd * 91.0);
      float star = smoothstep(0.11, 0.015, length(gv)) * tw;
      col += mix(vec3(1.0, 0.9, 0.78), vec3(0.75, 0.9, 1.0), fract(rnd * 11.3))
        * star * smoothstep(0.22, 0.72, uDark) * (1.0 - uRain * 0.9) * smoothstep(0.05, 0.28, h);
    }
  }

  // Odległe reflektory premiery
  float ang = atan(rd.x, rd.z);
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float bAng = sin(uTime * (0.28 + fi * 0.09) + fi * 2.2) * 1.3;
    float dA = abs(atan(sin(ang - bAng), cos(ang - bAng)));
    float beam = exp(-dA * 44.0) * smoothstep(0.0, 0.12, h) * smoothstep(0.85, 0.14, h);
    vec3 bc = i == 0 ? vec3(1.0, 0.88, 0.62) : (i == 1 ? vec3(1.0, 0.42, 0.68) : vec3(0.38, 0.86, 1.0));
    col += bc * beam * (0.06 + uDark * 0.14);
  }

  // Błyskawica
  col += vec3(0.76, 0.86, 1.0) * uLightning * 0.85;

  // Odległy ocean poniżej horyzontu z realistycznym odbiciem słońca
  if(h < 0.0){
    vec2 wuv = rd.xz / max(0.025, -h) * 0.35;
    float w1 = sin(wuv.x * 12.0 + uTime * 2.2) * cos(wuv.y * 10.0 - uTime * 1.7);
    float w2 = sin(wuv.x * 23.0 - uTime * 2.9 + wuv.y * 14.0);
    float wave = w1 * 0.65 + w2 * 0.35;
    vec3 ocean = mix(vec3(0.07, 0.29, 0.44), vec3(0.02, 0.07, 0.15), uDark);
    float refl = pow(max(0.0, dot(normalize(vec3(rd.x, -rd.y, rd.z)), sunDir)), 36.0);
    ocean += sunCol * refl * (1.0 + wave * 0.45) * 1.6;
    ocean += vec3(0.04, 0.14, 0.18) * wave * 0.2;
    col = mix(hor * 0.9, ocean, smoothstep(0.0, 0.16, -h));
  }

  col = mix(col, uFog / 255.0, smoothstep(0.07, -0.02, h) * 0.55);
  gl_FragColor = vec4(col, 1.0);
}
\`;

// ============================================================================
// Shadow Map Pass
// ============================================================================
const SHADOW_VS = \`
attribute vec3 aPos;
uniform mat4 uLightVP;
void main(){
  gl_Position = uLightVP * vec4(aPos, 1.0);
}
\`;
const SHADOW_FS = \`
precision mediump float;
void main(){
  gl_FragColor = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0);
}
\`;

// ============================================================================
// Główny PBR World Shader z 8 teksturami 512px i dynamicznymi światłami!
// ============================================================================
const WORLD_VS = \`
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec3 aCol;
attribute vec2 aUv;
attribute vec3 aMat;

uniform vec3 uEye;
uniform vec4 uAxes;
uniform vec4 uLens;
uniform float uTime;
uniform float uRoll;
uniform mat4 uLightVP;
uniform float uUseShadow;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUv;
varying vec3 vMat;
varying vec4 vShadowCoord;

void main(){
  vec3 pos = aPos;
  // Delikatny wiatr w liściach palm i koronach drzew
  if(abs(aMat.x - 8.0) < 0.25 && aMat.z > 0.2){
    float sway = sin(uTime * 1.8 + pos.x * 0.32 + pos.z * 0.27) * aMat.z * 0.28;
    pos.x += sway;
    pos.z += cos(uTime * 1.3 + pos.x * 0.22) * aMat.z * 0.14;
  }

  vec3 d = pos - uEye;
  float x = d.x * uAxes.y - d.z * uAxes.x;
  float z = d.x * uAxes.x + d.z * uAxes.y;
  float depth = z * uAxes.z - d.y * uAxes.w;
  float height = d.y * uAxes.z + z * uAxes.w;

  float cr = cos(uRoll), sr = sin(uRoll);
  float rx = x * cr - height * sr;
  float ry = x * sr + height * cr;

  gl_Position = vec4(
    rx * uLens.x + depth * uLens.z,
    ry * uLens.y + depth * uLens.w,
    depth * 1.00035 - 0.16,
    depth
  );

  vWorldPos = pos;
  vNormal = normalize(aNorm);
  vColor = aCol;
  vUv = aUv;
  vMat = aMat;
  vShadowCoord = (uUseShadow > 0.5) ? (uLightVP * vec4(pos, 1.0)) : vec4(0.0);
}
\`;

const WORLD_FS = \`
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vUv;
varying vec3 vMat;
varying vec4 vShadowCoord;

uniform vec3 uEye;
uniform vec3 uFog;
uniform float uLight;
uniform float uDark;
uniform float uRain;
uniform float uTime;
uniform float uRefl;
uniform float uPbr;
uniform float uDrawMax;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uGroundCol;
uniform float uLightning;
uniform float uRoom;

uniform sampler2D uTexAsphalt;
uniform sampler2D uTexSidewalk;
uniform sampler2D uTexGlass;
uniform sampler2D uTexStucco;
uniform sampler2D uTexMarble;
uniform sampler2D uTexSand;
uniform sampler2D uTexWood;
uniform sampler2D uTexCarpet;

uniform int uNumLights;
uniform vec4 uLightPos[16];
uniform vec4 uLightCol[16];

uniform sampler2D uShadowMap;
uniform float uUseShadow;
uniform float uShadowSize;

float hash21(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float vnoise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float calcShadow(vec4 sc, float ndl){
  if(uUseShadow < 0.5) return 1.0;
  vec3 p = sc.xyz / max(0.0001, sc.w);
  p = p * 0.5 + 0.5;
  if(p.x < 0.01 || p.x > 0.99 || p.y < 0.01 || p.y > 0.99 || p.z > 0.99) return 1.0;
  float bias = max(0.0018, 0.0052 * (1.0 - ndl));
  float texel = 1.0 / max(256.0, uShadowSize);
  float lit = 0.0;
  for(int x = -1; x <= 1; x++){
    for(int y = -1; y <= 1; y++){
      float d = texture2D(uShadowMap, p.xy + vec2(float(x), float(y)) * texel * 1.4).r;
      lit += (p.z - bias <= d) ? 1.0 : 0.0;
    }
  }
  return mix(0.42, 1.0, lit / 9.0);
}

void main(){
  float matId = vMat.x;
  float extra = vMat.y;
  float ao = max(0.36, vMat.z > 0.01 ? vMat.z : 1.0);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uEye - vWorldPos);
  vec3 albedo = vColor;
  float rough = 0.65;
  float metal = 0.0;
  float emissive = 0.0;
  vec3 emissiveCol = vec3(0.0);

  vec2 gp = vWorldPos.xz;
  // Tri-planar UV dla pionowych ścian budynków (żeby okna były ZAWSZE prosto i ostro!)
  vec2 wallUv = vec2(abs(N.x) > abs(N.z) ? vWorldPos.z : vWorldPos.x, vWorldPos.y) * 0.095;

  // ========== 1: ASFALT (tekstura 512px + kałuże + odbicia) ==========
  if(abs(matId - 1.0) < 0.35){
    vec3 tx = texture2D(uTexAsphalt, gp * 0.075).rgb;
    albedo = mix(albedo, tx * 1.08, 0.85);
    rough = 0.78;
    if(uPbr > 0.5){
      float wetMask = uRain * 0.88 + 0.16 * (uRefl > 1.5 ? 1.0 : 0.0);
      float puddle = smoothstep(0.46, 0.66, vnoise(gp * 0.13 + vec2(3.1, 7.2))) * wetMask;
      rough = mix(rough, 0.08, puddle);
      albedo *= mix(1.0, 0.68, puddle * 0.6);
      if(puddle > 0.1 && uPbr > 1.5){
        float rip = sin(length(fract(gp * 0.42) - 0.5) * 44.0 - uTime * 9.0) * uRain * 0.07 * puddle;
        N = normalize(N + vec3(rip, 0.0, -rip));
      }
      if(uRefl > 0.5){
        float fres = pow(1.0 - max(0.0, dot(N, V)), 3.2);
        vec3 reflCol = mix(uSkyCol * 1.05, vec3(0.95, 0.36, 0.62), 0.32 * uDark);
        albedo += reflCol * fres * (puddle * 0.6 + uRain * 0.24 + 0.07) * (uRefl / 3.0);
      }
    }
  }
  // ========== 2: CHODNIK (tekstura płyt kamiennych 512px) ==========
  else if(abs(matId - 2.0) < 0.35){
    vec3 tx = texture2D(uTexSidewalk, gp * 0.14).rgb;
    albedo = mix(albedo, tx * vColor * 1.25, 0.78);
    rough = mix(0.72, 0.22, uRain * 0.55);
  }
  // ========== 3: SZKLANY WIEŻOWIEC / SZYBA (tekstura 512px + odbicia!) ==========
  else if(abs(matId - 3.0) < 0.35){
    vec3 tx = texture2D(uTexGlass, wallUv * 1.2).rgb;
    float lum = dot(tx, vec3(0.3, 0.59, 0.11));
    albedo = mix(albedo * 0.45, tx, abs(N.y) < 0.5 ? 0.92 : 0.35);
    rough = 0.08;
    metal = 0.52;
    float fres = pow(1.0 - max(0.0, dot(N, V)), 3.4);
    albedo = mix(albedo, uSkyCol * 1.28 + vec3(0.18, 0.14, 0.28), fres * (0.42 + 0.4 * (uRefl / 3.0)));
    if(abs(N.y) < 0.5 && lum > 0.44){
      emissive = (0.18 + 0.78 * uDark) * (lum - 0.35) * 1.2;
      emissiveCol = tx;
    }
  }
  // ========== 4: LAKIER SAMOCHODOWY / CHROM / METAL ==========
  else if(abs(matId - 4.0) < 0.35){
    rough = 0.14;
    metal = 0.78;
    float fres = pow(1.0 - max(0.0, dot(N, V)), 2.8);
    albedo = mix(albedo, uSkyCol * 1.25 + uSunCol * 0.35, fres * (0.34 + 0.36 * (uRefl / 3.0)));
  }
  // ========== 5: EMISYJNY NEON / REFLEKTORY ==========
  else if(abs(matId - 5.0) < 0.35){
    emissive = 1.25 + extra * 1.05;
    emissiveCol = albedo;
  }
  // ========== 6: OCEAN / BASEN (realistyczne fale + piana!) ==========
  else if(abs(matId - 6.0) < 0.35){
    rough = 0.05;
    metal = 0.35;
    float wx = sin(gp.x * 0.95 + uTime * 2.2) * cos(gp.y * 0.85 - uTime * 1.6);
    float wy = cos(gp.x * 1.6 - uTime * 1.9) * sin(gp.y * 1.4 + uTime * 2.4);
    N = normalize(N + vec3(wx * 0.16, 0.0, wy * 0.16));
    float fres = pow(1.0 - max(0.0, dot(N, V)), 2.8);
    vec3 deep = mix(vec3(0.06, 0.42, 0.56), vec3(0.02, 0.10, 0.22), uDark);
    albedo = mix(deep, uSkyCol * 1.35 + uSunCol * 0.35, fres * 0.76);
    // Piana fal przy linii brzegowej plaży
    float shoreDist = abs(gp.y + 276.0);
    if(shoreDist < 12.0){
      float foam = smoothstep(0.55, 0.82, sin(shoreDist * 1.5 - uTime * 2.6 + wx * 2.0) * 0.5 + 0.5);
      albedo = mix(albedo, vec3(0.95, 0.97, 1.0), foam * (1.0 - shoreDist / 12.0) * 0.7);
    }
  }
  // ========== 7: MARMUR (tekstura 512px) ==========
  else if(abs(matId - 7.0) < 0.35){
    vec3 tx = texture2D(uTexMarble, gp * 0.18).rgb;
    albedo = mix(albedo, tx * vColor * 1.15, 0.82);
    rough = 0.16;
  }
  // ========== 8: LIŚCIE / PALMY ==========
  else if(abs(matId - 8.0) < 0.35){
    rough = 0.52;
    float back = pow(max(0.0, dot(V, -uSunDir)), 2.2);
    albedo += vec3(0.24, 0.38, 0.12) * back * (1.0 - uDark * 0.65);
  }
  // ========== 9: PIASEK (tekstura 512px) ==========
  else if(abs(matId - 9.0) < 0.35){
    vec3 tx = texture2D(uTexSand, gp * 0.09).rgb;
    albedo = mix(albedo, tx, 0.88);
    rough = 0.92;
  }
  // ========== 10: DYWAN / TKANINA (tekstura 256px) ==========
  else if(abs(matId - 10.0) < 0.35){
    vec3 tx = texture2D(uTexCarpet, gp * 0.35).rgb;
    albedo = mix(albedo, vColor * (0.72 + tx * 0.55), 0.55);
    rough = 0.9;
  }
  // ========== 11: FASADA ART DECO / HOTEL (tekstura 512px z balkonami i oknami!) ==========
  else if(abs(matId - 11.0) < 0.35){
    vec3 tx = texture2D(uTexStucco, wallUv).rgb;
    float lum = dot(tx, vec3(0.3, 0.59, 0.11));
    albedo = mix(albedo, tx * vColor * 1.18, 0.88);
    rough = 0.58;
    if(abs(N.y) < 0.5 && lum > 0.64 && tx.r > tx.b * 1.25){
      emissive = (0.14 + 0.68 * uDark) * 0.55;
      emissiveCol = tx;
    }
  }
  // ========== 12: DREWNO / MOLO (tekstura 512px) ==========
  else if(abs(matId - 12.0) < 0.35){
    vec3 tx = texture2D(uTexWood, gp * 0.25).rgb;
    albedo = mix(albedo, tx * 1.05, 0.86);
    rough = 0.7;
  }

  // ========== OŚWIETLENIE PBR ==========
  vec3 totalLight = vec3(0.0);
  if(emissive < 0.95){
    float hemi = N.y * 0.5 + 0.5;
    vec3 ambient = mix(uGroundCol, uSkyCol, hemi) * (0.48 + uLight * 0.48) * ao;
    if(uRoom > 0.5) ambient = mix(vec3(0.24, 0.17, 0.28), vec3(0.48, 0.35, 0.44), hemi) * ao;

    float ndl = max(0.0, dot(N, uSunDir));
    float wrap = max(0.0, (dot(N, uSunDir) + 0.30) / 1.30);
    float sh = uRoom > 0.5 ? 1.0 : calcShadow(vShadowCoord, ndl);
    vec3 diff = uSunCol * mix(wrap * 0.46, ndl, 0.74) * sh * (uRoom > 0.5 ? 0.3 : 1.12);

    vec3 H = normalize(uSunDir + V);
    float shin = mix(128.0, 12.0, rough);
    float specStr = mix(1.0, 0.06, rough) * (1.0 + metal * 0.9);
    vec3 spec = uSunCol * pow(max(0.0, dot(N, H)), shin) * specStr * sh * (uRoom > 0.5 ? 0.22 : 1.0);

    ambient += vec3(0.55, 0.68, 0.95) * uLightning * 0.55;
    totalLight = albedo * (ambient + diff) + spec;

    for(int i = 0; i < 16; i++){
      if(i >= uNumLights) break;
      vec4 lp = uLightPos[i];
      vec4 lc = uLightCol[i];
      vec3 toL = lp.xyz - vWorldPos;
      float d2 = dot(toL, toL);
      float rad = lp.w;
      if(d2 < rad * rad){
        float d = sqrt(d2) + 0.001;
        vec3 L = toL / d;
        float att = clamp(1.0 - d / rad, 0.0, 1.0);
        att = att * att;
        float lndl = max(0.0, dot(N, L));
        totalLight += albedo * lc.rgb * lc.a * att * (lndl * 0.85 + 0.15);
        if(rough < 0.55){
          vec3 lh = normalize(L + V);
          totalLight += lc.rgb * lc.a * pow(max(0.0, dot(N, lh)), shin * 0.75) * att * specStr * 0.65;
        }
      }
    }
  }

  vec3 color = totalLight + emissiveCol * emissive;

  if(abs(matId - 4.0) < 0.35){
    float rim = pow(1.0 - max(0.0, dot(N, V)), 3.0);
    color += mix(vec3(1.0, 0.76, 0.52), vec3(0.55, 0.84, 1.0), uDark) * rim * 0.22;
  }

  if(uRoom < 0.5){
    float fogStart = 36.0;
    float fogEnd = max(165.0, uDrawMax * 1.05);
    float distF = smoothstep(fogStart, fogEnd, length(vWorldPos.xz - uEye.xz));
    float heightF = exp(-max(0.0, vWorldPos.y) * 0.045);
    float fogAmt = clamp(distF * (0.74 + 0.26 * heightF), 0.0, 0.94);
    if(emissive > 0.9) fogAmt *= 0.38;
    color = mix(color, uFog / 255.0, fogAmt);
  }

  gl_FragColor = vec4(color, 1.0);
}
\`;

// ============================================================================
// Post-Processing: Bright Pass + Gaussian Bloom + ACES Composite
// ============================================================================
const POST_VS = \`
attribute vec2 aPos;
varying vec2 vUv;
void main(){
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
\`;

const BRIGHT_FS = \`
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uThresh;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = clamp((lum - uThresh) / 0.45, 0.0, 1.0);
  gl_FragColor = vec4(c * soft, 1.0);
}
\`;

const BLUR_FS = \`
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb * 0.227027;
  c += texture2D(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
  c += texture2D(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
  c += texture2D(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
  c += texture2D(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}
\`;

const COMP_FS = \`
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomAmt;
uniform float uTone;
uniform float uBright;
uniform float uContrast;
uniform float uSat;
uniform float uVignette;
uniform float uChroma;
uniform float uGrain;
uniform float uBlur;
uniform float uFlash;
uniform float uRain;
uniform float uTime;
uniform vec2 uRes;

vec3 acesFilm(vec3 x){
  float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
float hash(vec2 p){
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main(){
  vec2 uv = vUv;
  if(uRain > 0.1){
    vec2 ruv = uv * vec2(14.0, 9.0) + vec2(0.0, uTime * 1.5);
    vec2 cid = floor(ruv);
    vec2 f = fract(ruv) - 0.5;
    float rnd = hash(cid);
    if(rnd > 0.85){
      float d = length(f - vec2(0.0, fract(rnd * 9.3) - 0.5));
      if(d < 0.13) uv += normalize(f + 0.001) * (0.13 - d) * 0.04 * uRain;
    }
  }

  vec2 centered = uv - 0.5;
  float distC = length(centered);
  vec2 dir = centered / max(0.001, distC);

  float ca = (uChroma * 0.0022 + uFlash * 0.011 + uBlur * 0.0018) * distC;
  vec3 col;
  if(ca > 0.0003){
    col.r = texture2D(uScene, uv + dir * ca).r;
    col.g = texture2D(uScene, uv).g;
    col.b = texture2D(uScene, uv - dir * ca).b;
  } else col = texture2D(uScene, uv).rgb;

  if(uBlur > 0.02){
    vec3 acc = col * 0.44;
    float amt = uBlur * 0.015 * distC;
    acc += texture2D(uScene, uv - dir * amt * 1.0).rgb * 0.24;
    acc += texture2D(uScene, uv - dir * amt * 2.0).rgb * 0.18;
    acc += texture2D(uScene, uv - dir * amt * 3.0).rgb * 0.14;
    col = acc;
  }

  if(uBloomAmt > 0.01) col += texture2D(uBloom, uv).rgb * uBloomAmt;
  if(uFlash > 0.03){
    float streak = exp(-abs(uv.y - 0.5) * 18.0) * uFlash;
    col += vec3(0.95, 0.92, 1.0) * streak * 0.52;
    col = mix(col, vec3(1.0, 0.97, 0.92), uFlash * 0.52);
  }

  col *= uBright;
  if(uTone > 0.5 && uTone < 1.5) col = acesFilm(col * 1.06);
  else if(uTone >= 1.5 && uTone < 2.5){ col = acesFilm(col * 1.06); col = col * vec3(1.06, 1.01, 0.93) + vec3(0.01, 0.003, 0.0); }
  else if(uTone >= 2.5 && uTone < 3.5){ col = acesFilm(col * 1.12); col = pow(max(col, vec3(0.0)), vec3(0.95)) * vec3(1.03, 0.99, 1.07); }
  else if(uTone >= 3.5){ float l = dot(col, vec3(0.299, 0.587, 0.114)); col = smoothstep(0.04, 0.95, vec3(l) * vec3(1.0, 0.97, 0.92)); }
  else col = clamp(col, 0.0, 1.0);

  col = (col - 0.5) * uContrast + 0.5;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uSat);
  col *= 1.0 - smoothstep(0.42, 0.98, distC) * uVignette * 0.68;
  if(uGrain > 0.005){
    col += (hash(uv * uRes + vec2(fract(uTime) * 197.3, fract(uTime * 1.7) * 91.7)) - 0.5) * uGrain * 0.1;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
\`;

// ============================================================================
// WebGL Context, FBO, Texture Binding & Shadow Pipeline
// ============================================================================
let gl = null, isWebGL2 = false, extDepth = null;
let progSky = null, progShadow = null, progWorld = null, progBright = null, progBlur = null, progComp = null;
let quadBuf = null, staticBuf = null, dynBuf = null;
let shadowFBO = null, shadowTex = null, shadowSize = 1024;
let sceneFBO = null, sceneTex = null, sceneDepth = null;
let bloomFBO1 = null, bloomTex1 = null, bloomFBO2 = null, bloomTex2 = null;
let fboW = 0, fboH = 0, bloomW = 0, bloomH = 0;
let canUseFBO = false, canUseShadow = false;
let uSky = {}, uSh = {}, uW = {}, uBr = {}, uBl = {}, uCo = {};

function compileShader(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.error("Shader compile error:", gl.getShaderInfoLog(sh));
    throw new Error(gl.getShaderInfoLog(sh) || "shader error");
  }
  return sh;
}
function linkProgram(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error("Program link error:", gl.getProgramInfoLog(p));
    throw new Error(gl.getProgramInfoLog(p) || "link error");
  }
  return p;
}
function getUniforms(prog, list) {
  const out = {};
  for (const n of list) out[n] = gl.getUniformLocation(prog, n);
  return out;
}

function createFBO(w, h, withDepth) {
  const fbo = gl.createFramebuffer();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let rbo = null;
  if (withDepth) {
    rbo = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbo);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbo);
  }
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) {
    gl.deleteFramebuffer(fbo); gl.deleteTexture(tex);
    if (rbo) gl.deleteRenderbuffer(rbo);
    return null;
  }
  return { fbo, tex, rbo };
}

function rebuildPostFBOs(w, h) {
  if (!gl || (fboW === w && fboH === h && sceneFBO)) return;
  if (sceneFBO) { gl.deleteFramebuffer(sceneFBO); gl.deleteTexture(sceneTex); if (sceneDepth) gl.deleteRenderbuffer(sceneDepth); }
  if (bloomFBO1) { gl.deleteFramebuffer(bloomFBO1); gl.deleteTexture(bloomTex1); }
  if (bloomFBO2) { gl.deleteFramebuffer(bloomFBO2); gl.deleteTexture(bloomTex2); }
  sceneFBO = bloomFBO1 = bloomFBO2 = null;
  fboW = w; fboH = h;
  bloomW = max(1, floor(w * 0.45));
  bloomH = max(1, floor(h * 0.45));
  const s = createFBO(w, h, true), b1 = createFBO(bloomW, bloomH, false), b2 = createFBO(bloomW, bloomH, false);
  if (s && b1 && b2) {
    sceneFBO = s.fbo; sceneTex = s.tex; sceneDepth = s.rbo;
    bloomFBO1 = b1.fbo; bloomTex1 = b1.tex;
    bloomFBO2 = b2.fbo; bloomTex2 = b2.tex;
    canUseFBO = true;
  } else canUseFBO = false;
}

function setupShadowMap(sz) {
  if (!gl || (!isWebGL2 && !extDepth) || (shadowFBO && shadowSize === sz)) return;
  if (shadowFBO) { gl.deleteFramebuffer(shadowFBO); gl.deleteTexture(shadowTex); }
  shadowSize = sz;
  shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, isWebGL2 ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT, sz, sz, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  shadowFBO = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  canUseShadow = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function buildLightVP(targetX, targetZ, sunDir) {
  const distS = 95;
  const ex = targetX + sunDir[0] * distS;
  const ey = sunDir[1] * distS;
  const ez = targetZ + sunDir[2] * distS;
  const f = vnorm([targetX - ex, -ey, targetZ - ez]);
  const r = vnorm(vcross(f, [0, 1, 0]));
  const u = vcross(r, f);
  const halfSize = 58, near = 10, far = 210;
  const sx = 1 / halfSize, sy = 1 / halfSize, sz = 2 / (far - near);
  const tx = -vdot(r, [ex, ey, ez]);
  const ty = -vdot(u, [ex, ey, ez]);
  const tz = vdot(f, [ex, ey, ez]);
  return new Float32Array([
    r[0] * sx, u[0] * sy, -f[0] * sz, 0,
    r[1] * sx, u[1] * sy, -f[1] * sz, 0,
    r[2] * sx, u[2] * sy, -f[2] * sz, 0,
    tx * sx, ty * sy, tz * sz - (far + near) / (far - near), 1
  ]);
}

function setupRenderer() {
  const opts = { antialias: !!prefs.aa, alpha: false, depth: true, preserveDrawingBuffer: true, powerPreference: "high-performance" };
  gl = world.getContext("webgl2", opts);
  isWebGL2 = !!gl;
  if (!gl) gl = world.getContext("webgl", opts) || world.getContext("experimental-webgl", opts);
  if (!gl) { cpu = world.getContext("2d"); return false; }
  try {
    extDepth = isWebGL2 ? true : gl.getExtension("WEBGL_depth_texture");
    progSky = linkProgram(SKY_VS, SKY_FS);
    progShadow = linkProgram(SHADOW_VS, SHADOW_FS);
    progWorld = linkProgram(WORLD_VS, WORLD_FS);
    progBright = linkProgram(POST_VS, BRIGHT_FS);
    progBlur = linkProgram(POST_VS, BLUR_FS);
    progComp = linkProgram(POST_VS, COMP_FS);

    uSky = getUniforms(progSky, ["uRes", "uTime", "uDark", "uRain", "uYaw", "uPitch", "uFovScale", "uRoll", "uLightning", "uFog", "uSunDir", "uRoom"]);
    uSh = getUniforms(progShadow, ["uLightVP"]);
    uW = getUniforms(progWorld, [
      "uEye", "uAxes", "uLens", "uTime", "uRoll", "uLightVP", "uUseShadow",
      "uFog", "uLight", "uDark", "uRain", "uRefl", "uPbr", "uDrawMax",
      "uSunDir", "uSunCol", "uSkyCol", "uGroundCol", "uLightning", "uRoom",
      "uTexAsphalt", "uTexSidewalk", "uTexGlass", "uTexStucco", "uTexMarble", "uTexSand", "uTexWood", "uTexCarpet",
      "uNumLights", "uLightPos", "uLightCol", "uShadowMap", "uShadowSize"
    ]);
    uBr = getUniforms(progBright, ["uTex", "uThresh"]);
    uBl = getUniforms(progBlur, ["uTex", "uDir"]);
    uCo = getUniforms(progComp, [
      "uScene", "uBloom", "uBloomAmt", "uTone", "uBright", "uContrast", "uSat",
      "uVignette", "uChroma", "uGrain", "uBlur", "uFlash", "uRain", "uTime", "uRes"
    ]);

    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    staticBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, staticBuf);
    gl.bufferData(gl.ARRAY_BUFFER, staticData, gl.STATIC_DRAW);

    dynBuf = gl.createBuffer();

    initAllTextures(gl);
    setupShadowMap(prefs.shadows >= 3 ? 2048 : 1024);
    rebuildPostFBOs(world.width, world.height);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    return true;
  } catch (e) {
    console.warn("WebGL init error:", e);
    gl = null; cpu = world.getContext("2d"); return false;
  }
}

function bindWorldAttribs(buf) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const strideBytes = VERT_STRIDE * 4;
  const attrs = [["aPos", 3, 0], ["aNorm", 3, 12], ["aCol", 3, 24], ["aUv", 2, 36], ["aMat", 3, 44]];
  for (const [name, cnt, off] of attrs) {
    const loc = gl.getAttribLocation(progWorld, name);
    if (loc >= 0) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, cnt, gl.FLOAT, false, strideBytes, off);
    }
  }
}

function drawQuad(prog) {
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 8, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function bindTextures() {
  const map = [
    [0, uW.uTexAsphalt, texBank.asphalt],
    [1, uW.uTexSidewalk, texBank.sidewalk],
    [2, uW.uTexGlass, texBank.glass],
    [3, uW.uTexStucco, texBank.stucco],
    [4, uW.uTexMarble, texBank.marble],
    [5, uW.uTexSand, texBank.sand],
    [6, uW.uTexWood, texBank.wood],
    [7, uW.uTexCarpet, texBank.carpet]
  ];
  for (const [unit, loc, tex] of map) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }
}

function renderWebGL(list) {
  const w = world.width, h = world.height;
  const useBloom = canUseFBO && prefs.bloom > 0;
  const usePost = canUseFBO;
  const useShadow = canUseShadow && prefs.shadows >= 2 && !G.room && (gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) > 8);
  const rainAmt = rain() ? 1.0 : 0.0;
  const distDraw = [150, 210, 275, 360][clamp(prefs.drawDist, 0, 3)];

  const sunAng = lerp(0.24, 0.72, dark);
  const sunDir = vnorm([sin(1.22), max(0.22, sin(sunAng) * 0.85 + 0.16), cos(1.22)]);
  const sunCol = blend("#ffd099", "#8ab4ff", dark).map(v => v / 255);
  const skyCol = blend("#8eaee0", "#2f3564", dark).map(v => v / 255);
  const groundCol = blend("#63464b", "#1e162e", dark).map(v => v / 255);
  const lightVP = buildLightVP(G.p.x, G.p.z, sunDir);

  collectDynamicLights();
  gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
  gl.bufferData(gl.ARRAY_BUFFER, vertices.subarray(0, size), gl.DYNAMIC_DRAW);

  if (useShadow) {
    setupShadowMap(prefs.shadows >= 3 ? 2048 : 1024);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
    gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(progShadow);
    gl.uniformMatrix4fv(uSh.uLightVP, false, lightVP);
    const shPos = gl.getAttribLocation(progShadow, "aPos");
    const drawSh = (buf, start, count) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(shPos);
      gl.vertexAttribPointer(shPos, 3, gl.FLOAT, false, VERT_STRIDE * 4, 0);
      gl.drawArrays(gl.TRIANGLES, start, count);
    };
    for (const g of list) if (dist(g, G.p) < 78) drawSh(staticBuf, g.start, g.count);
    if (size > 0) drawSh(dynBuf, 0, size / VERT_STRIDE);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, usePost ? sceneFBO : null);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0.06, 0.05, 0.12, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // PASS 1: NIEBO Z IDEALNIE ZSYNCHRONIZOWANYM uPitch
  gl.disable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.useProgram(progSky);
  gl.uniform2f(uSky.uRes, w, h);
  gl.uniform1f(uSky.uTime, runTime);
  gl.uniform1f(uSky.uDark, dark);
  gl.uniform1f(uSky.uRain, rainAmt);
  gl.uniform1f(uSky.uYaw, C.yaw);
  gl.uniform1f(uSky.uPitch, C.pitch);
  gl.uniform1f(uSky.uFovScale, H * 0.5 / max(1, C.scale));
  gl.uniform1f(uSky.uRoll, C.roll || 0);
  gl.uniform1f(uSky.uLightning, lightning);
  gl.uniform3fv(uSky.uFog, fog);
  gl.uniform3fv(uSky.uSunDir, sunDir);
  gl.uniform1f(uSky.uRoom, G.room ? 1.0 : 0.0);
  drawQuad(progSky);
  gl.depthMask(true);
  gl.enable(gl.DEPTH_TEST);

  // PASS 2: ŚWIAT 3D Z 8 TEKSTURAMI 512px
  gl.useProgram(progWorld);
  bindTextures();
  gl.uniform3f(uW.uEye, C.x, C.y, C.z);
  gl.uniform4f(uW.uAxes, C.f, C.g, C.cs, C.sn);
  gl.uniform4f(uW.uLens, 2 * C.scale / W, 2 * C.scale / H, 2 * C.ox / W - 1, 1 - 2 * C.oy / H);
  gl.uniform1f(uW.uTime, runTime);
  gl.uniform1f(uW.uRoll, C.roll || 0);
  gl.uniformMatrix4fv(uW.uLightVP, false, lightVP);
  gl.uniform1f(uW.uUseShadow, useShadow ? 1.0 : 0.0);
  gl.uniform3fv(uW.uFog, fog);
  gl.uniform1f(uW.uLight, light);
  gl.uniform1f(uW.uDark, dark);
  gl.uniform1f(uW.uRain, rainAmt);
  gl.uniform1f(uW.uRefl, prefs.reflections);
  gl.uniform1f(uW.uPbr, prefs.pbrDetail);
  gl.uniform1f(uW.uDrawMax, distDraw);
  gl.uniform3fv(uW.uSunDir, sunDir);
  gl.uniform3fv(uW.uSunCol, sunCol);
  gl.uniform3fv(uW.uSkyCol, skyCol);
  gl.uniform3fv(uW.uGroundCol, groundCol);
  gl.uniform1f(uW.uLightning, lightning);
  gl.uniform1f(uW.uRoom, G.room ? 1.0 : 0.0);
  gl.uniform1i(uW.uNumLights, dynLightCount);
  gl.uniform4fv(uW.uLightPos, dynLightPos);
  gl.uniform4fv(uW.uLightCol, dynLightCol);
  if (useShadow) {
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.uniform1i(uW.uShadowMap, 8);
    gl.uniform1f(uW.uShadowSize, shadowSize);
  }

  bindWorldAttribs(staticBuf);
  for (const g of list) gl.drawArrays(gl.TRIANGLES, g.start, g.count);
  bindWorldAttribs(dynBuf);
  if (size > 0) gl.drawArrays(gl.TRIANGLES, 0, size / VERT_STRIDE);

  if (!usePost) return;

  gl.disable(gl.DEPTH_TEST);
  if (useBloom) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO1);
    gl.viewport(0, 0, bloomW, bloomH);
    gl.useProgram(progBright);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(uBr.uTex, 0);
    gl.uniform1f(uBr.uThresh, [0.95, 0.72, 0.56, 0.42][prefs.bloom]);
    drawQuad(progBright);

    const blurIters = prefs.bloom >= 3 ? 3 : prefs.bloom === 2 ? 2 : 1;
    gl.useProgram(progBlur);
    for (let it = 0; it < blurIters; it++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO2);
      gl.bindTexture(gl.TEXTURE_2D, bloomTex1);
      gl.uniform1i(uBl.uTex, 0);
      gl.uniform2f(uBl.uDir, (1.4 + it * 0.8) / bloomW, 0);
      drawQuad(progBlur);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBO1);
      gl.bindTexture(gl.TEXTURE_2D, bloomTex2);
      gl.uniform2f(uBl.uDir, 0, (1.4 + it * 0.8) / bloomH);
      drawQuad(progBlur);
    }
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.useProgram(progComp);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sceneTex);
  gl.uniform1i(uCo.uScene, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, useBloom ? bloomTex1 : sceneTex);
  gl.uniform1i(uCo.uBloom, 1);

  const speedBlur = prefs.motionBlur === 0 ? 0
    : clamp(((G.car !== null ? abs(G.velocity) / 34 : G.speed / 13) + (G.nitroActive ? 0.55 : 0)) * (prefs.motionBlur === 2 ? 1.1 : 0.55), 0, 1.25);

  gl.uniform1f(uCo.uBloomAmt, useBloom ? [0, 0.30, 0.56, 0.82][prefs.bloom] : 0.0);
  gl.uniform1f(uCo.uTone, prefs.toneMap);
  gl.uniform1f(uCo.uBright, prefs.brightness);
  gl.uniform1f(uCo.uContrast, prefs.contrast);
  gl.uniform1f(uCo.uSat, prefs.saturation);
  gl.uniform1f(uCo.uVignette, prefs.vignette);
  gl.uniform1f(uCo.uChroma, prefs.chroma);
  gl.uniform1f(uCo.uGrain, prefs.grain);
  gl.uniform1f(uCo.uBlur, speedBlur);
  gl.uniform1f(uCo.uFlash, clamp(glint, 0, 1));
  gl.uniform1f(uCo.uRain, rainAmt * (G.room ? 0 : 1));
  gl.uniform1f(uCo.uTime, runTime);
  gl.uniform2f(uCo.uRes, w, h);
  drawQuad(progComp);
  gl.enable(gl.DEPTH_TEST);
}

// Fallback CPU (bez zmian wizualnych w przypadku braku WebGL)
let cpuPixels, cpuDepths, cpuPacked;
function renderSoftware(list) {
  const w = world.width, h = world.height, s = w / W, t = h / H;
  if (!cpuPixels || cpuPixels.width !== w || cpuPixels.height !== h) {
    cpuPixels = cpu.createImageData(w, h);
    cpuPacked = new Uint32Array(cpuPixels.data.buffer);
    cpuDepths = new Float32Array(w * h);
  }
  cpuPacked.fill(0xff000000 | round(fog[0]) | (round(fog[1]) << 8) | (round(fog[2]) << 16));
  cpuDepths.fill(0);
  function pt(v, k) {
    const x = v[k] - C.x, y = v[k + 1] - C.y, z = v[k + 2] - C.z;
    const f = C.f * x + C.g * z;
    return [(C.g * x - C.f * z) * C.scale * s, (y * C.cs + f * C.sn) * -C.scale * t, f * C.cs - y * C.sn];
  }
  function rast(a, b, c, col) {
    const A = 1 / a[2], B = 1 / b[2], D = 1 / c[2];
    const x = a[0] * A + C.ox * s, y = a[1] * A + C.oy * t;
    const u = b[0] * B + C.ox * s, v = b[1] * B + C.oy * t;
    const m = c[0] * D + C.ox * s, n = c[1] * D + C.oy * t;
    const l = max(0, ceil(min(x, u, m))), r = min(w - 1, floor(max(x, u, m)));
    const lo = max(0, ceil(min(y, v, n))), hi = min(h - 1, floor(max(y, v, n)));
    if (l > r || lo > hi) return;
    const den = (u - x) * (n - y) - (v - y) * (m - x);
    if (abs(den) < 0.002) return;
    const q = (n - y) / den, j = (y - v) / den;
    for (let iy = lo; iy <= hi; iy++) {
      let beta = ((l - x) * (n - y) - (iy - y) * (m - x)) / den;
      let gamma = ((iy - y) * (u - x) - (l - x) * (v - y)) / den;
      for (let ix = l, k = iy * w + l; ix <= r; ix++, k++, beta += q, gamma += j) {
        if (beta < -0.00001 || gamma < -0.00001 || beta + gamma > 1.00001) continue;
        const iz = A + (B - A) * beta + (D - A) * gamma;
        if (iz >= cpuDepths[k]) { cpuDepths[k] = iz; cpuPacked[k] = col; }
      }
    }
  }
  function batch(buf, i, end) {
    const step = VERT_STRIDE * 3;
    for (; i < end; i += step) {
      const a = pt(buf, i), b = pt(buf, i + VERT_STRIDE), c = pt(buf, i + VERT_STRIDE * 2);
      if (max(a[2], b[2], c[2]) < 0.14) continue;
      const d = clamp(((a[2] + b[2] + c[2]) / 3 - 30) / 150, 0, 1);
      const f = d * d * (3 - 2 * d) * 0.92;
      const k = (abs(buf[i + 11] - 5) < 0.3 ? 1.15 : (0.58 + light * 0.5)) * (1 - f);
      const col = 0xff000000
        | min(255, round(buf[i + 6] * 255 * k + fog[0] * f))
        | (min(255, round(buf[i + 7] * 255 * k + fog[1] * f)) << 8)
        | (min(255, round(buf[i + 8] * 255 * k + fog[2] * f)) << 16);
      if (min(a[2], b[2], c[2]) > 0.14) rast(a, b, c, col);
    }
  }
  for (const g of list) batch(staticData, g.start * VERT_STRIDE, (g.start + g.count) * VERT_STRIDE);
  batch(vertices, 0, size);
  cpu.putImageData(cpuPixels, 0, 0);
}

// --- MODULE: 06_geometry_core.js ---
// ============================================================================
// 06_geometry_core.js — Gładka geometria high-poly z normalnymi wierzchołków i UV
// ZERO kostek! Elipsoidy, kapsuły, łuki, profile samochodowe, koła z tarczami.
// ============================================================================

const MAT_STD = 0;
const MAT_ASPHALT = 1;
const MAT_PAVE = 2;
const MAT_GLASS = 3;
const MAT_METAL = 4;
const MAT_NEON = 5;
const MAT_WATER = 6;
const MAT_MARBLE = 7;
const MAT_FOLIAGE = 8;
const MAT_SAND = 9;
const MAT_FABRIC = 10;
const MAT_STUCCO = 11;
const MAT_WOOD = 12;

let vertices = new Float32Array(3145728);
let size = 0;
let staticData = null;
const groups = [];
const colorsByName = new Map();
const tx = (x, y, z) => [x, y, z];

function rgb(col) {
  if (typeof col !== "string") return col;
  let c = colorsByName.get(col);
  if (!c) {
    const hex = col.charAt(0) === "#" ? col.slice(1) : col;
    const n = parseInt(hex.length === 3 ? hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2] : hex, 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    colorsByName.set(col, c);
  }
  return c;
}
function blend(a, b, t) {
  a = rgb(a); b = rgb(b);
  return [smooth(a[0], b[0], t), smooth(a[1], b[1], t), smooth(a[2], b[2], t)];
}
function css(c, a = 1) {
  const v = rgb(c);
  return "rgba(" + round(v[0]) + "," + round(v[1]) + "," + round(v[2]) + "," + a + ")";
}

function ensureCap(extraFloats) {
  if (size + extraFloats > vertices.length) {
    const next = new Float32Array(vertices.length * 2);
    next.set(vertices);
    vertices = next;
  }
}

function pushV(a, n, c, u = 0, v = 0, matId = MAT_STD, extra = 0, ao = 1) {
  const k = size;
  vertices[k] = a[0]; vertices[k + 1] = a[1]; vertices[k + 2] = a[2];
  vertices[k + 3] = n[0]; vertices[k + 4] = n[1]; vertices[k + 5] = n[2];
  vertices[k + 6] = c[0] / 255; vertices[k + 7] = c[1] / 255; vertices[k + 8] = c[2] / 255;
  vertices[k + 9] = u; vertices[k + 10] = v;
  vertices[k + 11] = matId; vertices[k + 12] = extra; vertices[k + 13] = ao;
  size += VERT_STRIDE;
}

function triSmooth(a, na, b, nb, c, nc, col, matId = MAT_STD, extra = 0, ao = 1) {
  ensureCap(VERT_STRIDE * 3);
  const r = rgb(col);
  pushV(a, na, r, 0, 0, matId, extra, ao);
  pushV(b, nb, r, 1, 0, matId, extra, ao);
  pushV(c, nc, r, 0.5, 1, matId, extra, ao);
}

function quadSmooth(a, na, b, nb, c, nc, d, nd, col, matId = MAT_STD, extra = 0, ao = 1) {
  ensureCap(VERT_STRIDE * 6);
  const r = rgb(col);
  pushV(a, na, r, 0, 0, matId, extra, ao);
  pushV(b, nb, r, 1, 0, matId, extra, ao);
  pushV(c, nc, r, 1, 1, matId, extra, ao);
  pushV(c, nc, r, 1, 1, matId, extra, ao);
  pushV(d, nd, r, 0, 1, matId, extra, ao);
  pushV(a, na, r, 0, 0, matId, extra, ao);
}

function triN(a, b, c, col, n, matId = MAT_STD, extra = 0, ao = 1) {
  triSmooth(a, n, b, n, c, n, col, matId, extra, ao);
}
function tri(a, b, c, col, matOrLit = MAT_STD, extra = 0, ao = 1) {
  let matId = matOrLit;
  if (matOrLit === -1 || matOrLit === true) matId = MAT_NEON;
  const n = vnorm(vcross(vsub(b, a), vsub(c, a)));
  triN(a, b, c, col, n, matId, extra, ao);
}
function faceN(a, b, c, d, col, n, matId = MAT_STD, extra = 0, ao = 1) {
  quadSmooth(a, n, b, n, c, n, d, n, col, matId, extra, ao);
}
function face(a, b, c, d, col, matId = MAT_STD, extra = 0, ao = 1) {
  const n = vnorm(vcross(vsub(b, a), vsub(c, a)));
  faceN(a, b, c, d, col, n, matId, extra, ao);
}

function flat(x, y, z, w, d, col, matId = MAT_STD, extra = 0, ao = 1) {
  w *= 0.5; d *= 0.5;
  faceN([x - w, y, z - d], [x + w, y, z - d], [x + w, y, z + d], [x - w, y, z + d], col, [0, 1, 0], matId, extra, ao);
}
function flatRot(x, y, z, w, d, a, col, matId = MAT_STD, extra = 0, ao = 1) {
  const ca = cos(a), sa = sin(a);
  const hw = w * 0.5, hd = d * 0.5;
  const u = hw * ca, v = -hw * sa, m = hd * sa, n = hd * ca;
  faceN([x - u - m, y, z - v - n], [x + u - m, y, z + v - n], [x + u + m, y, z + v + n], [x - u + m, y, z - v + n], col, [0, 1, 0], matId, extra, ao);
}

function box(x, y, z, w, h, d, col, a = 0, matId = MAT_STD, extra = 0, aoBottom = 1) {
  if (matId === true) matId = MAT_NEON;
  else if (matId === false) matId = MAT_STD;
  const ca = cos(a), sa = sin(a);
  const u = w * 0.5 * ca, v = -w * 0.5 * sa;
  const m = d * 0.5 * sa, n = d * 0.5 * ca;
  const A = [x - u - m, y, z - v - n], B = [x + u - m, y, z + v - n];
  const D = [x - u + m, y, z - v + n], E = [x + u + m, y, z + v + n];
  const F = [A[0], y + h, A[2]], J = [B[0], y + h, B[2]];
  const K = [D[0], y + h, D[2]], L = [E[0], y + h, E[2]];
  faceN(A, B, J, F, col, [-sa, 0, -ca], matId, extra, aoBottom);
  faceN(B, E, L, J, col, [ca, 0, -sa], matId, extra, aoBottom);
  faceN(E, D, K, L, col, [sa, 0, ca], matId, extra, aoBottom);
  faceN(D, A, F, K, col, [-ca, 0, sa], matId, extra, aoBottom);
  faceN(F, J, L, K, col, [0, 1, 0], matId, extra, 1.0);
  if (y > 0.14) faceN(A, D, E, B, col, [0, -1, 0], matId, extra, 0.55);
}

// Gładka elipsoida z analitycznymi normalnymi wierzchołków (głowy, ramiona, korony drzew!)
function ellipsoid(x, y, z, rx, ry, rz, col, segs = 12, rings = 7, matId = MAT_STD, extra = 0, ao = 1) {
  for (let r = 0; r < rings; r++) {
    const t0 = -PI * 0.5 + (r / rings) * PI;
    const t1 = -PI * 0.5 + ((r + 1) / rings) * PI;
    const ct0 = cos(t0), st0 = sin(t0);
    const ct1 = cos(t1), st1 = sin(t1);
    for (let i = 0; i < segs; i++) {
      const p0 = (i / segs) * TAU;
      const p1 = ((i + 1) / segs) * TAU;
      const cp0 = cos(p0), sp0 = sin(p0);
      const cp1 = cos(p1), sp1 = sin(p1);
      const A = [x + rx * ct0 * sp0, y + ry * st0, z + rz * ct0 * cp0];
      const B = [x + rx * ct0 * sp1, y + ry * st0, z + rz * ct0 * cp1];
      const C = [x + rx * ct1 * sp1, y + ry * st1, z + rz * ct1 * cp1];
      const D = [x + rx * ct1 * sp0, y + ry * st1, z + rz * ct1 * cp0];
      const na = vnorm([ct0 * sp0 / rx, st0 / ry, ct0 * cp0 / rz]);
      const nb = vnorm([ct0 * sp1 / rx, st0 / ry, ct0 * cp1 / rz]);
      const nc = vnorm([ct1 * sp1 / rx, st1 / ry, ct1 * cp1 / rz]);
      const nd = vnorm([ct1 * sp0 / rx, st1 / ry, ct1 * cp0 / rz]);
      quadSmooth(A, na, B, nb, C, nc, D, nd, col, matId, extra, ao);
    }
  }
}

// Gładki cylinder / stożek ścięty z normalnymi bocznymi
function smoothCyl(x, y, z, rBot, rTop, h, col, segs = 12, matId = MAT_STD, extra = 0, caps = true) {
  const slope = (rBot - rTop) / max(0.001, h);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
    const s0 = sin(a0), c0 = cos(a0), s1 = sin(a1), c1 = cos(a1);
    const A = [x + rBot * s0, y, z + rBot * c0];
    const B = [x + rBot * s1, y, z + rBot * c1];
    const C = [x + rTop * s1, y + h, z + rTop * c1];
    const D = [x + rTop * s0, y + h, z + rTop * c0];
    const n0 = vnorm([s0, slope, c0]);
    const n1 = vnorm([s1, slope, c1]);
    quadSmooth(A, n0, B, n1, C, n1, D, n0, col, matId, extra);
    if (caps && rTop > 0.001) {
      triN(D, C, [x, y + h, z], col, [0, 1, 0], matId, extra);
    }
  }
}
const pole = (x, y, z, r, h, col, top = r, N = 10, matId = MAT_STD, extra = 0) =>
  smoothCyl(x, y, z, r, top, h, col, N, matId === true ? MAT_NEON : matId === false ? MAT_STD : matId, extra, true);

// Gładka kapsuła łącząca dwa dowolne punkty 3D (ramiona, nogi, zakrzywione pnie, rury!)
function limbSeg(a, b, rA, rB, col, segs = 8, matId = MAT_STD, extra = 0) {
  const d = vsub(b, a);
  const len = hypot(d[0], d[1], d[2]);
  if (len < 0.001) return;
  const fwd = [d[0] / len, d[1] / len, d[2] / len];
  const ref = abs(fwd[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const right = vnorm(vcross(fwd, ref));
  const up = vcross(right, fwd);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU;
    const c0 = cos(a0), s0 = sin(a0), c1 = cos(a1), s1 = sin(a1);
    const n0 = [right[0] * c0 + up[0] * s0, right[1] * c0 + up[1] * s0, right[2] * c0 + up[2] * s0];
    const n1 = [right[0] * c1 + up[0] * s1, right[1] * c1 + up[1] * s1, right[2] * c1 + up[2] * s1];
    const A = [a[0] + n0[0] * rA, a[1] + n0[1] * rA, a[2] + n0[2] * rA];
    const B = [a[0] + n1[0] * rA, a[1] + n1[1] * rA, a[2] + n1[2] * rA];
    const C = [b[0] + n1[0] * rB, b[1] + n1[1] * rB, b[2] + n1[2] * rB];
    const D = [b[0] + n0[0] * rB, b[1] + n0[1] * rB, b[2] + n0[2] * rB];
    quadSmooth(A, n0, B, n1, C, n1, D, n0, col, matId, extra);
  }
}

function dome(x, y, z, r, h, col, segs = 14, rings = 5, matId = MAT_STD, extra = 0) {
  for (let ri = 0; ri < rings; ri++) {
    const p0 = (ri / rings) * (PI * 0.5);
    const p1 = ((ri + 1) / rings) * (PI * 0.5);
    const r0 = r * cos(p0), y0 = y + h * sin(p0);
    const r1 = r * cos(p1), y1 = y + h * sin(p1);
    for (let i = 0; i < segs; i++) {
      const a0 = TAU * i / segs, a1 = TAU * (i + 1) / segs;
      const A = [x + r0 * sin(a0), y0, z + r0 * cos(a0)];
      const B = [x + r0 * sin(a1), y0, z + r0 * cos(a1)];
      const C = [x + r1 * sin(a1), y1, z + r1 * cos(a1)];
      const D = [x + r1 * sin(a0), y1, z + r1 * cos(a0)];
      const na = vnorm([sin(a0) * cos(p0), sin(p0), cos(a0) * cos(p0)]);
      const nb = vnorm([sin(a1) * cos(p0), sin(p0), cos(a1) * cos(p0)]);
      const nc = vnorm([sin(a1) * cos(p1), sin(p1), cos(a1) * cos(p1)]);
      const nd = vnorm([sin(a0) * cos(p1), sin(p1), cos(a0) * cos(p1)]);
      quadSmooth(A, na, B, nb, C, nc, D, nd, col, matId, extra);
    }
  }
}

function bevelBox(x, y, z, w, h, d, inset, col, a = 0, matId = MAT_STD, extra = 0) {
  const ca = cos(a), sa = sin(a);
  const pt = (lx, ly, lz) => [x + ca * lx + sa * lz, y + ly, z + ca * lz - sa * lx];
  const hw = w * 0.5, hd = d * 0.5;
  const tw = max(0.05, hw - inset), td = max(0.05, hd - inset);
  const A = pt(-hw, 0, -hd), B = pt(hw, 0, -hd), C = pt(hw, 0, hd), D = pt(-hw, 0, hd);
  const E = pt(-tw, h, -td), F = pt(tw, h, -td), G = pt(tw, h, td), H = pt(-tw, h, td);
  face(A, B, F, E, col, matId, extra);
  face(B, C, G, F, col, matId, extra);
  face(C, D, H, G, col, matId, extra);
  face(D, A, E, H, col, matId, extra);
  faceN(E, F, G, H, col, [0, 1, 0], matId, extra);
}

// Zaokrąglony kadłub samochodu (loft z wielu przekrojów X-Y wzdłuż osi Z!)
function loftCarShell(xf, sections, color, matId = MAT_METAL, extra = 0) {
  // sections: tablica { z, yBot, yTop, wBot, wTop, wMid }
  for (let s = 0; s < sections.length - 1; s++) {
    const a = sections[s], b = sections[s + 1];
    const ringPts = sec => {
      const yMid = smooth(sec.yBot, sec.yTop, 0.55);
      const ySh = smooth(sec.yBot, sec.yTop, 0.88);
      return [
        [-sec.wBot, sec.yBot, sec.z],
        [-sec.wMid, yMid, sec.z],
        [-sec.wTop, ySh, sec.z],
        [-sec.wTop * 0.72, sec.yTop, sec.z],
        [sec.wTop * 0.72, sec.yTop, sec.z],
        [sec.wTop, ySh, sec.z],
        [sec.wMid, yMid, sec.z],
        [sec.wBot, sec.yBot, sec.z]
      ];
    };
    const rA = ringPts(a), rB = ringPts(b);
    for (let i = 0; i < rA.length - 1; i++) {
      const p0 = xf.pt(...rA[i]), p1 = xf.pt(...rA[i + 1]);
      const p2 = xf.pt(...rB[i + 1]), p3 = xf.pt(...rB[i]);
      const n = vnorm(vcross(vsub(p1, p0), vsub(p2, p0)));
      // Lekkie odwrócenie jeśli normalna wchodzi do środka
      const midZ = (a.z + b.z) * 0.5;
      const midY = (a.yBot + a.yTop + b.yBot + b.yTop) * 0.25;
      const ctr = xf.pt(0, midY, midZ);
      const outDir = vsub(p0, ctr);
      const finalN = vdot(n, outDir) < 0 ? [-n[0], -n[1], -n[2]] : n;
      quadSmooth(p0, finalN, p1, finalN, p2, finalN, p3, finalN, color, matId, extra);
    }
  }
  // Zamknięcie przodu i tyłu
  const capEnd = (sec, flip) => {
    const p = [
      xf.pt(-sec.wBot, sec.yBot, sec.z),
      xf.pt(-sec.wMid, smooth(sec.yBot, sec.yTop, 0.55), sec.z),
      xf.pt(-sec.wTop * 0.72, sec.yTop, sec.z),
      xf.pt(sec.wTop * 0.72, sec.yTop, sec.z),
      xf.pt(sec.wMid, smooth(sec.yBot, sec.yTop, 0.55), sec.z),
      xf.pt(sec.wBot, sec.yBot, sec.z)
    ];
    const ctr = xf.pt(0, smooth(sec.yBot, sec.yTop, 0.5), sec.z);
    for (let i = 0; i < p.length - 1; i++) {
      if (flip) tri(ctr, p[i + 1], p[i], color, matId, extra);
      else tri(ctr, p[i], p[i + 1], color, matId, extra);
    }
  };
  capEnd(sections[0], false);
  capEnd(sections[sections.length - 1], true);
}

// Wysokiej jakości koło z gładką oponą, wklęsłą felgą i czerwonym zaciskiem hamulcowym!
function wheelHiPoly(x, y, z, radius, width, a, spin = 0, rimCol = "#e0dce8") {
  const ca = cos(a), sa = sin(a);
  const pt = (lx, ly, lz) => [x + ca * lx + sa * lz, y + ly, z + ca * lz - sa * lx];
  const hw = width * 0.5;
  const N = 14;
  for (let i = 0; i < N; i++) {
    const t0 = spin + (i / N) * TAU;
    const t1 = spin + ((i + 1) / N) * TAU;
    const y0 = radius * sin(t0), z0 = radius * cos(t0);
    const y1 = radius * sin(t1), z1 = radius * cos(t1);
    const n0 = vnorm([ca * 0 + sa * cos(t0), sin(t0), ca * cos(t0)]);
    const n1 = vnorm([ca * 0 + sa * cos(t1), sin(t1), ca * cos(t1)]);
    // Bieżnik opony
    quadSmooth(pt(-hw, y0, z0), n0, pt(hw, y0, z0), n0, pt(hw, y1, z1), n1, pt(-hw, y1, z1), n1, "#181820", MAT_STD);
    // Ścianki boczne opony
    const rr = radius * 0.68;
    const ry0 = rr * sin(t0), rz0 = rr * cos(t0);
    const ry1 = rr * sin(t1), rz1 = rr * cos(t1);
    const nOut = [ca, 0, -sa];
    const nIn = [-ca, 0, sa];
    quadSmooth(pt(hw, ry0, rz0), nOut, pt(hw, y0, z0), nOut, pt(hw, y1, z1), nOut, pt(hw, ry1, rz1), nOut, "#21212b", MAT_STD);
    quadSmooth(pt(-hw, y0, z0), nIn, pt(-hw, ry0, rz0), nIn, pt(-hw, ry1, rz1), nIn, pt(-hw, y1, z1), nIn, "#21212b", MAT_STD);
    // Ramiona sportowej felgi (5-ramienna gwiazda)
    const rimShade = (i % 3 === 0) ? rimCol : "#3d3f52";
    const rc = pt(hw + 0.012, 0, 0);
    triN(rc, pt(hw + 0.012, ry0, rz0), pt(hw + 0.012, ry1, rz1), rimShade, nOut, MAT_METAL);
    const rc2 = pt(-hw - 0.012, 0, 0);
    triN(rc2, pt(-hw - 0.012, ry1, rz1), pt(-hw - 0.012, ry0, rz0), rimShade, nIn, MAT_METAL);
  }
}

function rod(a, b, w, col, matId = MAT_STD, extra = 0) {
  limbSeg(a, b, w, w, col, 6, matId, extra);
}

function shade(x, y, z, w, d) {
  const col = "#110c1c";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, b = a + TAU / 12;
    triN([x, y, z], [x + w * sin(a), y, z + d * cos(a)], [x + w * sin(b), y, z + d * cos(b)], col, [0, 1, 0], MAT_STD, 0, 0.36);
  }
}

function disc(x, y, z, r, col, segs = 16, matId = MAT_STD, extra = 0) {
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU, b = ((i + 1) / segs) * TAU;
    triN([x, y, z], [x + r * sin(a), y, z + r * cos(a)], [x + r * sin(b), y, z + r * cos(b)], col, [0, 1, 0], matId, extra);
  }
}

function ringMesh(x, y, z, rIn, rOut, col, segs = 16, matId = MAT_NEON, extra = 0.5) {
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU, b = ((i + 1) / segs) * TAU;
    const sa = sin(a), ca = cos(a), sb = sin(b), cb = cos(b);
    faceN([x + rIn * sa, y, z + rIn * ca], [x + rOut * sa, y, z + rOut * ca], [x + rOut * sb, y, z + rOut * cb], [x + rIn * sb, y, z + rIn * cb], col, [0, 1, 0], matId, extra);
  }
}

function model(x, y, z, a, roll = 0, pitch = 0) {
  const c = cos(a), s = sin(a);
  const cr = cos(roll), sr = sin(roll);
  const cp = cos(pitch), sp = sin(pitch);
  const xf = (lx, ly, lz) => {
    let rx = lx, ry = ly, rz = lz;
    if (roll) { const tx2 = rx * cr - ry * sr; ry = rx * sr + ry * cr; rx = tx2; }
    if (pitch) { const tz2 = rz * cp - ry * sp; ry = rz * sp + ry * cp; rz = tz2; }
    return [x + c * rx + s * rz, y + ry, z + c * rz - s * rx];
  };
  const fn = (X, Y, Z, w, h, d, col, rot = 0, matId = MAT_STD, extra = 0) => {
    const p = xf(X, Y, Z);
    box(p[0], p[1], p[2], w, h, d, col, a + rot, matId, extra);
  };
  fn.pt = xf;
  fn.ell = (X, Y, Z, rx, ry, rz, col, segs = 10, rings = 6, matId = MAT_STD, extra = 0) => {
    const p = xf(X, Y, Z);
    ellipsoid(p[0], p[1], p[2], rx, ry, rz, col, segs, rings, matId, extra);
  };
  fn.cyl = (X, Y, Z, r0, r1, h, col, segs = 10, matId = MAT_STD, extra = 0) => {
    const p = xf(X, Y, Z);
    smoothCyl(p[0], p[1], p[2], r0, r1, h, col, segs, matId, extra);
  };
  fn.limb = (p0, p1, r0, r1, col, segs = 8, matId = MAT_STD, extra = 0) => {
    limbSeg(xf(...p0), xf(...p1), r0, r1, col, segs, matId, extra);
  };
  fn.wheel = (X, Y, Z, r, w, steerRot = 0, spin = 0, rim = "#e0dce8") => {
    const p = xf(X, Y, Z);
    wheelHiPoly(p[0], p[1], p[2], r, w, a + steerRot, spin, rim);
  };
  return fn;
}

function cache(x, z, r, lod, build) {
  const start = size;
  build();
  groups.push({ x, z, r, lod, start: start / VERT_STRIDE, count: (size - start) / VERT_STRIDE });
}

// --- MODULE: 07_geometry_city.js ---
// ============================================================================
// 07_geometry_city.js — Teksturowane miasto Miami/Vice City (512px PBR + organiczna zieleń)
// ============================================================================

const glassCol = "#263659";

function palm(x, z, h, seed) {
  const leanX = sin(seed * 1.7) * 1.15;
  const leanZ = cos(seed * 2.1) * 0.72;
  const midX = x + leanX * 0.42;
  const midZ = z + leanZ * 0.42;
  const topX = x + leanX;
  const topZ = z + leanZ;
  // Okrągła donica z ziemią
  smoothCyl(x, 0, z, 0.88, 0.94, 0.34, "#b8a698", 12, MAT_PAVE);
  disc(x, 0.345, z, 0.80, "#422f26", 10, MAT_STD);
  // Gładko wygięty pień palmy z 3 segmentów
  limbSeg([x, 0.30, z], [midX * 0.5 + x * 0.5, h * 0.34, midZ * 0.5 + z * 0.5], 0.32, 0.26, "#7c5240", 9, MAT_WOOD);
  limbSeg([midX * 0.5 + x * 0.5, h * 0.32, midZ * 0.5 + z * 0.5], [midX, h * 0.68, midZ], 0.26, 0.21, "#724938", 9, MAT_WOOD);
  limbSeg([midX, h * 0.66, midZ], [topX, h, topZ], 0.21, 0.16, "#664133", 9, MAT_WOOD);
  // Kokosy
  for (let c = 0; c < 4; c++) {
    const ca = c * 1.57 + seed;
    ellipsoid(topX + sin(ca) * 0.26, h - 0.22, topZ + cos(ca) * 0.26, 0.16, 0.19, 0.16, "#543522", 7, 5, MAT_STD);
  }
  // 16 bujnych, łukowato wygiętych liści palmowych!
  const leafCols = ["#24704c", "#185c4e", "#4d9150", "#1f6848"];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + seed * 0.4;
    const tier = i % 2 === 0 ? 1.0 : 0.76;
    const r = (3.1 + sin(i * 2.7 + seed) * 0.55) * tier;
    const dx = sin(a), dz = cos(a);
    const p0 = [topX, h + 0.08, topZ];
    const p1 = [topX + dx * r * 0.35, h + 0.68 * tier, topZ + dz * r * 0.35];
    const p2 = [topX + dx * r * 0.72, h + 0.38 * tier - 0.22, topZ + dz * r * 0.72];
    const p3 = [topX + dx * r, h - (tier === 1 ? 1.25 : 0.45), topZ + dz * r];
    const w1 = 0.48 * tier, w2 = 0.38 * tier;
    const c1 = leafCols[i % 4];
    tri(p0, [p1[0] - dz * w1, p1[1] - 0.12, p1[2] + dx * w1], p1, c1, MAT_FOLIAGE, 0, 0.35);
    tri(p0, p1, [p1[0] + dz * w1, p1[1] - 0.12, p1[2] - dx * w1], c1, MAT_FOLIAGE, 0, 0.35);
    tri(p1, [p1[0] - dz * w1, p1[1] - 0.12, p1[2] + dx * w1], p2, c1, MAT_FOLIAGE, 0, 0.65);
    tri(p1, p2, [p1[0] + dz * w1, p1[1] - 0.12, p1[2] - dx * w1], c1, MAT_FOLIAGE, 0, 0.65);
    tri(p3, p2, [p2[0] - dz * w2, p2[1] - 0.14, p2[2] + dx * w2], c1, MAT_FOLIAGE, 0, 0.95);
    tri(p3, [p2[0] + dz * w2, p2[1] - 0.14, p2[2] - dx * w2], p2, c1, MAT_FOLIAGE, 0, 0.95);
  }
}

function broadleafTree(x, z, h) {
  smoothCyl(x, 0, z, 0.34, 0.22, h * 0.45, "#614132", 9, MAT_WOOD);
  ellipsoid(x, h * 0.65, z, h * 0.34, h * 0.28, h * 0.34, "#2c734e", 12, 7, MAT_FOLIAGE, 0, 0.3);
  ellipsoid(x + 0.9, h * 0.56, z + 0.6, h * 0.22, h * 0.20, h * 0.22, "#3a8758", 10, 6, MAT_FOLIAGE, 0, 0.45);
  ellipsoid(x - 0.8, h * 0.60, z - 0.7, h * 0.24, h * 0.22, h * 0.24, "#235c42", 10, 6, MAT_FOLIAGE, 0, 0.35);
}

function cypress(x, z, h) {
  smoothCyl(x, 0, z, 0.24, 0.18, 1.3, "#593b32", 8, MAT_WOOD);
  ellipsoid(x, 1.2 + h * 0.42, z, 0.95, h * 0.46, 0.95, "#1f5a46", 10, 7, MAT_FOLIAGE, 0, 0.3);
}

function lamp(x, z, a, accent = CREAM) {
  const b = model(x, 0, z, a);
  b.cyl(0, 0, 0, 0.28, 0.18, 0.75, "#1c1c2c", 10, MAT_METAL);
  b.cyl(0, 0.75, 0, 0.11, 0.08, 4.9, "#222234", 10, MAT_METAL);
  b.limb([0, 5.55, 0], [0, 5.85, 1.25], 0.075, 0.06, "#222234", 8, MAT_METAL);
  b.ell(0, 5.75, 1.35, 0.32, 0.11, 0.44, accent, 8, 5, MAT_NEON, 0.9);
}

function trafficLightPost(x, z, a) {
  const b = model(x, 0, z, a);
  b.cyl(0, 0, 0, 0.22, 0.16, 0.5, "#1e1e30", 8, MAT_METAL);
  b.cyl(0, 0.5, 0, 0.11, 0.09, 4.75, "#222234", 8, MAT_METAL);
  b.limb([0, 5.15, 0], [2.75, 5.15, 0], 0.08, 0.07, "#222234", 8, MAT_METAL);
  b(2.2, 4.45, 0, 0.44, 1.05, 0.38, "#141422", 0, MAT_METAL);
  b.ell(2.2, 5.2, -0.2, 0.12, 0.12, 0.04, "#ff3b52", 8, 4, MAT_NEON, 0.65);
  b.ell(2.2, 4.9, -0.2, 0.12, 0.12, 0.04, "#ffcb54", 8, 4, MAT_NEON, 0.4);
  b.ell(2.2, 4.6, -0.2, 0.12, 0.12, 0.04, "#3df09c", 8, 4, MAT_NEON, 0.65);
}

function billboard(x, y, z, w, h, a, col1, col2) {
  const b = model(x, y, z, a);
  b.cyl(-w * 0.35, -1.5, 0, 0.14, 0.14, 1.8, INK, 8, MAT_METAL);
  b.cyl(w * 0.35, -1.5, 0, 0.14, 0.14, 1.8, INK, 8, MAT_METAL);
  b(0, 0, 0, w, h, 0.42, "#151326", 0, MAT_METAL);
  b(0, 0.2, -0.25, w - 0.5, h - 0.4, 0.08, col1, 0, MAT_NEON, 0.85);
  b(0, h * 0.55, -0.32, w * 0.72, h * 0.22, 0.06, CREAM, 0, MAT_NEON, 0.6);
  b(-w * 0.25, h * 0.2, -0.32, w * 0.35, h * 0.16, 0.06, col2, 0, MAT_NEON, 0.5);
  b(0, h, 0, w + 0.35, 0.24, 0.65, GOLD, 0, MAT_METAL);
}

function fountainMesh(x, z, r = 3.2, accent = BLUE) {
  smoothCyl(x, 0, z, r, r * 1.04, 0.56, "#e8ddd0", 18, MAT_MARBLE);
  disc(x, 0.57, z, r - 0.32, "#1896ad", 18, MAT_WATER);
  smoothCyl(x, 0.55, z, 0.58, 0.34, 1.65, "#f0e5d8", 14, MAT_MARBLE);
  smoothCyl(x, 2.0, z, 1.4, 1.15, 0.34, "#f0e5d8", 14, MAT_MARBLE);
  disc(x, 2.35, z, 1.08, "#29d5f2", 14, MAT_WATER);
  ellipsoid(x, 2.95, z, 0.24, 0.55, 0.24, accent, 10, 6, MAT_NEON, 0.65);
  ringMesh(x, 0.6, z, r - 0.48, r - 0.34, accent, 18, MAT_NEON, 0.55);
}

function cafeSet(x, z, accent) {
  smoothCyl(x, 0, z, 0.07, 0.06, 0.78, INK, 8, MAT_METAL);
  smoothCyl(x, 0.78, z, 0.70, 0.70, 0.08, CREAM, 14, MAT_MARBLE);
  smoothCyl(x, 0.85, z, 0.045, 0.045, 1.9, "#694534", 8, MAT_WOOD);
  dome(x, 2.38, z, 1.52, 0.52, accent, 12, 4, MAT_FABRIC);
  for (const s of [-1, 1]) {
    box(x + s * 0.96, 0, z, 0.42, 0.44, 0.42, "#3a2433", 0, MAT_FABRIC);
    box(x + s * 1.12, 0.44, z, 0.08, 0.45, 0.42, "#241926", 0, MAT_METAL);
  }
}

function rooftopDetails(s) {
  const { x, z, h, i, accent, accentAlt } = s;
  box(x + 7, h + 0.22, z + 7, 4.4, 3.8, 3.6, "#4d536e", 0, MAT_METAL);
  box(x + 7, h + 0.35, z + 5.12, 2.2, 3.0, 0.16, accent, 0, MAT_NEON, 0.5);
  box(x - 8, h + 0.22, z + 6, 3.4, 1.65, 3.2, "#464b63", 0, MAT_METAL);
  box(x - 2, h + 0.22, z + 9.2, 9.5, 0.55, 0.72, "#757c94", 0, MAT_METAL);

  if (s.hasHelipad) {
    disc(x - 2, h + 0.28, z - 2.5, 5.7, "#272b3d", 20, MAT_ASPHALT);
    ringMesh(x - 2, h + 0.30, z - 2.5, 4.75, 5.2, GOLD, 20, MAT_NEON, 0.55);
    flat(x - 3.3, h + 0.31, z - 2.5, 0.55, 3.6, CREAM, MAT_NEON, 0.3);
    flat(x - 0.7, h + 0.31, z - 2.5, 0.55, 3.6, CREAM, MAT_NEON, 0.3);
    flat(x - 2, h + 0.31, z - 2.5, 2.8, 0.55, CREAM, MAT_NEON, 0.3);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      ellipsoid(x - 2 + a * 5.2, h + 0.42, z - 2.5 + b * 5.2, 0.2, 0.2, 0.2, RED, 8, 5, MAT_NEON, 0.9);
    }
  }
  if (s.hasPool && !s.hasHelipad) {
    box(x - 2, h + 0.22, z - 2, 11.4, 0.36, 6.4, "#eadcc9", 0, MAT_MARBLE);
    flat(x - 2, h + 0.59, z - 2, 10.2, 5.2, "#19b5cc", MAT_WATER);
  }
  if (i % 3 === 0 || s.zone === 4) {
    smoothCyl(x - 9.5, h + 0.22, z + 7.5, 0.16, 0.08, 8.8, INK, 8, MAT_METAL);
    ellipsoid(x - 9.5, h + 9.0, z + 7.5, 0.26, 0.26, 0.26, PINK, 8, 5, MAT_NEON, 1.0);
  }
  if (s.hasBillboard) billboard(x, h + 1.8, z - 12.1, 13.5, 4.2, 0, accent, accentAlt);
}

function building(s) {
  const { x, z, i, h, accent, accentAlt, facade, trim } = s;
  const isGlass = s.style === "skyscraper" || s.style === "server" || s.style === "voxtower" || s.zone === 4;
  // GŁÓWNA BRYŁA Z PRAWDZIWĄ TEKSTURĄ 512px (MAT_GLASS lub MAT_STUCCO z oknami i balkonami!)
  box(x, 0, z, 30, h, 26, isGlass ? "#ffffff" : facade, 0, isGlass ? MAT_GLASS : MAT_STUCCO, 0, 0.72);
  box(x, h, z, 30.8, 0.32, 26.8, trim, 0, MAT_MARBLE);
  flat(x, h + 0.33, z, 28.6, 24.6, "#363345", MAT_ASPHALT);

  for (const a of [-1, 1]) {
    box(x + a * 14.85, 0, z, 0.9, h, 26.35, trim, 0, MAT_MARBLE);
    box(x + a * 15.12, 1.2, z - 13.25, 0.16, h - 1.2, 0.16, accent, 0, MAT_NEON, 0.8);
    box(x + a * 15.12, 1.2, z + 13.25, 0.16, h - 1.2, 0.16, accentAlt, 0, MAT_NEON, 0.65);
    // Przeszklony parter / lobby
    box(x, 0, z + a * 13.12, 29.2, 3.65, 0.18, "#223452", 0, MAT_GLASS);
    // Markiza wejściowa z neonowym paskiem
    box(x, 3.7, z + a * 14.2, 9.8, 0.4, 3.3, "#191529", 0, MAT_METAL);
    box(x, 3.74, z + a * 15.85, 10.0, 0.14, 0.12, accent, 0, MAT_NEON, 0.95);
    box(x, 0, z + a * 13.34, 3.4, 3.45, 0.18, "#473752", 0, MAT_GLASS);
    for (const k of [-1, 1]) box(x + k * 1.76, 0, z + a * 13.45, 0.14, 3.55, 0.18, accent, 0, MAT_NEON, 0.85);
    flat(x, 0.04, z + a * 14.9, 3.2, 3.2, i === 38 ? "#cf1846" : "#5e2943", MAT_FABRIC);
    box(x + a * 14.78, h + 0.3, z, 0.36, 0.9, 26.2, trim, 0, MAT_MARBLE);
    box(x, h + 0.3, z + a * 12.82, 30.2, 0.9, 0.36, trim, 0, MAT_MARBLE);
  }
  box(x, h - 0.18, z - 13.24, 30.6, 0.22, 0.16, accent, 0, MAT_NEON, 0.85);
  box(x, h - 0.18, z + 13.24, 30.6, 0.22, 0.16, accentAlt, 0, MAT_NEON, 0.65);
  rooftopDetails(s);
}

function landmark(s) {
  const { x, z, h, i, accent, accentAlt } = s;
  const y = h + 0.3;

  if (i === 0 || i === 34 || i === 5 || i === 32) {
    const tower = i === 0;
    for (let k = 0; k < 6; k++) {
      const r0 = tower ? 3.2 - k * 0.38 : 0.72 - k * 0.05;
      const r1 = tower ? 2.82 - k * 0.38 : 0.67 - k * 0.05;
      smoothCyl(x, y + k * 2.1, z, r0, r1, 2.1, k % 2 ? "#e84a56" : CREAM, 16, MAT_STD);
    }
    smoothCyl(x, y + 12.6, z, 2.15, 2.15, 0.45, INK, 14, MAT_METAL);
    smoothCyl(x, y + 13.05, z, 1.35, 1.35, 2.2, GOLD, 14, MAT_NEON, 1.0);
    smoothCyl(x, y + 15.25, z, 2.4, 0.08, 1.8, PINK, 14, MAT_METAL);
  } else if (s.style === "observatory" || s.style === "dome") {
    smoothCyl(x, y, z, 8.8, 8.4, 1.8, s.trim, 20, MAT_MARBLE);
    dome(x, y + 1.8, z, 8.2, 6.4, s.style === "observatory" ? "#4e7094" : "#e3ba88", 20, 7, MAT_METAL);
    ringMesh(x, y + 1.9, z, 8.3, 8.65, GOLD, 20, MAT_NEON, 0.55);
  } else if (s.style === "courthouse" || s.zone === 1) {
    for (let k = 0; k < 8; k++) {
      const X = x - 12 + k * 3.4;
      smoothCyl(X, 0, z - 13.6, 0.38, 0.32, 6.1, "#f2e2ca", 12, MAT_MARBLE);
      box(X, 5.9, z - 13.6, 1.02, 0.48, 1.02, CREAM, 0, MAT_MARBLE);
    }
    tri([x - 15.2, 6.3, z - 13.8], [x, 11.4, z - 13.8], [x + 15.2, 6.3, z - 13.8], "#f2cca8", MAT_MARBLE);
  } else if (s.zone === 3) {
    for (const a of [-1, 1]) {
      for (let j = 0; j < 3; j++) box(x + a * (12.4 - j * 0.72), 0, z - 13.5, 0.22, y - j * 2, 0.24, j % 2 ? BLUE : PINK, 0, MAT_NEON, 0.95);
    }
    box(x, y + 1.1, z - 12.2, 17.5, 5.0, 0.65, "#110e22", 0, MAT_METAL);
    for (let n = 0; n < 12; n++) box(x - 6.6 + n * 1.2, y + 1.6, z - 12.6, 0.65, 0.6 + ((n * 7 + i) % 6) * 0.6, 0.2, n % 2 ? PINK : BLUE, 0, MAT_NEON, 1.0);
  } else if (s.zone === 0) {
    for (const a of [-1, 1]) {
      for (let n = 5; n < h; n += 3.4) {
        box(x + a * 7.8, n, z - 14.3, 8.4, 0.32, 2.4, CREAM, 0, MAT_MARBLE);
        box(x + a * 7.8, n + 0.85, z - 15.4, 8.4, 0.1, 0.12, "#9a6c78", 0, MAT_METAL);
      }
    }
  } else if (s.style === "skyscraper") {
    box(x, y, z, 16, 5.5, 13, "#ffffff", 0, MAT_GLASS);
    box(x, y + 5.5, z, 9.5, 6.2, 8.5, "#ffffff", 0, MAT_GLASS);
    box(x, y + 5.5, z, 9.7, 0.28, 8.7, accent, 0, MAT_NEON, 0.9);
    smoothCyl(x, y + 11.7, z, 0.38, 0.08, 12.5, "#8f97b0", 10, MAT_METAL);
    ellipsoid(x, y + 24.4, z, 0.38, 0.38, 0.38, PINK, 8, 5, MAT_NEON, 1.1);
  }

  if (i === 38) {
    flat(x, 0.065, z - 23.5, 5.8, 19.5, "#cf1846", MAT_FABRIC);
    for (const a of [-1, 1]) {
      for (let n = 0; n < 7; n++) {
        smoothCyl(x + 3.4 * a, 0, z - 15.5 - 2.9 * n, 0.12, 0.12, 1.25, GOLD, 8, MAT_METAL);
        ellipsoid(x + 3.4 * a, 1.38, z - 15.5 - 2.9 * n, 0.22, 0.22, 0.22, CREAM, 8, 5, MAT_NEON, 0.95);
      }
    }
    for (let j = -4; j <= 4; j++) {
      smoothCyl(x + j * 3.1, 0, z - 14.2, 0.46, 0.38, 9.6, GOLD, 12, MAT_METAL);
    }
    box(x, 9.6, z - 14.2, 27.6, 0.65, 2.0, GOLD, 0, MAT_METAL);
    box(x, 10.25, z - 14.2, 26.8, 0.28, 1.4, CREAM, 0, MAT_NEON, 0.75);
  }
  if (s.hasFountain) fountainMesh(x + 12, z - 23.5, 2.8, i === 38 ? GOLD : BLUE);
}

function street(s) {
  const { x, z, i, accent } = s;
  const rnd = randomSeries(i * 19 + 303);

  for (const a of [-1, 1]) {
    for (let n = 0; n < 4; n++) {
      const X = x + a * (3.2 + n * 5.7);
      flat(X, 0.045, z - 28.2, 0.10, 4.6, CREAM, MAT_STD);
      flat(X, 0.045, z - 25.9, 1.1, 0.10, CREAM, MAT_STD);
    }
    for (let k = 0; k < 8; k++) {
      const K = -28 + k * 8;
      box(x + K, 0.01, z + 32 * a, 7.95, 0.12, 0.38, "#dfd2c8", 0, MAT_PAVE);
      box(x + 32 * a, 0.01, z + K, 0.38, 0.12, 7.95, "#dfd2c8", 0, MAT_PAVE);
    }
    lamp(x + a * 31, z - 30.2, PI, s.zone === 3 ? s.accentAlt : CREAM);
    lamp(x + a * 31, z + 30.2, 0, s.zone === 3 ? s.accent : CREAM);
    for (let k = -1; k <= 1; k++) {
      if (s.zone === 1 && k === 0) broadleafTree(x + a * 28.8, z + k * 23, 6.2 + rnd() * 2.2);
      else if (s.zone === 1 && k === 1) cypress(x + a * 28.8, z + k * 23, 6.6 + rnd() * 1.8);
      else palm(x + a * 28.8, z + k * 23.5, 6.0 + rnd() * 3.4, i + k * 1.7);
    }
    for (let k = 0; k < 4; k++) {
      box(x + a * (6 + k * 2.15), 2.75, z - 13.8, 2.12, 0.18, 1.7, k % 2 ? CREAM : accent, 0, MAT_FABRIC);
      box(x + a * (6 + k * 2.15), 2.32, z - 14.65, 2.12, 0.46, 0.14, k % 2 ? CREAM : accent, 0, MAT_FABRIC);
    }
    if (i % 2 === 0 && s.zone !== 4) cafeSet(x + a * 11.5, z - 22.8, a > 0 ? accent : s.accentAlt);
  }

  // Automat, ławka, przystanek
  const v = s.kiosk;
  box(v.x, 0, v.z, 1.38, 2.18, 0.9, "#c93152", 0, MAT_METAL);
  box(v.x, 0.82, v.z - 0.46, 1.06, 1.0, 0.05, INK, 0, MAT_GLASS);
  for (let n = 0; n < 4; n++) for (let m = 0; m < 3; m++) box(v.x - 0.36 + n * 0.24, 1.02 + m * 0.25, v.z - 0.5, 0.16, 0.2, 0.08, [BLUE, GOLD, PINK, CREAM][n], 0, MAT_NEON, 0.55);

  const b = s.seat;
  for (let n = -1; n <= 1; n++) box(b.x, 0.5, b.z + n * 0.22, 2.8, 0.1, 0.2, "#a3634e", 0, MAT_WOOD);
  for (const a of [-1, 1]) box(b.x + a, 0.02, b.z, 0.18, 0.5, 0.58, INK, 0, MAT_METAL);
  box(b.x, 0.66, b.z + 0.32, 2.8, 0.42, 0.11, "#9c5945", 0, MAT_WOOD);

  const t = s.stop;
  smoothCyl(t.x, 0, t.z, 0.08, 0.08, 3.1, INK, 8, MAT_METAL);
  box(t.x, 2.22, t.z, 1.0, 1.05, 0.18, BLUE, 0, MAT_NEON, 0.7);
  box(t.x - 2.0, 0, t.z + 0.55, 3.2, 2.45, 0.1, "#2a3c59", 0, MAT_GLASS);
  box(t.x - 2.0, 2.45, t.z + 0.15, 3.6, 0.14, 1.65, "#191829", 0, MAT_METAL);

  for (let k = 0; k < 8; k++) {
    flat(x - 35, 0.045, z - 29 + k * 0.74, 9.2, 0.38, "#e3dcd5", MAT_STD);
    flat(x - 29 + k * 0.74, 0.045, z - 35, 0.38, 9.2, "#e3dcd5", MAT_STD);
  }
  trafficLightPost(x - 31.2, z - 31.2, 0);

  if (s.zone === 3 && i % 2 === 1) {
    smoothCyl(x + 31.2, 0, z, 0.24, 0.22, 9.5, INK, 10, MAT_METAL);
    smoothCyl(x + 48.8, 0, z, 0.24, 0.22, 9.5, INK, 10, MAT_METAL);
    box(x + 40, 9.2, z, 18.0, 0.6, 0.6, "#171429", 0, MAT_METAL);
    box(x + 40, 9.1, z - 0.34, 17.6, 0.24, 0.12, PINK, 0, MAT_NEON, 1.0);
    box(x + 40, 9.55, z + 0.34, 17.6, 0.24, 0.12, BLUE, 0, MAT_NEON, 1.0);
  }
}

function buildCity() {
  size = 0;
  groups.length = 0;

  for (let j = -4; j <= 4; j++) {
    for (let k = -4; k <= 4; k++) {
      const x = j * 80, z = k * 80;
      cache(x, z, 62, 360, () => {
        flat(x, -0.09, z, 80, 80, "#2f2e42", MAT_ASPHALT);
        if (abs(x) < 280 && abs(z) <= 240) {
          for (let l = -35; l <= 35; l += 10) flat(x + l, -0.044, z, 5.2, 0.18, "#f7c981", MAT_STD);
        }
        if (abs(z) <= 240) {
          for (let l = -35; l <= 35; l += 10) flat(x + 40, -0.042, z + l, 0.18, 5.2, "#ffd596", MAT_STD);
        }
      });
    }
  }

  for (const s of sites) {
    cache(s.x, s.z, 48, 300, () => {
      flat(s.x, 0, s.z, 65, 65, "#dfd0c2", MAT_PAVE);
      flat(s.x, 0.018, s.z, 63.8, 63.8, s.zone === 1 ? "#53856f" : "#baa8a0", s.zone === 1 ? MAT_STD : MAT_PAVE);
      flat(s.x, 0.028, s.z - 23, 60, 15.2, "#c4b2a8", MAT_PAVE);
      building(s);
      landmark(s);
      for (const q of props.slice(2 * s.i, 2 * s.i + 2)) {
        if (q.kind < 3) {
          box(q.x, 0, q.z, 10.2, q.h, 16.2, facadePalette[(s.i + q.kind) % facadePalette.length], 0, MAT_STUCCO);
          box(q.x, q.h, q.z, 10.75, 0.42, 16.75, INK, 0, MAT_METAL);
        } else {
          box(q.x, 0, q.z, 10.6, 0.25, 16.6, "#eadbc8", 0, MAT_MARBLE);
          flat(q.x, 0.26, q.z, 9.4, 15.4, "#1fbcd1", MAT_WATER);
        }
      }
    });
    cache(s.x, s.z, 48, 130, () => { street(s); buildExtraDistrictProps(s); });

    if (s.i < 7) {
      cache(s.x, -267, 56, 280, () => {
        const x = s.x;
        flat(x, 0.025, -265, 80, 32, "#e8be8c", MAT_SAND);
        for (let j = 0; j < 5; j++) {
          const u = x - 32 + j * 16;
          smoothCyl(u, 0, -260, 0.06, 0.06, 2.55, INK, 8, MAT_METAL);
          dome(u, 2.1, -260, 2.15, 0.78, j % 2 ? PINK : BLUE, 14, 5, MAT_FABRIC);
          flat(u, 0.06, -263, 1.4, 3.1, CREAM, MAT_FABRIC);
          palm(u - 5.2, -253.5, 6.4, j + s.i);
        }
        for (let j = 0; j < 14; j++) flat(x, 0.05, -284 - j * 9, 80, 9.2, "#157a99", MAT_WATER);
      });
    }
  }

  buildWorldExtras();
  staticData = vertices.slice(0, size);
  vertices = new Float32Array(3145728);
  size = 0;
}

function interior(s) {
  const c = palette[s.zone];
  const genre = s.i % 6;
  flat(0, 0, 0, 20.2, 20.2, "#d8c8be", MAT_MARBLE);
  flat(0, 0.025, 0, 5.1, 18.2, "#a82047", MAT_FABRIC);
  faceN([-10, 7, -10], [-10, 7, 10], [10, 7, 10], [10, 7, -10], "#261e34", [0, -1, 0], MAT_STD);

  for (const a of [-1, 1]) {
    box(a * 10, 0, 0, 0.18, 7.1, 20.2, "#3a2d47", 0, MAT_STD);
    box(0, 0, a * 10, 20.2, 7.1, 0.18, "#4c354c", 0, MAT_STD);
    box(0, 0, a * 9.85, 3.2, 3.1, 0.16, glassCol, 0, MAT_GLASS);
    box(0, 3.1, a * 9.75, 3.4, 0.16, 0.16, BLUE, 0, MAT_NEON, 0.9);
    box(a * 2.52, 0.026, 0, 0.09, 0.03, 18.2, GOLD, 0, MAT_NEON, 0.4);
    for (let j = -8; j <= 8; j += 4) {
      box(a * 9.76, 0.08, j, 0.22, 5.2, 0.16, c, 0, MAT_NEON, 0.75);
      if (j !== 0) {
        box(j, 1.1, a * 9.75, 2.38, 2.32, 0.26, GOLD, 0, MAT_METAL);
        box(j, 1.22, a * 9.58, 2.12, 2.08, 0.16, colors[(j + 8 + genre) % colors.length], 0, MAT_FABRIC);
      }
    }
    for (let i = 0; i < 2; i++) {
      const z = 1.1 + i * 3.0;
      box(a * 8, 0, z, 2.0, 0.62, 2.5, "#3a2138", 0, MAT_FABRIC);
      box(a * 8, 0.62, z, 2.0, 0.26, 2.48, c, 0, MAT_FABRIC);
      box(a * 8.9, 0.85, z, 0.34, 1.02, 2.48, c, 0, MAT_FABRIC);
    }
  }
  box(7, 0, 7.2, 3.45, 4.1, 2.55, INK, 0, MAT_METAL);
  for (const a of [-1, 1]) box(7 + a * 0.63, 0, 5.9, 1.18, 3.08, 0.12, "#a39cb0", 0, MAT_METAL);
  box(7, 3.08, 5.82, 2.5, 0.16, 0.12, GOLD, 0, MAT_NEON, 0.85);
  box(-4, 0, 4.65, 4.1, 1.02, 1.44, "#24273e", 0, MAT_GLASS);
  box(-4, 1.02, 4.65, 4.4, 0.15, 1.6, CREAM, 0, MAT_MARBLE);
  box(5, 0, -4.32, 0.26, 1.28, 0.26, INK, 0, MAT_METAL);
  box(5, 1.0, -4.35, 3.1, 1.85, 0.24, INK, 0, MAT_METAL);
  box(5, 1.28, -4.15, 2.68, 0.22, 0.05, PINK, 0, MAT_NEON, 0.9);
  box(-7, 0, -4.58, 2.95, 1.54, 1.02, "#12101e", 0, MAT_METAL);
  for (let i = 0; i < 23; i++) {
    box(-8.31 + 0.118 * i, 0.88, -3.92, 0.11, 0.1, 0.44, CREAM, 0, MAT_STD);
    if (i % 7 !== 2 && i % 7 !== 6) box(-8.25 + 0.118 * i, 0.98, -4.06, 0.065, 0.1, 0.3, INK, 0, MAT_METAL);
  }
  smoothCyl(0, 5.2, 0, 0.1, 0.1, 1.8, GOLD, 8, MAT_METAL);
  ringMesh(0, 5.05, 0, 1.9, 2.15, GOLD, 16, MAT_METAL, 0);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + runTime * 0.15;
    ellipsoid(2.0 * sin(a), 4.65, 2.0 * cos(a), 0.16, 0.26, 0.16, GOLD, 8, 5, MAT_NEON, 1.0);
  }
}

function displayCase(s) {
  const b = model(-7.3, 0, 0.1, 0);
  b(0, 0, 0, 1.58, 1.06, 1.42, "#25243f", 0, MAT_METAL);
  b(0, 1.06, 0, 1.66, 0.12, 1.48, GOLD, 0, MAT_NEON, 0.75);
  b(0, 1.18, 0, 1.24, 0.86, 0.09, CREAM, 0.34, MAT_STD);
  b(0, 1.24, -0.085, 1.02, 0.58, 0.12, palette[s.zone], 0.34, MAT_NEON, 0.7);
  const x = 4, z = 8;
  smoothCyl(x, 0, z, 1.8, 1.8, 0.34, "#dfd2c4", 16, MAT_MARBLE);
  if ([38, 15, 29, 30, 22, 14].includes(s.i)) {
    smoothCyl(x, 0.34, z, 0.56, 0.4, 0.98, GOLD, 12, MAT_METAL);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + G.time * 0.75;
      const A = tx(x + cos(a) * 0.7, 2.15, z + sin(a) * 0.7);
      const B = tx(x + cos(a + PI / 4) * 0.7, 2.15, z + sin(a + PI / 4) * 0.7);
      tri(A, B, tx(x, 1.42, z), i % 2 ? BLUE : "#80a8ff", MAT_NEON, 0.85);
      tri(A, B, tx(x, 2.7, z), i % 2 ? CREAM : BLUE, MAT_NEON, 1.0);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const hh = 0.45 + ((s.i + i * 7) % 4) * 0.52;
      box(x + i * 0.52 - 1.34, 0.34, z, 0.4, hh, 0.65, facadePalette[(i + s.i) % facadePalette.length], 0, MAT_STD);
    }
  }
}

// --- MODULE: 07b_city_props_extra.js ---
// ============================================================================
// 07b_city_props_extra.js — Architektura dzielnic, rekwizyty uliczne, ruchome światła
// ============================================================================

function streetBollard(x, z, accent) {
  pole(x, 0, z, 0.14, 0.78, "#1c1a2e", 0.11, 6, MAT_METAL);
  pole(x, 0.64, z, 0.135, 0.08, accent, 0.135, 6, MAT_NEON, 0.7);
  pole(x, 0.78, z, 0.12, 0.09, "#2d2a42", 0.07, 6, MAT_METAL);
}

function phoneBooth(x, z, a, accent = BLUE) {
  const b = model(x, 0, z, a);
  b(0, 0, 0, 0.96, 0.14, 0.96, "#1f1d30", 0, MAT_METAL);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b(sx * 0.42, 0.14, sz * 0.42, 0.08, 2.2, 0.08, "#28263d", 0, MAT_METAL);
    }
  }
  b(0, 0.14, 0.42, 0.84, 2.15, 0.06, "#2c4666", 0, MAT_GLASS);
  b(-0.42, 0.14, 0, 0.06, 2.15, 0.84, "#2c4666", 0, MAT_GLASS);
  b(0.42, 0.14, 0, 0.06, 2.15, 0.84, "#2c4666", 0, MAT_GLASS);
  b(0, 2.34, 0, 1.04, 0.22, 1.04, "#1b1829", 0, MAT_METAL);
  b(0, 2.26, 0, 0.66, 0.08, 0.66, accent, 0, MAT_NEON, 0.85);
  b(0, 1.15, 0.3, 0.28, 0.38, 0.16, "#161524", 0, MAT_METAL);
  b(0, 1.24, 0.21, 0.16, 0.12, 0.03, CREAM, 0, MAT_NEON, 0.5);
}

function newsBox(x, z, a, col) {
  const b = model(x, 0, z, a);
  b(0, 0, 0, 0.58, 0.96, 0.46, col, 0, MAT_METAL);
  b(0, 0.96, 0, 0.62, 0.12, 0.5, "#191829", 0, MAT_METAL);
  b(0, 0.52, -0.24, 0.44, 0.32, 0.04, CREAM, 0, MAT_STD);
  b(0, 0.68, -0.25, 0.38, 0.08, 0.03, col, 0, MAT_NEON, 0.35);
}

function bikeRack(x, z, a) {
  const b = model(x, 0, z, a);
  for (let i = -1; i <= 1; i++) {
    b(i * 0.72, 0, -0.35, 0.06, 0.72, 0.06, "#9a95ad", 0, MAT_METAL);
    b(i * 0.72, 0, 0.35, 0.06, 0.72, 0.06, "#9a95ad", 0, MAT_METAL);
    b(i * 0.72, 0.72, 0, 0.06, 0.06, 0.76, "#9a95ad", 0, MAT_METAL);
  }
  // Zaparkowany rower
  b(-0.72, 0.35, 0, 0.06, 0.06, 1.15, PINK, 0, MAT_METAL);
  b(-0.72, 0.35, 0.52, 0.06, 0.58, 0.06, PINK, 0, MAT_METAL);
  b(-0.72, 0.9, 0.52, 0.42, 0.05, 0.05, INK, 0, MAT_METAL);
  wheelHiPoly(x - 0.72 * cos(a), 0.32, z + 0.72 * sin(a) + 0.42, 0.32, 0.07, a, 0);
  wheelHiPoly(x - 0.72 * cos(a), 0.32, z + 0.72 * sin(a) - 0.42, 0.32, 0.07, a, 0);
}

function streetCart(x, z, a, stripe1, stripe2) {
  const b = model(x, 0, z, a);
  b(0, 0.28, 0, 1.88, 0.86, 1.06, CREAM, 0, MAT_STD);
  b(0, 0.62, -0.54, 1.9, 0.24, 0.04, stripe1, 0, MAT_NEON, 0.35);
  b(0, 1.14, 0, 2.02, 0.1, 1.18, "#292638", 0, MAT_METAL);
  // Słupki i pasiasta markiza wózka z lodami
  for (const sx of [-0.9, 0.9]) {
    for (const sz of [-0.46, 0.46]) b(sx, 1.24, sz, 0.06, 1.35, 0.06, GOLD, 0, MAT_METAL);
  }
  for (let i = -2; i <= 2; i++) {
    b(i * 0.42, 2.55, 0, 0.42, 0.14, 1.48, i % 2 === 0 ? stripe1 : stripe2, 0, MAT_FABRIC);
  }
  b.wheel(-0.72, 0.28, 0.54, 0.28, 0.1, 0, 0, GOLD);
  b.wheel(0.72, 0.28, 0.54, 0.28, 0.1, 0, 0, GOLD);
  b(0.42, 1.24, 0, 0.38, 0.34, 0.34, "#40d9c8", 0, MAT_GLASS);
  b(-0.35, 1.24, -0.1, 0.48, 0.28, 0.32, GOLD, 0, MAT_METAL);
}

function lifeguardTower(x, z) {
  // Kultowa wieża ratownicza w stylu Miami / Złote Wybrzeże!
  const b = model(x, 0, z, 0);
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-1.2, 1.2]) {
      b(sx, 0, sz, 0.24, 2.9, 0.24, "#8a6852", 0, MAT_STD);
    }
  }
  b(0, 2.6, 0, 3.1, 0.2, 3.1, "#e8d2b5", 0, MAT_STD);
  b(0, 2.8, 0, 2.25, 2.05, 2.25, "#fff4e0", 0, MAT_STD);
  b(0, 3.55, -1.14, 1.85, 0.85, 0.08, "#294666", 0, MAT_GLASS);
  b(0, 3.55, 1.14, 1.85, 0.85, 0.08, "#294666", 0, MAT_GLASS);
  b(-1.14, 3.55, 0, 0.08, 0.85, 1.85, "#294666", 0, MAT_GLASS);
  b(1.14, 3.55, 0, 0.08, 0.85, 1.85, "#294666", 0, MAT_GLASS);
  bevelBox(x, 4.85, z, 3.2, 0.95, 3.2, 0.72, "#ff5c7c", 0, MAT_METAL);
  // Schody zejściowe
  for (let i = 0; i < 6; i++) {
    b(0, 0.22 + i * 0.4, 1.5 + (5 - i) * 0.34, 1.2, 0.12, 0.32, "#c2a182", 0, MAT_STD);
  }
  // Boja ratownicza
  b(1.25, 3.0, -1.25, 0.28, 0.62, 0.14, RED, 0.2, MAT_NEON, 0.4);
}

function woodenPierDeck(x, z, len = 34) {
  for (let i = 0; i < len; i += 1.6) {
    flat(x, 0.82, z - i, 6.2, 1.48, i % 3.2 < 1.6 ? "#9e7356" : "#8a6046", MAT_WOOD);
  }
  for (let i = 0; i <= len; i += 5.5) {
    for (const s of [-2.8, 2.8]) {
      pole(x + s, -1.2, z - i, 0.24, 3.0, "#4f3428", 0.22, 6, MAT_STD);
      pole(x + s, 1.8, z - i, 0.26, 0.16, GOLD, 0.26, 6, MAT_NEON, 0.45);
    }
  }
  for (const s of [-2.8, 2.8]) {
    box(x + s, 1.4, z - len * 0.5, 0.1, 0.1, len, "#d4b48a", 0, MAT_STD);
  }
}

function rooftopWaterTower(x, y, z) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      rod([x + sx * 1.1, y, z + sz * 1.1], [x + sx * 0.72, y + 3.0, z + sz * 0.72], 0.12, "#282638", MAT_METAL);
    }
  }
  pole(x, y + 2.9, z, 1.45, 2.6, "#8c5c46", 1.45, 10, MAT_STD);
  pole(x, y + 5.5, z, 1.62, 1.1, "#4f3840", 0.08, 10, MAT_METAL);
  ringMesh(x, y + 3.6, z, 1.46, 1.5, INK, 10, MAT_METAL, 0);
  ringMesh(x, y + 4.7, z, 1.46, 1.5, INK, 10, MAT_METAL, 0);
}

function cinemaMarquee(s) {
  const { x, z, accent } = s;
  box(x, 3.9, z - 15.8, 12.6, 1.65, 0.72, "#1c1328", 0, MAT_METAL);
  box(x, 4.18, z - 16.2, 11.8, 1.05, 0.08, CREAM, 0, MAT_NEON, 0.7);
  for (let i = -5; i <= 5; i++) {
    box(x + i * 1.1, 3.85, z - 16.22, 0.2, 0.18, 0.08, GOLD, 0, MAT_NEON, 0.95);
    box(x + i * 1.1, 5.45, z - 16.22, 0.2, 0.18, 0.08, GOLD, 0, MAT_NEON, 0.95);
  }
  for (const k of [-1, 1]) {
    box(x + k * 7.8, 1.2, z - 13.38, 1.9, 2.6, 0.12, "#1a1728", 0, MAT_METAL);
    box(x + k * 7.8, 1.35, z - 13.46, 1.6, 2.3, 0.06, accent, 0, MAT_NEON, 0.55);
  }
}

function clubStageFacade(s) {
  const { x, z, accent, accentAlt } = s;
  // Strefa VIP z aksamitnymi linami przed Klubem Éden
  for (let i = -2; i <= 2; i++) {
    pole(x + i * 1.8, 0, z - 18.2, 0.09, 1.05, GOLD, 0.09, 6, MAT_METAL);
    pole(x + i * 1.8, 1.05, z - 18.2, 0.13, 0.13, GOLD, 0.08, 6, MAT_METAL);
    if (i < 2) box(x + i * 1.8 + 0.9, 0.72, z - 18.2, 1.72, 0.1, 0.1, PINK, 0, MAT_FABRIC);
  }
  // Neonowe głośniki / łuki nad wejściem
  for (let j = 0; j < 4; j++) {
    box(x - 4.5 + j * 3, 4.3, z - 15.6, 2.1, 0.22, 0.2, j % 2 ? accent : accentAlt, 0, MAT_NEON, 1.0);
  }
}

function airportTowerDetails(s) {
  const { x, z, h } = s;
  pole(x, h + 0.28, z, 2.6, 7.5, "#ced2db", 2.1, 10, MAT_STD);
  pole(x, h + 7.78, z, 3.8, 2.4, "#243b5a", 4.4, 10, MAT_GLASS);
  pole(x, h + 10.18, z, 4.55, 0.48, "#1f1d30", 4.2, 10, MAT_METAL);
  ringMesh(x, h + 10.68, z, 3.6, 3.9, BLUE, 12, MAT_NEON, 0.85);
  // Pasy świateł pasa startowego na placu
  for (let k = -3; k <= 3; k++) {
    box(x + k * 4.2, 0.05, z - 24.5, 0.36, 0.22, 0.36, k === 0 ? MINT : GOLD, 0, MAT_NEON, 0.95);
  }
}

function serverTowerWalls(s) {
  const { x, z, h } = s;
  for (let y = 3; y < h - 2; y += 2.6) {
    for (let k = -11; k <= 11; k += 5.5) {
      box(x + k, y, z - 13.28, 3.2, 0.22, 0.14, k % 2 ? BLUE : PINK, 0, MAT_NEON, 0.85);
    }
  }
  box(x, h + 0.3, z - 9, 14, 2.6, 4.2, "#191c30", 0, MAT_METAL);
  for (let k = -5; k <= 5; k += 2.5) {
    box(x + k, h + 0.7, z - 11.15, 0.8, 1.4, 0.12, k % 5 === 0 ? PINK : BLUE, 0, MAT_NEON, 0.9);
  }
}

function buildExtraDistrictProps(s) {
  const { x, z, i, h, accent, accentAlt, zone } = s;
  // Dodatkowe detale uliczne dopasowane do klimatu dzielnicy
  streetBollard(x - 14.5, z - 24.5, accent);
  streetBollard(x + 14.5, z - 24.5, accent);
  streetBollard(x - 3.6, z - 24.5, GOLD);
  streetBollard(x + 3.6, z - 24.5, GOLD);

  if (i % 3 === 1) phoneBooth(x + 22, z - 16.5, 0, zone === 3 ? PINK : BLUE);
  if (i % 2 === 0) newsBox(x - 14.2, z - 17.8, 0, i % 4 === 0 ? PINK : GOLD);
  if (i % 3 === 0 && zone !== 4) bikeRack(x + 14.8, z - 18.2, PI / 2);
  if (zone === 0 && i % 2 === 0) streetCart(x - 12.2, z - 24.5, 0.2, PINK, CREAM);
  if (i % 4 === 2 && zone === 2) streetCart(x + 12.5, z - 24.8, -0.15, BLUE, GOLD);
  if (zone === 2 && h < 32 && i % 3 === 1) rooftopWaterTower(x + 8.5, h + 0.28, z - 7.5);

  if (s.style === "cinema" || s.style === "theatre") cinemaMarquee(s);
  if (s.style === "club" || s.style === "vinyl") clubStageFacade(s);
  if (s.style === "airport") airportTowerDetails(s);
  if (s.style === "server" || s.style === "voxtower") serverTowerWalls(s);

  // Dodatki na plaży (wieża ratownicza + drewniane molo!)
  if (i === 3) lifeguardTower(x - 14, -264);
  if (i === 6) woodenPierDeck(x, -268, 36);
}

// ============================================================================
// Ruchome dekoracje świata: reflektory gali, latarnia morska, radar lotniska
// ============================================================================
function drawDynamicWorldProps() {
  if (G.room) return;
  const palace = sites[38];
  if (dist(G.p, palace) < 120) {
    // Dwa wielkie reflektory premiery krążące nad Pałacem Gali!
    for (const side of [-1, 1]) {
      const ang = sin(runTime * 0.65 + side * 1.4) * 0.55;
      const bx = palace.x + side * 12;
      const bz = palace.z - 22;
      const tx2 = bx + sin(ang) * 26;
      const ty2 = 52;
      const tz2 = bz + cos(ang) * 14;
      rod([bx, 0.6, bz], [tx2, ty2, tz2], 0.45, side > 0 ? GOLD : PINK, MAT_NEON, 0.72);
    }
  }

  // Obracająca się wiązka Latarni Morskiej (site 0)
  const lh = sites[0];
  if (dist(G.p, lh) < 150) {
    const a = runTime * 0.9;
    const ly = lh.h + 14.2;
    rod([lh.x, ly, lh.z], [lh.x + sin(a) * 52, ly - 6, lh.z + cos(a) * 52], 0.65, GOLD, MAT_NEON, 0.65);
  }

  // Obracający się radar na Lotnisku (site 37)
  const ap = sites[37];
  if (dist(G.p, ap) < 125) {
    box(ap.x, ap.h + 10.9, ap.z, 5.2, 0.65, 0.45, CREAM, runTime * 1.8, MAT_METAL);
    box(ap.x + sin(runTime * 1.8) * 2.5, ap.h + 11.2, ap.z + cos(runTime * 1.8) * 2.5, 0.35, 0.35, 0.35, RED, 0, MAT_NEON, 1.0);
  }

  // Pulsujące słupki equalizera przy Klubie Éden (site 19)
  const club = sites[19];
  if (dist(G.p, club) < 88) {
    for (let k = -3; k <= 3; k++) {
      const hh = 0.8 + abs(sin(runTime * 6.5 + k * 0.9)) * 3.8;
      box(club.x + k * 2.2, 4.2, club.z - 13.5, 1.2, hh, 0.25, k % 2 ? PINK : BLUE, 0, MAT_NEON, 0.95);
    }
  }
}

// ============================================================================
// Generatory ramp kaskaderskich (stunt ramps) dla akcji samochodowej!
// ============================================================================
const stuntRamps = [
  { x: 40, z: -200, a: PI / 2, w: 6.2, h: 2.3, l: 8.5, name: "Skok na Złotej Promenadzie" },
  { x: 160, z: -80, a: 0, w: 6.2, h: 2.5, l: 9.0, name: "Neonowy Lot" },
  { x: -120, z: -240, a: -PI / 2, w: 6.4, h: 2.4, l: 8.5, name: "Fala nad Plażą" },
  { x: 240, z: 80, a: PI, w: 6.0, h: 2.6, l: 9.2, name: "Skok za Drukarnią" },
  { x: -40, z: 40, a: 0, w: 6.2, h: 2.2, l: 8.2, name: "Premiera w Powietrzu" },
  { x: 120, z: 160, a: -PI / 2, w: 6.0, h: 2.8, l: 9.5, name: "Lot nad Mediów" }
];

let rampCooldown = 0;
let stuntsDone = 0;

function drawStuntRamps() {
  if (G.room) return;
  for (const r of stuntRamps) {
    if (!visible(r, 12, 110)) continue;
    const b = model(r.x, 0, r.z, r.a);
    const hw = r.w * 0.5, hl = r.l * 0.5;
    // Klin rampy
    const A = b.pt(-hw, 0, -hl), B = b.pt(hw, 0, -hl);
    const C = b.pt(hw, 0, hl), D = b.pt(-hw, 0, hl);
    const E = b.pt(-hw, r.h, hl), F = b.pt(hw, r.h, hl);
    face(A, B, F, E, "#2c2842", MAT_METAL);
    face(B, C, F, F, GOLD, MAT_NEON, 0.45);
    face(A, E, D, D, GOLD, MAT_NEON, 0.45);
    face(D, E, F, C, "#1c192c", MAT_METAL);
    b(-hw + 0.25, r.h * 0.5, 0, 0.2, 0.14, r.l, GOLD, 0, MAT_NEON, 0.8);
    b(hw - 0.25, r.h * 0.5, 0, 0.2, 0.14, r.l, GOLD, 0, MAT_NEON, 0.8);
    b(0, r.h + 0.08, hl - 0.3, r.w, 0.14, 0.22, PINK, 0, MAT_NEON, 1.0);
  }
}

function updateStuntRamps(dt) {
  if (rampCooldown > 0) rampCooldown -= dt;
  if (G.car === null || G.room || G.roof || rampCooldown > 0) return;
  for (const r of stuntRamps) {
    if (dist(G.p, r) < 4.5 && abs(G.velocity) > 15 && G.ground) {
      G.ground = false;
      G.vy = clamp(abs(G.velocity) * 0.42, 7.5, 13.5);
      rampCooldown = 3.2;
      stuntsDone++;
      G.rep = min(100, G.rep + 8);
      G.energy = 100;
      shake = max(shake, 0.25);
      spawnBurst(G.p.x, G.p.y + 0.4, G.p.z, 22, GOLD, 9, 0.65, 0.2, "spark");
      tone(520, 0.18, 0, 0.09);
      tone(780, 0.28, 0.1, 0.08);
      toast("SKOK KASKADERSKI: " + r.name + "  •  +8 reputacji!", 2.8);
      unlockAchievement("stunt_first");
      if (stuntsDone >= 5) unlockAchievement("stunt_pro");
      break;
    }
  }
}

// --- MODULE: 07c_atmosphere_and_landmarks.js ---
// ============================================================================
// 07c_atmosphere_and_landmarks.js — Horyzont metropolii 360°, mosty, barierki Gali
// ============================================================================

// Rozbudowany pierścień odległej panoramy miasta poza granicami mapy (zasięg 360°)
function buildDistantSkyline() {
  const rnd = randomSeries(424242);
  const skyColors = ["#272145", "#2f244f", "#3a254d", "#1e203d", "#2c1d3c"];
  const neonAcc = [PINK, BLUE, GOLD, VIOLET, MINT];

  // Północna, wschodnia i zachodnia panorama wieżowców
  for (let i = 0; i < 64; i++) {
    const side = i % 3; // 0=północ, 1=wschód, 2=zachód
    const along = -340 + ((i * 37) % 680);
    const depthOff = 330 + rnd() * 95;
    let x = 0, z = 0;
    if (side === 0) { x = along; z = depthOff; }
    else if (side === 1) { x = depthOff; z = along * 0.85; }
    else { x = -depthOff; z = along * 0.85; }

    const w = 18 + rnd() * 24;
    const d = 18 + rnd() * 22;
    const h = 36 + rnd() * 92;
    const col = skyColors[i % skyColors.length];
    const acc = neonAcc[i % neonAcc.length];

    cache(x, z, 36, 480, () => {
      box(x, -0.1, z, w, h, d, col, 0, MAT_GLASS, 0, 0.72);
      // Szczytowa korona wieżowca
      box(x, h - 0.1, z, w * 0.72, 6 + rnd() * 14, d * 0.72, "#1c1933", 0, MAT_METAL);
      box(x, h + 0.1, z - d * 0.5, w * 0.88, 0.55, 0.4, acc, 0, MAT_NEON, 0.9);
      box(x, h + 0.1, z + d * 0.5, w * 0.88, 0.55, 0.4, acc, 0, MAT_NEON, 0.9);
      if (rnd() > 0.4) {
        pole(x, h + 10, z, 0.35, 16 + rnd() * 18, "#161426", 0.08, 6, MAT_METAL);
        box(x, h + 26, z, 1.1, 1.1, 1.1, RED, 0, MAT_NEON, 1.0);
      }
    });
  }

  // Południowa strona — odległe wyspy z palmami i latarnią na zatoce
  for (let i = -2; i <= 2; i++) {
    const ix = i * 145 + 30;
    const iz = -415 - abs(i) * 28;
    cache(ix, iz, 55, 480, () => {
      dome(ix, -0.5, iz, 38, 7.5, "#1f3c42", 12, 3, MAT_STD);
      dome(ix, -0.3, iz, 34, 4.2, "#c99b6a", 12, 2, MAT_SAND);
      for (let k = -2; k <= 2; k++) {
        palm(ix + k * 9.5, iz + sin(k * 2) * 8, 9.5 + abs(k) * 1.4, i * 10 + k);
      }
    });
  }
}

// Neonowe mosty i pylony na krańcach głównych alei
function buildPerimeterArches() {
  const arches = [
    { x: 0, z: 256, a: 0, col: PINK },
    { x: -160, z: 256, a: 0, col: BLUE },
    { x: 160, z: 256, a: 0, col: GOLD },
    { x: 294, z: 0, a: PI / 2, col: PINK },
    { x: -294, z: 0, a: PI / 2, col: BLUE },
    { x: 294, z: -160, a: PI / 2, col: GOLD },
    { x: -294, z: -160, a: PI / 2, col: MINT }
  ];
  for (const ar of arches) {
    cache(ar.x, ar.z, 26, 260, () => {
      const b = model(ar.x, 0, ar.z, ar.a);
      b(-10, 0, 0, 1.4, 15, 1.6, "#1f1c30", 0, MAT_METAL);
      b(10, 0, 0, 1.4, 15, 1.6, "#1f1c30", 0, MAT_METAL);
      b(0, 13.8, 0, 22.4, 1.2, 1.8, "#181529", 0, MAT_METAL);
      b(0, 13.6, -0.96, 21.8, 0.36, 0.16, ar.col, 0, MAT_NEON, 1.0);
      b(0, 14.9, -0.96, 21.8, 0.24, 0.16, CREAM, 0, MAT_NEON, 0.85);
      // Liny wantowe
      for (let k = -4; k <= 4; k += 2) {
        rod(b.pt(k * 2.1, 13.8, 0), b.pt(k * 1.1, 17.5, 0), 0.08, "#9c96ad", MAT_METAL);
      }
      b(0, 17.2, 0, 10.2, 0.5, 0.5, GOLD, 0, MAT_NEON, 0.7);
    });
  }
}

// Strefa prasowa, barierki VIP i oświetlenie filmowe przed Pałacem Gali
function buildGalaRedCarpetRig() {
  const p = sites[38];
  cache(p.x, p.z - 22, 34, 180, () => {
    for (const s of [-1, 1]) {
      // Kratownice oświetleniowe nad czerwonym dywanem
      pole(p.x + s * 6.8, 0, p.z - 19, 0.22, 7.6, "#1c192b", 0.22, 6, MAT_METAL);
      pole(p.x + s * 6.8, 0, p.z - 29, 0.22, 7.6, "#1c192b", 0.22, 6, MAT_METAL);
      box(p.x + s * 6.8, 7.4, p.z - 24, 0.42, 0.42, 10.6, "#1c192b", 0, MAT_METAL);
      for (let i = -2; i <= 2; i++) {
        box(p.x + s * 6.8, 7.1, p.z - 24 + i * 2.1, 0.48, 0.36, 0.48, i % 2 === 0 ? CREAM : GOLD, 0, MAT_NEON, 1.0);
      }
      // Rząd złotych słupków z aksamitną liną
      for (let k = 0; k < 5; k++) {
        const z = p.z - 17 - k * 3.1;
        pole(p.x + s * 4.4, 0, z, 0.1, 1.0, GOLD, 0.1, 6, MAT_METAL);
        if (k < 4) box(p.x + s * 4.4, 0.72, z - 1.55, 0.09, 0.09, 2.95, "#b3193f", 0, MAT_FABRIC);
      }
    }
    // Brama powitalna "PREMIERA"
    box(p.x, 7.5, p.z - 32.5, 14.2, 1.35, 0.75, "#191224", 0, MAT_METAL);
    box(p.x, 7.82, p.z - 32.92, 12.6, 0.72, 0.1, GOLD, 0, MAT_NEON, 1.0);
    // Wielki obelisk gwiazd przy wejściu
    for (const s of [-1, 1]) {
      box(p.x + s * 9.5, 0, p.z - 22.5, 1.4, 0.65, 1.4, "#dfd0bf", 0, MAT_MARBLE);
      pole(p.x + s * 9.5, 0.65, p.z - 22.5, 0.55, 3.2, GOLD, 0.08, 4, MAT_METAL);
      box(p.x + s * 9.5, 3.9, p.z - 22.5, 0.46, 0.46, 0.46, CREAM, PI / 4, MAT_NEON, 1.0);
    }
  });
}

// Dekoracyjne pasy dzielące i neonowe światła na szerokich bulwarach (bez blokowania aut!)
function buildBoulevardMedians() {
  for (let i = -3; i <= 3; i++) {
    const x = i * 80;
    for (const z of [-200, -120, -40, 40, 120, 200]) {
      if (abs(x) > 260) continue;
      cache(x + 40, z, 20, 130, () => {
        // Płaski pas rozdzielczy z delikatnymi odblaskami LED (auta przejeżdżają bez kolizji!)
        flat(x + 40, -0.02, z, 1.05, 16.0, "#3b354a", MAT_PAVE);
        flat(x + 40, 0.0, z, 0.14, 15.2, GOLD, MAT_NEON, 0.45);
        for (const off of [-6, -2, 2, 6]) {
          flat(x + 40, 0.015, z + off, 0.28, 0.36, AMBER, MAT_NEON, 0.7);
        }
        // Eleganckie neony na krawędziach chodników
        for (const s of [-1, 1]) {
          pole(x + 40 + s * 9.8, 0, z, 0.11, 2.8, INK, 0.09, 6, MAT_METAL);
          box(x + 40 + s * 9.8, 2.8, z, 0.32, 0.32, 0.32, s > 0 ? PINK : BLUE, 0, MAT_NEON, 0.85);
        }
      });
    }
  }
}

// Oświetlenie wzdłuż plaży (neonowa promenada Złotego Wybrzeża!)
function buildBoardwalkLights() {
  cache(0, -252, 290, 280, () => {
    for (let x = -270; x <= 270; x += 22) {
      pole(x, 0, -251.2, 0.12, 4.1, "#1e1c2f", 0.09, 6, MAT_METAL);
      box(x, 4.1, -251.2, 0.56, 0.22, 0.56, x % 44 === 0 ? PINK : BLUE, 0, MAT_NEON, 0.95);
    }
    // Długi deptak drewniany
    flat(0, 0.05, -249.6, 560, 3.8, "#a67a5c", MAT_WOOD);
    flat(0, 0.06, -247.7, 560, 0.18, GOLD, MAT_NEON, 0.35);
  });
}

function buildWorldExtras() {
  buildDistantSkyline();
  buildPerimeterArches();
  buildGalaRedCarpetRig();
  buildBoulevardMedians();
  buildBoardwalkLights();
}

// --- MODULE: 08_geometry_entities.js ---
// ============================================================================
// 08_geometry_entities.js — Aerodynamiczne auta (loft), organiczne postacie, heli, kokpit FPP
// ============================================================================

function vehicle(p, a, color, specIdx = 0, opts = {}) {
  const spec = carSpecs[specIdx] || carSpecs[0];
  const isHero = !!opts.hero;
  const isBraking = !!opts.braking;
  const isVox = spec.id === "voxvan";
  const isCop = spec.id === "police";
  const isTaxi = spec.id === "taxi";
  const isLimo = spec.id === "limo";
  const isTruck = spec.id === "truck";
  const isScooter = spec.id === "scooter";
  const isCabrio = spec.id === "cabrio";
  const isSuv = spec.id === "suv";
  const isSport = spec.id === "sportgt" || spec.id === "coupe";
  const spin = opts.spin || 0;
  const steerA = opts.steer || 0;
  const roll = opts.roll || 0;
  const pitch = opts.pitch || 0;
  const y = p.y || 0;
  const b = model(p.x, y, p.z, a, roll, pitch);
  shade(p.x, 0.08 + y, p.z, spec.w * 0.78, spec.l * 0.54);

  if (isScooter) {
    b.ell(0, 0.45, -0.1, 0.28, 0.22, 0.82, color, 10, 6, MAT_METAL);
    b.ell(0, 0.68, -0.35, 0.24, 0.14, 0.44, "#1d1b2c", 8, 5, MAT_FABRIC);
    b.limb([0, 0.55, 0.48], [0, 1.24, 0.42], 0.14, 0.11, color, 8, MAT_METAL);
    b.limb([-0.38, 1.22, 0.36], [0.38, 1.22, 0.36], 0.032, 0.032, "#2a2738", 6, MAT_METAL);
    b.ell(0, 1.12, 0.54, 0.12, 0.1, 0.08, CREAM, 8, 5, MAT_NEON, 1.0);
    b.ell(0, 0.58, -0.84, 0.14, 0.07, 0.06, RED, 8, 5, MAT_NEON, isBraking ? 1.2 : 0.7);
    b.wheel(0, 0.28, 0.72, 0.28, 0.14, steerA * 0.6, spin);
    b.wheel(0, 0.28, -0.68, 0.28, 0.14, 0, spin);
    return;
  }

  const hw = spec.w * 0.5;
  const hl = spec.l * 0.5;

  // Wyprofilowany aerodynamiczny kadłub (smooth loft!)
  let lowerSections;
  if (isVox) {
    lowerSections = [
      { z: -hl, yBot: 0.32, yTop: 2.08, wBot: hw * 0.92, wMid: hw * 0.98, wTop: hw * 0.88 },
      { z: -hl + 0.35, yBot: 0.30, yTop: 2.15, wBot: hw * 0.96, wMid: hw, wTop: hw * 0.90 },
      { z: 0.85, yBot: 0.30, yTop: 2.12, wBot: hw * 0.96, wMid: hw, wTop: hw * 0.88 },
      { z: hl - 0.55, yBot: 0.30, yTop: 1.22, wBot: hw * 0.95, wMid: hw * 0.97, wTop: hw * 0.88 },
      { z: hl, yBot: 0.34, yTop: 0.96, wBot: hw * 0.86, wMid: hw * 0.90, wTop: hw * 0.80 }
    ];
  } else if (isTruck) {
    lowerSections = [
      { z: hl * 0.15, yBot: 0.36, yTop: 1.38, wBot: hw * 0.92, wMid: hw * 0.96, wTop: hw * 0.88 },
      { z: hl - 0.25, yBot: 0.36, yTop: 1.25, wBot: hw * 0.90, wMid: hw * 0.94, wTop: hw * 0.84 },
      { z: hl, yBot: 0.42, yTop: 1.05, wBot: hw * 0.84, wMid: hw * 0.88, wTop: hw * 0.78 }
    ];
  } else {
    const beltY = isSuv ? 1.12 : isSport ? 0.88 : 0.96;
    const hoodY = isSuv ? 1.04 : isSport ? 0.72 : 0.82;
    lowerSections = [
      { z: -hl, yBot: 0.30, yTop: beltY - 0.08, wBot: hw * 0.84, wMid: hw * 0.92, wTop: hw * 0.80 },
      { z: -hl + 0.32, yBot: 0.26, yTop: beltY + 0.04, wBot: hw * 0.96, wMid: hw * 1.02, wTop: hw * 0.90 },
      { z: 0.1, yBot: 0.24, yTop: beltY, wBot: hw * 0.96, wMid: hw * 1.0, wTop: hw * 0.90 },
      { z: hl * 0.56, yBot: 0.25, yTop: hoodY + 0.08, wBot: hw * 0.95, wMid: hw * 1.0, wTop: hw * 0.88 },
      { z: hl - 0.24, yBot: 0.27, yTop: hoodY - 0.04, wBot: hw * 0.88, wMid: hw * 0.92, wTop: hw * 0.80 },
      { z: hl, yBot: 0.32, yTop: hoodY - 0.18, wBot: hw * 0.76, wMid: hw * 0.80, wTop: hw * 0.70 }
    ];
  }
  loftCarShell(b, lowerSections, isVox ? "#24132e" : isCop ? "#172038" : color, MAT_METAL);

  // Kontener dla ciężarówki
  if (isTruck) {
    loftCarShell(b, [
      { z: -hl, yBot: 0.82, yTop: 2.55, wBot: hw, wMid: hw, wTop: hw * 0.98 },
      { z: hl * 0.12, yBot: 0.82, yTop: 2.55, wBot: hw, wMid: hw, wTop: hw * 0.98 }
    ], "#ded8cf", MAT_STD);
    b(0, 1.38, -0.95, spec.w + 0.06, 0.38, 3.2, "#c94644", 0, MAT_METAL);
  }

  // Zaokrąglona szklana kabina + dach (fastback / sedan / SUV / cabrio!)
  if (isCabrio) {
    // Szyba przednia pochylona + fotele + zagłówki
    const winP = [
      b.pt(-hw * 0.82, 0.92, 0.62), b.pt(hw * 0.82, 0.92, 0.62),
      b.pt(hw * 0.72, 1.36, 0.20), b.pt(-hw * 0.72, 1.36, 0.20)
    ];
    face(winP[0], winP[1], winP[2], winP[3], glassCol, MAT_GLASS);
    for (const k of [-1, 1]) {
      b.ell(k * 0.44, 0.95, -0.35, 0.26, 0.34, 0.24, "#4d2a38", 8, 5, MAT_FABRIC);
      b.ell(k * 0.44, 1.30, -0.38, 0.14, 0.12, 0.10, "#3a1e2a", 8, 5, MAT_FABRIC);
    }
  } else if (!isVox) {
    const cRear = isLimo ? -hl * 0.66 : isSuv ? -hl * 0.78 : isTruck ? hl * 0.18 : -hl * 0.62;
    const cFront = isLimo ? hl * 0.44 : isSuv ? hl * 0.36 : isTruck ? hl * 0.66 : hl * 0.38;
    const roofY = isSuv ? 1.82 : isTruck ? 2.18 : isSport ? 1.34 : 1.48;
    const beltY = isSuv ? 1.08 : isTruck ? 1.32 : isSport ? 0.84 : 0.92;
    loftCarShell(b, [
      { z: cRear, yBot: beltY, yTop: beltY + 0.08, wBot: hw * 0.84, wMid: hw * 0.80, wTop: hw * 0.68 },
      { z: smooth(cRear, cFront, 0.25), yBot: beltY, yTop: roofY, wBot: hw * 0.84, wMid: hw * 0.78, wTop: hw * 0.66 },
      { z: smooth(cRear, cFront, 0.72), yBot: beltY, yTop: roofY, wBot: hw * 0.84, wMid: hw * 0.78, wTop: hw * 0.66 },
      { z: cFront, yBot: beltY, yTop: beltY + 0.06, wBot: hw * 0.84, wMid: hw * 0.78, wTop: hw * 0.68 }
    ], "#1a2840", MAT_GLASS);
    // Panel dachu w kolorze lakieru
    b.ell(0, roofY + 0.02, (cRear + cFront) * 0.48, hw * 0.62, 0.06, (cFront - cRear) * 0.34, isCop ? CREAM : color, 10, 4, MAT_METAL);
  }

  // Lusterka boczne + wydechy + dyfuzor + zderzaki
  for (const k of [-1, 1]) {
    b.ell(k * (hw + 0.06), isSuv ? 1.12 : 0.92, hl * 0.28, 0.14, 0.08, 0.12, color, 8, 4, MAT_METAL);
    b.limb([k * hw * 0.44, 0.32, -hl + 0.1], [k * hw * 0.44, 0.32, -hl - 0.12], 0.07, 0.06, "#c2becc", 8, MAT_METAL);
  }
  b(0, 0.32, -hl - 0.06, spec.w * 0.72, 0.16, 0.12, "#14141d", 0, MAT_METAL);
  b(0, 0.42, hl + 0.04, spec.w * 0.56, 0.18, 0.08, "#12121a", 0, MAT_METAL); // grill chłodnicy
  b(0, 0.46, -hl - 0.12, 0.56, 0.16, 0.04, CREAM, 0, MAT_STD); // tablica

  // Detale specjalne (Taxi / Police / Vox Van / Sport GT)
  if (isTaxi) {
    b(0, 1.56, 0.05, 0.76, 0.22, 0.32, GOLD, 0, MAT_NEON, 0.85);
  }
  if (isCop || isVox) {
    const sirenAlt = sin(opts.sirenPhase || runTime * 12) > 0;
    const sy = isVox ? 2.18 : 1.56;
    b(-0.42, sy, isVox ? 0.95 : 0.05, 0.62, 0.18, 0.28, sirenAlt ? RED : BLUE, 0, MAT_NEON, 1.25);
    b(0.42, sy, isVox ? 0.95 : 0.05, 0.62, 0.18, 0.28, sirenAlt ? BLUE : RED, 0, MAT_NEON, 1.25);
    if (isVox) {
      b(0, 1.38, -0.35, spec.w + 0.05, 0.42, 2.6, PINK, 0, MAT_NEON, 0.72);
      b.cyl(0, 2.16, -0.75, 0.1, 0.1, 0.68, INK, 8, MAT_METAL);
      b.cyl(0, 2.84, -0.75, 0.65, 0.18, 0.16, CREAM, 12, MAT_METAL);
    }
  }
  if (isSport && isHero) {
    for (const k of [-1, 1]) b(k * 0.58, 0.92, -hl + 0.24, 0.07, 0.28, 0.16, INK, 0, MAT_METAL);
    b(0, 1.20, -hl + 0.2, spec.w * 0.96, 0.06, 0.30, "#171624", 0, MAT_METAL);
    b(0, 1.23, -hl + 0.05, spec.w * 0.96, 0.035, 0.04, PINK, 0, MAT_NEON, 0.75);
    b(0, 0.15, 0, spec.w * 0.78, 0.04, spec.l * 0.72, PINK, 0, MAT_NEON, 0.45 + dark * 0.4);
  }

  // Projektorowe reflektory LED + tylna listwa świetlna (full-width lightbar!)
  for (const k of [-1, 1]) {
    b.ell(k * (hw - 0.34), isSuv ? 0.84 : 0.62, hl - 0.02, 0.26, 0.09, 0.14, CREAM, 8, 5, MAT_NEON, 0.85 + dark * 0.6);
  }
  b(0, isSuv ? 0.88 : 0.66, -hl - 0.04, spec.w * 0.82, 0.09, 0.08, isBraking ? "#ff142c" : "#ff3660", 0, MAT_NEON, isBraking ? 1.45 : 0.78);

  // 4 gładkie koła high-poly ze szprychami
  const wheelZ = hl * 0.63;
  const wheelR = isTruck ? 0.48 : isSuv ? 0.42 : 0.36;
  const wheelW = isTruck ? 0.34 : 0.27;
  const rimCol = isHero ? GOLD : "#e0dce8";
  b.wheel(-hw + 0.01, wheelR, wheelZ, wheelR, wheelW, steerA * 0.45, spin, rimCol);
  b.wheel(hw - 0.01, wheelR, wheelZ, wheelR, wheelW, steerA * 0.45, spin, rimCol);
  b.wheel(-hw + 0.01, wheelR, -wheelZ, wheelR, wheelW, 0, spin, rimCol);
  b.wheel(hw - 0.01, wheelR, -wheelZ, wheelR, wheelW, 0, spin, rimCol);
}

// ============================================================================
// Organiczne postacie 3D (smooth anatomy: elipsoidy + kapsuły, ZERO kostek!)
// ============================================================================
function person(p, a, style, walk = 0, role = "local", opts = {}) {
  const y = p.y || 0;
  const sc = opts.scale || 1;
  const b = model(p.x, y, p.z, a);
  const hero = role === "hero";
  const guard = role === "press";
  const isVip = !!opts.vip;

  const shirt = hero
    ? (G.ch >= 5 ? "#3cd9cc" : "#f7e7cf")
    : guard
      ? "#2b1936"
      : isVip
        ? (style % 2 ? "#1e1c2b" : "#cf2852")
        : colors[style % colors.length];
  const skinCol = skinTones[style % skinTones.length];
  const coat = hero
    ? (G.ch >= 5 ? "#215a69" : "#8f2144")
    : guard
      ? "#d93545"
      : isVip
        ? (style % 2 ? "#161422" : "#ff5f8d")
        : shirt;
  const crouch = hero && (G.slow || G.sitting) ? 0.30 : 0;
  const breath = 0.012 * sin(runTime * 3 + style);
  const hipY = (0.90 - crouch * 0.65) * sc;
  const chestY = (1.30 - crouch + breath) * sc;
  const headY = (1.66 - crouch + breath) * sc;
  const stride = sin(walk) * (hero && G.sprinting ? 0.42 : 0.28);
  const trousers = isVip ? "#181726" : (style % 3 ? "#23263d" : "#443448");
  const hair = hairPalette[style % hairPalette.length];

  shade(p.x, (hero && !G.ground ? G.roof?.h || 0 : y) + 0.075, p.z, 0.46 * sc, 0.32 * sc);

  // Nogi i buty (gładkie segmenty udo -> kolano -> łydka -> stopa!)
  for (const k of [-1, 1]) {
    const f = hero && G.sitting ? 0.42 : stride * k;
    const kneeZ = f * 0.55 + (hero && G.sitting ? 0.16 : 0.04);
    const kneeY = hipY - 0.42 * sc + max(0, f) * 0.14;
    const footZ = f + (hero && G.sitting ? 0.34 : 0);
    const footY = 0.08 + max(0, f) * 0.28;
    const lx = k * 0.125 * sc;
    b.limb([lx, hipY, 0], [lx, kneeY, kneeZ], 0.105 * sc, 0.085 * sc, trousers, 8, MAT_FABRIC);
    b.limb([lx, kneeY, kneeZ], [lx, footY, footZ], 0.082 * sc, 0.068 * sc, trousers, 8, MAT_FABRIC);
    b.ell(lx, footY - 0.02, footZ + 0.07, 0.085 * sc, 0.065 * sc, 0.16 * sc, hero ? CREAM : "#181724", 8, 5, MAT_STD);
  }

  // Biodra, talia, klatka piersiowa i barki (płynny kontur!)
  b.ell(0, hipY, 0, 0.19 * sc, 0.14 * sc, 0.14 * sc, trousers, 10, 5, MAT_FABRIC);
  b.cyl(0, hipY, 0, 0.175 * sc, 0.22 * sc, chestY - hipY + 0.10 * sc, coat, 10, MAT_FABRIC);
  b.ell(0, chestY + 0.06 * sc, 0.02 * sc, 0.24 * sc, 0.14 * sc, 0.16 * sc, coat, 10, 5, MAT_FABRIC);
  // Koszulka / kołnierz z przodu
  b.ell(0, chestY + 0.04 * sc, 0.12 * sc, 0.11 * sc, 0.14 * sc, 0.06 * sc, shirt, 8, 5, MAT_FABRIC);

  // Ramiona, łokcie, przedramiona i dłonie
  const selfiePose = !!opts.selfie;
  const wavePose = !!opts.wave;
  for (const k of [-1, 1]) {
    const sx = k * 0.24 * sc, sy = chestY + 0.07 * sc;
    let ex = k * 0.29 * sc, ey = sy - 0.26 * sc, ez = (guard ? 0.14 : -stride * k * 0.55);
    let hx = k * 0.28 * sc, hy = ey - 0.24 * sc, hz = (guard ? 0.34 : -stride * k * 0.9);
    if (selfiePose && k === 1) { ey = sy + 0.08 * sc; ez = 0.24; hy = sy + 0.34 * sc; hz = 0.36; }
    if (wavePose && k === 1) { ey = sy + 0.14 * sc; ez = 0.08; hy = sy + 0.42 * sc + sin(runTime * 11) * 0.06; hx = k * 0.36 * sc; hz = 0.1; }
    b.ell(sx, sy, 0, 0.08 * sc, 0.08 * sc, 0.08 * sc, coat, 8, 5, MAT_FABRIC);
    b.limb([sx, sy, 0], [ex, ey, ez], 0.07 * sc, 0.058 * sc, coat, 8, MAT_FABRIC);
    b.limb([ex, ey, ez], [hx, hy, hz], 0.056 * sc, 0.046 * sc, skinCol, 8, MAT_STD);
    b.ell(hx, hy, hz, 0.05 * sc, 0.055 * sc, 0.055 * sc, skinCol, 8, 4, MAT_STD);
  }

  // Szyja i zaokrąglona głowa
  b.cyl(0, chestY + 0.14 * sc, 0, 0.07 * sc, 0.065 * sc, 0.13 * sc, skinCol, 8, MAT_STD);
  b.ell(0, headY, 0.01 * sc, 0.135 * sc, 0.165 * sc, 0.145 * sc, skinCol, 12, 7, MAT_STD);
  // Włosy (objętościowe)
  b.ell(0, headY + 0.06 * sc, -0.025 * sc, 0.148 * sc, 0.13 * sc, 0.155 * sc, hair, 12, 6, MAT_STD);
  if (style % 2 && !guard) {
    b.ell(0, headY - 0.04 * sc, -0.10 * sc, 0.14 * sc, 0.16 * sc, 0.10 * sc, hair, 10, 5, MAT_STD);
  }
  // Okulary przeciwsłoneczne / oczy
  if (hero || guard || isVip) {
    b(0, headY + 0.01 * sc, 0.14 * sc, 0.22 * sc, 0.055 * sc, 0.04 * sc, INK, 0, MAT_METAL);
  } else {
    for (const k of [-1, 1]) b.ell(k * 0.05 * sc, headY + 0.02 * sc, 0.145 * sc, 0.018, 0.018, 0.012, INK, 6, 4, MAT_STD);
  }

  if (hero) {
    // Torba na ramię / pasek / wskaźnik ukrycia w tłumie
    b.ell(0.22 * sc, hipY + 0.08 * sc, -0.06 * sc, 0.08 * sc, 0.12 * sc, 0.11 * sc, "#1c1a2a", 8, 5, MAT_METAL);
    if (crowdStealth) ringMesh(p.x, y + 0.09, p.z, 0.56, 0.66, MINT, 16, MAT_NEON, 0.65);
  }
  if (selfiePose) b(0.30 * sc, headY + 0.06 * sc, 0.36 * sc, 0.09, 0.16, 0.03, "#a8f2ff", 0, MAT_NEON, 0.95);
  if (guard) {
    b(0, chestY + 0.06 * sc, 0.36 * sc, 0.34, 0.22, 0.16, "#171624", 0, MAT_METAL);
    b.cyl(0, chestY + 0.17 * sc, 0.52 * sc, 0.09, 0.08, 0.18, "#2a314a", 10, MAT_METAL);
    const fl = opts.flash ? 1.8 : 0.7;
    b.ell(-0.10 * sc, headY - 0.08 * sc, 0.38 * sc, 0.08, 0.07, 0.05, opts.flash ? "#ffffff" : CREAM, 8, 4, MAT_NEON, fl);
  } else if (!hero && rain() && !G.room) {
    b.limb([0.28 * sc, chestY - 0.1 * sc, 0.1], [0.28 * sc, headY + 0.55 * sc, 0.1], 0.018, 0.018, INK, 6, MAT_METAL);
    dome(p.x + 0.28 * sc * cos(a), headY + 0.32 * sc, p.z - 0.28 * sc * sin(a), 0.78, 0.34, colors[(style + 3) % colors.length], 10, 4, MAT_FABRIC);
  }
}

// Gładki helikopter i dron zwiadowczy VOX
function aircraft(n) {
  const heli = n.type === 4;
  const y = n.y + (heli ? 12.2 : 5.8) + sin(runTime * 2.4 + n.seed) * 0.4;
  const b = model(n.x, y, n.z, n.angle, sin(runTime * 1.6 + n.seed) * 0.06, 0.08);
  if (heli) {
    b.ell(0, 0.65, 0.2, 1.15, 0.85, 2.25, "#1f263b", 14, 7, MAT_METAL);
    b.ell(0, 0.78, 1.35, 0.96, 0.62, 1.05, "#6aa6bf", 12, 6, MAT_GLASS);
    b.limb([0, 0.88, -1.6], [0, 1.05, -4.9], 0.34, 0.18, "#161b2c", 8, MAT_METAL);
    b(0, 1.15, -5.0, 0.16, 1.45, 0.62, PINK, 0, MAT_NEON, 0.92);
    b.cyl(0, 1.48, 0, 0.16, 0.14, 0.58, INK, 8, MAT_METAL);
    for (let k = 0; k < 2; k++) b(0, 2.06, 0, 10.8, 0.05, 0.22, INK, runTime * 25 + k * PI / 2, MAT_METAL);
    b(0.24, 1.5, -5.2, 0.05, 1.4, 0.12, INK, runTime * 36, MAT_METAL);
    for (const k of [-1, 1]) b.limb([k * 0.95, -0.35, -1.8], [k * 0.95, -0.35, 1.9], 0.07, 0.07, INK, 6, MAT_METAL);
    b.ell(0, -0.15, 1.1, 0.28, 0.24, 0.28, n.blind > 0 ? BLUE : CREAM, 8, 5, MAT_NEON, 1.4);
  } else {
    b.ell(0, 0, 0, 0.56, 0.16, 0.38, "#181826", 10, 5, MAT_METAL);
    for (const k of [-1, 1]) {
      b(k * 0.68, 0.22, 0.28, 0.72, 0.04, 0.1, "#1e1e30", runTime * 34, MAT_METAL);
      b(k * 0.68, 0.22, -0.28, 0.72, 0.04, 0.1, "#1e1e30", -runTime * 34, MAT_METAL);
    }
    b.ell(0, -0.18, 0.22, 0.18, 0.16, 0.18, n.blind > 0 ? BLUE : PINK, 8, 5, MAT_NEON, 1.25);
  }
}

// Kokpit 3D samochodu & dłonie FPP z aparatem EMP
function drawFppViewmodel() {
  if (phase !== "play" || !isFppMode()) return;

  if (G.car !== null && CAMERA_MODES[prefs.camMode].id === "fpp") {
    const yaw = G.yaw, fx = sin(yaw), fz = cos(yaw), p = G.p;
    const steerA = -(G.steerAngle || 0) * 1.15;
    const curCar = G.cars[G.car];
    const b = model(p.x + fx * 0.55, p.y, p.z + fz * 0.55, yaw);
    b.ell(0, 1.02, 0.38, 0.88, 0.18, 0.34, "#171522", 12, 5, MAT_METAL);
    b(0, 1.09, 0.12, 1.54, 0.025, 0.035, G.ch >= 5 ? BLUE : PINK, 0, MAT_NEON, 0.88);
    const spdNorm = clamp(abs(G.velocity) / 32, 0, 1);
    b(-0.32, 1.08, 0.11, 0.46, 0.16, 0.04, "#080b18", 0, MAT_GLASS);
    b(-0.52 + spdNorm * 0.2, 1.06, 0.09, max(0.04, spdNorm * 0.4), 0.05, 0.03, spdNorm > 0.72 ? PINK : BLUE, 0, MAT_NEON, 1.0);
    for (const k of [-1, 1]) b.limb([k * 0.82, 1.06, 0.52], [k * 0.72, 1.66, 0.48], 0.048, 0.042, "#110f1b", 6, MAT_METAL);
    b(0, 1.64, 0.52, 1.52, 0.08, 0.12, "#110f1b", 0, MAT_METAL);
    b(0, 1.54, 0.46, 0.30, 0.075, 0.05, "#23334e", 0, MAT_GLASS);
    // Okrągła kierownica reagująca na A/D!
    const wp = b.pt(-0.32, 1.05, 0.02);
    const wb = model(wp[0], wp[1], wp[2], yaw, steerA, 0.32);
    for (let i = 0; i < 12; i++) {
      const t0 = (i / 12) * TAU, t1 = ((i + 1) / 12) * TAU;
      wb.limb([sin(t0) * 0.16, cos(t0) * 0.16, 0], [sin(t1) * 0.16, cos(t1) * 0.16, 0], 0.02, 0.02, "#1f1d2c", 6, MAT_METAL);
    }
    wb.ell(0, 0, 0, 0.06, 0.055, 0.035, GOLD, 8, 4, MAT_METAL);
    wb.ell(0, 0.16, 0, 0.022, 0.022, 0.022, PINK, 6, 4, MAT_NEON, 0.85);
    if (rain()) {
      const wipe = sin(runTime * 5.2) * 0.55;
      b(-0.28 + wipe * 0.25, 1.24, 0.62, 0.46, 0.025, 0.025, INK, wipe, MAT_METAL);
      b(0.26 + wipe * 0.25, 1.24, 0.62, 0.46, 0.025, 0.025, INK, wipe, MAT_METAL);
    }
    b.ell(0, 0.90, 1.38, 0.88, 0.08, 0.78, curCar.hue || carSpecs[curCar.specIdx || 0].col, 10, 4, MAT_METAL);
    return;
  }

  if (G.car === null && CAMERA_MODES[prefs.camMode].id === "fpp") {
    const yaw = C.yaw, pitch = C.pitch, fx = sin(yaw), fz = cos(yaw), rx = cos(yaw), rz = -sin(yaw);
    const swing = sin(G.walk) * clamp(G.speed / 6, 0, 1) * 0.055;
    const recoil = G.lampTime > 0 ? (G.lampTime / 0.34) * 0.12 : 0;
    const gx = C.x + fx * (0.48 - recoil) + rx * 0.28;
    const gy = C.y - 0.24 - pitch * 0.28 + swing;
    const gz = C.z + fz * (0.48 - recoil) + rz * 0.28;
    const gb = model(gx, gy, gz, yaw, 0, -pitch * 0.6 + recoil * 0.4);
    gb.limb([0, -0.02, -0.26], [0, 0, 0.02], 0.048, 0.042, G.ch >= 5 ? "#215a69" : "#8f2144", 8, MAT_FABRIC);
    gb.ell(0, 0, 0.04, 0.045, 0.042, 0.052, skinTones[0], 8, 5, MAT_STD);
    gb(0, 0.04, 0.09, 0.15, 0.11, 0.09, "#171624", 0, MAT_METAL);
    const ready = G.cool <= 0;
    gb(0, 0.07, 0.14, 0.09, 0.06, 0.025, ready ? (G.ch >= 5 ? BLUE : GOLD) : PINK, 0, MAT_NEON, G.lampTime > 0 ? 1.8 : ready ? 0.9 : 0.3);
  }
}

function drawParticles() {
  for (const p of particles) {
    const t = clamp(p.life / p.maxLife, 0, 1);
    const sz = p.size * (p.kind === "smoke" ? 1.2 - t * 0.4 : t);
    if (sz < 0.02) continue;
    const mat = (p.kind === "spark" || p.kind === "flame" || p.kind === "confetti" || p.kind === "mote") ? MAT_NEON : MAT_STD;
    if (p.kind === "smoke" || p.kind === "mote") ellipsoid(p.x, p.y, p.z, sz, sz * 0.85, sz, p.col, 6, 4, mat, t * 0.8);
    else box(p.x, p.y - sz * 0.5, p.z, sz, sz, sz, p.col, runTime + p.x, mat, t * 0.85);
  }
  if (!G.room && skidMarks.length > 0) {
    for (const sk of skidMarks) flatRot(sk.x, 0.015, sk.z, 0.34, 0.85, sk.a, "#12101a", MAT_STD, 0, 0.5);
  }
}

function streetLife() {
  const lim = activeFolkLimit();
  for (let i = 0; i < lim; i++) {
    const n = folk[i];
    if (!visible(n, 2, 30)) continue;
    const b = model(n.x, 0, n.z, n.angle);
    const job = n.jobIdx % 16;
    if (job === 1) { b(0, 0.9, -0.28, 0.48, 0.52, 0.38, "#db8e26", 0, MAT_STD); }
    if (job === 2 || job === 15) { b.ell(0.28, 0.95, 0.28, 0.22, 0.28, 0.08, "#d59148", 8, 5, MAT_STD); }
    if (job === 4 || job === 9) { for (let j = 0; j < 3; j++) b.ell(0.25 + j * 0.06, 1.32, 0.3, 0.06, 0.06, 0.06, j % 2 ? PINK : CREAM, 6, 4, MAT_NEON, 0.3); }
  }
  if (G.p.z < -165) {
    for (let i = 0; i < 9; i++) {
      const x = -280 + i * 70 + sin(G.time * 0.22 + i) * 14;
      const z = -294 - 14 * cos(i * 1.3);
      if (abs(x - G.p.x) > 125) continue;
      const h = sin(G.time * 1.4 + i) * 0.32;
      ellipsoid(x, h + 0.3, z, 4.6, 0.55, 1.55, "#fff4e4", 10, 5, MAT_METAL);
      box(x - 1.2, h + 0.85, z, 3.4, 1.0, 2.0, glassCol, 0, MAT_GLASS);
      pole(x + 1.4, h + 0.85, z, 0.09, 7.6, INK, 0.07, 6, MAT_METAL);
      tri([x + 1.4, h + 8.3, z], [x + 1.4, h + 1.4, z], [x + 5.0, h + 1.4, z], CREAM, MAT_FABRIC);
      tri([x + 1.2, h + 7.2, z], [x + 1.2, h + 1.4, z], [x - 1.8, h + 1.4, z], i % 2 ? PINK : BLUE, MAT_FABRIC);
    }
  }
  if (G.ch === 7 && isGate()) {
    for (const [x, z] of [[-40, 80], [40, 80], [120, 80], [200, 160]]) {
      if (!visible({ x, z }, 10, 95)) continue;
      for (let k = -2; k <= 2; k++) {
        box(x + k * 2.1, 0, z, 1.98, 1.12, 0.48, k % 2 ? "#d6384e" : CREAM, 0, MAT_STD);
        ellipsoid(x + k * 2.1, 1.26, z, 0.18, 0.14, 0.18, sin(G.time * 12 + k) > 0 ? PINK : AMBER, 6, 4, MAT_NEON, 1.1);
      }
    }
  }
}

function mobile() {
  if (G.room) {
    interior(G.room);
    displayCase(G.room);
  } else {
    const drawMax = [120, 165, 220, 290][clamp(prefs.drawDist, 0, 3)];
    for (const s of sites) {
      if (!visible(s, 44, min(120, drawMax))) continue;
      const green = (floor(G.time / 8) % 2) === 0;
      ellipsoid(s.x - 31.2, 5.08, s.z - 31.38, 0.16, 0.16, 0.08, green ? "#3cf29f" : RED, 6, 4, MAT_NEON, 1.0);
    }
    for (let i = 0; i < G.cars.length; i++) {
      const v = G.cars[i];
      if (G.car !== i && visible(v, 4, drawMax * 0.65)) {
        const specIdx = v.specIdx !== undefined ? v.specIdx : (i % 4 === 0 ? 9 : i % 3 === 0 ? 1 : 0);
        vehicle(v, v.angle, v.hue || (i % 2 ? BLUE : "#e8584a"), specIdx, { hero: i % 5 === 0 });
      }
    }
    const trLim = activeTrafficLimit();
    for (let i = 0; i < trLim; i++) {
      const v = traffic[i];
      if (visible(v, 4, drawMax * 0.62)) {
        vehicle(v, v.angle, v.hue, v.specIdx, { braking: v.braking, spin: v.wheelSpin });
      }
    }
    if (G.courier) vehicle(G.courier, G.courier.angle, "#f52548", 9, { hero: true, spin: G.time * 18 });

    const fLim = activeFolkLimit();
    const folkDist = cpu ? 34 : [45, 58, 74, 92][clamp(prefs.drawDist, 0, 3)];
    for (let i = 0; i < fLim; i++) {
      const n = folk[i];
      if (visible(n, 2, folkDist)) {
        person(n, n.angle, n.style, n.walking ? n.walkPhase : 0, "local", {
          vip: n.vip, selfie: n.selfie > 0, wave: n.wave > 0, scale: n.scale
        });
      }
    }
    for (const n of G.press) {
      if (n.type === 3 || n.type === 4) aircraft(n);
      else if (n.type === 5) vehicle(n, n.angle, "#261533", 5, { sirenPhase: n.sirenPhase, spin: G.time * 16 });
      else {
        person(n, bearing(n, G.p), 2, n.blind > 0 ? 0 : G.time * 12, "press", { flash: n.flashTimer < 0.16 && n.alert > 2 });
        if (n.type === 2) vehicle(n, n.angle, PINK, 8, { spin: G.time * 18 });
      }
    }
    streetLife();
    if (G.p.z < -180) {
      for (let i = 0; i < 16; i++) {
        const x = G.p.x + sin(runTime * 0.26 + i) * 36;
        const z = -252 + cos(runTime * 0.3 + i * 2) * 24;
        const y = 2.6 + abs(sin(i + runTime * 0.55)) * 3.8 + max(0, 7 - hypot(G.p.x - x, G.p.z - z));
        for (const k of [-1, 1]) tri([x, y, z], [x + k * 0.68, y + sin(runTime * 6.5 + i) * 0.35, z], [x, y, z + 0.25], CREAM, MAT_NEON, 0.25);
      }
    }
  }

  const t = task();
  if (here() && t.who) {
    person(place(), bearing(place(), G.p), Object.keys(cast).indexOf(t.who) + 1, 0, "local", { vip: true, wave: true });
  } else if (here() && !isGate() && t.kind !== "ride") {
    const q = place();
    ellipsoid(q.x, q.y + 0.68 + sin(runTime * 3) * 0.12, q.z, 0.38, 0.42, 0.38, GOLD, 10, 6, MAT_NEON, 1.0);
    ringMesh(q.x, q.y + 0.08, q.z, 0.85, 1.02 + sin(runTime * 4) * 0.08, GOLD, 16, MAT_NEON, 0.78);
  }

  if (G.car !== null) {
    if (!(isFppMode() && phase === "play")) {
      const carObj = G.cars[G.car];
      vehicle(G.p, G.heading, carObj.hue || "#f05046", carObj.specIdx || 0, {
        hero: true, braking: G.braking, spin: G.wheelSpin || 0, steer: G.steerAngle || 0, roll: G.bodyRoll || 0, pitch: G.bodyPitch || 0
      });
    }
  } else if (!isFppMode() && C.arm > 0.85) {
    person(G.p, G.heading, 0, G.speed > 0.1 ? G.walk : 0, "hero");
  }

  if (phase === "cable") {
    box(G.p.x, G.p.y - 0.16, G.p.z, 2.5, 0.16, 2.7, GOLD, 0, MAT_METAL);
    box(G.p.x, G.p.y + 2.58, G.p.z, 2.5, 0.16, 2.7, PINK, 0, MAT_NEON, 0.65);
    for (const a of [-1, 1]) for (const k of [-1, 1]) box(G.p.x + a, G.p.y, G.p.z + k, 0.09, 2.6, 0.09, GOLD, 0, MAT_METAL);
  }

  drawParticles();
  drawDynamicWorldProps();
  drawStuntRamps();
  drawFilmReels();
  drawFppViewmodel();
}

// --- MODULE: 08b_dynamic_events_fx.js ---
// ============================================================================
// 08b_dynamic_events_fx.js — 24 Złote Szpule Filmowe, zdarzenia uliczne, Tryb Foto
// ============================================================================

const filmReels = [
  { id: 0, x: 0, z: -262, y: 0.9, hint: "Złote Wybrzeże • molo" },
  { id: 1, x: -240, z: -215, y: 0.9, hint: "Latarnia • cypel" },
  { id: 2, x: -80, z: -215, y: 0.9, hint: "Hotel Aurora • taras" },
  { id: 3, x: 80, z: -222, y: 0.9, hint: "Lody Palma • promenada" },
  { id: 4, x: 240, z: -220, y: 0.9, hint: "Molo • koniec plaży" },
  { id: 5, x: -240, z: -140, y: 0.9, hint: "Villa Sol • ogród" },
  { id: 6, x: -120, z: -120, y: 0.9, hint: "Foto Iris • zaułek" },
  { id: 7, x: 0, z: -138, y: 0.9, hint: "Warsztat Reno • plac" },
  { id: 8, x: 160, z: -140, y: 0.9, hint: "Archiwum • arkady" },
  { id: 9, x: 240, z: -138, y: 0.9, hint: "Kino Fala • wejście" },
  { id: 10, x: -240, z: -55, y: 0.9, hint: "Willa Vela • front" },
  { id: 11, x: -80, z: -58, y: 0.9, hint: "Kawiarnia Rosa • stoliki" },
  { id: 12, x: 80, z: -58, y: 0.9, hint: "Apteka • skrzyżowanie" },
  { id: 13, x: 160, z: -56, y: 0.9, hint: "Klub Éden • strefa VIP" },
  { id: 14, x: 240, z: -56, y: 0.9, hint: "Winyle • zaułek" },
  { id: 15, x: -240, z: 22, y: 0.9, hint: "Ogród Róż • fontanna" },
  { id: 16, x: -160, z: 22, y: 0.9, hint: "Willa Rity • podjazd" },
  { id: 17, x: 0, z: 22, y: 0.9, hint: "Grand Hotel • lobby" },
  { id: 18, x: 160, z: 22, y: 0.9, hint: "Teatr Luna • markiza" },
  { id: 19, x: -80, z: 102, y: 0.9, hint: "Muzeum • kolumnada" },
  { id: 20, x: 0, z: 102, y: 0.9, hint: "Sąd • schody" },
  { id: 21, x: 80, z: 102, y: 0.9, hint: "Studio B • brama" },
  { id: 22, x: 240, z: 102, y: 0.9, hint: "Wieża Vox • plac" },
  { id: 23, x: 0, z: 180, y: 0.9, hint: "Pałac Gali • czerwony dywan" }
];

const reelsKey = "gala.flash.reels.1";
let collectedReels = new Set();
try {
  const raw = JSON.parse(localStorage.getItem(reelsKey) || "[]");
  if (Array.isArray(raw)) raw.forEach(n => { if (Number.isInteger(n)) collectedReels.add(n); });
} catch { /* ignore */ }

function saveReels() {
  try { localStorage.setItem(reelsKey, JSON.stringify([...collectedReels])); } catch { /* ignore */ }
}

function drawFilmReels() {
  if (G.room || G.roof) return;
  for (const r of filmReels) {
    if (collectedReels.has(r.id)) continue;
    if (!visible(r, 4, 85)) continue;
    const bobY = r.y + sin(runTime * 3.1 + r.id) * 0.24;
    const a = runTime * 1.9 + r.id * 0.7;
    const b = model(r.x, bobY, r.z, a);
    // Złota szpula filmowa!
    b(0, 0, 0, 0.92, 0.92, 0.22, GOLD, 0, MAT_NEON, 0.85);
    b(0, 0.22, -0.14, 0.26, 0.26, 0.08, INK, 0, MAT_METAL);
    b(0, -0.22, -0.14, 0.26, 0.26, 0.08, INK, 0, MAT_METAL);
    b(0.22, 0, -0.14, 0.26, 0.26, 0.08, INK, 0, MAT_METAL);
    b(-0.22, 0, -0.14, 0.26, 0.26, 0.08, INK, 0, MAT_METAL);
    ringMesh(r.x, 0.09, r.z, 0.58, 0.74, GOLD, 12, MAT_NEON, 0.65);
  }
}

function updateFilmReels() {
  if (G.room || G.roof) return;
  for (const r of filmReels) {
    if (collectedReels.has(r.id)) continue;
    if (dist(G.p, r) < 2.65) {
      collectedReels.add(r.id);
      saveReels();
      G.rep = min(100, G.rep + 10);
      G.energy = 100;
      G.cool = max(0, G.cool - 4);
      spawnBurst(r.x, 1.2, r.z, 24, GOLD, 7, 0.7, 0.22, "confetti");
      tone(660, 0.14, 0, 0.08);
      tone(880, 0.22, 0.09, 0.08);
      tone(1174, 0.3, 0.18, 0.07);
      toast("ZŁOTA SZPULA " + collectedReels.size + " / " + filmReels.length + "  •  +10 rep!", 2.8);
      if (collectedReels.size >= 1) unlockAchievement("reel_first");
      if (collectedReels.size >= 12) unlockAchievement("reel_half");
      if (collectedReels.size >= 24) unlockAchievement("reel_all");
    }
  }
}

// ============================================================================
// Dynamiczne zdarzenia losowe w otwartym mieście (Selfie Storm, Zasadzka VOX)
// ============================================================================
let streetEventTimer = 28;
let activeEvent = null;

function updateStreetEvents(dt) {
  if (G.room || G.roof || phase !== "play") return;
  if (activeEvent) {
    activeEvent.time -= dt;
    if (activeEvent.time <= 0) activeEvent = null;
    return;
  }
  streetEventTimer -= dt;
  if (streetEventTimer > 0) return;
  streetEventTimer = 42 + random() * 30;

  const roll = random();
  if (roll < 0.45 && threat() >= 2) {
    // Zasadzka paparazzi — błyskawiczny komunikat w tickerze i 1 sprinter z przodu
    activeEvent = { kind: "ambush", time: 18 };
    showTicker("PILNE: Reporterzy Vox zauważyli Maksa w dzielnicy " + roadsign(G.p) + "!", 6);
    spawnPursuer();
  } else if (roll < 0.8) {
    // Fala fanów robiących selfie — dają darmowe ukrycie w tłumie
    activeEvent = { kind: "fans", time: 16 };
    const fLim = activeFolkLimit();
    for (let i = 0; i < fLim; i++) {
      if (dist(folk[i], G.p) < 18) {
        folk[i].selfie = 5;
        folk[i].quote = "To Maks!!";
        folk[i].quoteTime = 3.2;
      }
    }
    toast("Fani rozpoznali Cię! Uważaj — przyciągają paparazzi.", 2.6);
  }
}

// ============================================================================
// Tryb Foto (klawisz K / pauza): zatrzymanie czasu, wolna kamera, zrzut PNG!
// ============================================================================
let photoMode = false;
let photoYaw = 0, photoPitch = 0.14, photoDist = 6.5, photoFov = 58, photoFilter = 1;

function togglePhotoMode() {
  if (phase === "play") {
    photoMode = true;
    photoYaw = G.yaw + 0.35;
    photoPitch = 0.14;
    photoDist = G.car !== null ? 8.5 : 5.2;
    photoFov = 58;
    photoFilter = prefs.toneMap;
    transition("photo");
    toast("Tryb Foto • strzałki/mysz obrót · Zapisz PNG", 3);
  } else if (photoMode) {
    photoMode = false;
    play();
  }
}

function capturePhotoPng() {
  // Składa warstwę WebGL 3D z podpisem "OSTATNI BŁYSK" i pobiera PNG
  const out = document.createElement("canvas");
  out.width = world.width;
  out.height = world.height;
  const oc = out.getContext("2d");
  try {
    oc.drawImage(world, 0, 0);
  } catch {
    toast("Nie udało się zapisać klatki WebGL.", 2.5);
    return;
  }
  const pad = round(out.width * 0.025);
  oc.font = "italic 900 " + max(18, round(out.height * 0.042)) + "px Arial Black,Arial,sans-serif";
  oc.fillStyle = "rgba(255,218,135,0.9)";
  oc.textAlign = "right";
  oc.textBaseline = "bottom";
  oc.fillText("OSTATNI BŁYSK", out.width - pad, out.height - pad);
  oc.font = "700 " + max(11, round(out.height * 0.018)) + "px Arial,sans-serif";
  oc.fillStyle = "rgba(255,244,226,0.75)";
  oc.fillText(roadsign(G.p).toUpperCase() + "  ·  " + hour(), out.width - pad, out.height - pad - round(out.height * 0.046));
  const a = document.createElement("a");
  a.download = "Ostatni-Blysk-Kadr-" + Date.now() + ".png";
  a.href = out.toDataURL("image/png");
  a.click();
  toast("Kadr zapisany jako PNG!", 2.2);
  unlockAchievement("photo_mode");
}

function updatePhotoCamera(dt) {
  const held = k => controls.keys.has(k);
  if (held("ArrowLeft") || held("KeyA")) photoYaw -= dt * 1.4;
  if (held("ArrowRight") || held("KeyD")) photoYaw += dt * 1.4;
  if (held("ArrowUp") || held("KeyW")) photoPitch = clamp(photoPitch + dt * 1.0, -0.35, 0.9);
  if (held("ArrowDown") || held("KeyS")) photoPitch = clamp(photoPitch - dt * 1.0, -0.35, 0.9);
  if (held("KeyQ")) photoDist = max(2.2, photoDist - dt * 5);
  if (held("KeyE")) photoDist = min(28, photoDist + dt * 5);
  const f = sin(photoYaw), g = cos(photoYaw);
  const targetY = G.p.y + (G.car !== null ? 1.1 : 1.35);
  const scale = (H * 0.5) / tan(photoFov * 0.5 * DEG);
  C = {
    x: G.p.x - f * photoDist,
    y: targetY + sin(photoPitch) * photoDist + 0.35,
    z: G.p.z - g * photoDist,
    f, g,
    cs: cos(photoPitch), sn: sin(photoPitch),
    scale, arm: photoDist,
    ox: W * 0.5, oy: H * 0.5,
    yaw: photoYaw, pitch: photoPitch, roll: 0
  };
}

// --- MODULE: 09_camera_input.js ---
// ============================================================================
// 09_camera_input.js — Zaawansowana kamera FPP/TPP (GTA VI rig) + sterowanie
// ============================================================================

let C = { x: 0, y: 2, z: 0, f: 0, g: 1, cs: 1, sn: 0, scale: 500, arm: 4, ox: 480, oy: 270, yaw: 0, pitch: 0, roll: 0 };
let dark = 0, light = 1, fog = [190, 133, 145], horizon = 270;
let camArmCur = 4.8;
let camShoulderCur = 0;
let camFovCur = 68;
let camBadgeText = "";
let camBadgeTime = 0;
let rearView = false;

function isFppMode() {
  const id = CAMERA_MODES[clamp(prefs.camMode, 0, CAMERA_MODES.length - 1)].id;
  return id === "fpp" || id === "hood";
}

function cycleCameraMode(dir = 1) {
  prefs.camMode = (prefs.camMode + dir + CAMERA_MODES.length) % CAMERA_MODES.length;
  persist(prefKey, prefs);
  const mode = CAMERA_MODES[prefs.camMode];
  camBadgeText = mode.label;
  camBadgeTime = 2.0;
  updateCamButtonLabel();
  tone(prefs.camMode >= 3 ? 620 : 480, 0.08, 0, 0.05);
  if (prefs.camMode >= 3) unlockAchievement("first_fpp");
}

function setCameraMode(idx) {
  prefs.camMode = clamp(idx, 0, CAMERA_MODES.length - 1);
  persist(prefKey, prefs);
  const mode = CAMERA_MODES[prefs.camMode];
  camBadgeText = mode.label;
  camBadgeTime = 2.0;
  updateCamButtonLabel();
  if (prefs.camMode >= 3) unlockAchievement("first_fpp");
}

function updateCamButtonLabel() {
  const btnEl = $("camSwitch");
  if (!btnEl) return;
  const mode = CAMERA_MODES[clamp(prefs.camMode, 0, CAMERA_MODES.length - 1)];
  btnEl.innerHTML = mode.short + " <span>[V]</span>";
}

function updateCamera(dt = 0.016) {
  if (phase === "photo") {
    updatePhotoCamera(dt);
    return;
  }
  // Filmowy przelot 3D nad bulwarem na ekranie tytułowym!
  if ((phase === "home" || (phase === "options" && backPhase === "home") || phase === "reset" || (phase === "help" && backPhase === "home")) && prefs.liveTitle) {
    const t = runTime * 0.14;
    const focusSite = sites[38]; // Pałac Gali w centrum kadru
    const radOrbit = 52 + sin(t * 0.6) * 8;
    const cx = focusSite.x + sin(t) * radOrbit;
    const cz = focusSite.z - 16 + cos(t) * radOrbit;
    const cy = 14 + sin(t * 0.8) * 3.5;
    const yaw = bearing({ x: cx, z: cz }, { x: focusSite.x, z: focusSite.z - 8 });
    const pitch = 0.20;
    const fovRad = 58 * DEG;
    const scale = (H * 0.5) / tan(fovRad * 0.5);
    C = {
      x: cx, y: cy, z: cz,
      f: sin(yaw), g: cos(yaw),
      cs: cos(pitch), sn: sin(pitch),
      scale, arm: 40,
      ox: W * 0.58, oy: H * 0.5,
      yaw, pitch, roll: sin(t * 0.5) * 0.02
    };
    horizon = C.oy - scale * C.sn / max(0.01, C.cs);
    dark = 0.36 + 0.12 * sin(t * 0.4);
    light = 1 - dark * 0.45;
    fog = blend("#ffaa7e", "#3c2254", dark);
    return;
  }

  const p = G.p;
  const drive = G.car !== null;
  const mode = CAMERA_MODES[clamp(prefs.camMode, 0, CAMERA_MODES.length - 1)].id;
  const lookYaw = G.yaw + (rearView ? PI : 0);
  const f = sin(lookYaw), g = cos(lookYaw);
  const rightX = cos(lookYaw), rightZ = -sin(lookYaw);

  // Docelowe ramię i offset ramienia dla każdego trybu kamery
  let targetArm = 4.9;
  let targetShoulder = 0;
  let baseHeight = drive ? 1.62 : (G.sitting ? 0.92 : G.slow ? 1.02 : 1.48);
  let targetRoll = 0;

  if (phase === "cable") {
    targetArm = 8.4;
    baseHeight = 1.6;
  } else if (mode === "fpp") {
    targetArm = 0.0;
    baseHeight = drive ? 1.18 : (G.sitting ? 0.96 : G.slow ? 1.05 : 1.64);
  } else if (mode === "hood") {
    targetArm = drive ? -1.45 : 0.0;
    baseHeight = drive ? 1.12 : (G.sitting ? 0.96 : G.slow ? 1.05 : 1.64);
  } else if (mode === "tpp_close") {
    targetArm = drive ? 5.9 : (G.room ? 2.55 : 2.95);
    targetShoulder = drive ? 0 : 0.62;
  } else if (mode === "tpp_wide") {
    targetArm = drive ? 11.4 : (G.room ? 4.4 : 7.4);
  } else {
    targetArm = drive ? 8.6 : (G.room ? 3.55 : 4.85);
    targetShoulder = drive ? 0 : 0.22;
  }

  // Dynamiczne oddalenie kamery przy wysokiej prędkości i nitro!
  if (drive && targetArm > 0.5) {
    targetArm += clamp(abs(G.velocity) / 32, 0, 1) * 1.6 + (G.nitroActive ? 1.2 : 0);
  }

  // Smooth spring-arm lerp
  camArmCur = damp(camArmCur, max(0, targetArm), targetArm === 0 ? 18 : 9, dt);
  camShoulderCur = damp(camShoulderCur, targetShoulder, 10, dt);

  // Kolizja kamery z budynkami i ścianami wnętrza (brak przenikania!)
  let arm = targetArm < 0 ? targetArm : camArmCur;
  if (arm > 0.15) {
    const valid = d => {
      const tx2 = p.x - f * d + rightX * camShoulderCur;
      const tz2 = p.z - g * d + rightZ * camShoulderCur;
      if (G.room) return abs(tx2) < 9.5 && abs(tz2) < 9.5;
      return G.roof || phase === "cable" || !obstruct(tx2, tz2, 0.22, p.y + baseHeight);
    };
    for (let d = 0.28; d < arm; d += 0.22) {
      if (!valid(d)) { arm = max(0.12, d - 0.24); break; }
    }
  }

  // Head-bobbing, oddech i lądowanie w FPP i bliskim TPP
  let bobY = 0, bobSide = 0;
  if (prefs.headBob && !drive && phase === "play") {
    const moveFactor = clamp(G.speed / 6.5, 0, 1.3);
    if (mode === "fpp" || mode === "hood") {
      bobY = sin(G.walk * 2) * 0.048 * moveFactor + sin(runTime * 2.1) * 0.012;
      bobSide = cos(G.walk) * 0.025 * moveFactor;
    } else if (mode === "tpp_close") {
      bobY = sin(G.walk * 2) * 0.024 * moveFactor;
    }
  }
  bobY -= (G.landDip || 0) * 0.45;

  // Tilt w zakręcie autem
  if (drive) {
    targetRoll = (G.steerAngle || 0) * clamp(abs(G.velocity) / 28, 0, 1) * (isFppMode() ? 0.04 : 0.028);
  } else if (G.sprinting) {
    targetRoll = cos(G.walk) * 0.01;
  }

  const pitch = (mode === "fpp" || mode === "hood")
    ? clamp(G.tilt - 0.06, -0.68, 0.72)
    : clamp(G.tilt + (drive ? 0.14 : 0.1), -0.35, 0.88);

  // Dynamiczny FOV przy sprincie / nitro / dużej prędkości
  const baseFov = clamp(prefs.fov || 68, 52, 102);
  let targetFov = baseFov;
  if (prefs.dynFov) {
    if (drive) targetFov += clamp(abs(G.velocity) / 34, 0, 1) * 14 + (G.nitroActive ? 9 : 0);
    else if (G.sprinting) targetFov += 6;
  }
  camFovCur = damp(camFovCur, targetFov, 7, dt);
  const scale = (H * 0.5) / tan(clamp(camFovCur, 48, 118) * 0.5 * DEG) * (W < H ? 0.85 : 1.0);

  let cx = p.x - f * arm + rightX * (camShoulderCur + bobSide);
  let cz = p.z - g * arm + rightZ * (camShoulderCur + bobSide);
  let cy = p.y + baseHeight + bobY;
  if (arm > 0.15) cy += arm * (0.095 + tan(max(-0.25, G.tilt)) * 0.72) + (drive ? 0.45 : 0.2);

  // Trauma shake przy zdjęciu, zderzeniu lub błysku
  const shk = max(0, shake) * (prefs.camShake !== undefined ? prefs.camShake : 0.85);
  let ox = W * 0.5, oy = H * 0.49;
  if (shk > 0.005) {
    ox += sin(runTime * 157) * shk * 18;
    oy += cos(runTime * 133) * shk * 12;
  }

  C = {
    x: cx, y: cy, z: cz,
    f, g,
    cs: cos(pitch), sn: sin(pitch),
    scale, arm: max(0, arm),
    ox, oy,
    yaw: lookYaw, pitch, roll: targetRoll
  };

  horizon = C.oy - scale * C.sn / max(0.05, C.cs);
  dark = clamp((chapters[G.ch].hour - 17.15) / 3.9, 0, 1);
  light = G.room ? 0.88 : (1 - dark * 0.46 + lightning * 0.5);
  const distAtm = districtAtmosphere[nearest(G.p).zone];
  const baseFog = blend("#ffb088", rain() ? "#3d3f5e" : "#2f1e47", dark);
  fog = [
    smooth(baseFog[0], distAtm.hazeBias[0], 0.22),
    smooth(baseFog[1], distAtm.hazeBias[1], 0.22),
    smooth(baseFog[2], distAtm.hazeBias[2], 0.22)
  ];

  if (camBadgeTime > 0) {
    camBadgeTime = max(0, camBadgeTime - dt);
    const el = $("camBadge");
    if (el) {
      el.hidden = false;
      el.textContent = camBadgeText;
      el.style.opacity = String(min(1, camBadgeTime * 2));
    }
  } else {
    const el = $("camBadge");
    if (el && !el.hidden) el.hidden = true;
  }
}

function project(x, y, z) {
  const dx = x - C.x, dy = y - C.y, dz = z - C.z;
  const side = dx * C.g - dz * C.f;
  const front = dx * C.f + dz * C.g;
  const depth = front * C.cs - dy * C.sn;
  if (depth < 0.14) return null;
  const k = C.scale / depth;
  return { x: C.ox + side * k, y: C.oy - (dy * C.cs + front * C.sn) * k, depth, k };
}

function visible(p, r, limit) {
  const dx = p.x - C.x, dz = p.z - C.z;
  const depth = C.f * dx + C.g * dz;
  return depth > -r && depth < limit + r && abs(C.g * dx - C.f * dz) < max(0, depth) * (0.72 * W / C.scale) + r * 2.2;
}

// Obsługa pada (Gamepad API)
function pollGamepad(dt) {
  if (!navigator.getGamepads) return;
  const gp = navigator.getGamepads()[0];
  if (!gp || phase !== "play") return;
  const dead = v => abs(v) < 0.16 ? 0 : v;
  const lx = dead(gp.axes[0] || 0);
  const ly = dead(gp.axes[1] || 0);
  const rx = dead(gp.axes[2] || 0);
  const ry = dead(gp.axes[3] || 0);
  if (abs(lx) > 0.01 || abs(ly) > 0.01) {
    controls.stickX = lx;
    controls.stickZ = -ly;
  }
  G.yaw += rx * dt * 2.8 * (prefs.sensitivity || 1);
  G.tilt = clamp(G.tilt + ry * dt * 1.6 * (prefs.invertY ? -1 : 1), -0.58, 0.92);
}

// --- MODULE: 10_audio_engine.js ---
// ============================================================================
// 10_audio_engine.js — Realistyczne studio Foley & Web Audio API
// Silnik V6/V8, turbo BOV, pisk opon (noise), kroki na nawierzchniach, fale,
// deszcz, grzmot, lustrzanka DSLR, syrena Dopplera, łopaty helikoptera, kolizje!
// ============================================================================

let audio = null;
let speaking = false;
let beat = 0;
let nextBeat = 0;
let voices = [];

// Wspólne bufory szumu do realistycznego Foley
let whiteBuf = null, pinkBuf = null, brownBuf = null;
let rainNode = null, rainGain = null;
let surfNode = null, surfGain = null, surfFilter = null;
let engOsc1 = null, engOsc2 = null, engSub = null, engFilter = null, engGain = null;
let tireNode = null, tireFilter = null, tireGain = null;
let sirenOsc = null, sirenGain = null, sirenPan = null;
let heliNode = null, heliGain = null, heliFilter = null, heliLfo = null, heliLfoGain = null;
let lastFootTime = 0, lastPopTime = 0, wasNitro = false;

function voiceList() {
  voices = window.speechSynthesis?.getVoices().filter(v => /^pl([-_]|$)/i.test(v.lang)) || [];
}

function makeNoiseBuffers() {
  const sr = audio.sampleRate;
  const len = sr * 2;
  whiteBuf = audio.createBuffer(1, len, sr);
  pinkBuf = audio.createBuffer(1, len, sr);
  brownBuf = audio.createBuffer(1, len, sr);
  const w = whiteBuf.getChannelData(0);
  const p = pinkBuf.getChannelData(0);
  const br = brownBuf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const r = random() * 2 - 1;
    w[i] = r;
    b0 = 0.997 * b0 + r * 0.029;
    b1 = 0.985 * b1 + r * 0.032;
    b2 = 0.950 * b2 + r * 0.048;
    p[i] = (b0 + b1 + b2 + r * 0.08) * 0.36;
    last = (last + 0.02 * r) / 1.02;
    br[i] = last * 3.1;
  }
}

function audioStart() {
  try {
    if (!audio && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio = new AC();
      makeNoiseBuffers();
      setupAmbientLayers();
    }
    if (audio?.state === "suspended") audio.resume().catch(() => {});
  } catch { audio = null; }
}

function setupAmbientLayers() {
  if (!audio || !pinkBuf) return;
  try {
    // 1. Dwuwarstwowy deszcz
    rainNode = audio.createBufferSource();
    rainNode.buffer = pinkBuf; rainNode.loop = true;
    const rf = audio.createBiquadFilter(); rf.type = "bandpass"; rf.frequency.value = 1850; rf.Q.value = 0.5;
    rainGain = audio.createGain(); rainGain.gain.value = 0;
    rainNode.connect(rf); rf.connect(rainGain); rainGain.connect(audio.destination);
    rainNode.start();

    // 2. Realistyczny szum fal oceanu przy plaży
    surfNode = audio.createBufferSource();
    surfNode.buffer = brownBuf; surfNode.loop = true;
    surfFilter = audio.createBiquadFilter(); surfFilter.type = "lowpass"; surfFilter.frequency.value = 340;
    surfGain = audio.createGain(); surfGain.gain.value = 0;
    surfNode.connect(surfFilter); surfFilter.connect(surfGain); surfGain.connect(audio.destination);
    surfNode.start();

    // 3. Wielocylindrowy silnik sportowego auta (V6/V8 + sub + filtr rezonansowy!)
    engOsc1 = audio.createOscillator(); engOsc1.type = "sawtooth"; engOsc1.frequency.value = 54;
    engOsc2 = audio.createOscillator(); engOsc2.type = "triangle"; engOsc2.frequency.value = 81;
    engSub = audio.createOscillator(); engSub.type = "sine"; engSub.frequency.value = 27;
    engFilter = audio.createBiquadFilter(); engFilter.type = "lowpass"; engFilter.frequency.value = 260; engFilter.Q.value = 2.4;
    engGain = audio.createGain(); engGain.gain.value = 0;
    engOsc1.connect(engFilter); engOsc2.connect(engFilter); engSub.connect(engFilter);
    engFilter.connect(engGain); engGain.connect(audio.destination);
    engOsc1.start(); engOsc2.start(); engSub.start();

    // 4. Realistyczny pisk opon podczas driftu (przefiltrowany szum, zero piszczałki!)
    tireNode = audio.createBufferSource();
    tireNode.buffer = whiteBuf; tireNode.loop = true;
    tireFilter = audio.createBiquadFilter(); tireFilter.type = "bandpass"; tireFilter.frequency.value = 1480; tireFilter.Q.value = 7.5;
    tireGain = audio.createGain(); tireGain.gain.value = 0;
    tireNode.connect(tireFilter); tireFilter.connect(tireGain); tireGain.connect(audio.destination);
    tireNode.start();

    // 5. Syrena furgonetki VOX / pościgu (płynny dual-wail + stereo pan)
    sirenOsc = audio.createOscillator(); sirenOsc.type = "triangle"; sirenOsc.frequency.value = 620;
    const sf = audio.createBiquadFilter(); sf.type = "lowpass"; sf.frequency.value = 1600;
    sirenGain = audio.createGain(); sirenGain.gain.value = 0;
    sirenOsc.connect(sf); sf.connect(sirenGain);
    if (audio.createStereoPanner) {
      sirenPan = audio.createStereoPanner();
      sirenGain.connect(sirenPan); sirenPan.connect(audio.destination);
    } else sirenGain.connect(audio.destination);
    sirenOsc.start();

    // 6. Helikopter VOX — realistyczne "chop-chop" łopat wirnika!
    heliNode = audio.createBufferSource();
    heliNode.buffer = brownBuf; heliNode.loop = true;
    heliFilter = audio.createBiquadFilter(); heliFilter.type = "lowpass"; heliFilter.frequency.value = 210;
    heliGain = audio.createGain(); heliGain.gain.value = 0;
    heliLfo = audio.createOscillator(); heliLfo.type = "sine"; heliLfo.frequency.value = 13.5;
    heliLfoGain = audio.createGain(); heliLfoGain.gain.value = 0.04;
    heliLfo.connect(heliLfoGain); heliLfoGain.connect(heliGain.gain);
    heliNode.connect(heliFilter); heliFilter.connect(heliGain); heliGain.connect(audio.destination);
    heliNode.start(); heliLfo.start();
  } catch { /* Silent fallback */ }
}

// Krótki przefiltrowany impuls szumu (baza dla DSLR, kroków, kolizji, BOV!)
function noiseBurst(dur, freq, q = 1.2, vol = 0.1, type = "bandpass", pan = 0, buf = null) {
  if (!audio || audio.state !== "running") return;
  const level = vol * (prefs.fx / 100);
  if (level <= 0.0005) return;
  const src = audio.createBufferSource();
  src.buffer = buf || whiteBuf;
  const flt = audio.createBiquadFilter();
  flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
  const g = audio.createGain();
  const t = audio.currentTime;
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt); flt.connect(g);
  if (pan && audio.createStereoPanner) {
    const p = audio.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(audio.destination);
  } else g.connect(audio.destination);
  const startOff = max(0, (src.buffer.duration - dur - 0.05) * random());
  src.start(t, startOff, min(dur + 0.02, src.buffer.duration - startOff));
}

function tone(hz, len = 0.18, after = 0, volume = 0.07, music = false, pan = 0, type = null) {
  if (!audio || audio.state !== "running") return;
  const level = volume * (music ? prefs.music : prefs.fx) / 100;
  if (level <= 0.0005) return;
  const osc = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + after;
  osc.frequency.setValueAtTime(max(20, hz), t);
  osc.type = type || (music ? "sine" : "triangle");
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(level, t + 0.015);
  v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(v);
  if (pan && audio.createStereoPanner) {
    const lr = audio.createStereoPanner(); lr.pan.value = clamp(pan, -1, 1); v.connect(lr); lr.connect(audio.destination);
  } else v.connect(audio.destination);
  osc.start(t); osc.stop(t + len + 0.03);
}

// Realistyczna migawka lustrzanki DSLR (uderzenie lustra + zasłona + seria!)
function shutterSfx(d, pan = 0) {
  const vol = clamp(1 - d / 28, 0.12, 1);
  noiseBurst(0.024, 3400, 1.4, 0.14 * vol, "bandpass", pan);
  setTimeout(() => noiseBurst(0.036, 1750, 1.8, 0.11 * vol, "bandpass", pan), 32);
}
function shutterBigSfx() {
  noiseBurst(0.032, 3200, 1.1, 0.22, "highpass", 0);
  setTimeout(() => noiseBurst(0.048, 1200, 1.6, 0.18, "bandpass", 0), 38);
  setTimeout(() => noiseBurst(0.030, 3500, 1.3, 0.16, "bandpass", 0), 140);
  tone(62, 0.35, 0, 0.16, false, 0, "sine");
  tone(3800, 0.38, 0.08, 0.03, false, 0, "sine"); // lekki pisk ładowania lampy błyskowej!
}
function flashEmpSfx() {
  noiseBurst(0.08, 2200, 0.8, 0.22, "bandpass", 0);
  tone(190, 0.42, 0, 0.18, false, 0, "sawtooth");
  tone(68, 0.55, 0, 0.20, false, 0, "sine");
  tone(1480, 0.28, 0.04, 0.05, false, 0, "sine");
}
function hornSfx(d, pan = 0) {
  const vol = clamp(1 - d / 22, 0.1, 1) * 0.065;
  tone(392, 0.28, 0, vol, false, pan, "sawtooth");
  tone(494, 0.28, 0, vol * 0.8, false, pan, "sawtooth");
}
function impactSfx(speed) {
  const vol = clamp(speed / 26, 0.2, 1);
  noiseBurst(0.28, 420, 0.7, 0.28 * vol, "lowpass", 0, brownBuf);
  noiseBurst(0.14, 2400, 1.0, 0.14 * vol, "highpass", 0, whiteBuf);
  tone(64, 0.25, 0, 0.20 * vol, false, 0, "sine");
}
function tireScreechSfx() {
  // Sterowane ciągle w ambience() przez tireGain!
}
function thunderSfx() {
  noiseBurst(0.22, 950, 0.6, 0.2, "bandpass", (random() - 0.5) * 0.8, whiteBuf);
  noiseBurst(1.85, 145, 0.8, 0.34, "lowpass", (random() - 0.5) * 0.5, brownBuf);
}
function playFootstep() {
  if (G.room) noiseBurst(0.055, 1150, 2.2, G.sprinting ? 0.09 : 0.055, "bandpass", 0, pinkBuf);
  else if (G.p.z < -250) noiseBurst(0.09, 680, 0.8, 0.065, "bandpass", 0, pinkBuf); // piasek!
  else noiseBurst(0.048, 820, 1.6, G.sprinting ? 0.08 : 0.045, "lowpass", 0, pinkBuf); // asfalt!
}

function say(who, line, gender) {
  silence();
  if (!prefs.voice || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  try {
    voiceList();
    const female = (gender || cast[who]?.[2]) === "f";
    const voice = new SpeechSynthesisUtterance(line);
    const word = female ? /zofia|paulina|ewa|maja|agnieszka|joanna/i : /marek|adam|krzysztof|jacek|janusz/i;
    const selected = voices.find(v => word.test(v.name)) || voices[female ? 0 : 1] || voices[0];
    voice.lang = "pl-PL";
    if (selected) voice.voice = selected;
    voice.volume = prefs.voice / 100;
    voice.pitch = (female ? 1.05 : 0.86) + (who.charCodeAt(0) % 5) * 0.03;
    voice.rate = who === "Wiktor" ? 0.90 : who === "Ida" ? 1.02 : 0.98;
    speaking = true;
    window.speechSynthesis.speak(voice);
  } catch { speaking = false; }
}

function ambience() {
  if (!audio || audio.state !== "running") return;
  const t = audio.currentTime;
  const fxVol = prefs.fx / 100;

  // Deszcz
  if (rainGain) {
    rainGain.gain.setTargetAtTime((rain() && !G.room && phase === "play") ? 0.16 * fxVol : 0, t, 0.25);
  }
  // Fale oceanu przy plaży
  if (surfGain && surfFilter) {
    const seaAmt = (!G.room && phase === "play") ? clamp(1 - (G.p.z + 275) / 110, 0, 1) : 0;
    surfGain.gain.setTargetAtTime(seaAmt * 0.14 * fxVol, t, 0.35);
    surfFilter.frequency.setTargetAtTime(220 + sin(t * 0.65) * 140, t, 0.2);
  }
  // Wielocylindrowy silnik + zmiana biegów + turbo BOV
  if (engGain && engOsc1) {
    if (G.car !== null && phase === "play") {
      const spd = abs(G.velocity);
      const gearMod = (spd % 8.5) / 8.5;
      const rpm = 52 + gearMod * 58 + spd * 1.15 + (G.nitroActive ? 28 : 0);
      engOsc1.frequency.setTargetAtTime(rpm, t, 0.05);
      engOsc2.frequency.setTargetAtTime(rpm * 1.505, t, 0.05);
      engSub.frequency.setTargetAtTime(rpm * 0.5, t, 0.05);
      engFilter.frequency.setTargetAtTime(240 + rpm * 3.8 + (G.nitroActive ? 450 : 0), t, 0.06);
      engGain.gain.setTargetAtTime((0.022 + clamp(spd / 28, 0, 1) * 0.042) * fxVol, t, 0.07);
      // Blow-off valve hiss po puszczeniu nitro!
      if (wasNitro && !G.nitroActive && t - lastPopTime > 0.6) {
        noiseBurst(0.22, 4200, 3.2, 0.08, "highpass", 0);
        noiseBurst(0.08, 320, 1.0, 0.11, "lowpass", 0, brownBuf); // pop z wydechu!
        lastPopTime = t;
      }
      wasNitro = !!G.nitroActive;
    } else {
      engGain.gain.setTargetAtTime(0, t, 0.12);
      wasNitro = false;
    }
  }
  // Płynny pisk opon w drifcie
  if (tireGain) {
    const sc = (G.car !== null && phase === "play" && G.driftAmt > 0.18) ? G.driftAmt * 0.085 * fxVol : 0;
    tireGain.gain.setTargetAtTime(sc, t, 0.05);
  }
  // Syrena VOX z efektem odległości i panoramy stereo
  if (sirenGain && sirenOsc) {
    const van = G.press.find(n => n.type === 5 && n.blind <= 0);
    if (van && !G.room && phase === "play") {
      const d = dist(G.p, van);
      const vol = clamp(1 - d / 56, 0, 1) * 0.05 * fxVol;
      sirenGain.gain.setTargetAtTime(vol, t, 0.08);
      sirenOsc.frequency.setTargetAtTime(640 + sin(t * 5.2) * 210, t, 0.04);
      if (sirenPan) sirenPan.pan.setTargetAtTime(clamp(sin(bearing(G.p, van) - C.yaw), -1, 1), t, 0.06);
    } else {
      sirenGain.gain.setTargetAtTime(0, t, 0.12);
    }
  }
  // Łopaty helikoptera VOX
  if (heliGain) {
    const heli = G.press.find(n => n.type === 4);
    if (heli && !G.room && phase === "play") {
      const d = dist(G.p, heli);
      heliGain.gain.setTargetAtTime(clamp(1 - d / 70, 0, 1) * 0.12 * fxVol, t, 0.14);
    } else {
      heliGain.gain.setTargetAtTime(0, t, 0.18);
    }
  }
  // Kroki zsynchronizowane z ruchem
  if (G.speed > 1.2 && G.car === null && G.ground && phase === "play") {
    const interval = G.sprinting ? 0.28 : G.slow ? 0.56 : 0.41;
    if (t - lastFootTime >= interval) { lastFootTime = t; playFootstep(); }
  }

  // Radio stacje (4 stacje z perkusją i basem!)
  if (typeof tickRadio === "function") tickRadio(t);
  beat++;
}

// --- MODULE: 10b_radio_music.js ---
// ============================================================================
// 10b_radio_music.js — 4 stacje radiowe (Synthwave, Ocean FM, Éden Live, Gala Classic)
// ============================================================================

const RADIO_STATIONS = [
  {
    id: "prad",
    name: "Radio Prąd 106.2",
    genre: "Outrun / Synthwave",
    color: BLUE,
    tempo: 0.34,
    bassProg: [55, 43.65, 65.41, 49],
    leadPattern: [1, 1.5, 2, 2.38, 3, 2, 1.5, 2],
    wave: "sawtooth",
    arpWave: "triangle"
  },
  {
    id: "ocean",
    name: "Ocean FM",
    genre: "Sunset Vaporwave",
    color: GOLD,
    tempo: 0.50,
    bassProg: [65.41, 58.27, 51.91, 49],
    leadPattern: [2, 2.5, 3, 2.5, 2, 1.5, 2, 3],
    wave: "sine",
    arpWave: "sine"
  },
  {
    id: "eden",
    name: "Klub Éden • Ada Live",
    genre: "Neon House",
    color: PINK,
    tempo: 0.25,
    bassProg: [61.74, 61.74, 49, 55],
    leadPattern: [2, 0, 3, 2, 4, 0, 3, 2.4],
    wave: "square",
    arpWave: "sawtooth"
  },
  {
    id: "gala",
    name: "Gala Classic",
    genre: "Hollywood Noir",
    color: CREAM,
    tempo: 0.58,
    bassProg: [73.42, 65.41, 55, 49],
    leadPattern: [1.5, 2, 2.25, 3, 2.25, 2, 1.5, 1.2],
    wave: "triangle",
    arpWave: "sine"
  },
  {
    id: "off",
    name: "Radio wyłączone",
    genre: "Cisza nocy",
    color: "#88809c",
    tempo: 0.45,
    bassProg: [],
    leadPattern: [],
    wave: "sine",
    arpWave: "sine"
  }
];

let radioStationIdx = 0;
let radioToastTime = 0;
let radioBeat = 0;
let radioNext = 0;

function cycleRadioStation(dir = 1) {
  radioStationIdx = (radioStationIdx + dir + RADIO_STATIONS.length) % RADIO_STATIONS.length;
  const st = RADIO_STATIONS[radioStationIdx];
  prefs.radioOn = st.id !== "off";
  persist(prefKey, prefs);
  radioToastTime = 2.6;
  tone(st.id === "off" ? 220 : 660, 0.09, 0, 0.06);
  toast("♫ " + st.name + "  •  " + st.genre, 2.4);
  unlockAchievement("radio_dj");
}

function tickRadio(now) {
  if (!audio || audio.state !== "running" || prefs.music <= 0 || !prefs.radioOn) return;
  const st = RADIO_STATIONS[radioStationIdx];
  if (!st || st.id === "off" || !st.bassProg.length) return;
  if (now < radioNext) return;

  const alarm = G.focus > 0.1 || G.timer > 0;
  const stepDur = alarm ? st.tempo * 0.72 : st.tempo;
  radioNext = now + stepDur;

  const root = st.bassProg[floor(radioBeat / 8) % st.bassProg.length];
  if (radioBeat % 4 === 0) {
    tone(root, stepDur * 1.9, 0, 0.12, true, 0, st.wave);
  }
  const pat = st.leadPattern[radioBeat % st.leadPattern.length];
  if (pat > 0) {
    const pan = sin(radioBeat * 0.7) * 0.3;
    tone(root * pat * 2, stepDur * 1.15, 0, 0.036, true, pan, st.arpWave);
  }
  // Stopa klubowa w Éden Live albo puls alarmu
  if ((st.id === "eden" || alarm) && radioBeat % 2 === 0) {
    tone(alarm ? 58 : 72, 0.11, 0, alarm ? 0.15 : 0.11, true, 0, "sine");
  }
  // Delikatny hi-hat co ósemkę
  if (st.id === "prad" || st.id === "eden") {
    tone(5800 + (radioBeat % 2) * 900, 0.025, 0, 0.012, true, (radioBeat % 2 ? 0.25 : -0.25), "square");
  }
  radioBeat++;
}

function drawRadioBadge(c) {
  if (radioToastTime <= 0) return;
  const st = RADIO_STATIONS[radioStationIdx];
  const w = 238, h = 42;
  const x = W * 0.5 - w * 0.5, y = 18;
  c.save();
  c.globalAlpha = min(1, radioToastTime * 1.4);
  rect(c, x, y, w, h, 11, "rgba(12,10,28,0.92)");
  strokeRectR(c, x, y, w, h, 11, css(st.color, 0.72), 1.4);
  label(c, "♫  " + st.name, W * 0.5, y + 14, 12, st.color, "center", 800);
  label(c, st.genre.toUpperCase() + "  ·  [T]", W * 0.5, y + 30, 9.5, "#d2cae0", "center", 700);
  c.restore();
}

// --- MODULE: 11_hud_ui_engine.js ---
// ============================================================================
// 11_hud_ui_engine.js — HUD, Radar, Ustawienia Graficzne (zakładki), Plakat, Panele
// ============================================================================

const $ = id => document.getElementById(id);
const canvas = $("view");
const world = $("world");
const ctx = canvas.getContext("2d");
let W = 960, H = 540, pixel = 1;
let cpu = null, frameN = 0;

function rect(c, x, y, w, h, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function strokeRectR(c, x, y, w, h, r, col, lw = 1) {
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.stroke();
}
function label(c, str, x, y, s, col = CREAM, align = "left", weight = 700, limit = 1000) {
  c.textAlign = align;
  c.textBaseline = "middle";
  c.font = weight + " " + s + "px \\"Segoe UI\\",Arial,sans-serif";
  c.fillStyle = col;
  c.fillText(str, x, y, limit);
}
function dot(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function line(c, x, y, u, v, col, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function poly(c, p, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
}
function glow2d(c, x, y, r, col, a) {
  if (r < 0.5 || a <= 0.01) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(col, a));
  g.addColorStop(1, css(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function clockLabel(t) {
  return floor(t / 60) + ":" + String(floor(t % 60)).padStart(2, "0");
}

// ============================================================================
// Klasyczny plakat (używany gdy wyłączony Live 3D Title Flyover lub brak WebGL)
// ============================================================================
function poster() {
  const c = ctx, w = W, h = H;
  c.clearRect(0, 0, w, h);
  const ocean = h * 0.58;
  const g = c.createLinearGradient(0, 0, 0, h);
  ["#1c1644", "#8c376d", "#f86d68", "#ffbe69", "#723166", "#120c29"].forEach((col, i) => g.addColorStop([0, 0.27, 0.46, 0.58, 0.66, 1][i], col));
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const sx = w * (w < 560 ? 0.74 : 0.72), sy = h * 0.414, r = min(w * 0.21, h * 0.22);
  glow2d(c, sx, sy, r * 1.85, "#ffab58", 0.96);
  const sg = c.createLinearGradient(0, sy - r, 0, sy + r);
  sg.addColorStop(0, "#fff6cc"); sg.addColorStop(1, "#ff8b59");
  c.save(); c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.clip(); c.fillStyle = sg;
  c.fillRect(sx - r, sy - r, 2 * r, r);
  for (let i = 0; i < 11; i++) c.fillRect(sx - r, sy + r * i / 11, 2 * r, r * (0.086 - i * 0.005));
  c.restore();
  const rnd = randomSeries(24);
  for (let i = 0; i < 190; i++) {
    const u = rnd() * w, v = rnd() * h * 0.47;
    if (hypot(u - sx, v - sy) < r) continue;
    dot(c, u, v, rnd() + 0.2, css(CREAM, rnd() * 0.72));
  }
  for (let row = 0; row < 3; row++) {
    for (let b = 0; b < w;) {
      const sz = (0.016 + rnd() * 0.042) * w;
      const ht = (0.05 + rnd() * 0.29) * h * (0.28 + 0.85 * min(1, abs(b - sx) / r)) * (1 - row * 0.14);
      const top = ocean - ht;
      const col = ["#9a4468", "#5a325c", "#2b1c48"][row];
      c.fillStyle = col; c.fillRect(b, top, sz, ht);
      for (let j = top + 4; j < ocean - 3; j += 6) {
        for (let k = b + 3; k < b + sz - 3; k += 6) {
          if (rnd() > 0.56) { c.fillStyle = rnd() > 0.35 ? "#ffbb7a99" : "#75ebff85"; c.fillRect(k, j, 3, 2); }
        }
      }
      b += sz + 1 + rnd() * 3;
    }
  }
  for (let i = 0; i < 420; i++) {
    const u = rnd() * w, v = ocean + rnd() * h * 0.2;
    line(c, u, v, u + 2 + rnd() * w * 0.055, v, abs(u - sx) < r * rnd() ? "#ffd89699" : "#f5abd455", 1 + rnd() * 1.4);
  }
  poly(c, [0, h * 0.78, w, h * 0.66, w, h, 0, h], "#16112b");
  const mask = c.createLinearGradient(0, 0, w, 0);
  mask.addColorStop(0, "#09081ff2"); mask.addColorStop(0.42, "#120d2688"); mask.addColorStop(0.75, "#150b2400");
  c.fillStyle = mask; c.fillRect(0, 0, w, h);
}

// ============================================================================
// Radar GTA / Minimapa ze stożkami wzroku paparazzi!
// ============================================================================
function mapArt(c, x, y, r, full = false) {
  const p = G.p;
  const a = full ? 0 : C.yaw;
  const inner = G.room || G.roof;
  const scale = full ? r / 307 : inner ? r / 24 : r / (G.car === null ? 62 : 112);
  const center = full ? point(0, 0) : p;
  const pos = q => {
    const dx = q.x - center.x, dz = q.z - center.z;
    return [x + scale * (dx * cos(a) - dz * sin(a)), y - scale * (dz * cos(a) + dx * sin(a))];
  };

  c.save();
  c.beginPath();
  if (full) c.roundRect(x - r, y - r, 2 * r, 2 * r, 14);
  else c.arc(x, y, r, 0, TAU);
  c.clip();
  c.fillStyle = "#101124";
  c.fillRect(x - r, y - r, 2 * r, 2 * r);

  function block(q, w, h, col) {
    const [u, v] = pos(q);
    c.save(); c.translate(u, v); c.rotate(-a);
    c.fillStyle = col; c.fillRect(-w * scale / 2, -h * scale / 2, w * scale, h * scale); c.restore();
  }

  if (full || !inner) {
    block(point(0, -299), 680, 44, "#1b6480");
    for (const s of sites) {
      if (!full && dist(s, p) > 168) continue;
      block(s, 65, 65, "#2f2d47");
      block(s, 30, 26, css(palette[s.zone], 0.56));
      if (full) label(c, String(s.i + 1), ...pos(s), max(9, r * 0.048), CREAM, "center");
      else {
        dot(c, ...pos(s.kiosk), 2.3, MINT);
        dot(c, ...pos(s.stop), 2.3, BLUE);
      }
    }
    if (!full) {
      // Gęstość tłumu widoczna jako subtelne kropki na radarze
      const fLim = activeFolkLimit();
      for (let i = 0; i < fLim; i += 2) {
        const fn = folk[i];
        if (dist(fn, p) < 60) dot(c, ...pos(fn), 1.4, "#ffffff40");
      }
      for (const v of G.cars) if (dist(v, p) < 115) block(v, 3.8, 3.8, "#fff2d4bb");
      // Stożki widzenia paparazzi i helikoptera!
      for (const n of G.press) {
        const [nu, nv] = pos(n);
        if (n.blind <= 0) {
          const coneR = (n.type === 4 ? 22 : n.type === 3 ? 16 : 14) * scale;
          const dirA = (n.angle - a) - PI / 2;
          c.fillStyle = n.type === 4 ? "rgba(255,218,135,0.22)" : "rgba(255,78,130,0.24)";
          c.beginPath();
          c.moveTo(nu, nv);
          c.arc(nu, nv, coneR, dirA - 0.52, dirA + 0.52);
          c.closePath();
          c.fill();
        }
        dot(c, nu, nv, n.type >= 4 ? 4.8 : 3.7, n.blind > 0 ? BLUE : n.type === 5 ? AMBER : PINK);
      }
    }
  } else if (G.room) {
    block(point(0, 0), 20, 20, "#493c56");
    for (const q of [lobby, rear, lift]) dot(c, ...pos(q), 3.4, BLUE);
  } else {
    block(G.roof, 30, 26, "#504360");
  }

  let target = goal();
  if (full && inner) target = task().pos || sites[task().id];
  const routeNow = full && inner ? [G.room || G.roof, target] : path;
  if (routeNow.length > 1) {
    c.beginPath();
    c.moveTo(...pos(routeNow[0]));
    for (const item of routeNow.slice(1)) c.lineTo(...pos(item));
    c.lineWidth = full ? 2.5 : 3.2;
    c.lineJoin = "round";
    c.strokeStyle = GOLD;
    c.stroke();
  }

  let [tu, tv] = pos(target);
  const d = hypot(tu - x, tv - y);
  if (!full && d > r - 8) { tu = x + (tu - x) * (r - 8) / d; tv = y + (tv - y) * (r - 8) / d; }
  dot(c, tu, tv, 6.5, "#1b1426");
  dot(c, tu, tv, 4.2, GOLD);

  // Gracz (biała strzałka kierunku)
  c.translate(...pos(full && inner ? G.room || G.roof : p));
  c.rotate(G.heading - a);
  poly(c, [0, -9, 6, 7, 0, 4, -6, 7], "#ffffff");
  c.restore();

  if (!full) {
    // Pierścień radaru + pulsowanie alarmu przy pościgu!
    const alarmCol = G.focus > 0.1 ? (sin(runTime * 16) > 0 ? RED : BLUE) : "rgba(255,218,135,0.42)";
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.lineWidth = G.focus > 0.1 ? 3 : 2;
    c.strokeStyle = alarmCol;
    c.stroke();
    // Kompas N
    const nx = x - sin(a) * (r - 1);
    const ny = y - cos(a) * (r - 1);
    dot(c, nx, ny, 7, "#110f22");
    label(c, "N", nx, ny + 0.5, 9, GOLD, "center", 900);
  }
}

// ============================================================================
// Znaczniki w świecie 3D, neony, deszcz i speed-lines
// ============================================================================
function marker(q, alt, text, col, cap = 46) {
  const d = dist(q, G.p);
  if (d > cap) return;
  const p = project(q.x, (q.y || 0) + alt, q.z);
  if (!p || p.x < 18 || p.x > W - 18 || p.y < 58 || p.y > H - 44) return;
  if (!G.room && !G.roof && !clearLine(G.p, q)) return;
  const w = min(168, 14 + text.length * 6.2);
  rect(ctx, p.x - w / 2, p.y - 10, w, 20, 6, "rgba(12,10,26,0.88)");
  strokeRectR(ctx, p.x - w / 2, p.y - 10, w, 20, 6, css(col, 0.45), 1);
  label(ctx, text, p.x, p.y + 0.5, 10.5, col, "center", 800, w - 8);
}

function drawWorldOverlays() {
  if (G.room) {
    marker(lift, 2.55, "↑ DACH", GOLD, 22);
    marker(rear, 2.75, "TYLNE DRZWI", BLUE, 22);
    marker(lobby, 2.75, "ULICA", BLUE, 22);
    marker(point(5, -4), 2.05, "VOX • LIVE", PINK, 16);
    marker(point(-7.3, 0.1), 2.35, "POCZTÓWKA", GOLD, 16);
    marker(point(-7, -4), 1.82, "PIANINO", CREAM, 8);
    return;
  }
  if (G.roof) marker(roofExit(G.roof), 2.75, "↓ PARTER", BLUE);

  // Szyldy neonowe nad wejściami i billboardy
  for (const s of sites) {
    if (!visible(s, 36, 72)) continue;
    for (const a of [-1, 1]) {
      const l = project(s.x, 4.6, s.z + 13.7 * a);
      if (l && l.depth < 62 && a * (C.z - s.z) > 13) {
        const w = min(158, l.k * 8.1), h = min(24, w * 0.17);
        if (h > 9 && !(l.y < 92 && l.x < W / 2 + 76)) {
          rect(ctx, l.x - w / 2, l.y - h / 2, w, h, 4, "rgba(16,14,34,0.9)");
          strokeRectR(ctx, l.x - w / 2, l.y - h / 2, w, h, 4, css(palette[s.zone], 0.72), 1.2);
          label(ctx, s.name.toLocaleUpperCase("pl"), l.x, l.y + 0.5, h * 0.66, palette[s.zone], "center", 800, w - 6);
        }
      }
      // Poświata latarni
      const top = project(s.x + a * 31, 5.5, s.z - 31.2);
      if (top && top.depth < 68 && dark > 0.08) {
        glow2d(ctx, top.x, top.y, min(65, top.k * 2.8), GOLD, dark * 0.5);
      }
    }
    marker(s.stop, 3.6, "BUS", BLUE, 16);
    marker(s.kiosk, 2.6, "NAPÓJ", MINT, 14);
    const v = G.cars[s.i];
    if (s.i !== G.car) marker(v, 2.05, isGate() ? "AUTO" : (carSpecs[v.specIdx || 0].id.toUpperCase()), CREAM, isGate() ? 48 : 15);
  }

  // Etykiety pobliskich NPC i dymki dialogowe
  const fLim = activeFolkLimit();
  for (let i = 0; i < fLim; i++) {
    const n = folk[i];
    const dn = dist(n, G.p);
    if (dn > 14 || G.roof) continue;
    if (n.quoteTime > 0 && n.quote) marker(n, 2.65, n.quote, PINK, 14);
    else if (dn < 6.5 && G.car === null) marker(n, 2.55, n.name, CREAM, 7);
    else if (dn < 12 && dn > 7 && n.wait > 0 && n.i % 7 === 0 && G.focus < 0.1) {
      marker(n, 2.6, ambientQuotes[n.i % ambientQuotes.length], CREAM, 12);
    }
  }

  // Wskaźniki paparazzi i stożek szperacza helikoptera
  for (const n of G.press) {
    const alt = n.type === 4 ? 14.5 : n.type === 3 ? 6.8 : n.type === 5 ? 2.8 : 2.55;
    const a = project(n.x, (n.y || 0) + alt, n.z);
    if (!a || a.depth > 48 || (!clearLine(n, G.p) && n.type < 3)) continue;
    const c = n.blind > 0 ? BLUE : n.type === 5 ? AMBER : PINK;
    glow2d(ctx, a.x, a.y, 22, c, 0.45);
    dot(ctx, a.x, a.y, 4.2, c);
    if (n.type === 4 && n.blind <= 0) {
      const b = project(n.x, 0, n.z);
      if (b) {
        const beamG = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        beamG.addColorStop(0, "rgba(255,244,200,0.28)");
        beamG.addColorStop(1, "rgba(255,220,140,0.03)");
        poly(ctx, [a.x, a.y, b.x - 2.6 * b.k, b.y, b.x + 2.6 * b.k, b.y], beamG);
      }
    }
  }

  // Deszcz 2D (smugi na pierwszym planie)
  if (rain() && !G.room) {
    const dropCount = [55, 115, 200][clamp(prefs.weatherFx, 0, 2)];
    ctx.strokeStyle = "rgba(195,220,255,0.34)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < dropCount; i++) {
      const x = ((i * 371 + runTime * 110) % W);
      const y = ((i * 193 + runTime * 680) % H);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2.6, y + 15);
    }
    ctx.stroke();
  }

  // Linie prędkości podczas nitro lub bardzo szybkiej jazdy!
  if ((G.nitroActive || (G.car !== null && abs(G.velocity) > 22)) && phase === "play") {
    const intensity = G.nitroActive ? 0.45 : clamp((abs(G.velocity) - 22) / 14, 0, 0.3);
    ctx.strokeStyle = G.nitroActive ? "rgba(79,240,248," + intensity + ")" : "rgba(255,244,220," + intensity + ")";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * TAU + sin(runTime * 12 + i) * 0.1;
      const r0 = max(W, H) * (0.34 + ((runTime * 3 + i * 0.3) % 0.16));
      const r1 = r0 + 55;
      ctx.moveTo(W * 0.5 + cos(ang) * r0, H * 0.5 + sin(ang) * r0);
      ctx.lineTo(W * 0.5 + cos(ang) * r1, H * 0.5 + sin(ang) * r1);
    }
    ctx.stroke();
  }
}

function beacon() {
  const p = goal(), d = dist(G.p, p);
  if (prefs.hints && path.length > 1) {
    let total = 0;
    for (let i = 1; i < path.length && total < 66; i++) {
      const a = path[i - 1], b = path[i], len = dist(a, b);
      for (let k = 1.6; k < len; k += 2.7) {
        const q = project(smooth(a.x, b.x, k / len), 0.32 + (G.roof?.h || 0), smooth(a.z, b.z, k / len));
        if (!q || q.depth > 64 || q.depth < C.arm + 1.35) continue;
        if (abs(q.x - W / 2) < W * 0.05 && q.y > H * 0.38 && q.y < H * 0.78) continue;
        dot(ctx, q.x, q.y, clamp(q.k * 0.078, 1.5, 5), css(GOLD, 0.88));
      }
      total += len;
    }
  }
  const q = project(p.x, (p.y || 0) + 2.5 + sin(runTime * 3.2) * 0.14, p.z);
  const margin = W < 560 ? 38 : 56;
  const onscreen = q && q.x > margin && q.x < W - margin && q.y > 82 && q.y < H - 82;
  const delta = rad(bearing(G.p, p) - C.yaw);
  const x = onscreen ? q.x : delta > 0 ? W - margin : margin;
  const y = onscreen ? q.y : H * 0.45;
  if (d < 3 && interact) return;

  if (isGate() && G.car !== null && q && d < 72) {
    const a = project(p.x, 0.4, p.z);
    if (a) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.ellipse(a.x, a.y, 4.2 * a.k, 4.2 * a.k, 0, PI, TAU); ctx.stroke();
    }
  }
  glow2d(ctx, x, y, 32, GOLD, 0.5);
  poly(ctx, [x, y - 13, x + 11, y, x, y + 13, x - 11, y], GOLD);
  if (onscreen) poly(ctx, [x - 5, y - 2, x + 5, y - 2, x, y + 5], INK);
  else label(ctx, delta > 0 ? "›" : "‹", x, y - 1, 21, INK, "center");
  const meters = Math.ceil(d) + " m";
  rect(ctx, x - 27, y + 16, 54, 19, 6, "rgba(12,10,26,0.9)");
  label(ctx, meters, x, y + 26, 11.5, GOLD, "center");
}

function hud() {
  ctx.clearRect(0, 0, W, H);
  if (phase === "home" || (phase === "options" && backPhase === "home") || phase === "reset" || (phase === "help" && backPhase === "home")) {
    if (!gl || !prefs.liveTitle) poster();
    return;
  }

  const small = W < 600, r = small ? 40 : 58;
  drawWorldOverlays();

  if (glint > 0) {
    ctx.fillStyle = css(CREAM, clamp(glint * 0.55, 0, 0.85));
    ctx.fillRect(0, 0, W, H);
  }
  if (phase !== "play") return;

  beacon();
  drawCompassStrip(ctx);
  drawRadioBadge(ctx);
  drawAchievementBanner(ctx);

  // Celownik wizjera gdy paparazzi namierzają Maksa!
  if (G.focus > 0.08) {
    const padX = W * (0.28 - G.focus * 0.06);
    const padY = H * (0.22 - G.focus * 0.04);
    const armL = 26;
    ctx.strokeStyle = css(PINK, clamp(G.focus * 1.1, 0.25, 0.95));
    ctx.lineWidth = 2.6;
    for (const [cx, cy, dx, dy] of [
      [padX, padY, 1, 1], [W - padX, padY, -1, 1],
      [padX, H - padY, 1, -1], [W - padX, H - padY, -1, -1]
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * armL, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * armL);
      ctx.stroke();
    }
    label(ctx, "REC ● VOX", W - padX - 8, padY + 14, 11, RED, "right", 900);
  }

  // Subtelna kropka w centrum w trybie FPP
  if (isFppMode() && G.car === null) {
    dot(ctx, W * 0.5, H * 0.5, 2.4, "rgba(255,244,220,0.65)");
    dot(ctx, W * 0.5, H * 0.5, 1.1, "#111");
  }

  // Panel celu misji (lewy górny róg)
  const panelW = min(352, W - (small ? 132 : 172));
  rect(ctx, 12, 12, panelW, 70, 12, "rgba(12,10,28,0.88)");
  strokeRectR(ctx, 12, 12, panelW, 70, 12, "rgba(255,218,135,0.24)", 1);
  rect(ctx, 12, 24, 3.5, 44, 2, GOLD);
  label(ctx, (G.ch + 1) + " / 8  " + chapters[G.ch].name.toUpperCase() + "  ·  " + (G.step + 1) + "/" + chapters[G.ch].steps.length, 24, 27, 10, GOLD, "left", 800, panelW - 22);
  label(ctx, instruction(), 24, 48, small ? 13 : 15.5, "#ffffff", "left", 700, panelW - 22);
  label(ctx, (G.room ? G.room.name : G.roof ? "Dach • " + G.roof.name : roadsign(G.p)) + "  ·  " + hour() + (rain() ? "  ·  DESZCZ" : ""), 24, 68, 11, "#cdc6df", "left", 500, panelW - 22);

  // Pasek reputacji, energii / nitro i wskaźnik ukrycia
  const barW = min(226, panelW);
  rect(ctx, 12, 88, barW, 38, 10, "rgba(12,10,28,0.84)");
  strokeRectR(ctx, 12, 88, barW, 38, 10, "rgba(255,255,255,0.12)", 1);
  const flashStr = G.cool > 0 ? "Q " + Math.ceil(G.cool) + "s" : "Q BŁYSK";
  const stealthTag = crowdStealth ? " · TŁUM" : G.slow ? " · CICHO" : "";
  label(ctx, "REP " + round(G.rep) + "  ·  " + flashStr + stealthTag, 21, 99, 10.5, crowdStealth ? MINT : CREAM, "left", 800, barW - 18);
  rect(ctx, 21, 109, barW - 18, 4.5, 2, "#3a2e45");
  rect(ctx, 21, 109, (barW - 18) * clamp(G.rep / 100, 0, 1), 4.5, 2, G.rep > 32 ? PINK : RED);
  rect(ctx, 21, 117, barW - 18, 3.2, 2, "#232a3e");
  rect(ctx, 21, 117, (barW - 18) * clamp(G.energy / 100, 0, 1), 3.2, 2, G.nitroActive ? "#a8faff" : BLUE);

  // Radar (prawy górny róg poniżej paska narzędzi)
  const mx = W - r - 14, my = 62 + r;
  mapArt(ctx, mx, my, r);

  // 5-gwiazdkowy poziom poszukiwań VOX (Wanted Stars!)
  const starY = 2 * r + 76;
  rect(ctx, W - 2 * r - 16, starY, 2 * r + 6, 24, 8, "rgba(12,10,28,0.88)");
  strokeRectR(ctx, W - 2 * r - 16, starY, 2 * r + 6, 24, 8, G.focus > 0.1 ? "rgba(255,78,130,0.55)" : "rgba(255,255,255,0.14)", 1);
  for (let i = 0; i < 5; i++) {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const radS = (k % 2 ? 0.45 : 1) * (small ? 6.8 : 8.2);
      pts.push(mx + (i - 2) * r * 0.37 + sin(k * PI / 5) * radS, starY + 12 - cos(k * PI / 5) * radS);
    }
    const lit = i < threat();
    const flashStar = lit && G.focus > 0.12 && sin(runTime * 15 + i) > 0;
    poly(ctx, pts, flashStar ? PINK : lit ? GOLD : "#4e4461");
  }

  // Pasek namierzania
  if (G.focus > 0.02) {
    const u = W * 0.5, v = H * 0.35;
    rect(ctx, u - 94, v - 16, 188, 32, 9, "rgba(44,8,28,0.92)");
    strokeRectR(ctx, u - 94, v - 16, 188, 32, 9, css(PINK, 0.75), 1.4);
    label(ctx, "NAMIERZAJĄ CIĘ • Q BŁYSK", u, v - 3, 11, "#ffd9e4", "center", 800);
    rect(ctx, u - 84, v + 8, 168, 4.5, 2, "#3a1228");
    rect(ctx, u - 84, v + 8, 168 * G.focus, 4.5, 2, G.focus > 0.7 ? RED : PINK);
  }

  // Timer finału
  if (G.timer > 0) {
    rect(ctx, 12, 134, 92, 27, 7, "rgba(16,12,28,0.92)");
    strokeRectR(ctx, 12, 134, 92, 27, 7, G.timer < 30 ? RED : GOLD, 1.4);
    label(ctx, clockLabel(G.timer), 58, 148, 16, G.timer < 30 ? PINK : GOLD, "center", 900);
  }

  // Prędkościomierz cyfrowy + bieg + nitro w samochodzie
  if (G.car !== null) {
    const kmh = round(abs(G.velocity) * 3.6);
    const sx = W * 0.5, sy = H - 82;
    rect(ctx, sx - 76, sy - 19, 152, 38, 10, "rgba(12,10,28,0.88)");
    strokeRectR(ctx, sx - 76, sy - 19, 152, 38, 10, G.nitroActive ? BLUE : "rgba(255,218,135,0.45)", 1.2);
    label(ctx, String(kmh), sx - 16, sy + 1, 22, G.nitroActive ? BLUE : CREAM, "right", 900);
    label(ctx, "km/h", sx - 10, sy + 4, 10, "#bdb6d0", "left", 700);
    const gear = G.velocity < -0.5 ? "R" : min(6, max(1, ceil(kmh / 24)));
    label(ctx, "B" + gear, sx + 56, sy - 4, 13, GOLD, "center", 900);
    label(ctx, G.driftAmt > 0.25 ? "DRIFT" : G.nitroActive ? "NITRO" : "SHIFT", sx + 56, sy + 10, 8.5, G.nitroActive ? BLUE : PINK, "center", 800);
  }

  // Toast komunikatu
  if (messageTime > 0 && !interact && !G.focus) {
    const w = min(510, W - 24);
    rect(ctx, (W - w) / 2, H - 134, w, 30, 8, "rgba(16,13,34,0.92)");
    strokeRectR(ctx, (W - w) / 2, H - 134, w, 30, 8, "rgba(255,218,135,0.38)", 1);
    label(ctx, message, W / 2, H - 119, 12.5, CREAM, "center", 700, w - 20);
  }
}

// ============================================================================
// Portret postaci w dialogach (canvas 96×96)
// ============================================================================
function portrait(name) {
  const el = $("face");
  if (!el) return;
  const c = el.getContext("2d");
  c.clearRect(0, 0, 96, 96);
  let seed = 0;
  for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const idx = abs(seed);
  const hair = hairPalette[idx % hairPalette.length];
  const skinCol = skinTones[idx % skinTones.length];
  const bgCol = colors[idx % colors.length];
  const g = c.createLinearGradient(0, 0, 96, 96);
  g.addColorStop(0, bgCol); g.addColorStop(1, "#18142c");
  c.fillStyle = g; c.fillRect(0, 0, 96, 96);
  rect(c, 12, 66, 72, 46, 20, "#151326");
  rect(c, 39, 58, 18, 20, 4, skinCol);
  rect(c, 22, 13, 52, 54, 19, hair);
  rect(c, 27, 25, 42, 44, 14, skinCol);
  poly(c, [26, 43, 21, 28, 29, 14, 48, 9, 70, 14, 76, 41, 60, 29, 47, 35, 38, 31], hair);
  for (const a of [-1, 1]) {
    dot(c, 48 + a * 9, 45, 2.5, INK);
    line(c, 48 + a * 6, 39, 48 + a * 13, 38, hair, 2.2);
  }
  line(c, 43, 58, 53, 58, "#8e3845", 2.2);
}

// ============================================================================
// System Paneli i Zakładkowych Ustawień Grafiki / Kamery / Dźwięku / Rozgrywki
// ============================================================================
let touch = matchMedia("(pointer:coarse)").matches;
let backPhase = "home", pausedFrom = "play";
const panel = $("panel");
const buttons = new Map();

function btn(title, fn, style = "") {
  const i = String(buttons.size);
  buttons.set(i, fn);
  return '<button type="button" class="' + style + '" data-id="' + i + '">' + title + "</button>";
}
const primary = (a, b) => btn(a, b, "go");
const row = (...args) => '<div class="row">' + args.join("") + "</div>";
const hint = t => '<p class="hint">' + t + "</p>";
const head = (tag, title) => "<small>" + tag + "</small><h2>" + title + "</h2>";

function home() { transition("home"); if (!gl || !prefs.liveTitle) poster(); }
function submenu(menu) { backPhase = phase; transition(menu); }
function back() { if (backPhase === "home") home(); else transition(backPhase); }
function pause() {
  if (phase === "play" || phase === "cable") { pausedFrom = phase; transition("pause"); }
  else if (phase === "dialogue" || phase === "intro") silence();
}
function unpause() { if (pausedFrom === "play") play(); else transition(pausedFrom); }
function mapOpen() {
  if (phase === "map") { if (phaseBeforeMap === "play") play(); else transition(phaseBeforeMap); return; }
  if (!["pause", "play"].includes(phase)) return;
  phaseBeforeMap = phase; transition("map");
}
function statsText() {
  return "Czas " + clockLabel(G.time) + " · " + (G.meters / 1000).toFixed(1).replace(".", ",") + " km · " + Object.keys(G.talks).length + "/" + folk.length + " NPC · " + G.albums.length + "/42 pocztówek";
}

function selectHtml(pref, opts) {
  return '<select data-pref="' + pref + '">' +
    opts.map((x, i) => '<option value="' + i + '" ' + (prefs[pref] === i ? "selected" : "") + ">" + x + "</option>").join("") +
    "</select>";
}
function rangeCard(pref, labelTxt, minV, maxV, stepV, fmt) {
  const v = prefs[pref];
  return '<div class="opt-card"><div class="opt-head"><span>' + labelTxt + '</span><output>' + fmt(v) + '</output></div>' +
    '<input type="range" min="' + minV + '" max="' + maxV + '" step="' + stepV + '" data-pref="' + pref + '" data-fmt="' + pref + '" value="' + v + '"></div>';
}
function selectCard(pref, labelTxt, opts) {
  return '<div class="opt-card"><div class="opt-head"><span>' + labelTxt + "</span></div>" + selectHtml(pref, opts) + "</div>";
}
function toggleHtml(pref, labelTxt) {
  return '<label class="toggle-row"><span>' + labelTxt + '</span><input type="checkbox" data-pref="' + pref + '" ' + (prefs[pref] ? "checked" : "") + "></label>";
}

function renderOptionsContent() {
  const tab = prefs.optTab || "gfx";
  const tabsHtml = '<div class="tabs" role="tablist">' +
    [["gfx", "Grafika"], ["cam", "Kamera FPP/TPP"], ["audio", "Dźwięk"], ["game", "Rozgrywka"]].map(([id, nm]) =>
      btn(nm, () => { prefs.optTab = id; persist(prefKey, prefs); drawPanel(); }, tab === id ? "active-opt" : "")
        .replace('data-id=', 'role="tab" aria-selected="' + (tab === id) + '" data-id=')
    ).join("") + "</div>";

  let body = "";
  if (tab === "gfx") {
    const load = estimateGpuLoad(prefs);
    body += '<div class="opt-section-title">Szybki preset jakości</div>';
    body += '<div class="preset-row">' + GRAPHICS_PRESETS.map(pr =>
      btn(pr.name + "<small>" + pr.sub + "</small>", () => applyPreset(pr.id), prefs.preset === pr.id ? "active-opt" : "")
    ).join("") + "</div>";

    body += '<div class="vram-bar"><span>Obciążenie GPU</span><div class="track"><div class="fill" style="width:' + load + '%"></div></div><b>' + load + '%</b></div>';

    body += '<div class="opt-section-title">Jakość renderowania WebGL</div><div class="opt-grid">';
    body += rangeCard("renderScale", "Skala rozdzielczości", 0.5, 1.5, 0.05, v => round(v * 100) + "%");
    body += selectCard("shadows", "Cienie (Shadow Map)", ["Wyłączone", "Proste kontaktowe", "Miękkie PCF (1024)", "Ultra PCF (2048)"]);
    body += selectCard("reflections", "Odbicia i mokry asfalt", ["Wyłączone", "Podstawowe", "Mokre ulice", "Pełny Fresnel"]);
    body += selectCard("pbrDetail", "Detale materiałów PBR", ["Proste", "Standard", "Ultra (okna + kałuże)"]);
    body += selectCard("drawDist", "Zasięg rysowania", ["Bliski (135m)", "Średni (195m)", "Daleki (255m)", "Ekstremalny (340m)"]);
    body += selectCard("crowdDensity", "Gęstość NPC i ruchu", ["Niska (110 NPC)", "Normalna (185 NPC)", "Wysoka (265 NPC)", "Tłum (340 NPC)"]);
    body += selectCard("weatherFx", "Cząsteczki i deszcz", ["Niskie", "Średnie", "Ultra"]);
    body += selectCard("fpsCap", "Limit FPS", ["Bez limitu", "30 FPS", "60 FPS"]);
    body += "</div>";

    body += '<div class="opt-section-title">Post-processing & Kolorystyka (HDR)</div><div class="opt-grid">';
    body += selectCard("bloom", "Poświata neonów (Bloom)", ["Wyłączony", "Subtelny", "Kinowy", "Max HDR"]);
    body += selectCard("toneMap", "Tone Mapping / Filtr", ["Standard", "ACES Film (GTA VI)", "Kinowy Ciepły", "Neon Żywy", "Noir (Czarno-biały)"]);
    body += selectCard("motionBlur", "Rozmycie ruchu (Motion Blur)", ["Wyłączone", "Lekkie", "Mocne"]);
    body += rangeCard("brightness", "Jasność / Ekspozycja", 0.65, 1.45, 0.05, v => round(v * 100) + "%");
    body += rangeCard("contrast", "Kontrast", 0.8, 1.35, 0.02, v => round(v * 100) + "%");
    body += rangeCard("saturation", "Nasycenie barw", 0.5, 1.5, 0.05, v => round(v * 100) + "%");
    body += rangeCard("vignette", "Winieta kinowa", 0, 1, 0.05, v => round(v * 100) + "%");
    body += rangeCard("chroma", "Aberracja chromatyczna", 0, 1, 0.05, v => round(v * 100) + "%");
    body += rangeCard("grain", "Ziarno kliszy filmowej", 0, 0.8, 0.05, v => round(v * 100) + "%");
    body += "</div>";

    body += '<div class="opt-grid" style="margin-top:8px">';
    body += toggleHtml("aa", "Antyaliasing (wymaga odśw. WebGL)");
    body += toggleHtml("showFps", "Licznik FPS i telemetria");
    body += "</div>";
  } else if (tab === "cam") {
    body += '<div class="opt-section-title">Domyślny tryb widoku (zmiana w grze: klawisz V)</div>';
    body += '<div class="stack">' + CAMERA_MODES.map((m, idx) =>
      btn("<b>" + m.label + '</b> <span style="opacity:.7;font-weight:400;font-size:11.5px">— ' + m.desc + "</span>", () => {
        setCameraMode(idx); drawPanel();
      }, prefs.camMode === idx ? "active-opt" : "")
    ).join("") + "</div>";

    body += '<div class="opt-section-title">Parametry kamery</div><div class="opt-grid">';
    body += rangeCard("fov", "Pole widzenia (FOV)", 55, 100, 1, v => v + "°");
    body += rangeCard("sensitivity", "Czułość obrotu kamery", 0.3, 2.5, 0.05, v => Number(v).toFixed(2) + "×");
    body += rangeCard("camShake", "Siła wstrząsów kamery", 0, 1.5, 0.05, v => round(v * 100) + "%");
    body += "</div>";
    body += '<div class="opt-grid" style="margin-top:8px">';
    body += toggleHtml("headBob", "Kołysanie głowy (Head-Bob FPP)");
    body += toggleHtml("dynFov", "Dynamiczny FOV (sprint / nitro)");
    body += toggleHtml("invertY", "Odwrócona oś Y");
    body += toggleHtml("pointerLock", "Swobodna mysz (Pointer Lock)");
    body += toggleHtml("autoCenterCar", "Auto-centrowanie kamery w aucie");
    body += "</div>";
    body += hint("Wskazówka: W grze naciśnij <span class='kbd'>V</span> aby płynnie przełączać TPP Blisko → TPP Standard → TPP Kinowy → FPP (oczy / kokpit auta!) → Maska. Przytrzymaj <span class='kbd'>R</span>, aby spojrzeć za siebie.");
  } else if (tab === "audio") {
    voiceList();
    body += '<div class="opt-section-title">Głośność</div>';
    body += [["voice", "Głosy dialogów"], ["music", "Muzyka synthwave"], ["fx", "Otoczenie, silnik, SFX"]].map(([k, t]) =>
      '<label class="slider">' + t + '<input type="range" min="0" max="100" data-pref="' + k + '" value="' + prefs[k] + '"><output>' + prefs[k] + "</output></label>"
    ).join("");
    body += '<div class="opt-grid" style="margin-top:10px">' + toggleHtml("radioOn", "Radio / Adaptacyjny soundtrack") + "</div>";
    body += hint(voices.length ? "Polskie głosy systemowe • " + voices.map(v => v.name).join(", ") : "Brak wykrytego polskiego głosu. Dialogi są też dostępne w napisach.");
    body += row(btn("Sprawdź głos Idy", () => say("Ida", "Maks, ruszamy na galę. Kamera gotowa?"), "small"), btn("Test dźwięku", () => flashEmpSfx(), "small"));
  } else {
    body += '<div class="opt-section-title">Interfejs i rozgrywka</div><div class="opt-grid">';
    body += toggleHtml("hints", "Złota trasa i podpowiedzi klawiszy");
    body += toggleHtml("liveTitle", "Żywy przelot 3D w menu głównym");
    body += toggleHtml("tickerOn", "Pasek wiadomości VOX LIVE");
    body += toggleHtml("subtitles", "Napisy w dialogach");
    body += "</div>";
    body += '<div class="opt-section-title">Sterowanie</div>';
    body += hint("<span class='kbd'>WASD</span> ruch / jazda · <span class='kbd'>V</span> widok FPP/TPP · <span class='kbd'>Shift</span> sprint / NITRO w aucie · <span class='kbd'>Spacja</span> skok / hamulec ręczny (DRIFT) · <span class='kbd'>C</span> skradanie · <span class='kbd'>Q</span> błysk EMP · <span class='kbd'>E</span> akcja · <span class='kbd'>F</span> celownik · <span class='kbd'>R</span> widok wstecz · <span class='kbd'>M</span> mapa");
    body += row(btn("Przywróć domyślne ustawienia", () => {
      Object.assign(prefs, DEFAULT_PREFS, { optTab: "game" });
      persist(prefKey, prefs);
      resize();
      updateCamButtonLabel();
      drawPanel();
    }, "small danger"));
  }

  return head("Konfiguracja", "Ustawienia gry i grafiki") +
    tabsHtml +
    '<div class="opt-scroll">' + body + "</div>" +
    row(primary("Gotowe • wróć", back));
}

function applyPreset(id) {
  const pr = GRAPHICS_PRESETS.find(p => p.id === id);
  if (!pr) return;
  Object.assign(prefs, pr.vals, { preset: id, quality: id === "low" ? 0 : id === "medium" ? 1 : 2 });
  persist(prefKey, prefs);
  resize();
  dirty = true;
  drawPanel();
}

function drawPanel() {
  buttons.clear();
  const live = phase === "play";
  $("top").hidden = !live;
  $("touch").hidden = !live || !touch;
  $("keys").hidden = !live || touch || !prefs.hints;
  $("perf").hidden = !live || !prefs.showFps;
  $("action").hidden = true;
  $("thumb").style.transform = "";
  if ($("ticker")) $("ticker").hidden = !live || tickerTime <= 0 || !prefs.tickerOn;
  panel.hidden = live || phase === "cable";
  panel.className = phase;
  panel.scrollTop = 0;
  if (panel.hidden) { panel.innerHTML = ""; return; }

  let content = "";
  const ch = chapters[G.ch];
  switch (phase) {
    case "home": {
      const saved = valid(checkpoint);
      content = '<div class="eyebrow">Gala Hollywood • Ultra Edition</div>' +
        '<h1>OSTATNI<br><em>BŁYSK</em></h1>' +
        '<p>Jedno zdjęcie. Zaginiony diament. Osiem rozdziałów ucieczki przed paparazzi aż na czerwony dywan.</p>' +
        '<div class="tagline-badges"><span class="hot">340 NPC</span><span class="cool">FPP + TPP</span><span>PBR 512px + Bloom</span><span>Foley Audio</span></div>' +
        row(
          saved ? primary("Kontynuuj • " + (checkpoint.ch + 1) + "/8  ›", () => resumeSave()) : primary("Rozpocznij grę  ›", fresh),
          btn("Ustawienia grafiki", () => { prefs.optTab = "gfx"; submenu("options"); }, "secondary")
        ) +
        row(
          ...(saved ? [btn("Nowa gra", () => transition("reset"), "small secondary")] : []),
          btn("Sterowanie i FPP/TPP", () => submenu("help"), "small secondary")
        );
      break;
    }
    case "reset":
      content = head("Nowa gra", "Zacząć od początku?") + "<p>Nowa rozgrywka zastąpi zapis tej kampanii na tym urządzeniu.</p>" + row(primary("Zachowaj zapis", home), btn("Zacznij od nowa", fresh, "danger"));
      break;
    case "intro":
      content = head("Rozdział " + (G.ch + 1) + " / 8  •  " + hour(), ch.name) +
        "<p>" + ch.intro + "</p><blockquote><b>IDA • TELEFON</b>" + ch.call + "</blockquote>" +
        hint("Pierwszy cel • " + taskName()) +
        row(primary(G.ch ? "Ruszaj dalej" : "Idź do recepcji", advance), btn("Powtórz rozmowę", () => say("Ida", ch.call)));
      break;
    case "dialogue": {
      const [who, lineTxt, , job] = cut.lines[cut.i];
      const actor = cast[who];
      content = '<canvas class="portrait" id="face" width="96" height="96"></canvas>' +
        "<small>" + (actor ? actor[0] : who) + " • " + (actor ? actor[1] : job) + "</small>" +
        '<p class="reply">' + lineTxt + "</p>" +
        row(btn("Powtórz", () => say(...cut.lines[cut.i]), "small"), primary(cut.i + 1 === cut.lines.length ? "Dalej" : "Dalej  " + (cut.i + 1) + "/" + cut.lines.length, advance));
      break;
    }
    case "pause":
      content = head("Pauza • " + (G.ch + 1) + "/8", ch.name) + "<p>" + taskName() + "</p>" +
        '<div class="pause-stats"><div><b>' + clockLabel(G.time) + "</b><span>Czas</span></div><div><b>" + (G.meters / 1000).toFixed(1).replace(".", ",") + " km</b><span>Dystans</span></div><div><b>" + collectedReels.size + "/24</b><span>Szpule</span></div><div><b>" + unlockedAch.size + "/" + ACHIEVEMENTS.length + "</b><span>Trofea</span></div></div>" +
        row(primary("Wróć do gry", unpause), btn("Grafika i kamera", () => { prefs.optTab = "gfx"; submenu("options"); }), btn("Tryb Foto", togglePhotoMode), btn("Mapa i akta", mapOpen)) +
        row(btn("Trofea (" + unlockedAch.size + ")", () => transition("achievements"), "small"), btn("Sterowanie", () => submenu("help"), "small"), btn("Radio [T]", () => cycleRadioStation(1), "small")) +
        hint("Gra zapisuje postęp po każdym etapie. Aktualny widok: <b>" + CAMERA_MODES[prefs.camMode].label + "</b> (klawisz V).") +
        row(btn("Od ostatniego celu", () => resumeSave(true), "small"), btn("Menu główne", home, "small"));
      break;
    case "photo":
      content = renderPhotoPanel();
      break;
    case "achievements":
      content = head("Trofea Gali", unlockedAch.size + " / " + ACHIEVEMENTS.length + " odblokowanych") +
        renderAchievementsList() +
        row(primary("Wróć", () => transition("pause")));
      break;
    case "help":
      content = head("Sterowanie", "Odzyskaj pełne nagranie") +
        "<p>Podążaj za złotym rombem. Strzałka z boku pokazuje kierunek, a złota trasa prowadzi do celu. <span class='kbd'>F</span> albo stuknięcie w radar centruje widok.</p>" +
        "<p><b>Widok pierwsza / trzecia osoba</b> • Naciśnij <span class='kbd'>V</span> aby przełączyć: TPP Blisko (ramię) → TPP Standard → TPP Kinowy → <b>FPP (oczy Maksa & pełny kokpit auta)</b> → Maska. Przytrzymaj <span class='kbd'>R</span>, aby spojrzeć za siebie.</p>" +
        "<p><b>Pieszo</b> • <span class='kbd'>WASD</span> ruch, mysz/strzałki obrót kamery, <span class='kbd'>Shift</span> sprint, <span class='kbd'>C</span> skradanie (w tłumie ukrywa Cię przed Vox!), <span class='kbd'>Spacja</span> skok, <span class='kbd'>E</span> interakcja, <span class='kbd'>Q</span> błysk EMP.</p>" +
        "<p><b>Samochód</b> • <span class='kbd'>W/S</span> gaz/hamulec/wsteczny, <span class='kbd'>A/D</span> skręt, <span class='kbd'>Shift</span> <b>NITRO</b>, <span class='kbd'>Spacja</span> <b>DRIFT</b> (ręczny), <span class='kbd'>E</span> wysiądź.</p>" +
        "<p><b>Uwaga na Vox</b> • Reporterzy, skutery, furgonetki z kogutami, drony i helikoptery przeczesują miasto! Chowanie się w tłumie (≥3 przechodniów) albo wejście do budynku zrywa pościg. Napoje i ławki odnawiają reputację.</p>" +
        row(primary("Wróć", back));
      break;
    case "options":
      content = renderOptionsContent();
      break;
    case "quiz": {
      const t = task();
      content = head("Wybierz odpowiedź", t.title) + "<p>" + t.question + '</p><div class="stack">' +
        t.options.map((o, i) => btn(o, () => {
          if (i === t.right) discovery();
          else { $("result").textContent = "To nie pasuje. Ostatni trop • " + (G.log.at(-1)?.s || "Spróbuj ponownie."); tone(110, 0.2); }
        })).join("") + '</div><p id="result" aria-live="polite"></p>' + btn("Wróć do gry", play, "small");
      break;
    }
    case "tune":
      content = head("Kalibracja • " + board.hits + " / 3", task().title) +
        "<p>Zatrzymaj białą kreskę na złotym polu trzy razy. Użyj spacji albo przycisku poniżej.</p>" +
        '<div id="track"><span></span><i id="needle"></i></div>' + hint(board.msg || "Trafienia zostają po pomyłce.") +
        row(primary("Zatrzymaj", align), btn("Wróć do gry", play));
      break;
    case "map": {
      const site = task().id === undefined ? null : sites[task().id];
      content = head("Mapa i akta • " + (G.ch + 1) + "/8", ch.name) +
        "<p>" + taskName() + (site ? " • nr " + (site.i + 1) : "") + '</p><canvas id="atlas" width="620" height="620"></canvas>' +
        hint("Północ u góry. Biała strzałka to Maks, złoty punkt to cel.") +
        row(primary("Wróć", mapOpen), btn("Dziennik i pocztówki", () => transition("log")));
      break;
    }
    case "log":
      content = head("Dziennik i akta sprawy", "Tablica dowodów") + '<div id="journal">' +
        '<div class="opt-section-title" style="margin-top:4px">Oś śledztwa • „Łza Oceanu”</div>' +
        CASE_EVIDENCE.map(ev => {
          const open = ev.ch <= G.ch;
          const active = ev.ch === G.ch;
          return '<p style="opacity:' + (open ? 1 : 0.38) + ';border-left:3px solid ' + (active ? GOLD : open ? MINT : "#4b425c") + ';padding-left:10px">' +
            '<b style="color:' + (active ? GOLD : open ? MINT : "#8e86a0") + '">Rozdział ' + (ev.ch + 1) + ' — ' + (open ? ev.title : "???") + '</b><br>' +
            (open ? ev.desc : "Odkryj ten wątek w kolejnych rozdziałach.") + "</p>";
        }).join("") +
        '<div class="opt-section-title">Zebrane tropy i pocztówki (' + G.albums.length + '/42)</div>' +
        G.albums.map(i => "<p>✦ " + sites[i].name + " • " + postcards[i] + "</p>").join("") +
        ([...G.log].reverse().map(l => "<p>" + (l.ch + 1) + ". " + l.s + "</p>").join("") || "<p>" + ch.intro + "</p>") +
        "</div>" + row(primary("Wróć do mapy", () => transition("map")));
      break;
    case "bus":
      content = head("Linia nocna", "Wybierz przystanek") + hint("Autobus zatrzymuje się w każdej z pięciu dzielnic.") +
        '<div class="stack">' + [3, 14, 17, 19, 33].map(i => btn(districts[sites[i].zone] + " • " + sites[i].name, () => travel(i))).join("") + "</div>" + row(btn("Zostań", play));
      break;
    case "rest":
      content = head("Chwila przerwy", "Ławka • " + roadsign(G.p)) + "<p>Sprint odnowiony. Reputacja wzrasta o maksymalnie 12 punktów.</p>" + row(primary("Wstań", () => { G.sitting = false; play(); }));
      break;
    case "fail":
      content = head("Etap nieudany", G.rep ? "Transmisja się rozpoczęła" : "Vox zdobył za dużo zdjęć") +
        "<p>" + (G.rep ? "Spróbuj pokonać trasę szybciej (używaj NITRO na prostych!)." : "Kiedy celownik się zapełnia, użyj błysku (Q), wtop się w tłum lub schowaj w budynku.") + "</p>" +
        row(primary("Ponów etap", () => resumeSave(true)), btn("Menu", home));
      break;
    case "won":
      content = head("8 / 8 • Gala Hollywood", "Wszyscy w kadrze") +
        "<p>Diament trafia na aukcję. Na ekranie po raz pierwszy pojawia się całe nagranie. Nina bierze cię za rękę i wspólnie wychodzicie na czerwony dywan.</p>" +
        hint(statsText()) + row(primary("Menu główne", home));
      break;
  }

  panel.innerHTML = "<article>" + content + "</article>";
  if (phase === "dialogue") portrait(cut.lines[cut.i][0]);
  if (phase === "map") mapArt($("atlas").getContext("2d"), 310, 310, 306, true);
}

let fpsFrames = 0, fpsTimer = 0, fpsVal = 60;
function interfaceTick(dt) {
  if (phase === "play") {
    const act = $("action");
    act.hidden = !interact;
    const s = interact ? (touch ? "" : "E  •  ") + interact.title : "";
    if (act.textContent !== s) act.textContent = s;

    const kText = G.car === null
      ? "WASD ruch  ·  LPM/PPM przeciągnij = rozglądaj  ·  V kamera (" + CAMERA_MODES[prefs.camMode].short + ")  ·  Q błysk  ·  E akcja  ·  M mapa"
      : "W/S gaz/hamulec  ·  A/D skręt  ·  Shift NITRO  ·  Spacja DRIFT  ·  LPM/PPM kamera  ·  V widok  ·  E wysiądź";
    if ($("keys").textContent !== kText) $("keys").textContent = kText;
    $("leap").hidden = $("rush").hidden = false;
    $("rush").textContent = G.car !== null ? "Nitro" : "Bieg";
    $("leap").textContent = G.car !== null ? "Drift" : "Skok";

    const tk = $("ticker");
    if (tickerTime > 0 && prefs.tickerOn) {
      tickerTime = max(0, tickerTime - dt);
      tk.hidden = false;
      if ($("tickerText").textContent !== tickerMsg) $("tickerText").textContent = tickerMsg;
    } else if (tk && !tk.hidden) {
      tk.hidden = true;
    }

    if (prefs.showFps) {
      fpsFrames++;
      fpsTimer += dt;
      if (fpsTimer >= 0.45) {
        fpsVal = round(fpsFrames / fpsTimer);
        fpsFrames = 0; fpsTimer = 0;
        $("perf").innerHTML = fpsVal + " FPS · " + (gl ? "WebGL" : "CPU") +
          "<br>NPC: " + activeFolkLimit() + " · AUT: " + activeTrafficLimit() +
          "<br>ŚWIATŁA: " + dynLightCount + " · " + world.width + "×" + world.height;
      }
    }
  }
  if (phase === "tune") $("needle").style.left = board.at * 100 + "%";
}

// --- MODULE: 11b_achievements_photo.js ---
// ============================================================================
// 11b_achievements_photo.js — 16 trofeów, pasek kompasu, panel Trybu Foto
// ============================================================================

const ACHIEVEMENTS = [
  { id: "first_fpp", name: "Oczy Maksa", desc: "Przełącz widok na pierwszą osobę (FPP)." },
  { id: "first_car", name: "Kluczyki w dłoni", desc: "Wsiądź do swojego pierwszego samochodu." },
  { id: "nitro_rush", name: "Neonowy pęd", desc: "Użyj Nitro (Shift) jadąc szybkim autem." },
  { id: "drift_king", name: "Król zakrętów", desc: "Wejdź w długi drift (Spacja)." },
  { id: "emp_flash", name: "Oślepiony flesz", desc: "Oślep paparazzi lampą błyskową (Q)." },
  { id: "crowd_ghost", name: "Cień w tłumie", desc: "Wtop się w tłum przechodniów." },
  { id: "stunt_first", name: "Pierwszy lot", desc: "Wykonaj skok z rampy kaskaderskiej." },
  { id: "stunt_pro", name: "Kaskader Gali", desc: "Wykonaj 5 skoków kaskaderskich." },
  { id: "reel_first", name: "Złota klisza", desc: "Znajdź pierwszą złotą szpulę filmową." },
  { id: 10, altId: "reel_half", name: "Archiwista", desc: "Zbierz 12 złotych szpul filmowych." },
  { id: "reel_all", name: "Reżyser nocy", desc: "Zbierz wszystkie 24 złote szpule." },
  { id: "social_5", name: "Dusza towarzystwa", desc: "Porozmawiaj z 5 mieszkańcami miasta." },
  { id: "postcard_5", name: "Kolekcjoner", desc: "Odkryj 5 pocztówek we wnętrzach." },
  { id: "radio_dj", name: "Nocny DJ", desc: "Zmień stację radiową (klawisz T)." },
  { id: "photo_mode", name: "Idealny kadr", desc: "Zapisz zrzut ekranu w Trybie Foto." },
  { id: "gala_win", name: "Wszyscy w kadrze", desc: "Ukończ wszystkie 8 rozdziałów kampanii." }
];

const achKey = "gala.flash.ach.1";
let unlockedAch = new Set();
try {
  const raw = JSON.parse(localStorage.getItem(achKey) || "[]");
  if (Array.isArray(raw)) raw.forEach(s => unlockedAch.add(s));
} catch { /* ignore */ }

let achQueue = [];
let achBannerTime = 0;
let achCurrent = null;

function unlockAchievement(id) {
  const key = typeof id === "string" ? id : String(id);
  const meta = ACHIEVEMENTS.find(a => a.id === key || a.altId === key);
  if (!meta) return;
  const realId = meta.altId || meta.id;
  if (unlockedAch.has(realId)) return;
  unlockedAch.add(realId);
  try { localStorage.setItem(achKey, JSON.stringify([...unlockedAch])); } catch { /* ignore */ }
  achQueue.push(meta);
  tone(523, 0.12, 0, 0.06);
  tone(659, 0.14, 0.08, 0.06);
  tone(784, 0.28, 0.16, 0.07);
}

function updateAchievementBanner(dt) {
  if (achBannerTime > 0) {
    achBannerTime -= dt;
    if (achBannerTime <= 0) achCurrent = null;
  } else if (achQueue.length > 0) {
    achCurrent = achQueue.shift();
    achBannerTime = 3.8;
  }
}

function drawAchievementBanner(c) {
  if (!achCurrent || achBannerTime <= 0) return;
  const w = min(310, W - 28), h = 58;
  const x = W * 0.5 - w * 0.5;
  const y = 70;
  c.save();
  c.globalAlpha = min(1, achBannerTime * 2, (3.8 - achBannerTime) * 4);
  rect(c, x, y, w, h, 14, "rgba(18,12,34,0.95)");
  strokeRectR(c, x, y, w, h, 14, GOLD, 1.8);
  label(c, "★  OSIĄGNIĘCIE ODBLOKOWANE", W * 0.5, y + 17, 9.5, GOLD, "center", 900);
  label(c, achCurrent.name, W * 0.5, y + 34, 14, CREAM, "center", 800);
  label(c, achCurrent.desc, W * 0.5, y + 48, 10, "#cbc3dc", "center", 500, w - 20);
  c.restore();
}

// ============================================================================
// Pasek kompasu na górze ekranu (N · NE · E · SE · S · SW · W · NW)
// ============================================================================
function drawCompassStrip(c) {
  if (phase !== "play" || W < 620) return;
  const w = 260, h = 24;
  const x = W * 0.5 - w * 0.5, y = 12;
  c.save();
  rect(c, x, y, w, h, 12, "rgba(12,10,28,0.78)");
  strokeRectR(c, x, y, w, h, 12, "rgba(255,218,135,0.28)", 1);
  c.beginPath(); c.rect(x + 8, y, w - 16, h); c.clip();
  const dirs = [["N", 0], ["NE", PI / 4], ["E", PI / 2], ["SE", 3 * PI / 4], ["S", PI], ["SW", -3 * PI / 4], ["W", -PI / 2], ["NW", -PI / 4]];
  for (const [nm, ang] of dirs) {
    const d = rad(ang - C.yaw);
    if (abs(d) > 1.35) continue;
    const px = W * 0.5 + d * 95;
    label(c, nm, px, y + 12.5, nm.length === 1 ? 10.5 : 8.5, nm === "N" ? GOLD : "#cbc3dc", "center", 800);
  }
  // Znacznik celu misji na kompasie
  const gd = rad(bearing(G.p, goal()) - C.yaw);
  const gx = clamp(W * 0.5 + gd * 95, x + 14, x + w - 14);
  poly(c, [gx, y + 2, gx + 4.5, y + 7, gx, y + 12, gx - 4.5, y + 7], GOLD);
  c.restore();
}

// ============================================================================
// Panel Trybu Foto (gdy phase === "photo")
// ============================================================================
function renderPhotoPanel() {
  return head("Tryb Foto • Czas zatrzymany", "Idealny kadr") +
    hint("Obracaj kamerę strzałkami / <span class='kbd'>WASD</span>. Przybliżaj / oddalaj <span class='kbd'>Q</span> / <span class='kbd'>E</span>.") +
    '<div class="opt-grid">' +
    rangeCard("fov", "Ogniskowa (FOV)", 32, 95, 1, v => v + "°") +
    selectCard("toneMap", "Filtr koloru", ["Standard", "ACES Film", "Kinowy Ciepły", "Neon Żywy", "Noir"]) +
    "</div>" +
    row(primary("Pobierz kadr PNG", capturePhotoPng), btn("Zamknij Tryb Foto", togglePhotoMode, "secondary"));
}

function renderAchievementsList() {
  return '<div id="journal">' +
    ACHIEVEMENTS.map(a => {
      const id = a.altId || a.id;
      const got = unlockedAch.has(id);
      return "<p style='opacity:" + (got ? 1 : 0.45) + "'><b style='color:" + (got ? GOLD : "#8e86a0") + "'>" + (got ? "★ " : "☆ ") + a.name + "</b> — " + a.desc + "</p>";
    }).join("") +
    "</div>";
}

// --- MODULE: 12_game_loop.js ---
// ============================================================================
// 12_game_loop.js — Stan gry, zapis, zdarzenia, główna pętla i start silnika
// ============================================================================

const saveKey = "gala.flash.campaign.3";
const prefKey = "gala.flash.prefs.4";

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function persist(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); return true; } catch { return false; }
}

const savedPrefs = read(prefKey) || {};
const prefs = { ...DEFAULT_PREFS, ...savedPrefs };

let phase = "home", checkpoint = read(saveKey), phaseBeforeMap = "play";
let path = [], routeWait = 0, interact = null, runTime = 0, shake = 0, glint = 0;
let message = "", messageTime = 0, cut = null, board = null;
const controls = { keys: new Set(), stickX: 0, stickZ: 0, dragX: 0, dragY: 0 };

function createParkedCars() {
  const carPool = [0, 1, 9, 2, 3, 0, 1, 4, 9, 2, 0, 5];
  return sites.map((s, i) => ({
    ...s.park,
    angle: PI / 2,
    specIdx: carPool[i % carPool.length],
    hue: colors[(i * 3) % colors.length]
  }));
}

function initial() {
  const p = offset(sites[2], -4, -28);
  return {
    ch: 0, step: 0, p, yaw: 0.265, tilt: 0.11, time: 0, room: null, roof: null,
    energy: 100, rep: 100, focus: 0, safe: 8, cool: 0, car: null, velocity: 0,
    cars: createParkedCars(),
    press: [], spawnIn: 3.5, blind: 0, ground: true, speed: 0, vy: 0, heading: 0, walk: 0,
    talks: {}, albums: [], stamps: [], log: [], best: 0, meters: 0, timer: 0,
    drinkTime: 0, disguise: 0, lastPhoto: 0, failed: 0, slow: false, sitting: false,
    lampTime: 0, signal: 0, chase: 0, depart: null, seen: [], courier: null,
    steerAngle: 0, wheelSpin: 0, driftAmt: 0, nitroActive: false, braking: false,
    bodyRoll: 0, bodyPitch: 0, landDip: 0, sprinting: false
  };
}
let G = initial();

function valid(c) {
  return c && c.v === 3 && chapters[c.ch]?.steps[c.step] && Number.isFinite(c.p?.x) && Number.isFinite(c.p?.z) && c.cars?.length === 42;
}
function save() {
  const { ch, step, time, p, yaw, car, cars, talks, albums, stamps, log, meters, timer, failed, seen } = G;
  const obj = { v: 3, ch, step, time, p, yaw, car, cars, talks, albums, stamps, log, meters, timer, failed, seen, room: G.room?.i, roof: G.roof?.i };
  checkpoint = JSON.parse(JSON.stringify(obj));
  if (!persist(saveKey, checkpoint)) toast("Zapis tylko w tej karcie. Przeglądarka blokuje pamięć.", 5);
}
function resumeSave(retry = false) {
  if (!valid(checkpoint)) return home();
  const c = JSON.parse(JSON.stringify(checkpoint));
  G = { ...initial(), ...c, room: sites[c.room] || null, roof: sites[c.roof] || null };
  // Zachowanie specyfikacji aut przy starych zapisach
  G.cars = G.cars.map((v, i) => ({
    ...v,
    specIdx: v.specIdx !== undefined ? v.specIdx : (i % 4 === 0 ? 9 : i % 3 === 0 ? 1 : 0),
    hue: v.hue || colors[(i * 3) % colors.length]
  }));
  G.heading = G.yaw;
  if (retry) G.failed++;
  if (G.ch === 7 && G.timer > 0) G.timer = max(G.timer, 70);
  G.safe = 10;
  play();
  resetWay();
  toast(retry ? "Wracasz do ostatniego celu. Masz 10 sekund osłony." : instruction(), 3);
}
function resetWay() {
  path = []; routeWait = 0; interact = null; rearView = false;
  controls.keys.clear();
  controls.dragX = controls.dragY = controls.stickX = controls.stickZ = 0;
}
function silence() {
  if (speaking && window.speechSynthesis) window.speechSynthesis.cancel();
  speaking = false;
}
function transition(next) {
  silence();
  phase = next;
  resetWay();
  if (next !== "play" && document.pointerLockElement) document.exitPointerLock?.();
  drawPanel();
}
function play() {
  transition("play");
  G.safe = max(G.safe, 1.35);
  canvas.focus({ preventScroll: true });
}
function toast(lineTxt, t = 3) { message = lineTxt; messageTime = t; }
function fresh() { G = initial(); save(); briefing(); }
function briefing() {
  transition("intro");
  tone(220, 0.45);
  say("Ida", chapters[G.ch].call);
}
function finish(detail) {
  if (detail) record(detail);
  tone(510, 0.14);
  tone(762, 0.23, 0.11);
  G.step++;
  G.rep = min(100, G.rep + 9);
  G.safe = max(G.safe, 3);
  G.focus = 0;
  if (G.step === chapters[G.ch].steps.length) {
    if (G.ch === 7) {
      G.step--; G.timer = 0;
      dialogue(finale, () => {
        checkpoint = { v: 3, won: true };
        persist(saveKey, checkpoint);
        unlockAchievement("gala_win");
        transition("won");
      });
      return;
    }
    G.ch++; G.step = 0; G.rep = 100; G.safe = 9; G.press = []; G.courier = null;
    G.spawnIn = 3.5; G.cool = 0; G.focus = 0; G.timer = 0;
    save(); briefing(); return;
  }
  if (G.ch === 7 && G.step === 1) G.timer = 210;
  if (G.ch === 7 && G.step === 13) G.timer = 0;
  if (G.ch === 3 && isGate()) G.courier = { ...G.p, angle: G.yaw };
  else G.courier = null;
  save(); play();
  if (isGate()) toast(task().title, 2.4);
  else toast("Zapisano etap • " + instruction(), 3);
}
function record(s) { G.log.push({ ch: G.ch, step: G.step, s }); }
function mission() {
  const t = task();
  if (t.kind === "talk") {
    dialogue([[t.who, t.line], ["Maks", t.reply], [t.who, t.answer]], () => finish(cast[t.who][0] + " • " + t.answer));
  } else if (t.kind === "solve") {
    transition("quiz");
  } else if (t.kind === "tune") {
    board = { hits: 0, at: 0, prob: 0, freeze: 0, msg: "", angle: 0 };
    transition("tune");
  } else if (t.kind === "ride") {
    takeCar(t.id); finish("Samochód odebrany.");
  } else if (t.kind === "cable") {
    cut = { a: { ...G.p }, b: roofSpot(sites[t.to]), t: 0, to: t.to };
    transition("cable");
  } else discovery();
}
function discovery() { dialogue([["Maks", task().detail]], () => finish(task().detail)); }
function align() {
  if (phase !== "tune" || board.freeze > 0) return;
  const good = abs(board.at - 0.5) < 0.145;
  if (good) {
    board.hits++; tone(520 + board.hits * 125, 0.2);
    board.msg = "Sygnał złapany";
    if (board.hits === 3) { discovery(); return; }
  } else {
    board.msg = "Jeszcze raz. Celuj w złoty pasek.";
    tone(135, 0.2);
  }
  board.freeze = 0.52;
  drawPanel();
}
function dialogue(lines, done) {
  cut = { lines, done, i: 0 };
  transition("dialogue");
  say(...lines[0]);
}
function advance() {
  if (phase === "dialogue") {
    silence();
    if (++cut.i >= cut.lines.length) { const cb = cut.done; cut = null; cb(); }
    else { drawPanel(); say(...cut.lines[cut.i]); }
  } else if (phase === "intro") {
    play(); toast(G.ch === 0 ? "Podejdź do złotych drzwi. Naciśnij E, żeby wejść." : instruction(), 5);
  } else if (phase === "tune") align();
}
function enter(s, door) {
  G.room = s; G.roof = null;
  G.p = door === "lift" ? point(5, 4) : point(0, door === "front" ? -5.7 : 5.7);
  G.heading = G.yaw = door === "front" ? 0 : door === "back" ? PI : -PI / 2;
  settle();
  if (!G.seen.includes(s.i)) { G.seen.push(s.i); remember(); }
  toast(s.name + " • " + (here() ? task().title : "Tu jesteś bezpieczny."), 2.3);
}
function settle() {
  G.ground = true; G.vy = 0; G.velocity = 0; G.tilt = 0.12; G.focus = 0; G.safe = 4;
  G.walk = 0; G.speed = 0; G.driftAmt = 0;
  resetWay(); tone(330, 0.12);
}
function exitRoom(back) {
  const s = G.room;
  G.p = offset(s, 0, back ? 17 : -17);
  G.room = null;
  G.yaw = G.heading = back ? 0 : PI;
  settle();
}
function goUp() {
  G.roof = G.room; G.room = null;
  G.p = offset(G.roof, 6, 3, G.roof.h);
  G.yaw = G.heading = bearing(G.p, roofSpot(G.roof)); settle();
  toast("Dach • " + G.roof.name + "  /  Powrót windą", 3);
}
function takeCar(i) {
  G.car = i; G.p = { ...G.cars[i] }; G.heading = G.yaw = G.cars[i].angle;
  G.vy = 0; G.ground = true; G.tilt = 0.15; G.velocity = 0; G.safe = 3;
  const spec = carSpecs[G.cars[i].specIdx || 0];
  tone(80, 0.35);
  resetWay();
  unlockAchievement("first_car");
  toast(spec.name + " • W/S gaz  A/D skręt  Shift NITRO  Spacja DRIFT  T radio  V kamera", 3.6);
}
function leaveCar() {
  for (let r = 2.7; r < 9; r += 1.3) {
    for (let k = 0; k < 8; k++) {
      const a = G.yaw + PI / 2 + k * PI / 4;
      const p = offset(G.p, sin(a) * r, cos(a) * r);
      if (!obstruct(p.x, p.z)) {
        G.p = p; G.car = null; G.velocity = 0; G.safe = 2; G.driftAmt = 0; G.nitroActive = false;
        resetWay(); return;
      }
    }
  }
  toast("Przestaw samochód, żeby otworzyć drzwi.");
}
function chat(n) {
  const count = G.talks[n.i] || 0;
  let lineTxt = n.job[1 + count % 2];
  if (!count && rain() && n.i % 3 === 0) lineTxt = "Ten deszcz zmyje mi cały plan dnia. Masz parasol?";
  if (G.focus > 0.12) lineTxt = "Chyba ktoś cię śledzi. Widzisz ten aparat za rogiem?";
  if (count >= 2 && n.i % 3 === 1) lineTxt = "Znowu się widzimy! Wracam do domu przy budynku " + n.home.name + ".";
  G.talks[n.i] = count + 1; remember();
  n.angle = bearing(n, G.p); n.wait = 3;
  if (!count) G.rep = min(100, G.rep + 6);
  if (Object.keys(G.talks).length >= 5) unlockAchievement("social_5");
  dialogue([[n.name, lineTxt, n.gender, n.job[0]]], () => {
    play();
    if (!count) toast("Nowa znajomość • " + Object.keys(G.talks).length + " / " + folk.length + "  +6 reputacji", 2.5);
  });
}
function sit() {
  G.sitting = true;
  G.rep = min(100, G.rep + 12); G.energy = 100;
  G.p = { ...nearest(G.p).seat }; G.heading = G.yaw = PI;
  transition("rest");
}
function drink() {
  if (G.drinkTime > 0) { toast("Automat się chłodzi • " + Math.ceil(G.drinkTime) + " s"); return; }
  G.drinkTime = 30; G.energy = 100; G.rep = min(100, G.rep + 24);
  tone(700, 0.25); toast("Zimna lemoniada • +24 reputacji i pełny sprint / nitro");
}
function piano() {
  [293, 369, 440, 554, 493, 440, 369, 329].forEach((v, i) => tone(v, 0.45, i * 0.18));
  toast("Pianino • motyw z filmu „Ostatni błysk”");
}
function news() {
  const text = [
    "Aktor podejrzany o kradzież! Vox publikuje zdjęcie z planu.",
    "Policja szuka świadków na nabrzeżu. Tajemnicza motorówka zniknęła przed świtem.",
    "Niespodziewana kontrola w galerii. Kto zamówił szklany odlew?",
    "Uwaga, kierowcy. Za drukarnią tłoczą się reporterzy.",
    "Radio Prąd nadaje koncert z Édenu. Ada wraca do winyli.",
    "Widzowie dostrzegli ruch gondoli nad hotelem. Wraca stara linia?",
    "Vox zapowiada nocne wydanie. Redaktor naczelny odmówił komentarza.",
    "Nina jest już w pałacu. Aukcja ruszy po przemówieniu Elizy."
  ];
  dialogue([["Eliza", text[G.ch]]], play);
}
function bus() {
  if (isGate() || G.ch === 7) { toast("Objazd • podczas pościgu autobusy nie kursują."); return; }
  transition("bus");
}
function travel(i) {
  G.p = offset(sites[i].stop, -3, 1); G.yaw = G.heading = 0; G.safe = 6; G.time += 15;
  G.press = []; G.spawnIn = 3; play(); toast("Przystanek • " + sites[i].name);
}
function interactNow() {
  if (phase !== "play") return;
  const a = findNear();
  if (a) a.act();
  else toast(instruction() + " • " + Math.ceil(dist(G.p, goal())) + " m", 1.6);
}
function gadget() {
  if (phase !== "play") return;
  if (G.cool > 0) { toast("Lampa gotowa za " + Math.ceil(G.cool) + " s", 1.4); return; }
  G.cool = G.ch >= 6 || (G.ch === 5 && G.step > 1) ? 7.5 : 11;
  G.lampTime = 0.34;
  G.focus = 0; G.safe = 3.2;
  let stunned = 0;
  for (const n of G.press) {
    if (dist(n, G.p) < 38 || (n.type >= 3 && G.ch >= 5)) { n.blind = 5.5; stunned++; }
  }
  glint = 0.65;
  shake = max(shake, 0.2);
  flashEmpSfx();
  if (stunned > 0) unlockAchievement("emp_flash");
  spawnBurst(G.p.x, G.p.y + 1.5, G.p.z, 26, G.ch >= 5 ? BLUE : CREAM, 10, 0.55, 0.24, "spark");
  toast((G.ch >= 5 ? "Błysk EMP" : "Błysk") + (stunned ? " • oślepiono " + stunned + "!" : " • 3 s osłony"), 1.8);
}
function lookAhead() {
  if (phase !== "play") return;
  const next = path.find(q => dist(q, G.p) > 4) || goal();
  G.yaw = bearing(G.p, next);
  G.tilt = G.car === null ? 0.12 : 0.16;
  if (G.car !== null) G.heading = G.yaw;
}
function jump() {
  if (phase === "play" && G.ground && G.car === null && !G.room) {
    G.vy = 7.2; G.ground = false; tone(140, 0.08);
  }
}
function collectPostcard() {
  const s = G.room;
  if (!G.albums.includes(s.i)) {
    G.albums.push(s.i);
    remember();
    tone(634, 0.18);
  }
  dialogue([["Maks", postcards[s.i]]], () => {
    if (G.albums.length >= 5) unlockAchievement("postcard_5");
    play(); toast("Pocztówki • " + G.albums.length + " / 42. Obejrzysz je w dzienniku.");
  });
}
function remember() {
  if (!valid(checkpoint)) return;
  checkpoint.albums = G.albums.slice();
  checkpoint.talks = { ...G.talks };
  checkpoint.seen = G.seen.slice();
  persist(saveKey, checkpoint);
}

// ============================================================================
// Krok symulacji i renderowanie klatki
// ============================================================================
function tick(dt) {
  runTime += dt;
  updateWeather(dt);
  if (phase === "tune") {
    if (board.freeze > 0) board.freeze -= dt;
    else board.angle += dt * (2.15 + 0.28 * board.hits + 0.09 * G.ch);
    board.at = 0.5 - 0.48 * cos(board.angle);
    return;
  }
  if (phase === "cable") {
    cut.t += dt / 5;
    const t = min(1, cut.t);
    G.p = point(smooth(cut.a.x, cut.b.x, t), smooth(cut.a.z, cut.b.z, t), smooth(cut.a.y, cut.b.y, t) + sin(t * PI) * 11);
    G.yaw = G.heading = bearing(cut.a, cut.b); G.tilt = 0.28;
    if (t >= 1) { G.roof = sites[cut.to]; G.p = { ...cut.b }; settle(); finish("Przejazd • " + G.roof.name); }
    return;
  }
  if (phase !== "play") return;

  G.time += dt;
  messageTime -= dt;
  shake = max(0, shake - dt * 1.15);
  glint = max(0, glint - dt * 1.8);
  for (const k of ["safe", "cool", "drinkTime", "lampTime", "lastPhoto"]) G[k] = max(0, G[k] - dt);

  pollGamepad(dt);
  movement(dt);

  if (G.timer > 0) {
    G.timer = max(0, G.timer - dt);
    if (!G.timer) { transition("fail"); return; }
  }

  const fLim = activeFolkLimit();
  for (let i = 0; i < fLim; i++) daily(folk[i], dt);
  const trLim = activeTrafficLimit();
  for (let i = 0; i < trLim; i++) driveTraffic(traffic[i], dt, trLim);

  updateParticles(dt);
  updateStuntRamps(dt);
  updateFilmReels();
  updateStreetEvents(dt);
  updateAchievementBanner(dt);
  if (radioToastTime > 0) radioToastTime = max(0, radioToastTime - dt);
  if (crowdStealth) unlockAchievement("crowd_ghost");
  if (G.nitroActive) unlockAchievement("nitro_rush");
  if (G.driftAmt > 0.72) unlockAchievement("drift_king");

  if (!G.room) {
    hazards(dt);
    if (phase !== "play") return;
  }

  if (isGate() && G.car !== null) {
    const target = goal();
    if (G.courier) {
      const c = G.courier;
      c.angle = bearing(c, target);
      const f = min(1, dt * 14.5 / max(1, dist(c, target)));
      c.x = smooth(c.x, target.x, f); c.z = smooth(c.z, target.z, f);
    }
    if (dist(G.p, target) < 10.5) {
      const held = new Set(controls.keys), sx = controls.stickX, sz = controls.stickZ;
      finish();
      if (isGate()) { controls.keys = held; controls.stickX = sx; controls.stickZ = sz; }
      return;
    }
  }

  interact = findNear();
  routeWait -= dt;
  if (routeWait < 0) {
    path = (G.room || G.roof) ? [{ ...G.p }, goal()] : route({ ...G.p }, goal());
    routeWait = 0.35;
  }
}

function renderScene(dt) {
  updateCamera(dt);
  size = 0;
  const liveTitle = (phase === "home" || (phase === "options" && backPhase === "home") || phase === "reset" || (phase === "help" && backPhase === "home")) && prefs.liveTitle;
  if (liveTitle) {
    // Ruch uliczny i tłum krążą w tle ekranu tytułowego!
    const trLim = min(40, activeTrafficLimit());
    for (let i = 0; i < trLim; i++) driveTraffic(traffic[i], dt * 0.6, trLim);
    for (let i = 0; i < 65; i++) daily(folk[i], dt * 0.5);
  }
  mobile();
  const lodMul = [0.68, 0.92, 1.15, 1.5][clamp(prefs.drawDist, 0, 3)];
  const list = G.room ? [] : groups.filter(g => visible(g, g.r, g.lod * lodMul));
  if (gl) renderWebGL(list);
  else if (cpu) renderSoftware(list);
}

function resize() {
  W = max(1, innerWidth); H = max(1, innerHeight);
  pixel = min(2, devicePixelRatio || 1);
  canvas.width = round(W * pixel);
  canvas.height = round(H * pixel);
  ctx.setTransform(pixel, 0, 0, pixel, 0, 0);

  const rs = clamp(prefs.renderScale || 1.0, 0.5, 1.5);
  const wScale = gl ? min(2.0, pixel * rs) : min(1, ([420, 600, 820][prefs.quality] || 600) / W);
  world.width = max(1, round(W * wScale));
  world.height = max(1, round(H * wScale));
  if (gl) rebuildPostFBOs(world.width, world.height);
  dirty = true;
}

function bindUI() {
  document.body.classList.toggle("mobile", touch);
  panel.addEventListener("click", e => {
    const b = e.target.closest("[data-id]");
    if (b) { audioStart(); buttons.get(b.dataset.id)?.(); dirty = true; }
  });
  panel.addEventListener("input", e => {
    const k = e.target.dataset.pref;
    if (!k) return;
    prefs[k] = e.target.type === "checkbox" ? e.target.checked : Number(e.target.value);
    if (e.target.type === "range") {
      const out = e.target.closest(".opt-card")?.querySelector("output") || e.target.nextElementSibling;
      if (out) {
        if (["renderScale", "brightness", "contrast", "saturation", "vignette", "chroma", "grain", "camShake"].includes(k)) {
          out.textContent = round(prefs[k] * 100) + "%";
        } else if (k === "fov") out.textContent = prefs[k] + "°";
        else if (k === "sensitivity") out.textContent = Number(prefs[k]).toFixed(2) + "×";
        else out.textContent = prefs[k];
      }
    }
    if (["renderScale", "shadows", "reflections", "bloom", "drawDist", "crowdDensity", "weatherFx", "toneMap", "pbrDetail", "motionBlur"].includes(k)) {
      prefs.preset = "custom";
    }
    if (k === "renderScale" || k === "quality") resize();
    if (k === "showFps") $("perf").hidden = phase !== "play" || !prefs.showFps;
    if (k === "aa") toast("Zmiana antyaliasingu zastosuje się po odświeżeniu gry.", 2.4);
    persist(prefKey, prefs);
    dirty = true;
  });

  $("wide").onclick = () => {
    if (parent !== window) parent.postMessage("negative-expand", "*");
    else if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => toast("Pełny ekran niedostępny."));
  };
  $("camSwitch").onclick = () => { audioStart(); cycleCameraMode(1); };
  $("gfxQuick").onclick = () => { audioStart(); prefs.optTab = "gfx"; submenu("options"); };
  $("pause").onclick = pause;
  $("map").onclick = mapOpen;
  $("action").onclick = interactNow;
  $("flash").onclick = gadget;
  $("leap").onpointerdown = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (G.car !== null) controls.keys.add("Space"); else jump();
  };
  $("leap").onlostpointercapture = () => controls.keys.delete("Space");
  $("camTouch").onclick = () => cycleCameraMode(1);
  $("crouchTouch").onclick = () => {
    if (controls.keys.has("Crouch")) controls.keys.delete("Crouch");
    else controls.keys.add("Crouch");
  };
  const rush = $("rush");
  rush.onpointerdown = e => { rush.setPointerCapture(e.pointerId); controls.keys.add("Run"); };
  rush.onlostpointercapture = () => controls.keys.delete("Run");

  document.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    const k = e.code;
    if (phase === "play" || (["Space", "KeyE", "Escape"].includes(k) && ["dialogue", "intro", "tune", "pause", "map"].includes(phase))) e.preventDefault();
    if (k === "KeyR" && phase === "play") { rearView = true; return; }
    if (e.repeat) return;
    if (k === "Escape") {
      if (phase === "play") pause();
      else if (phase === "pause") unpause();
      else if (phase === "map") mapOpen();
      else if (phase === "photo") togglePhotoMode();
      else if (["help", "options"].includes(phase)) back();
      else if (["tune", "quiz", "bus"].includes(phase)) play();
      else if (phase === "log") transition("map");
      else if (phase === "achievements") transition("pause");
      return;
    }
    if (k === "KeyM" || k === "KeyP") { mapOpen(); return; }
    if (k === "KeyT" && phase === "play") { cycleRadioStation(1); return; }
    if (k === "KeyK" && (phase === "play" || phase === "photo")) { togglePhotoMode(); return; }
    if (k === "KeyL" && phase === "play") {
      if (document.pointerLockElement) document.exitPointerLock?.();
      else if (canvas.requestPointerLock) {
        try {
          const p = canvas.requestPointerLock();
          if (p && typeof p.catch === "function") p.catch(() => toast("Używaj przeciągania myszą (LPM/PPM).", 2.2));
        } catch { toast("Używaj przeciągania myszą (LPM/PPM).", 2.2); }
      }
      return;
    }
    if (k === "KeyV" && (phase === "play" || phase === "cable")) { cycleCameraMode(1); return; }
    if (phase === "photo") { controls.keys.add(k); return; }
    if (phase !== "play") {
      if (["KeyE", "Space"].includes(k)) advance();
      return;
    }
    controls.keys.add(k);
    if (k === "KeyE") interactNow();
    if (k === "KeyQ") gadget();
    if (k === "KeyF") lookAhead();
    if (k === "Space" && G.car === null) jump();
  });
  document.addEventListener("keyup", e => {
    if (e.code === "KeyR") rearView = false;
    controls.keys.delete(e.code);
  });

  // Obrót kamery myszką — działa ZAWSZE (LPM lub PPM + ruch, a podwójne kliknięcie lub [L] włącza Pointer Lock)!
  let drag = null;
  const tryPointerLock = () => {
    if (!prefs.pointerLock || !canvas.requestPointerLock) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch { /* fallback to smooth drag */ }
  };
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.onpointerdown = e => {
    if (phase !== "play") return;
    audioStart();
    if (e.pointerType === "touch" && !touch) { touch = true; document.body.classList.add("mobile"); drawPanel(); }
    const r = W < 600 ? 40 : 58;
    if (e.button === 0 && hypot(e.clientX - (W - r - 14), e.clientY - (62 + r)) < r) { lookAhead(); return; }
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "mouse" && prefs.pointerLock && !document.pointerLockElement && e.button === 0) {
      tryPointerLock();
    }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  canvas.ondblclick = e => {
    if (phase !== "play") return;
    e.preventDefault();
    if (!document.pointerLockElement && canvas.requestPointerLock) {
      try {
        const p = canvas.requestPointerLock();
        if (p && typeof p.catch === "function") p.catch(() => toast("Tryb przeciągania aktywny — przytrzymaj LPM/PPM i ruszaj myszą.", 2.4));
      } catch { toast("Tryb przeciągania aktywny — przytrzymaj LPM/PPM i ruszaj myszą.", 2.4); }
    } else if (document.exitPointerLock) {
      document.exitPointerLock();
    }
  };
  document.addEventListener("mousemove", e => {
    if (phase !== "play" || document.pointerLockElement !== canvas) return;
    controls.dragX += e.movementX * 1.1;
    controls.dragY += e.movementY * 1.1;
  });
  document.addEventListener("pointerlockchange", () => {
    canvas.classList.toggle("locked", document.pointerLockElement === canvas);
  });
  canvas.onpointermove = e => {
    if (phase !== "play" || document.pointerLockElement === canvas) return;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    controls.dragX += dx * 1.25;
    controls.dragY += dy * 1.25;
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  canvas.onpointerup = e => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onlostpointercapture = () => { drag = null; };

  // Wheel zmienia tryb kamery albo przybliża!
  canvas.addEventListener("wheel", e => {
    if (phase !== "play") return;
    e.preventDefault();
    cycleCameraMode(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  const pad = $("pad");
  function stick(e) {
    if (!pad.hasPointerCapture(e.pointerId)) return;
    const r = pad.getBoundingClientRect();
    let x = e.clientX - r.left - r.width / 2;
    let z = r.top + r.height / 2 - e.clientY;
    const len = max(34, hypot(x, z));
    x /= len; z /= len;
    controls.stickX = x; controls.stickZ = z;
    $("thumb").style.transform = "translate(" + x * 32 + "px," + (-z * 32) + "px)";
  }
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); stick(e); };
  pad.onpointermove = stick;
  pad.onlostpointercapture = () => { controls.stickX = controls.stickZ = 0; $("thumb").style.transform = ""; };

  window.addEventListener("resize", resize);
  window.addEventListener("blur", () => { resetWay(); if (phase === "play") pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("message", e => { if (e.source === parent && e.data === "negative-pause") pause(); });
  window.addEventListener("pagehide", silence);
  world.addEventListener("webglcontextlost", e => { e.preventDefault(); pause(); });
  world.addEventListener("webglcontextrestored", () => { setupRenderer(); resize(); });
}

let lastTime = 0, dirty = true, lastPhase = "", inView = true, started = false;
function frame(now) {
  requestAnimationFrame(frame);
  const minInterval = prefs.fpsCap === 1 ? 33.3 : prefs.fpsCap === 2 ? 16.6 : 0;
  if (minInterval && now - lastTime < minInterval - 1) return;

  const delta = min(0.08, max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  frameN++;

  if (!inView || W <= 1 || H <= 1) return;
  const refresh = dirty || lastPhase !== phase;
  const isTitle = phase === "home" || (phase === "options" && backPhase === "home") || phase === "reset" || (phase === "help" && backPhase === "home");

  if (!started) {
    buildCity();
    setupRenderer();
    resize();
    started = true;
  }

  if (isTitle) {
    runTime += delta;
    if (gl && prefs.liveTitle) {
      renderScene(delta);
      hud();
    } else if (refresh) {
      poster();
    }
  } else if (phase === "photo") {
    updateCamera(delta);
    renderScene(delta);
    hud();
  } else if (["play", "cable", "tune"].includes(phase) || refresh) {
    const steps = max(1, ceil(delta / 0.022));
    for (let i = 0; i < steps; i++) tick(delta / steps);
    if (phase === "play") ambience();
    if (phase !== "tune" || refresh) { renderScene(delta); hud(); }
    interfaceTick(delta);
  }
  dirty = false;
  lastPhase = phase;
}

// START SILNIKA
bindUI();
updateCamButtonLabel();
resize();
voiceList();
home();
if (window.speechSynthesis) window.speechSynthesis.addEventListener?.("voiceschanged", voiceList);
if (window.IntersectionObserver) {
  new IntersectionObserver(items => {
    inView = items[0].isIntersecting;
    if (!inView) pause(); else dirty = true;
  }).observe(document.body);
}
requestAnimationFrame(frame);


})();
</script>
</body>
</html>`;
