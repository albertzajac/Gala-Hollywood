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
    window.addEventListener("message",receive);
    window.addEventListener("gh-rules",pause);
    return ()=>{window.removeEventListener("message",receive);window.removeEventListener("gh-rules",pause);};
  },[active]);
  return <div hidden={!active} className={"gh-negative"+(big?" gh-neg-big":"")}>
    <iframe ref={iframe} loading="lazy" srcDoc={negativeDoc} title="Negatyw 3D – Noc premiery" allowFullScreen />
    {big&&<button type="button" aria-label="Zamknij duży widok" onClick={()=>expand(false)}>×</button>}
  </div>;
}
const rules={
  negative:[
    "WASD lub lewy joystick służą do chodzenia. Rozglądaj się myszą, strzałkami lub prawym kciukiem. Shift to sprint, a spacja to skok.",
    "Idź po złotych śladach. E, kliknięcie lub przycisk akcji obsługują drzwi i aparat. Wyceluj w dowód i utrzymaj kadr do końca ostrzenia. W trybie trudnym najpierw włącz Negatyw (Q).",
    "We wnętrzach znajdziesz pamiątki i windy. Na dach możesz też skoczyć, fotografując turkusowy romb w Negatywie (Q). Błysk oślepia fotografa, ale alarmuje jego kolegów. Złota rolka przywraca ochronę.",
    "Zdobądź cztery dowody. Wywołaj je przy furgonetce i dostań się do kina, unikając śmigłowca. Klawisz P otwiera akta sprawy."
  ],
  dubler:["Ruszaj się strzałkami, WASD lub palcem. Kiedy stoisz, czas staje. Zaplanuj przejście między aparatami.",
    "Zbierz wszystkie gwiazdy i dojdź do VIP. Uciekaj z czerwonego pola, zanim aparat zrobi zdjęcie.",
    "Spacja lub „Dubler” zostawia kopię, która odciąga pobliskie aparaty za 180 pkt. Gwiazda odnawia moc."],
  classic:["Co 12 sekund tempo rośnie, a blokady są gęstsze. Strzałkami ← → zmieniasz pas, a ↑ lub spacją skaczesz.",
    "Na telefonie przesuń palcem w bok lub w górę. Możesz też użyć przycisków pod grą.",
    "Zbieraj monety i bonusy. Za każde pięć monet z rzędu dostajesz dodatkowe punkty. Po monety nad aparatami wyskakuj."]
};
export function PaparazziGame({copy}:{copy:typeof defaultCopy}){
  const [selected,choose]=useState<keyof typeof rules>("classic");
  const help=useRef<HTMLDialogElement>(null);
  const enabled={classic:copy.moduleGameClassic!=="false",dubler:copy.moduleGameDubler!=="false",negative:copy.moduleGameNegative!=="false"};
  const visible=(["classic","dubler","negative"] as const).filter(key=>enabled[key]);
  if(copy.moduleGame==="false"||!visible.length)return null;
  const mode=enabled[selected]?selected:visible[0];
  const games={negative:"Negatyw 3D",dubler:"Dubler",classic:copy.gameTitle};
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
const negativeDoc="\u003c!doctype html>\u003chtml lang=\"pl\">\u003chead>\u003cmeta charset=\"UTF-8\">\u003cmeta name=\"viewport\" content=\"width=device-width, initial-scale=1,viewport-fit=cover\">\n\u003ctitle>Negatyw • Gala Hollywood\u003c/title>\n\u003cstyle>\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\nhtml,body,#city{width:100%;height:100%;overflow:hidden;margin:0;background:#0b0b17;color:#fff4db;font:15px/1.45 Arial,Helvetica,sans-serif}\n#city{position:relative;isolation:isolate;outline:none;user-select:none;-webkit-user-select:none}\n[hidden]{display:none!important}\ncanvas,.layer{display:block;position:absolute;inset:0;width:100%;height:100%}\ncanvas{pointer-events:none}\n#visor{pointer-events:auto;touch-action:none;cursor:crosshair}\n.layer{background:linear-gradient(90deg,#090917ef,#0c0b1aa8 45%,#09071642 80%),linear-gradient(0deg,#090817a3,transparent 58%);display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(20px,6vw,86px);overflow:auto}\n.layer>div{max-width:100%;margin:auto 0}\n#bar{position:absolute;right:15px;top:15px;display:flex;gap:7px;align-items:center}\nbutton{color:#fff3dd;border:1px solid #ffdeb24f;background:#101222dc;min-height:43px;padding:12px 18px;font:700 13px/1 Arial;letter-spacing:.015em;cursor:pointer;border-radius:6px;touch-action:manipulation;white-space:nowrap;transition:background .16s}\nbutton:hover{background:#433543}\nbutton:active{transform:translateY(1px)}\nbutton:focus-visible{outline:2px solid #8ffff6;outline-offset:3px}\n.hot{background:#ffcf77;color:#1c1219;border:1px solid #ffde9a;min-height:48px;box-shadow:0 6px 26px #e58b3e22;font-size:15px;padding-inline:26px}\n.hot:hover{background:#ffe5a7}\n.icon{padding:0;width:40px;height:40px;min-height:40px;font-size:19px;display:grid;place-items:center}\nbutton[aria-pressed=true]{color:#79ffef;border-color:#76ffeb99;background:#183339d9}\nsmall,.eyebrow{display:block;color:#ffcc78;font:bold 10px/1.4 Arial;letter-spacing:.22em;text-transform:uppercase}\n.eyebrow{display:flex;align-items:center;gap:10px}\n.eyebrow:before{content:\"\";width:23px;height:2px;background:#ffb968}\nh1,h2,p{margin:0}\nh1{font:1000 clamp(58px,10.7vw,162px)/.93 Impact,\"Arial Black\",Arial,sans-serif;letter-spacing:-.067em;transform:scaleX(.88);transform-origin:left;margin:16px 0 0 -3px;text-shadow:0 6px 18px #12071877}\nh1 span{color:#ff735b}\n.titleline{display:flex;align-items:center;gap:13px;font:700 12px/1.35 Arial;letter-spacing:.37em;color:#ffcb81;margin:13px 0 22px}\n.titleline i{height:1px;width:62px;background:#ffd0848c}\n.layer p{font-size:clamp(14px,1.65vw,19px);color:#f2e8dd;line-height:1.55;max-width:455px;text-wrap:pretty;text-shadow:0 2px 6px #03030a}\n.actions{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-top:24px}\n#best{margin-top:20px;letter-spacing:.12em;color:#e2bcc1}\nh2{font:900 clamp(29px,4.7vw,67px)/1.07 Arial;letter-spacing:-.055em;margin:9px 0 18px}\n#story{background:radial-gradient(ellipse at 90% 50%,#18274985,#080717fa 78%);padding:4.5% 6%}\n#story p{font-size:16px;max-width:550px}\n#story .help{margin-top:12px}\n#story b{font-weight:bold;color:#ffcf7e}\n#shots{display:flex;gap:8px;align-items:stretch;max-width:min(750px,84vw);margin-top:14px}\n#shots figure{margin:0;flex:1;background:#e4d7bc;padding:4px 4px 8px;box-shadow:0 7px 14px #0006;transform:rotate(-1.5deg)}\n#shots figure:nth-child(even){transform:rotate(1.7deg)}\n#shots img{display:block;width:100%;min-width:0;max-height:17vh;object-fit:cover;aspect-ratio:1.65}\n#shots figcaption{color:#2c1f23;font:bold 10px Arial;text-align:center;padding:6px 0 0}\n#info{position:absolute;max-width:min(510px,72vw);left:50%;transform:translateX(-50%);bottom:13%;font-size:14px;text-align:center;line-height:1.4;pointer-events:none;background:#0b0b1be8;border:1px solid #ffbd6130;border-left:3px solid #ffbd61;border-radius:6px;padding:10px 16px;width:max-content}\n#strip{display:flex;gap:12px;align-items:center;background:#090919cd;position:absolute;bottom:11px;left:15px;padding:8px 11px;font-size:11px;color:#dfdcde;border-radius:5px;pointer-events:none}\n#strip b{color:#ffd593;font-size:11px}\n#meter{font:700 10px monospace;text-shadow:0 2px 3px #000;color:#64fce5}\n#touch{position:absolute;inset:0;pointer-events:none}\n#touch button,#pad{pointer-events:auto;touch-action:none;-webkit-touch-callout:none}\n#pad{bottom:22px;left:19px;width:108px;aspect-ratio:1;position:absolute;display:grid;place-items:center;border:1px solid #fff5d07d;border-radius:50%;background:#13112769}\n#pad i{width:44px;height:44px;border-radius:50%;background:#fffae5a6;box-shadow:0 2px 11px #0004}\n#touch button{position:absolute;min-height:46px;padding:11px 12px;font-size:12px}\n#fire{right:18px;bottom:21px;border-radius:50%;width:73px;height:73px;border:3px double #fff6cf;font-size:14px!important;background:#fbc773;color:#191526}\n#focus{right:15px;bottom:104px}\n#vault{right:100px;bottom:25px}\n#run{left:36px;bottom:142px}\n#hint{position:absolute;right:16px;bottom:15px;letter-spacing:.14em;color:#fff7e88f;font:700 10px Arial;pointer-events:none}\n#fps{min-width:46px;text-align:right}\n@media(max-width:780px){#strip,#hint{display:none}.layer{padding:6%}.icon{width:36px;height:36px;min-height:36px}.actions{gap:7px}.actions button{padding:12px 14px}#bar{gap:4px;right:9px;top:9px}#info{bottom:20%;font-size:12px;max-width:min(56vw,350px)}}\n@media(max-width:530px){\n .layer{background:linear-gradient(10deg,#090918fa,#09081780 64%,#09081722);justify-content:flex-end;padding:6% 6% 10%}\n #intro>div{margin-top:auto;margin-bottom:0}\n h1{font-size:15.5vw}.titleline{font-size:10px;letter-spacing:.28em;margin-bottom:16px}\n #story p{font-size:14px}#bar{top:9px}#bar button{width:32px;height:34px;min-height:34px;font-size:15px}\n #info{bottom:34%;max-width:86vw;padding:6px 8px}#best{font-size:9px}\n #meter{display:none}#shots figcaption{font-size:9px}#shots{gap:4px}\n #pad{width:88px;bottom:19px;left:14px}#run{bottom:116px;left:24px}\n}\n@media(max-width:380px){#bar{flex-wrap:wrap;justify-content:flex-end;max-width:74px}.actions button{font-size:12px;padding:10px 11px}#touch #vault{right:92px}#touch #fire{right:10px}}\n@media(max-height:440px){\n .layer,#story{padding:19px 6%}h1{font-size:16vh;margin:8px 0}#best{margin-top:12px}\n h2{font-size:28px;margin:6px 0}\n #story p,.layer p{font-size:13px;max-width:68vw}.titleline{margin:5px 0 11px}\n .actions{margin-top:12px}#story .help{margin-top:6px}#info{bottom:10%;max-width:48vw}#hint{display:none}\n}\n@media(max-width:530px) and (min-height:441px){#info{bottom:auto;top:111px;max-width:90vw;padding:6px 9px}}\n\u003c/style>\u003c/head>\n\u003cbody>\u003cmain id=\"city\" tabindex=\"0\">\n\u003ccanvas id=\"world\">\u003c/canvas>\u003ccanvas id=\"visor\" aria-label=\"Miasto 3D. Poruszaj się klawiszami WASD lub joystickiem.\">\u003c/canvas>\n\u003cdiv id=\"touch\" hidden>\u003cdiv id=\"pad\" aria-label=\"Joystick\">\u003ci>\u003c/i>\u003c/div>\u003cbutton id=\"run\">Bieg\u003c/button>\u003cbutton id=\"vault\">Skok\u003c/button>\u003cbutton id=\"focus\">Negatyw\u003c/button>\u003cbutton id=\"fire\">Foto\u003c/button>\u003c/div>\n\u003cdiv id=\"strip\" hidden>\u003cspan>\u003cb>WASD\u003c/b> ruch\u003c/span>\u003cspan>\u003cb>Q\u003c/b> negatyw\u003c/span>\u003cspan>\u003cb>E\u003c/b> akcja\u003c/span>\u003cspan>\u003cb>Shift\u003c/b> bieg\u003c/span>\u003cspan>\u003cb>Spacja\u003c/b> skok\u003c/span>\u003c/div>\n\u003cdiv id=\"info\" role=\"status\" hidden>\u003c/div>\n\u003cdiv id=\"intro\" class=\"layer\">\u003cdiv>\n\u003cdiv class=\"eyebrow\">Gala Hollywood &nbsp; / &nbsp; Gra 03\u003c/div>\n\u003ch1>NEGATYW\u003cspan>.\u003c/span>\u003c/h1>\n\u003cdiv class=\"titleline\">NOC PREMIERY \u003ci>\u003c/i> 3D\u003c/div>\n\u003cp>Skradziono diament. Na nagraniu widać Twoją twarz. Ktoś wyreżyserował każdy ruch. Twój aparat widzi to, co wydarzyło się naprawdę.\u003c/p>\n\u003cdiv class=\"actions\">\u003cbutton id=\"start\" class=\"hot\">Wejdź do miasta\u003c/button>\u003cbutton id=\"hard\" aria-pressed=\"false\">Tryb trudny\u003c/button>\u003cbutton id=\"manual\">Jak grać?\u003c/button>\u003c/div>\n\u003csmall id=\"best\">\u003c/small>\u003c/div>\u003c/div>\n\u003cdiv id=\"story\" class=\"layer\" hidden>\u003cdiv>\u003csmall id=\"chapter\">\u003c/small>\u003ch2 id=\"heading\">\u003c/h2>\u003cp id=\"recap\">\u003c/p>\u003cdiv id=\"shots\">\u003c/div>\n\u003cdiv id=\"guide\">\u003cp class=\"help\">\u003cb>Ruch\u003c/b> &nbsp; WASD, spacja i Shift. Rozglądaj się myszą, przeciągnięciem albo strzałkami. L przełącza blokadę kursora. Na telefonie lewy kciuk prowadzi, prawy obraca kamerę.\u003c/p>\n\u003cp class=\"help\">\u003cb>Dowody\u003c/b> &nbsp; Idź po złotych śladach. Wyceluj w romb, wciśnij E lub Foto i utrzymaj kadr. W trybie trudnym najpierw włącz Negatyw (Q) i poczekaj na pełny okrąg.\u003c/p>\n\u003cp class=\"help\">\u003cb>Wnętrza\u003c/b> &nbsp; Podejdź do świecących drzwi. E lub Wejdź otwiera budynek. Znajdź pamiątkę, żeby odzyskać ochronę. Winda prowadzi na dach. Skrótem jest zdjęcie turkusowego rombu w Negatywie.\u003c/p>\n\u003cp class=\"help\">\u003cb>Paparazzi\u003c/b> &nbsp; Schowaj się za rogiem lub sfotografuj prześladowcę, żeby go oślepić. Błysk zwabia innych. Złote rolki odnawiają ochronę. W finale biegnij do kina i omijaj światło śmigłowca.\u003c/p>\u003c/div>\n\u003cdiv class=\"actions\">\u003cbutton id=\"next\" class=\"hot\">Wznów\u003c/button>\u003cbutton id=\"album\">Zapisz zdjęcia\u003c/button>\u003cbutton id=\"back\">Menu\u003c/button>\u003c/div>\u003c/div>\u003c/div>\n\u003cdiv id=\"bar\">\u003cspan id=\"meter\">\u003c/span>\u003cbutton class=\"icon\" id=\"sound\" aria-label=\"Dźwięk\" title=\"Dźwięk\" aria-pressed=\"false\">♫\u003c/button>\u003cbutton id=\"full\" class=\"icon\" title=\"Pełny ekran (F)\" aria-label=\"Pełny ekran\">⛶\u003c/button>\u003cbutton id=\"pause\" class=\"icon\" title=\"Pauza i akta (P)\" aria-label=\"Pauza i akta\" hidden>Ⅱ\u003c/button>\u003c/div>\n\u003cdiv id=\"hint\">AURORA &nbsp; / &nbsp; 35 MM &nbsp; • &nbsp; 23:59\u003c/div>\n\u003c/main>\u003cscript>\n(()=>{\n\"use strict\";\nconst {min,max,abs,cos,sin}=Math,clamp=(n,a,b)=>max(a,min(b,n)),tau=Math.PI*2;\n\n/* NEGATYW · noc premiery */\n\n\n\n\n\n\nconst piN=Math.PI;\nconst npos=(x,z,y=0)=>({x,z,y});\nconst ndist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);\nconst wrapN=(a)=>Math.atan2(sin(a),cos(a));\nconst nAngle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);\nconst nRecord=\"gh-negative-best-1\";\nconst nClues=[\n  {x:0,z:-10,y:0,name:\"Limuzyna\",desc:\"Ktoś w Twoim płaszczu zabiera diament. Na rękawie ma znak klubu Éden.\"},\n  {x:0,z:2.35,y:0,name:\"Klub Éden\",desc:\"Ochroniarz przekazuje kopertę aktorce w masce. Na pieczęci widać neon hotelu.\"},\n  {x:14,z:4,y:6,name:\"Dach hotelu\",desc:\"Maska leży obok diamentu. Ktoś reżyseruje tę kradzież z dachu radia.\"},\n  {x:-14,z:23,y:7,name:\"Radio Lux\",desc:\"Masz zdjęcie producenta z łupem. Wywołaj film w furgonetce na południowym wschodzie.\"}\n];\nconst nFilm=[npos(27.5,-21),npos(-15,-17,5),npos(-32,27),npos(14,23,5),npos(27,8)];\nconst nExit=npos(0,23.5),nLab=npos(26,-23);\nconst nGoal=w=>nClues[w.clue]||(w.developed?nExit:nLab);\nfunction heli(w){\n const a=w.clock*.39;\n return npos(w.p.x+13*sin(a),w.p.z+13*cos(a),15+sin(a*.5)*2);\n}\nconst nRoofs=[npos(-14,-17,5),npos(14,-17,7),npos(-14,4,8),npos(14,4,6),npos(-14,23,7),npos(14,23,5)];\nconst nPads=nRoofs.map(p=>npos(p.x-Math.sign(p.x)*4,p.z-3.8,p.y));\n\nconst places=[\"Kino Orbit\",\"Apartament Riviera\",\"Klub Éden\",\"Hotel Aurora\",\"Radio Lux\",\"Studio Mirage\"];\nconst gallery=[\"Złoty bilet\",\"Naszyjnik aktorki\",\"Płyta Éden\",\"Klucz do apartamentu\",\"Taśma wywiadu\",\"Pierwszy klaps\"];\nconst entrance=nRoofs.map((p,i)=>({...npos(Math.sign(p.x)*7.47,p.z),kind:\"door\",i}));\nconst lift={...npos(4.5,5.75),kind:\"lift\"},outside={...npos(0,-5.75),kind:\"exit\"};\nconst trophy={...npos(-4.38,4.35),kind:\"relic\"};\nconst furniture=[\n {x:-4.7,z:-.65,w:2.55,d:4.7,y:1.55},{x:4.8,z:-.65,w:2.5,d:4.7,y:1.55},\n {x:-4.38,z:4.35,w:1,d:1,y:.97},{x:0,z:5.7,w:5.2,d:1.4,y:1.1}\n];\nfunction traceReady(w){\n return w.clue\u003c4&&(w.room===2?w.clue===1:w.room\u003c0&&w.clue!==1);\n}\nfunction wayPoint(w){\n const id=w.clue===2?3:w.clue===3?4:-1;\n if(w.room>=0){\n   if(traceReady(w))return nClues[1];\n   return id===w.room?lift:outside;\n }\n if(w.clue===1)return entrance[2];\n if(id>=0&&w.p.y\u003c2)return entrance[id];\n return nGoal(w);\n}\nfunction interactions(w){\n if(w.room>=0)return w.developed?[outside]:[lift,outside];\n return w.p.y\u003c1.6&&!w.developed?entrance:[];\n}\nfunction nearDoor(w){\n return interactions(w).find(p=>ndist(w.p,p)\u003c(p.kind===\"door\"?2.05:1.85));\n}\nfunction transfer(w,a){\n const enter=a.kind===\"door\",roof=a.kind===\"lift\",id=enter?a.i:w.room;\n w.room=enter?id:-1;\n w.p=enter?npos(0,-3.15):roof?{...nPads[id]}:npos(Math.sign(nRoofs[id].x)*5.97,nRoofs[id].z);\n // Na wyjściu omijamy donice i słupy.\n if(!enter&&!roof)w.p.x=Math.sign(nRoofs[id].x)*2.45;\n w.yaw=enter?0:roof?nAngle(w.p,nRoofs[id]):nAngle(w.p,wayPoint(w));\n w.pitch=-.065;w.safe=2;w.warp=.32;w.cool=.28;w.negative=false;w.zoom=0;\n w.lock=w.noise=w.vy=w.exposure=w.pending=0;w.ground=true;w.target=null;w.path=[];w.navTime=0;\n w.beep=\"jump\";w.speed=0;\n for(const g of w.guards){g.focus=0;g.alert=0;g.repath=0;}\n nSay(w,enter?(traceReady(w)?\"Uchwyć przekazanie koperty na środku sali.\":places[id]+\" · \"+(w.relics.includes(id)?\"Tu jesteś bezpieczny.\":\"Znajdź złotą pamiątkę po lewej.\")):roof?\"Jesteś na dachu. Możesz bezpiecznie zeskoczyć.\":\"Wracasz na ulicę.\",2.2);\n}\nfunction guidePath(w){\n const p=wayPoint(w);\n if(w.room>=0||w.p.y>2||w.hard){w.path=[];return;}\n if(w.t\u003cw.navTime&&p===w.navGoal)return;\n w.navGoal=p;w.navTime=w.t+.42;\n const pos={...w.p,y:.3},end={...p,y:.3};\n const pts=nLine(pos,end)?[]:pathTo(pos,p).reverse();\n while(pts.length>1&&nLine(pos,{...pts[1],y:.3}))pts.shift();\n w.path=pts.concat(p);\n}\nfunction nAction(w){\n const d=nearDoor(w);\n if(d&&w.warp\u003c=0)return d.kind===\"exit\"?\"Wyjdź\":d.kind===\"lift\"?\"Winda\":\"Wejdź\";\n return w.target?.kind===\"press\"?\"Błysk\":w.target?.kind===\"roof\"?\"Dach\":\"Foto\";\n}\nfunction nTask(w){\n const d=nearDoor(w);\n if(d&&w.warp\u003c=0)return d.kind===\"exit\"?\"Wróć na ulicę\":d.kind===\"lift\"?\"Jedź na dach\":\"Wejdź • \"+places[d.i];\n if(w.room>=0&&!traceReady(w))return wayPoint(w)===lift?\"Winda po prawej\":\"Wyjdź przez drzwi\";\n if(w.developed)return \"Biegnij do kina\";\n if(w.clue===4)return \"Stań przy furgonetce\";\n if(w.clue===1&&w.room\u003c0)return \"Wejdź do klubu Éden\";\n if(wayPoint(w).kind===\"door\")return w.clue===2?\"Hotel • winda na dach\":\"Radio • winda na dach\";\n return \"Zdjęcie • \"+nClues[w.clue].name;\n}\nfunction saveProgress(w){\n if(w.hard)return;\n w.checkpoint={p:{...w.p},room:w.room,yaw:w.yaw,pitch:w.pitch,clue:w.clue,developed:w.developed,points:w.points,film:[...w.film],relics:[...w.relics],t:w.t};\n}\nfunction fromCheckpoint(old){\n const cp=old.checkpoint,next=nGame();\n Object.assign(next,cp,{p:{...cp.p},film:[...cp.film],relics:[...cp.relics],checkpoint:cp,phase:\"play\",safe:4,t:old.t,spot:npos(cp.p.x-10,cp.p.z)});\n nSay(next,\"Wracasz do ostatniego dowodu. Masz 4 sekundy ochrony.\",3);\n return next;\n}\n\nfunction nMap(){\n  const blocks=[];\n  function wall(x,z,w,d,y,kind){blocks.push({...npos(x,z,y),w,d,kind});}\n  nRoofs.forEach((p,i)=>wall(p.x,p.z,12,i>3?12:14,p.y,i));\n  wall(0,32,15.8,10,16,6);wall(29.4,-23,2.52,5.5,2.82,9);\n  for(const [x,z,r] of [[-3,-10,0],[22,-14,0],[-28,-16,1],[28,22,1],[4,9,0],[-23,20,0],[-3,-33,1]]){\n    wall(x,z,r?5:2.1,r?2.1:5,1.52,7);\n  }\n  for(const [x,z] of [[5,-17],[-5,1],[6,17],[-5,19],[15,14],[-15,-6],[29,-2],[-30,12],[23,31],[-24,-26]]){\n    wall(x,z,3.8,1.6,2.1,8);\n  }\n  return blocks;\n}\nconst nWalls=nMap();\n// Dwumetrowa siatka wyznacza objazdy tylko przy utracie bezpośredniej drogi.\nconst cells=Array.from({length:35*35},(_,i)=>npos((i%35)*2-34,Math.floor(i/35)*2-34));\nconst passable=cells.map(p=>!nWalls.some(o=>nInside(p,o,.56)));\nconst links=cells.map((p,i)=>passable[i]?[i-1,i+1,i+35,i-35].filter(j=>passable[j]&&ndist(p,cells[j])\u003c2.1&&nLine({...p,y:.25},{...cells[j],y:.25})):[]);\nfunction pathTo(g,dest){\n let start=-1,dist=10000;\n for(let i=0;i\u003ccells.length;i++){\n   if(!passable[i])continue;\n   const d=ndist(g,cells[i]);\n   if(d\u003cdist&&nLine({...g,y:.28},{...cells[i],y:.28})){start=i;dist=d;}\n }\n if(start\u003c0)return [];\n const from=new Int16Array(cells.length);from.fill(-1);from[start]=start;\n const q=[start];let best=start;dist=ndist(cells[start],dest);\n for(let i=0;i\u003cq.length;i++){\n   const k=q[i],d=ndist(cells[k],dest);\n   if(d\u003cdist){dist=d;best=k;if(d\u003c1.6)break;}\n   for(const j of links[k])if(from[j]===-1){from[j]=k;q.push(j);}\n }\n const way=[];\n while(best!==start){way.push(cells[best]);best=from[best];}\n way.push(cells[start]);return way;\n}\nfunction nGuard(points){\n  return {...npos(points[0][0],points[0][1]),route:points,i:1,angle:Math.atan2(points[1][0]-points[0][0],points[1][1]-points[0][1]),\n    focus:0,blind:0,alert:0,tx:0,tz:0,stride:0,path:[],repath:0,stall:0};\n}\nfunction nGame(hard=false){\n  return {\n    phase:\"menu\",p:npos(0,-25),yaw:0,pitch:-.025,speed:0,bob:0,vy:0,ground:true,\n    room:-1,relics:[],path:[],pending:0,navTime:0,navGoal:null,checkpoint:null,\n    t:0,clock:0,hard,clue:0,health:hard?2:3,stamina:1,tired:false,film:[],shots:0,points:0,\n    negative:false,zoom:0,cool:0,flash:0,hit:0,safe:0,warp:0,notice:\"\",until:0,hint:0,\n    target:null,lock:0,exposure:0,noise:0,step:0,trigger:false,jump:false,\n    developed:false,develop:0,spot:npos(-10,18),burn:0,air:0,capture:-1,beep:\"\",seen:0,walked:0,duals:0,\n    guards:[\n      nGuard([[-22,-7],[-7,-7],[-7,13],[-22,13]]),\n      nGuard([[6,12],[6,-8],[25,-8],[25,13]]),\n      nGuard([[-29,19],[-29,-4],[-22,-4],[-22,13]]),\n      nGuard([[26,-6],[32,-6],[32,30],[22,30],[22,15],[26,15]]),\n      nGuard([[3,23],[-6,23],[-6,13],[5,13],[5,22]]),\n      nGuard([[-22,29],[-33,29],[-33,-28],[0,-28],[0,-7],[-22,-7]]),\n      nGuard([[3,-29],[29,-29],[29,-9],[2,-9]])\n    ]\n  };\n}\n\nconst nPatrol=(w)=>min(w.guards.length,4+w.clue+(w.hard?2:0));\nfunction nSay(w,s,seconds=2.4){w.notice=s;w.until=w.t+seconds;}\nfunction nInside(p,b,r=0){return abs(p.x-b.x)\u003cb.w/2+r&&abs(p.z-b.z)\u003cb.d/2+r;}\nfunction nLine(a,b){\n  const x=b.x-a.x,z=b.z-a.z;\n  for(const o of nWalls){\n    const dx=x||.00001,dz=z||.00001;\n    const u=(o.x-o.w*.5-a.x)/dx,v=(o.x+o.w*.5-a.x)/dx;\n    const h=(o.z-o.d*.5-a.z)/dz,k=(o.z+o.d*.5-a.z)/dz;\n    const start=max(.002,min(u,v),min(h,k)),end=min(.998,max(u,v),max(h,k));\n    if(start\u003cend && a.y+(b.y-a.y)*(b.y>a.y?start:end)\u003co.y+.015)return false;\n  }\n  return true;\n}\nfunction nWalk(p,x,z,inside=false){\n  if(inside){\n    const oldX=p.x,oldZ=p.z;\n    p.x=clamp(p.x+x,-6.5,6.5);\n    if(furniture.some(b=>nInside(p,b,.35)))p.x=oldX;\n    p.z=clamp(p.z+z,-6.35,6.35);\n    if(furniture.some(b=>nInside(p,b,.35)))p.z=oldZ;\n    return;\n  }\n  const r=.39;\n  const prevX=p.x,prevZ=p.z;\n  p.x=clamp(p.x+x,-35,35);\n  for(const b of nWalls)if(b.y>p.y+.04&&nInside(p,b,r)){p.x=prevX;break;}\n  p.z=clamp(p.z+z,-34,34);\n  for(const b of nWalls)if(b.y>p.y+.04&&nInside(p,b,r)){p.z=prevZ;break;}\n}\nfunction nFloor(p){\n  let y=0;\n  for(const b of nWalls)if(b.y\u003c=p.y+.04&&nInside(p,b,.39))y=max(y,b.y);\n  return y;\n}\nconst nEye=(w)=>npos(w.p.x,w.p.z,w.p.y+1.64);\nfunction nCandidates(w){\n  const a=[];\n  if(traceReady(w)){\n    const c=nClues[w.clue];a.push({...c,y:c.y+1.3,kind:\"trace\",i:w.clue});\n  }else if(w.room\u003c0&&w.clue===4)a.push({...nGoal(w),y:1.55,kind:\"cinema\",i:0});\n  for(const p of interactions(w))a.push({...p,y:1.75,i:p.i??0});\n  if(w.room>=0){\n    if(!w.relics.includes(w.room))a.push({...trophy,y:1.38,i:w.room});\n    return a;\n  }\n  if(!w.developed)nPads.forEach((p,i)=>{if(ndist(w.p,p)>2)a.push({...p,y:p.y+2.25,kind:\"roof\",i});});\n  nFilm.forEach((p,i)=>{if(!w.film.includes(i))a.push({...p,y:p.y+.92,kind:\"film\",i});});\n  for(let i=0;i\u003cnPatrol(w);i++){\n    const g=w.guards[i];if(!g.blind)a.push({...npos(g.x,g.z,1.5),kind:\"press\",i});\n  }\n  return a;\n}\nfunction nTarget(w){\n  const eye=nEye(w);\n  let picked=null,best=Infinity;\n  for(const a of nCandidates(w)){\n    if(![\"trace\",\"roof\",\"press\"].includes(a.kind))continue;\n    const d=ndist(eye,a),roof=a.kind===\"roof\",trace=a.kind===\"trace\";\n    if((!w.negative&&((trace&&w.hard)||roof))||d>(roof?32:trace?13:15))continue;\n    if(roof&&w.p.y>nPads[a.i].y-.5&&ndist(w.p,nRoofs[a.i])\u003c8)continue;\n    if(trace&&abs(w.p.y-nClues[w.clue].y)>2.1)continue;\n    const error=Math.hypot(wrapN(nAngle(eye,a)-w.yaw)*cos(w.pitch),Math.atan2(a.y-eye.y,d)-w.pitch);\n    const tolerance=(roof?.13:trace?(w.hard?.15:.24):.19)+min(.27,.53/max(.1,d));\n    if(error>tolerance||(!roof&&w.room\u003c0&&!nLine(eye,a)))continue;\n    const cost=error/tolerance+(trace?-.8:roof?.14:0);\n    if(cost\u003cbest){best=cost;picked=a;}\n  }\n  return picked;\n}\nfunction nShutter(w){\n  if(w.warp>0)return;\n  const door=nearDoor(w);\n  if(door){transfer(w,door);return;}\n  if(w.cool>0)return;\n  const a=w.target;\n  if(!w.hard&&a?.kind===\"trace\"&&(!w.negative||w.lock\u003c.99)){\n    w.negative=true;w.pending=.88;w.until=0;return;\n  }\n  if(a?.kind===\"trace\"&&w.lock\u003c.99){nSay(w,\"Utrzymaj celownik na śladzie, aż domknie się okrąg.\",1.5);return;}\n  if(a?.kind===\"roof\"){\n    const p=nPads[a.i];w.p={...p};w.yaw=nAngle(w.p,nRoofs[a.i]);w.pitch=-.11;w.vy=0;w.ground=true;\n    w.warp=.52;w.safe=max(w.safe,1.1);w.cool=.62;w.beep=\"jump\";w.target=null;w.lock=0;\n    nSay(w,\"Przeskok na dach. Możesz bezpiecznie zeskoczyć.\",2);return;\n  }\n  w.flash=.19;w.cool=.8;w.shots++;w.beep=\"snap\";\n  if(a?.kind===\"trace\"){\n    w.capture=w.clue;w.points+=850+(ndist(w.p,a)\u003c6?250:0);w.clue++;w.beep=\"proof\";\n    w.negative=false;w.safe=max(1.7,w.safe);w.target=null;w.lock=0;\n    w.pending=0;saveProgress(w);nSay(w,nClues[w.clue-1].desc,4);\n  }else if(a?.kind===\"press\"){\n    const g=w.guards[a.i];g.blind=w.hard?3.5:5;g.focus=0;g.alert=0;w.duals++;w.cool=1.5;\n    nSay(w,\"Oślepiony. Masz kilka sekund.\",1.7);\n  }else nSay(w,w.negative?\"Pusty kadr. Wyceluj w znak.\":\"Włącz Negatyw, żeby zobaczyć ślady i portale.\",1.8);\n  if(w.room>=0)return;\n  for(let i=0;i\u003cnPatrol(w);i++){\n    const g=w.guards[i];\n    if(!g.blind&&ndist(g,w.p)\u003c(w.hard?21:15)){g.alert=4;g.tx=w.p.x;g.tz=w.p.z;}\n  }\n}\nfunction nSense(w,dt){\n  w.exposure=0;\n  for(let i=0;i\u003cnPatrol(w);i++){\n    const g=w.guards[i];g.blind=max(0,g.blind-dt);\n    if(g.blind)continue;\n    const d=ndist(g,w.p),angle=nAngle(g,w.p);\n    const eye=npos(g.x,g.z,1.49);\n    const clear=d\u003c17&&nLine(eye,npos(w.p.x,w.p.z,w.p.y+1.16));\n    const see=clear&&w.safe\u003c=0&&d\u003c((w.hard?14:11)+w.clue*.8)&&(abs(wrapN(angle-g.angle))\u003c(g.alert?1.06:.68)||d\u003c2.8);\n    if(see||d\u003c8&&w.noise>0){\n      g.alert=3.8;g.tx=w.p.x;g.tz=w.p.z;\n    }else g.alert=max(0,g.alert-dt);\n    const next=g.route[g.i];\n    let dest=g.alert?npos(g.tx,g.tz):npos(next[0],next[1]);\n    g.repath-=dt;\n    if(g.repath\u003c=0){\n      const blocked=!nLine({...g,y:.33},{...dest,y:.33});\n      g.path=blocked||g.stall>.27?pathTo(g,dest):[];\n      g.repath=g.alert?.56:1.38;\n    }\n    while(g.path.length&&ndist(g,g.path[g.path.length-1])\u003c.63)g.path.pop();\n    if(g.path.length)dest=g.path[g.path.length-1];\n    const dist=ndist(g,dest);\n    const diff=wrapN(nAngle(g,dest)-g.angle);\n    if(dist>.3)g.angle+=clamp(diff,-dt*3.1,dt*3.1);\n    if(dist>(see?4:.55)){\n      const step=dt*(g.alert?3.4:1.62+w.clue*.11);\n      const before={x:g.x,z:g.z};nWalk(g,sin(g.angle)*step,cos(g.angle)*step);\n      g.stall=ndist(before,g)\u003cstep*.18?g.stall+dt:0;\n      g.stride+=step*3.4;\n    }else if(!g.alert)g.i=(g.i+1)%g.route.length;\n    const old=g.focus;\n    g.focus=clamp(g.focus+(see?dt*(w.hard?.86:.61)*(d\u003c5?1.42:1):-dt*.85),0,1);\n    if(old===0&&g.focus>0&&w.t>w.seen){w.beep=\"warn\";w.seen=w.t+1.5;}\n    if(g.focus>=1){\n      w.health--;w.hit=.48;w.safe=2.9;w.beep=\"hit\";w.negative=false;\n      for(const h of w.guards)h.focus=0;\n      nSay(w,\"Masz zdjęcie w prasie! Schowaj się lub oślep fotografa.\",2.2);\n      if(!w.health){w.phase=\"lose\";return;}\n    }\n    w.exposure=max(w.exposure,g.focus);\n  }\n}\n\nfunction nTick(w,input,dt){\n  if(w.phase!==\"play\")return;\n  w.t+=dt;\n  for(const k of [\"cool\",\"safe\",\"warp\",\"hit\",\"flash\",\"noise\"])w[k]=max(0,w[k]-dt);\n  w.zoom+=(Number(w.negative)-w.zoom)*(1-Math.exp(-dt*13));\n  const gameDt=dt*(1-.44*w.zoom);w.clock+=gameDt;\n  w.yaw=wrapN(w.yaw+input.rot*dt*(2.5-w.zoom*.7));\n  w.pitch=clamp(w.pitch+input.tilt*dt*1.6,-1.25,1.2);\n  const magnitude=Math.hypot(input.x,input.z);\n  if(w.stamina\u003c=.02)w.tired=true;\n  if(w.stamina>.28)w.tired=false;\n  const sprint=input.run&&magnitude>.2&&!w.tired&&!w.negative;\n  w.stamina=clamp(w.stamina+dt*(sprint?-.156:.155),0,1);\n  const speed=(sprint?8.6:4.85-w.zoom*2.35)*(w.warp>.26?0:1);\n  const rate=speed*dt/max(1,magnitude),s=sin(w.yaw),c=cos(w.yaw);\n  const px=w.p.x,pz=w.p.z;\n  nWalk(w.p,(c*input.x+s*input.z)*rate,(c*input.z-s*input.x)*rate,w.room>=0);\n  const moved=Math.hypot(px-w.p.x,pz-w.p.z);w.walked+=moved;\n  w.speed+=(moved/max(.001,dt)-w.speed)*min(1,dt*12);\n  if(w.jump&&w.ground){w.vy=6.9;w.ground=false;w.noise=.5;}\n  w.jump=false;\n  const floor=w.room>=0?0:nFloor(w.p);\n  w.vy-=dt*19;w.p.y+=w.vy*dt;\n  if(w.p.y\u003c=floor){\n    if(w.vy\u003c -9){w.noise=.6;w.beep=\"land\";}\n    w.vy=0;w.p.y=floor;w.ground=true;\n  }else w.ground=false;\n  if(w.ground){\n    w.bob+=moved*2.13;\n    if(w.bob>w.step){w.step=w.bob+piN;if(!w.beep&&w.speed>.35)w.beep=\"foot\";}\n    if(sprint&&moved>.01)w.noise=.25;\n  }\n  if(w.room>=0&&!w.relics.includes(w.room)&&ndist(w.p,trophy)\u003c1.86){\n    w.relics.push(w.room);w.points+=w.relics.length===6?1500:500;w.health=min(w.hard?2:3,w.health+1);w.beep='proof';nSay(w,gallery[w.room]+' · '+w.relics.length+'/6 · '+(w.relics.length===6?'Pełna kolekcja! +1500':' +500 pkt'),3);\n  }\n  if(w.room\u003c0)nFilm.forEach((p,i)=>{\n    if(!w.film.includes(i)&&ndist(w.p,p)\u003c1.75&&abs(w.p.y-p.y)\u003c1.6){\n      w.film.push(i);w.health=min(w.hard?2:3,w.health+1);w.points+=420;w.beep=\"proof\";\n      nSay(w,\"Złota rolka · +420 pkt i odzyskana ochrona\");\n    }\n  });\n  const a=nTarget(w);\n  if(w.target?.kind!==a?.kind||w.target?.i!==a?.i)w.lock=0;\n  w.target=a;w.lock=a?.kind===\"trace\"?(w.negative?min(1,w.lock+dt*(w.hard?1.8:2.8)):0):a?1:0;\n  if(!w.negative||a?.kind!==\"trace\")w.pending=0;\n  w.pending=max(0,w.pending-dt);\n  if(w.trigger||(w.pending&&w.lock>=1)){w.trigger=false;nShutter(w);}\n  guidePath(w);\n  if(w.room>=0)return;\n  nSense(w,gameDt*(w.hard?1:w.clue===0?.52:.87));\n  if(w.clue===4&&w.phase===\"play\"){\n    if(!w.developed){\n      if(ndist(w.p,nLab)\u003c2.7&&w.p.y\u003c1){\n        w.develop+=dt;\n        if(w.develop>=2.2){\n          w.developed=true;w.points+=700;w.safe=3.6;w.beep=\"proof\";w.negative=false;\n          w.spot=npos(w.p.x-10,w.p.z+2);saveProgress(w);\n          nSay(w,\"Film gotowy. Biegnij do kina! Z gotowym filmem nie można skakać między dachami.\",5);\n        }\n      }else w.develop=0;\n    }\n    if(w.developed){\n      w.air+=dt;\n      const d=ndist(w.spot,w.p)||.0001,step=min(1,(w.hard?5.7:4.7)*dt/d);\n      w.spot.x+=(w.p.x-w.spot.x)*step;w.spot.z+=(w.p.z-w.spot.z)*step;\n      const lit=d\u003c3.65&&w.safe\u003c=0&&nLine(heli(w),nEye(w));\n      w.burn=clamp(w.burn+dt*(lit?.48:-.54),0,1);\n      if(lit){\n        for(const g of w.guards)if(ndist(g,w.p)\u003c17&&!g.blind){g.tx=w.p.x;g.tz=w.p.z;g.alert=3;}\n      }\n      w.exposure=max(w.exposure,w.burn);\n      if(w.burn>=1){\n        w.burn=0;w.health--;w.hit=.48;w.safe=3;w.beep=\"hit\";nSay(w,\"Śmigłowiec ma zdjęcie. Zejdź ze światła.\");\n        if(!w.health)w.phase=\"lose\";\n      }\n    }\n  }\n  if(w.phase===\"play\"&&w.room\u003c0&&w.developed&&ndist(w.p,nExit)\u003c2.9&&w.p.y\u003c2){\n    w.phase=\"win\";w.beep=\"won\";w.points+=max(0,Math.round(2500-w.t*10))+w.health*450;\n    if(w.hard)w.points=Math.round(w.points*1.55);\n  }\n}\n\n\n// Atlas szyldów, fasad i neonów powstaje raz, przed pierwszą klatką.\nfunction atlas(){\n const sheet=document.createElement(\"canvas\");sheet.width=sheet.height=2048;\n const c=sheet.getContext(\"2d\");let seed=741;\n const rand=()=>((seed=seed*16807%2147483647)/2147483647);\n const rect=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)};\n const dot=(x,y,r,t)=>{c.fillStyle=t;c.beginPath();c.arc(x,y,r,0,tau);c.fill()};\n const word=(s,y,size,color,face=\"Arial\",spread=460)=>{\n   c.font=\"900 \"+size+\"px \"+face;c.textAlign=\"center\";c.fillStyle=color;c.fillText(s,256,y,spread);\n };\n const colors=[\"#ff6587\",\"#5afafa\",\"#efb275\",\"#7de0fc\",\"#ff9c6a\",\"#fc5ba2\",\"#ffe296\",\"#95ffe3\"];\n for(let i=0;i\u003c16;i++){\n   c.save();c.translate((i%4)*512,Math.floor(i/4)*512);c.beginPath();c.rect(0,0,512,512);c.clip();\n   const neon=colors[i%8];rect(0,0,512,512,\"#111425\");\n   if(i\u003c8){\n     rect(6,7,500,498,neon);rect(10,11,492,490,\"#1b1024\");\n     rect(16,18,480,476,neon);rect(18,21,476,470,\"#140e20\");\n     c.shadowColor=neon;c.shadowBlur=27;\n     word([\"★  SUNSET  ★\",\"•  ROOMS  •\",\"C L U B\",\"G R A N D\",\"O N   A I R\",\"STUDIO   07\",\"★   G A L A   ★\",\"◆  L I V E  ◆\"][i],115,46,neon);\n     word([\"ORBIT\",\"RIVIERA\",\"ÉDEN\",\"AURORA\",\"LUX\",\"MIRAGE\",\"ROYALE\",\"JAZZ\"][i],338,203,i===6?\"#fff0c1\":neon,i%2?\"Georgia\":\"Arial Black, Arial\");\n     word([\"C I N E M A\",\"A F T E R   D A R K\",\"J A Z Z   •   1 9 2 7\",\"H O T E L\",\"R A D I O\",\"P I C T U R E S\",\"P R E M I E R E\",\"S O C I E T Y\"][i],450,40,\"#fff3d4\");\n     c.shadowBlur=0;\n     for(let j=25;j\u003c500;j+=18)for(const y of [10,502])dot(j,y,3.8,\"#fff4c2\");\n   }else if(i===8||i===9){\n     for(let y=0;y\u003c16;y++)for(let x=0;x\u003c8;x++){\n       const v=rand();\n       rect(x*64,y*32,64,32,x%2?\"#181b35\":\"#13192d\");\n       rect(x*64+4,y*32+4,55,22,v\u003c.46?\"#24334b\":v\u003c.73?\"#14182c\":i===8?(v>.91?\"#ffe8b1\":\"#bc8358\"):(v>.94?\"#83e3f8\":\"#436c97\"));\n       rect(x*64+31,y*32+4,2,23,\"#121c32a8\");\n       if(rand()>.5)rect(x*64+4,y*32+3,55,8+rand()*12,\"#151529a0\");\n     }\n   }else if(i===10||i===11){\n     const shade=c.createLinearGradient(0,0,0,512);shade.addColorStop(0,\"#17132d\");shade.addColorStop(.63,i===10?\"#f35050\":\"#19b2b7\");shade.addColorStop(1,\"#3e1746\");rect(0,0,512,512,shade);\n     dot(255,209,171,i===10?\"#ffbb6e\":\"#95f6e8\");\n     for(let j=0;j\u003c20;j++)rect(0,220+j*9,512,1+j*.21,\"#50164b70\");\n     c.save();c.translate(253,270);c.scale(i===10?1:-1,1);\n     dot(-18,-31,97,\"#110e23\");dot(17,-23,76,\"#190f25\");\n     c.fillStyle=\"#130c20\";c.beginPath();c.moveTo(-92,-60);\n     for(const p of [[82,-56],[102,-19],[84,-14],[75,28],[35,33],[36,65],[180,124],[232,298],[-223,298],[-182,108],[-62,56]])c.lineTo(...p);\n     c.closePath();c.fill();\n     if(i===10){c.rotate(-.07);rect(-192,-86,365,19,\"#0c0a1a\");rect(-113,-170,187,94,\"#0c0a1a\");rect(-113,-105,187,15,\"#5b2337\");}\n     else {dot(-103,-67,66,\"#100c20\");dot(-73,2,52,\"#100c20\");rect(52,1,7,46,\"#ffdf95\");}\n     c.restore();\n     word(i===10?\"NOIR\":\"ÉCLAT\",446,99,\"#fbdfb7\",\"Georgia\");word(\"M I D N I G H T    •    2 3 : 5 9\",485,20,\"#ffdd9c\");\n   }else if(i===12){\n     for(let k=0;k\u003c4;k++){\n       rect(k*128,0,127,512,\"#714737\");rect(k*128+6,10,115,488,\"#191527\");\n       rect(k*128+13,20,102,277,\"#3d2935\");\n       for(let j=0;j\u003c12;j++)rect(k*128+16+j*8,20,4,270,\"#e3a65b38\");\n       rect(k*128+56,173,8,113,\"#ffdc8a\");rect(k*128+12,322,102,164,\"#553238\");\n     }\n   }else if(i===13){\n     for(let y=0;y\u003c512;y+=32)for(let x=0;x\u003c512;x+=64){\n       const v=22+Math.floor(rand()*16);rect(x,y,62,31,\"rgb(\"+v+\",\"+(v+5)+\",\"+(v+22)+\")\");\n     }\n   }else if(i===14){\n     rect(0,0,512,512,\"#370b1c\");for(let x=0;x\u003c512;x+=32)rect(x,0,15,512,\"#551324\");\n     for(let x=16;x\u003c500;x+=470)rect(x,0,5,512,\"#d79b5a\");\n   }else{\n     for(let y=0;y\u003c512;y+=2)for(let x=0;x\u003c512;x+=2){\n       const v=Math.floor(rand()*256);rect(x,y,2,2,\"rgb(\"+v+\",\"+v+\",\"+v+\")\");\n     }\n   }\n   c.restore();\n }\n return sheet;\n}\nconst plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],neg=a=>[-a[0],-a[1],-a[2]];\nconst minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];\nconst cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];\nconst dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];\nfunction scale3(a,s){return [a[0]*s,a[1]*s,a[2]*s];}\nconst unit=a=>scale3(a,1/(Math.hypot(...a)||1));\nclass Scene{\n constructor(){this.data=new Float32Array(65536);this.n=0;this.glows=[];}\n clear(){this.n=0;this.glows.length=0;}\n vertex(p,c,l,t,u,v){\n   if(this.n+9>this.data.length){let d=new Float32Array(this.data.length*2);d.set(this.data);this.data=d;}\n   const b=this.data;let i=this.n;\n   b[i++]=p[0];b[i++]=p[1];b[i++]=p[2];b[i++]=(c>>16)*l/255;b[i++]=((c>>8)&255)*l/255;b[i++]=(c&255)*l/255;\n   b[i++]=u;b[i++]=v;b[i++]=t;this.n=i;\n }\n quad(a,b,c,d,col,light=1,t=-1){\n   this.vertex(a,col,light,t,0,0);this.vertex(b,col,light,t,1,0);this.vertex(c,col,light,t,1,1);\n   this.vertex(a,col,light,t,0,0);this.vertex(c,col,light,t,1,1);this.vertex(d,col,light,t,0,1);\n }\n box(x,y,z,w,h,d,c,l=1,t=-1){\n   const a=x-w/2,b=x+w/2,e=z-d/2,f=z+d/2,k=y+h/2,j=y-h/2;\n   this.quad([a,k,e],[b,k,e],[b,j,e],[a,j,e],c,l,t);\n   this.quad([b,k,f],[a,k,f],[a,j,f],[b,j,f],c,l*.86,t);\n   this.quad([a,k,f],[a,k,e],[a,j,e],[a,j,f],c,l*.71,t);\n   this.quad([b,k,e],[b,k,f],[b,j,f],[b,j,e],c,l*.94,t);\n   this.quad([a,k,f],[b,k,f],[b,k,e],[a,k,e],c,l*1.14);\n   if(j>.12)this.quad([a,j,e],[b,j,e],[b,j,f],[a,j,f],c,l*.51);\n }\n panel(x,y,z,angle,w,h,t,col=0xffffff,l=1){\n   const dx=cos(angle)*w/2,dz=-sin(angle)*w/2,a=y+h/2,b=y-h/2;\n   this.quad([x-dx,a,z-dz],[x+dx,a,z+dz],[x+dx,b,z+dz],[x-dx,b,z-dz],col,l,t);\n }\n pole(a,b,r,s,col,k=8,light=1){\n   const axis=unit(minus(b,a)),u=unit(cross(axis,abs(axis[1])>.9?[0,0,1]:[0,1,0])),v=cross(axis,u);\n   let p=plus(a,scale3(u,r)),q=plus(b,scale3(u,s));\n   for(let j=1;j\u003c=k;j++){\n     const z=tau*j/k,rad=plus(scale3(u,cos(z)),scale3(v,sin(z)));\n     const m=plus(a,scale3(rad,r)),n=plus(b,scale3(rad,s));\n     this.quad(p,q,n,m,col,light*(.84+.24*cos(z+.6)));\n     this.quad(q,b,b,n,col,light*1.1);p=m;q=n;\n   }\n }\n glow(x,y,z,r,c,k=.55){this.glows.push([x,y,z,r,c,k]);}\n rotate(begin,x,y,z,angle){\n   const s=sin(angle),c=cos(angle),b=this.data;\n   for(let k=begin;k\u003cthis.n;k+=9){const u=b[k],v=b[k+2];b[k]=x+u*c+v*s;b[k+1]+=y;b[k+2]=z+v*c-u*s;}\n }\n}\nconst brass=0xe59552,aqua=0x5deaff,coral=0xff4167,ivory=0xffdc9a,ink=0x101223;\nfunction town(){\n const m=new Scene();let seed=745;const rnd=()=>((seed=seed*48271%2147483647)/2147483647);\n const tile=[0xec658d,0x83ffeb,0xe57946,0x68d5ff,0xff884f,0xfa4771,0xffca74];\n const bx=(...p)=>m.box(...p);\n for(let side=0;side\u003c4;side++)for(let j=0;j\u003c11;j++){\n   const h=7+rnd()*14,r=43.6,d=(j-5)*8.5,x=side%2?d:side?r:-r,z=side%2?side===1?r:-r:d;\n   bx(x,h/2,z,8.48,h,8.48,0xffffff,.85,8+j%2);\n   bx(x,h,z,8.7,.2,8.7,0x434d77);\n   bx(x,1.8,z,8.7,3.6,8.7,0x989098,.7,12);\n   bx(x,3.7,z,8.8,.12,8.8,tile[j%7],.97);\n   if(j%2)m.panel(x-(side%2?0:Math.sign(x)*4.42),6.4,z-(side%2?Math.sign(z)*4.42:0),[piN/2,0,-piN/2,piN][side],5,4.7,10+j%3%2);\n }\n for(let i=0;i\u003c84;i++){\n   const a=i*2.39996,r=60+26*rnd(),x=r*sin(a),z=r*cos(a),h=10+43*rnd();\n   bx(x,h/2,z,6+6*rnd(),h,7,0xffffff,.65+rnd()*.4,i%2+8);\n   bx(x,h+1,z,4,2,6,0x293856);\n   if(i%3===0){bx(x,h+3,z,.12,6,.12,0x54576b);bx(x,h+6,z,.24,.46,.24,coral,3);}\n }\n for(let i=0;i\u003c6;i++){\n   const {x,z,y,w,d}=nWalls[i],s=Math.sign(x),a=-s*piN/2,edge=x-s*6,c=tile[i];\n   bx(x,y*.5,z,w,y,d,0xffffff,1,13);\n   bx(x,y+.015,z,w,.03,d,0x25314b);\n   for(const sign of [-1,1]){\n     const pz=z+sign*(d/2+.03),px=x+sign*6.03;\n     m.panel(x,2,pz,sign===-1?0:piN,5.2,3.6,12);\n     m.panel(px,1.84,z,sign*piN/2,6,3.55,12);\n     for(const k of [-1,1]){\n       m.panel(x+k*4.18,2,pz,sign\u003c0?0:piN,2.4,3.12,10+(i+(k+1)/2)%2);\n       m.panel(px,2,z+k*(d/2-2),sign*piN/2,2.1,3.08,10+(i+(k+1)/2)%2);\n       bx(px,1.77,z+k*3.1,.38,3.5,.36,brass,.58);\n       bx(px,2.01,z+k*3.1,.41,1.06,.39,ivory,1.8);\n       bx(x+k*5.86,y*.5,pz,.33,y,.35,0x704762);\n       bx(x+k*5.86,y*.5,pz+.18*sign,.105,y,.13,c,1.65);\n     }\n     m.panel(px,4.14,z,sign*piN/2,d*.74,1.24,i);\n     if(y>=6) m.panel(x,y-1,pz,sign\u003c0?0:piN,8.4,1.52,i);\n   }\n   bx(x,y-.07,z,12.42,.34,d+.42,0x29233a);\n   for(const yy of [y-.22,y+.07,3.43])bx(x,yy,z,12.5,.075,d+.51,c,1.6);\n   bx(edge-s*.63,3.22,z,1.65,.3,7.15,0x26192a);\n   for(let j=-7;j\u003c=7;j++)bx(edge-s*1.3,3.03,z+j*.45,.09,.09,.12,ivory,2);\n   m.glow(edge-s*.4,4.1,z,6,c,.29);\n   for(const f of [-1,1]){m.glow(edge-s*.3,2,z+f*3.1,2.65,ivory,.39);bx(x+2*s,y+.53,z+f*3.4,2,1.06,1.45,0x374461);}\n   m.panel(x+4*s,y+1.9,z,a,5,2.28,i);\n   for(const f of [-1,1])bx(x+4*s,y+1,z+f*1.75,.15,2,.15,brass);\n }\n // Pałac kinowy z markizą i ukośnymi reflektorami.\n bx(0,7.96,32,15.8,16,10,0x3c2334);\n bx(0,11,31,9.3,14,9,0x493041);\n bx(0,13,31,6.1,13,8,0x2d233a);\n for(const s of [-1,1]){\n   for(let j=0;j\u003c6;j++){\n     const h=19-j*1.1,x=s*(.76+1.17*j);\n     bx(x,h/2,26.34,.83,h,.87,0x63404c);\n     bx(x,h/2,25.88,.115,h,.085,ivory,1.38);\n   }\n   m.panel(s*5.64,8.94,25.77,0,3.16,6.18,10+(s+1)/2);\n   m.glow(s*4.95,5.1,23.24,7,brass,.52);\n }\n m.panel(0,10.6,25.52,0,7.55,4.6,6);\n m.panel(0,2.03,25.68,0,12,4.1,12);\n bx(0,4.84,25.16,15.85,1.52,4.21,0x402537);\n m.panel(0,4.84,23.02,0,14.4,1.35,6);\n for(let j=0;j\u003c3;j++)bx(0,4.08+.81*j,25.18,16,.077,4.5,ivory,2);\n for(let i=-19;i\u003c=19;i++)for(let j=0;j\u003c3;j++)bx(i*.4,4.04,23.28+j*.67,.106,.083,.107,ivory,2.2);\n for(let j=0;j\u003c8;j++)for(const s of [-1,1]){\n   const x=s*2.05,z=11+j*1.8;bx(x,.48,z,.055,.96,.055,brass);bx(x,.98,z,.14,.12,.14,ivory);\n   if(j\u003c7)for(const f of [-1,1])m.pole([x,.72,z+.9],[x,.94,z+.9+f*.9],.04,.04,0xc32543,4);\n }\n m.quad([-2,.027,25.4],[2,.027,25.4],[2,.027,10],[-2,.027,10],0xffffff,1.05,14);\n for(const o of nWalls){\n   const {x,z}=o;\n   if(o.kind===9){\n     bx(x,1.56,z,2.5,2.42,5.5,0xd1a265);bx(x,1.34,z,2.57,.39,5.51,0xb02d42);\n     bx(x,1.95,z+1.86,2.58,.88,1.71,0x243147);\n     m.panel(x-1.29,1.91,z-.79,-piN/2,3.2,1.03,5);\n     for(const side of [-1,1]){\n       m.pole([x-1.32,.56,z+side*1.72],[x+1.32,.56,z+side*1.72],.52,.52,ink,10);\n       bx(x+side*.79,2.97,z,.33,.23,.66,coral,1.85);\n     }\n     m.glow(x,3,z,5,coral,.7);\n   }\n   if(o.kind===7){\n     const start=m.n;\n     bx(0,.52,0,2.04,.69,4.96,0x201e32);bx(0,.86,0,1.98,.2,4.89,0x38435a);\n     bx(0,1.14,-.27,1.75,.56,2.76,0x182535);bx(0,1.48,-.27,1.78,.13,2.74,0x282736);\n     for(const s of [-1,1]){\n       bx(s*.891,1.2,-.37,.05,.6,.13,0x584551);\n       bx(s*1.03,.69,0,.026,.057,4.8,brass);\n       for(const t of [-1,1]){\n         m.pole([s*.88,.415,t*1.58],[s*1.065,.415,t*1.58],.415,.415,ink,12);\n         m.pole([s*1.07,.415,t*1.58],[s*1.076,.415,t*1.58],.253,.253,0x896c63,9);\n         bx(s*.69,.69,t*2.496,.54,.161,.043,t===1?ivory:coral,1.9);\n       }\n     }\n     m.rotate(start,x,0,z,o.w>3?piN/2:0);\n     if(o.w\u003c3)m.glow(x,.7,z-2.58,2.2,coral,.7);\n   }\n   if(o.kind===8){\n     bx(x,.4,z,3.7,.8,1.5,0x2f3144);\n     bx(x,.72,z,3.85,.042,1.59,ivory);\n     for(let q=-1;q\u003c=1;q++)m.pole([x+q*1.14,.75,z],[x+q*1.14,2.02,z],.8,.54,0x165052,7);\n   }\n }\n for(const s of [-1,1]){\n   for(let j=0;j\u003c6;j++){\n     const x=s*6.35,z=-30+j*11.7;\n     bx(x,2.47,z,.12,4.94,.12,0x795453);\n     bx(x,.48,z,.3,.96,.3,0x654646);\n     bx(x,4.64,z,.53,1.03,.53,ivory,1.85);\n     bx(x,5.22,z,.83,.14,.83,0x644949);bx(x,4.12,z,.68,.11,.68,0x9e6750);m.glow(x,4.55,z,4.7,0xffb358,.67);\n   }\n   for(let j=0;j\u003c8;j++){\n     const x=s*(j%2?32:21.5),z=-31+j*8.9,h=6+rnd()*5;\n     m.pole([x,0,z],[x+.85,h,z],.25,.13,0x654451,7);\n     for(let l=0;l\u003c11;l++){\n       const a=l*2.4,r=2+rnd()*1.7,t=[cos(a),0,sin(a)],normal=[-sin(a),0,cos(a)];\n       const pos=v=>plus([x+.85,h+sin(v*2.98)*1.5-v*rnd(),z],scale3(t,r*v));\n       let base=[x+.85,h,z],left=base,right=base;\n       for(let k=1;k\u003c=5;k++){\n         const p=pos(k/5),e=scale3(normal,.49*sin(k*.62));\n         m.quad(left,right,plus(p,e),minus(p,e),l%2?0x18505c:0x123541);\n         left=minus(p,e);right=plus(p,e);\n       }\n     }\n   }\n }\n return m;\n}\n\n// Postaci są składane z brył, a kończyny poruszają się w rytm kroku.\nfunction actor(m,g,echo=false){\n const start=m.n,coat=echo?0x108797:g.alert?0x95273c:0x62445a,edge=echo?aqua:coral;\n const skin=echo?0x82fbff:0xcc805b;\n const bx=(...p)=>m.box(...p);\n const step=sin(g.stride||0),lift=.026*abs(step),y=1.19+lift;\n for(const s of [-1,1]){\n   const k=[s*.135,.442+max(0,s*step)*.13,s*step*.18+.07],ankle=[s*.154,.11+max(0,s*step)*.15,s*step*.32];\n   m.pole([s*.127,.94,0],k,.126,.094,ink,5);\n   m.pole(k,ankle,.1,.07,0x211c2c,5);bx(ankle[0],ankle[1]-.02,ankle[2]+.046,.18,.151,.33,0x0c0d19);\n   const elbow=[s*.338,y-.14,.13+s*step*.07];\n   m.pole([s*.222,y+.15,0],elbow,.103,.08,coat,6);\n   m.pole(elbow,[s*.132,y+.26,.33],.091,.066,coat,6);\n   bx(s*.155,y+.26,.306,.115,.137,.16,skin);\n }\n m.pole([0,y-.51,0],[0,y+.224,0],.326,.265,coat);\n bx(0,y+.06,.243,.11,.39,.066,0xf2bd7a);bx(0,y-.08,0,.54,.08,.54,ink);\n m.pole([0,y+.2,0],[0,y+.57,0],.12,.177,skin,8);\n bx(0,y+.43,.127,.35,.086,.093,ink);\n m.pole([0,y+.539,0],[0,y+.58,0],.335,.32,ink,10);m.pole([0,y+.58,0],[0,y+.734,0],.217,.164,0x382037,9);\n if(echo){\n   bx(0,y-.06,.263,.093,.3,.04,ivory);bx(0,y+.24,.199,.19,.076,.085,0xff9358);\n   m.pole([0,y-.81,0],[0,y-.14,0],.395,.266,0x114866);\n }else{\n bx(0,y+.311,.326,.403,.22,.209,ink);bx(-.11,y+.49,.341,.135,.117,.086,edge,2);\n m.pole([0,y+.31,.431],[0,y+.31,.574],.11,.102,0x725759);\n bx(0,y+.31,.575,.111,.111,.02,edge,1.8);\n }\n m.rotate(start,g.x,g.y||0,g.z,g.angle);\n if(!echo&&!g.blind)m.glow(g.x+.59*sin(g.angle),y+.32+(g.y||0),g.z+.59*cos(g.angle),.81,edge,.96);\n}\n\nconst roomCache=new Map();\nfunction roomArt(id){\n if(roomCache.has(id))return roomCache.get(id);\n const m=new Scene(),box=(...a)=>m.box(...a);\n const jewel=[0xe3485d,0x3bc8be,0xf549b1,0x50c5fc,0xfb7344,0xba85fe][id];\n const fabric=[0x8e1334,0x114254,0x672059,0x263e71,0x5b2030,0x383162][id];\n const trim=id===2||id===4?aqua:ivory;\n box(0,5.63,0,14.4,.28,14.4,0x1e1a31);\n box(0,-.055,0,14.7,.126,14.7,0x201c30);\n for(let i=-6;i\u003c=6;i++){\n   box(i,.013,0,.012,.007,14,0x67536a);box(0,.013,i,14,.007,.012,0x534659);\n }\n for(const s of [-1,1]){\n   box(0,2.7,s*7.1,14.4,5.6,.2,fabric,.68);\n   box(s*7.1,2.7,0,.2,5.6,14.4,0x393246);\n   for(const y of [.22,.42,4.76,5.22]){\n     box(0,y,s*6.92,14,.052,.09,y===.42?brass:jewel,1.4);\n     box(s*6.92,y,0,.09,.052,14,y===.42?brass:jewel,1.4);\n   }\n   for(let j=-2;j\u003c=2;j++){\n     const z=j*2.7;\n     box(s*6.89,2.55,z, .12,4,2.49,0x151224);\n     m.panel(s*6.8,2.65,z,s*piN/2,2.25,3.55,(id===1||id===3?8:10)+abs(j%2));\n     for(const edge of [-1,1])box(s*6.71,2.6,z+edge*1.21,.17,4.1,.09,brass);\n     box(s*6.64,4.41,z,.23,.09,2.24,trim,1.28);\n     m.glow(s*6.3,4.32,z,2.9,jewel,.31);\n   }\n   for(let i=-2;i\u003c=2;i++)box(s*3.25,5.43,i*2.29,5.26,.051,.056,jewel,1.67);\n   for(let j=0;j\u003c4;j++)box(s*(2.89+j*.16),2.71,6.53,.1,4.95-j*.47,.11,brass,1.16);\n }\n // Wyjście i winda mają różne kolory i obramowania widoczne z drugiego końca sali.\n for(const d of [outside,lift]){\n   const s=Math.sign(d.z),col=s>0?aqua:ivory;\n   box(d.x,1.7,s*6.79,2.6,3.4,.25,0x101728);\n   m.panel(d.x,1.63,s*6.62,s>0?0:piN,2.32,3.22,12);\n   for(const e of [-1,1])box(d.x+1.26*e,1.68,s*6.57,.076,3.36,.1,col,1.6);\n   box(d.x,3.36,s*6.57,2.62,.08,.1,col,1.7);\n   m.glow(d.x,3.3,s*6.4,3.1,col,.42);\n }\n box(trophy.x,.44,trophy.z,1,.88,1,0x322338);\n box(trophy.x,.91,trophy.z,1.08,.1,1.08,brass);\n box(trophy.x,.973,trophy.z,.92,.026,.92,ivory,1.35);\n box(0,.55,5.83,5.16,1.1,1.65,0x261727);\n box(0,1.13,5.83,5.33,.092,1.76,brass);\n for(let j=-12;j\u003c=12;j++)box(j*.203,.57,4.998,.043,.93,.045,brass,.8);\n m.panel(0,3.27,6.65,0,5.54,2.35,id);\n m.glow(0,3.04,6.35,6.4,jewel,.46);\n for(const s of [-1,1]){\n   const x=s*4.76;\n   if(id===0){ // Aksamitne fotele\n     for(let row=0;row\u003c3;row++)for(const p of [-1,1]){\n       const z=row*1.42-2,xx=x+.58*p;\n       box(xx,.44,z,1.02,.37,.97,fabric);box(xx,.92,z-.44,1,.97,.26,0xaa1e3e);\n       box(xx+p*.51,.6,z,.11,.44,.91,brass);\n     }\n   }else if(id===1||id===3){ // Apartament i lobby\n     box(x,.34,-.6,2.37,.57,4.54,fabric);box(x+s*1.03,.96,-.6,.36,1.2,4.57,fabric);\n     for(const t of [-1,1]){\n       box(x,.76,-.6+2.06*t,2.28,.6,.35,fabric);\n       box(x+s*.63,.97,-.6+1.4*t,.52,.73,.77,id===1?ivory:jewel);\n       if(id===3)m.pole([s*3.16,0,3.6*t],[s*3.16,5.4,3.6*t],.23,.26,brass,9);\n     }\n   }else if(id===2){ // Kabiny DJ-a i podświetlana podłoga\n     box(x,.65,-.6,2.32,1.3,4.47,0x211428);\n     for(let i=0;i\u003c4;i++)box(x-s*1.18,.27+i*.27,-.6,.06,.05,4.36,jewel,1.7);\n     for(const z of [-2,.77]){\n       m.pole([x,1.28,z],[x,1.4,z],.58,.58,ink,18);\n       m.pole([x,1.4,z],[x,1.43,z],.16,.16,trim,12);\n     }\n   }else if(id===4){\n     box(x,.61,-.63,2.3,1.22,4.44,ink);\n     for(let j=0;j\u003c15;j++){\n       box(x,1.23,j*.269-2.55,1.91,.042,.044,0x725266);\n       box(x+sin(j*3.27)*.73,1.31,j*.269-2.55,.16,.11,.135,j%3?trim:jewel);\n     }\n     m.pole([x,1.26,0],[x-.66*s,2.08,0],.065,.044,brass);\n     m.pole([x-.66*s,2.08,0],[x-.66*s,2.36,0],.134,.14,ink);\n   }else{\n     for(let j=0;j\u003c3;j++){\n       const z=-2+j*1.37;\n       box(x,.59,z,2.25,1.18,1.24,0x35203c);\n       box(x,1.1,z,2.29,.061,1.28,brass);\n       m.pole([x,1.17,z],[x,1.48,z],.48,.46,0x877263,10);\n     }\n   }\n }\n for(let j=0;j\u003c16;j++){\n   const a=tau*j/16,h=3.93+.26*cos(a*4),x=1.6*sin(a),z=1.6*cos(a);\n   box(x,(5.45+h)*.5,z,.021,5.45-h,.021,brass);\n   box(x,h,z,.1,.57,.1,trim,1.67);m.glow(x,h,z,1.17,trim,.29);\n }\n roomCache.set(id,m);return m;\n}\nfunction roomMotion(m,w){\n const t=w.clock;\n if(w.room===2){\n   for(let j=-3;j\u003c=3;j++)for(let i=-3;i\u003c=3;i++)\n     m.box(i*.83,.036,j*.83,.785,.016,.785,(i+j)%2?0xa22267:0x185983,.63+.35*cos(t*2+i+j));\n }\n if(!w.relics.includes(w.room)){\n   const k=m.n;\n   for(let j=0;j\u003c5;j++){\n     const a=j*tau/5;\n     m.pole([0,0,0],[.44*sin(a),.44*cos(a),0],.18,.008,ivory,5,1.43);\n   }\n   m.rotate(k,trophy.x,1.58+.08*sin(t*2),trophy.z,t);\n   m.glow(trophy.x,1.6,trophy.z,1.7,ivory,.62);\n }\n}\n\nfunction moving(m,w,eye){\n m.clear();\n const t=w.clock;\n if(w.room>=0)roomMotion(m,w);\n else{\n for(const d of entrance){\n   const col=d===wayPoint(w)?ivory:aqua;\n   for(const s of [-1,1])m.box(d.x,1.5,d.z+1.36*s,.066,3,.066,col,1.37);\n   m.box(d.x,3.02,d.z,.066,.059,2.8,col,1.52);\n }\n for(let i=0;i\u003cnPatrol(w);i++){\n   const g=w.guards[i];\n   if(ndist(g,w.p)>40)continue;\n   actor(m,g);\n   if(!g.blind){\n     const length=g.alert?12:9.5,p=[g.x,.049,g.z];\n     const pt=a=>[g.x+length*sin(g.angle+a),.049,g.z+length*cos(g.angle+a)];\n     for(const a of [-.68,.68]){\n       const end=pt(a);\n       if(nLine(npos(g.x,1*g.z,.48),npos(end[0],end[2],.48)))m.quad(p,pt(a-.003),pt(a+.003),p,0xed3452,.86);\n     }\n   }\n }\n if(!w.developed)for(const [i,p] of nPads.entries()){\n   const c=[p.x,p.y+2.25,p.z];\n   for(let j=0;j\u003c4;j++){\n     const a=j*piN/2,b=a+piN/2;\n     const pt=k=>[c[0]+sin(k)*cos(t)*.77,c[1]+cos(k)*.82,c[2]+sin(k)*sin(t)*.77];\n     m.pole(pt(a),pt(b),.036,.036,aqua,4,1.8);\n   }\n   m.box(p.x,c[1]+sin(t*2+i)*.15,p.z,.23,.23,.23,aqua,2);\n   m.glow(...c,4,aqua,.72);\n }\n for(let i=0;i\u003cnFilm.length;i++){\n   if(w.film.includes(i))continue;\n   const p=nFilm[i],q=.95+.13*sin(t*3+i),k=m.n;\n   m.pole([0,-.29,0],[0,.29,0],.165,.165,ivory,9,1.4);\n   for(const y of [-.21,.21])m.box(0,y,0,.35,.084,.35,ink);\n   m.rotate(k,p.x,p.y+q,p.z,t);\n   m.glow(p.x,p.y+q,p.z,2.1,ivory,.82);\n }\n }\n if(w.capture\u003c0&&!traceReady(w)&&w.clue\u003c4)return;\n const shot=w.capture>=0?w.capture:w.clue;\n const a=nClues[shot]||nGoal(w);\n if(w.developed){\n   const h=heli(w),start=m.n;\n   m.box(0,0,0,1.83,1.63,3.47,0x252948);\n   m.box(0,.27,1.39,1.71,.91,1.49,0x5ca7b9);\n   m.pole([0,0,-1.7],[0,.54,-6],.56,.18,0x3c465e);\n   m.box(0,.73,-5.78,.14,1.7,.58,coral);\n   m.box(0,1,0,.2,1.3,.2,ink);\n   for(const s of [-1,1]){\n     m.box(s*.82,-1.06,0,.1,.11,3.62,ink);m.box(s*.82,-.82,0,.12,.7,.13,ink);\n   }\n   for(let j=0;j\u003c4;j++){const b=t*22+piN*j/2;m.pole([0,1.58,0],[6*cos(b),1.58,6*sin(b)],.15,.079,0x151b33,4);}\n   m.rotate(start,h.x,h.y,h.z,nAngle(h,w.p));\n   m.glow(h.x,h.y-.9,h.z,3.8,ivory,.81);\n   const p=w.spot;\n   if(nLine(h,{...p,y:.18})){\n     for(let j=0;j\u003c28;j++){\n       const pt=r=>[p.x+cos(r*tau/28)*3.65,.083,p.z+sin(r*tau/28)*3.65];\n       m.pole(pt(j),pt(j+1),.029,.025,ivory,3,1.9);\n       if(j%3===0)m.glow(p.x+(h.x-p.x)*j/28,.25+h.y*j/28,p.z+(h.z-p.z)*j/28,8-j*.2,ivory,.093);\n     }\n     m.glow(p.x,.17,p.z,9,ivory,.6);\n   }\n }\n if((w.zoom>.25||w.capture>=0)&&shot\u003c4){\n   const ang=nAngle(a,w.p);\n   if(shot!==2)actor(m,{...a,stride:shot===0?.81:0,angle:ang-.46},true);\n   if(shot===1)actor(m,{...a,x:a.x-1.11*cos(ang),z:a.z+1.11*sin(ang),stride:0,angle:ang+.95},true);\n   const start=m.n;\n   if(shot===2){\n     m.box(0,.52,0,1.52,1.04,.68,0x19526d);\n     m.box(0,1.052,0,1.61,.083,.75,0x56cacb);\n     m.pole([.29,1.12,0],[.29,1.54,0],.086,.199,ivory,8);\n     for(const s of [-1,1])m.box(.29+s*.093,1.41,.169,.088,.05,.11,ink);\n   }\n   if(shot===1){\n     m.box(-.57,1.29,.34,.52,.33,.05,0xffcb57,1.4);\n     for(const s of [-1,1])m.pole([-.57,1.28,.37],[-.57+s*.26,1.45,.37],.016,.016,0x712e39,4);\n   }else{\n     const x=shot===2?-.32:-.52,y=shot===2?1.38:1.28;\n     m.pole([x,y-.23,.27],[x,y+.065,.27],.012,.23,0xff9827,7,1.5);\n     m.pole([x,y+.064,.27],[x,y+.17,.27],.23,.132,ivory,7,1.95);\n     if(shot===3){m.box(.62,.42,0,.81,.82,.77,0x37384b);m.box(.62,.87,0,.91,.11,.8,ivory,1.21);}\n   }\n   m.rotate(start,a.x,a.y,a.z,ang);\n }\n for(let j=0;j\u003c24;j++){\n   const r=.82+.17*sin(j),b=t*.8+j*2.39,y=a.y+(t*.4+j*.21)%2.45;\n   m.box(a.x+cos(b)*r,y,a.z+sin(b)*r,.031,.072,.031,0xffc356,2);\n }\n for(let i=0;i\u003c32;i++){\n   const q=j=>[a.x+cos(j*tau/32)*1.32,a.y+.072,a.z+sin(j*tau/32)*1.32];\n   m.pole(q(i),q(i+1),.024,.024,ivory,3,2);\n }\n m.glow(a.x,a.y+1.23,a.z,3.8,ivory,.43);\n}\nfunction nView(w,ar){\n const menu=w.phase===\"menu\",yaw=menu?.13+sin(w.clock*.24)*.17:w.yaw;\n const pitch=menu?.073:clamp(w.pitch+.002*w.speed*sin(w.bob),-1.28,1.28);\n const x=[cos(yaw),0,-sin(yaw)],z=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)],y=cross(z,x);\n const eye=menu?[-4.02+cos(w.clock*.24),1.41,-21.5]:[w.p.x,1.64+w.p.y+.007*w.speed*sin(2*w.bob),w.p.z];\n const f=(1.34+.61*w.zoom-.24*w.warp-.065*max(0,w.speed-6))*(ar\u003c1?max(.74,Math.sqrt(ar)):1);\n return {x,y,z,eye,lens:[f/ar,f]};\n}\nfunction project(v,p,width,height){\n const r=minus(p,v.eye),d=dot3(r,v.z);\n return [(.5+.5*dot3(r,v.x)*v.lens[0]/d)*width,(.5-.5*dot3(r,v.y)*v.lens[1]/d)*height,d];\n}\nconst vertexShader=`\nattribute vec3 pos;\nattribute vec3 tint;\nattribute vec3 uv;\nuniform vec3 eye;\nuniform mat3 basis;\nuniform vec2 lens;\nuniform float mirror;\nvarying vec3 tex;\nvarying vec3 color;\nvarying vec3 world;\nvoid main(){\n world=pos;\n tex=uv;color=tint;\n vec3 p=vec3(pos.x,pos.y*mirror,pos.z)-eye;\n vec3 cam=p*basis;\n gl_Position=vec4(cam.xy*lens,cam.z*1.0006-.105,cam.z);\n if(uv.z\u003c -3.5)gl_Position=vec4(pos.xy,.99999,1.);\n}`;\nconst fragmentShader=`\nprecision highp float;\nvarying vec3 tex;\nvarying vec3 color;\nvarying vec3 world;\nuniform sampler2D atlasMap;\nuniform sampler2D glass;\nuniform vec3 eye;\nuniform mat3 basis;\nuniform vec2 lens;\nuniform vec2 size;\nuniform float t;\nuniform float mirror;\nuniform float vision;\nfloat rand(vec2 p){return fract(sin(dot(p,vec2(13.13,81.29)))*4328.13);}\nvec3 night(vec3 r){\n float h=max(.0,r.y);\n vec3 c=mix(vec3(.39,.15,.25),vec3(.029,.053,.141),smoothstep(.0,.63,h));\n vec3 moon=normalize(vec3(.28,.537,.86));\n float d=distance(moon,r);\n c+=vec3(.63,.61,.53)*(.017/(.026+d*d*5.)+.96*(1.-smoothstep(.064,.066,d)));\n vec2 st=r.xz/max(.01,h)*110.;\n c+=vec3(.86,.79,.69)*smoothstep(.994,1.,rand(floor(st)))*(1.-smoothstep(.03,.17,length(fract(st)-.5)))*h;\n float a=atan(r.x,r.z);\n for(int i=0;i\u003c2;i++){\n   float b=float(i)*2.-1.;\n   float x=(a-b*(.10+sin(t*.42+b)*.32*h+h*.54))/(.011+h*.13);\n   c+=vec3(.25,.34,.38)*max(.0,1.-x*x)*smoothstep(.08,.27,h)*(1.-h);\n }\n return c;\n}\nvoid main(){\n vec2 screen=gl_FragCoord.xy/size;\n vec3 ray=normalize(basis*vec3((screen*2.-1.)/lens,1.));\n ray.y*=mirror;\n float kind=tex.z;\n vec3 c=color;\n float depth=distance(eye,world);\n if(kind\u003c -3.5)c=night(ray);\n else if(kind\u003c -2.5){\n   float radius=length(tex.xy-.5)*2.;\n   float k=max(0.,1.-radius);\n   gl_FragColor=vec4(c*k*k*(.52+1.6*k*k),1.);\n   return;\n }else if(kind\u003c -1.5){\n   vec2 q=world.xz;\n   vec2 noise=texture2D(atlasMap,vec2(.751)+.248*fract(q*vec2(.039,.096))).rg;\n   float wet=.5+.3*sin(q.y*.91+q.x*.5)+.19*sin(q.x*4.);\n   vec2 tile=fract(q*vec2(.64,1.25));\n   float seam=smoothstep(.0,.025,min(tile.x,tile.y));\n   float curb=smoothstep(.02,.07,abs(abs(q.x)-5.44));\n   vec2 refl=screen+vec2(.0016,.005+wet*.015)*(noise-.5);\n   vec3 reflected=texture2D(glass,clamp(refl,.001,.999)).rgb;\n   c=mix(vec3(.035,.044,.082),vec3(.109,.126,.163),step(5.5,abs(q.x)));\n   c+=vec3(.77,.49,.21)*(1.-curb);\n   c+=vec3(.54,.42,.29)*step(abs(q.x),.046)*step(.48,fract(q.y*.24))*step(q.y,10.);\n   c*=.64+.35*seam;\n   c+=reflected*(.22+.25*wet+.25*pow(1.-abs(ray.y),3.))*(.78+.38*noise.r);\n   c+=vec3(.81,.37,.09)*max(.0,1.-length(vec2(abs(q.x)-6.35,mod(q.y+35.85,11.7)-5.85))*.23)*.26;\n   c+=.038*noise.g;\n }else if(kind>-.5){\n   vec2 cell=vec2(mod(floor(kind+.5),4.),floor((kind+.5)/4.));\n   c*=texture2D(atlasMap,(cell+.004+.992*tex.xy)*.25).rgb;\n }\n if(kind> -3.5){\n   c=mix(c,vec3(.19,.168,.313),smoothstep(8.,85.,depth)*.91);\n   c+=vec3(.15,.038,.06)*smoothstep(9.,52.,depth)*exp(-abs(world.y)*.105);\n }\n float l=dot(c,vec3(.28,.57,.15));\n vec3 blue=vec3(.025,.037,.119)+vec3(.14,.86,1.)*pow(max(0.,l),1.19);\n blue=mix(blue,vec3(1.,.51,.18),smoothstep(.24,.75,c.r-c.b));\n c=mix(c,blue,vision*.86);\n c*=1.08-.32*dot(screen-.5,screen-.5);\n gl_FragColor=vec4(c,1.);\n}`;\nfunction nRenderer(gl,city){\n let staticMesh=city;\n const prog=gl.createProgram();\n function compile(type,src){\n   const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);\n   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));\n   gl.attachShader(prog,shader);gl.deleteShader(shader);\n }\n compile(gl.VERTEX_SHADER,vertexShader);compile(gl.FRAGMENT_SHADER,fragmentShader);gl.linkProgram(prog);\n if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));\n gl.useProgram(prog);\n const a=[\"pos\",\"tint\",\"uv\"].map(k=>gl.getAttribLocation(prog,k));a.forEach(k=>gl.enableVertexAttribArray(k));\n const u={};for(const k of [\"eye\",\"basis\",\"lens\",\"mirror\",\"atlasMap\",\"glass\",\"size\",\"t\",\"vision\"])u[k]=gl.getUniformLocation(prog,k);\n const map=gl.createTexture(),reflection=gl.createTexture();\n const fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();\n function texture(unit,tex){\n   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);\n   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);\n   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);\n }\n texture(0,map);\n gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas());\n gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);\n gl.uniform1i(u.atlasMap,0);gl.uniform1i(u.glass,1);\n let rw=0,rh=0,frame=0;\n const dynamic=new Scene(),light=new Scene(),ground=new Scene(),sky=new Scene();\n ground.quad([-130,0,130],[130,0,130],[130,0,-130],[-130,0,-130],ink,1,-2);\n sky.quad([-1,1,0],[1,1,0],[1,-1,0],[-1,-1,0],ink,1,-4);\n const buffers=new Map();\n function push(m,usage=gl.STREAM_DRAW){\n   if(!buffers.has(m))buffers.set(m,gl.createBuffer());\n   gl.bindBuffer(gl.ARRAY_BUFFER,buffers.get(m));gl.bufferData(gl.ARRAY_BUFFER,m.data.subarray(0,m.n),usage);\n }\n for(const b of [staticMesh,ground,sky])push(b,gl.STATIC_DRAW);\n function draw(m){\n   if(!m.n)return;\n   gl.bindBuffer(gl.ARRAY_BUFFER,buffers.get(m));\n   for(let k=0;k\u003c3;k++)gl.vertexAttribPointer(a[k],3,gl.FLOAT,false,36,k*12);\n   gl.drawArrays(gl.TRIANGLES,0,m.n/9);\n }\n gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.05,.06,.12,1);\n gl.blendFunc(gl.ONE,gl.ONE);\n function pass(mirror,width,height){\n   gl.uniform1f(u.mirror,mirror);gl.uniform2f(u.size,width,height);\n   gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);\n   draw(staticMesh);draw(dynamic);if(mirror>0)draw(ground);draw(sky);\n   gl.enable(gl.BLEND);gl.depthMask(false);draw(light);gl.depthMask(true);gl.disable(gl.BLEND);\n }\n return function render(w,v,width,height,quality){\n   const next=w.room>=0?roomArt(w.room):city;\n   const changed=next!==staticMesh;\n   staticMesh=next;\n   if(!buffers.has(staticMesh))push(staticMesh,gl.STATIC_DRAW);\n   moving(dynamic,w,v.eye);light.clear();\n   for(const mesh of [staticMesh,dynamic])for(const [x,y,z,r,col,k] of mesh.glows){\n     const p=[x,y,z],diff=minus(p,v.eye),d=Math.hypot(...diff);if(d>52||dot3(v.z,diff)\u003c-r)continue;\n     const q=plus(p,scale3(unit(diff),-.35)),a=scale3(v.x,r*.62),b=scale3(v.y,r*.62);\n     light.quad(plus(minus(q,a),b),plus(plus(q,a),b),minus(plus(q,a),b),minus(minus(q,a),b),col,k*min(1,d*.42),-3);\n   }\n   push(dynamic);push(light);\n   gl.uniform3fv(u.eye,v.eye);gl.uniformMatrix3fv(u.basis,false,[...v.x,...v.y,...v.z]);gl.uniform2fv(u.lens,v.lens);\n   gl.uniform1f(u.t,w.clock);gl.uniform1f(u.vision,w.zoom);\n   const size=max(96,Math.round(width*.37)),hh=max(80,Math.round(height*.37));\n   const resized=rw!==size||rh!==hh;\n   if(resized){\n     rw=size;rh=hh;\n     texture(1,reflection);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,rw,rh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);\n     gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,rw,rh);\n     gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,reflection,0);\n     gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);\n     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error(\"FBO\");\n   }\n   if(changed||resized||quality>.7||frame%2===0){\n     gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,map);\n     pass(-1,rw,rh);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,reflection);\n   }\n   frame++;pass(1,width,height);\n };\n}\n\n\n// Zapasowe rysowanie z buforem głębokości, gdy przeglądarka wyłącza WebGL.\nfunction software(c,city){\n const dynamic=new Scene(),map=atlas().getContext('2d').getImageData(0,0,2048,2048).data;\n let W=0,H=0,zbuf,pix;\n return function render(w,v,width,height){\n   if(width!==W||height!==H){W=width;H=height;pix=c.createImageData(W,H);zbuf=new Float32Array(W*H);}\n   const data=pix.data;\n   zbuf.fill(0);\n   const horizon=H*(.5+.5*v.z[1]*v.lens[1]/v.y[1]);\n   for(let y=0;y\u003cH;y++){\n     const a=y\u003chorizon?max(0,1-(horizon-y)*1.6/H):.14;\n     for(let i=y*W*4;i\u003c(y+1)*W*4;i+=4){data[i]=13+82*a;data[i+1]=21+21*a;data[i+2]=47+32*a;data[i+3]=255;}\n   }\n   function tri(a,b,d,col,kind){\n     const x1=max(0,Math.ceil(min(a[0],b[0],d[0]))),x2=min(W-1,Math.floor(max(a[0],b[0],d[0])));\n     const y1=max(0,Math.ceil(min(a[1],b[1],d[1]))),y2=min(H-1,Math.floor(max(a[1],b[1],d[1])));\n     if(x1>x2||y1>y2)return;\n     const bx=b[0]-a[0],by=b[1]-a[1],cx=d[0]-a[0],cy=d[1]-a[1],det=bx*cy-cx*by;\n     if(abs(det)\u003c.01)return;\n     const tx=(kind%4)*512,ty=Math.floor(kind/4)*512;\n     for(let y=y1;y\u003c=y2;y++)for(let x=x1;x\u003c=x2;x++){\n       const i=y*W+x,bb=((x-a[0])*cy-(y-a[1])*cx)/det,cc=((y-a[1])*bx-(x-a[0])*by)/det,aa=1-bb-cc;\n       if(bb\u003c-.00001||cc\u003c-.00001||aa\u003c-.00001)continue;\n       const depth=a[2]*aa+b[2]*bb+d[2]*cc;if(depth\u003c=zbuf[i])continue;\n       zbuf[i]=depth;\n       const t=kind\u003c0?0:4*((ty+1+Math.floor(509*(a[4]*aa+b[4]*bb+d[4]*cc)/depth))*2048+tx+1+Math.floor(509*(a[3]*aa+b[3]*bb+d[3]*cc)/depth));\n       const fog=min(.8,.007/depth);\n       for(let j=0;j\u003c3;j++)data[i*4+j]=(kind\u003c0?255:map[t+j])*col[j]*(1-fog)+fog*(j===2?78:48);\n     }\n   }\n   const pt=p=>[(.5+p[0]*v.lens[0]*.5/p[2])*W,(.5-p[1]*v.lens[1]*.5/p[2])*H,1/p[2],p[3]/p[2],p[4]/p[2]];\n   moving(dynamic,w);\n   for(const scene of [w.room>=0?roomArt(w.room):city,dynamic]){\n     const b=scene.data;\n     for(let i=0;i\u003cscene.n;i+=27){\n       const verts=[];\n       for(let k=i;k\u003ci+27;k+=9){const q=[b[k]-v.eye[0],b[k+1]-v.eye[1],b[k+2]-v.eye[2]];verts.push([dot3(q,v.x),dot3(q,v.y),dot3(q,v.z),b[k+6],b[k+7]]);}\n       if(verts.every(a=>a[2]\u003c.08))continue;\n       const poly=[];\n       for(let j=0;j\u003c3;j++){\n         const a=verts[j],d=verts[(j+1)%3];\n         if(a[2]>=.08)poly.push(pt(a));\n         if((a[2]>=.08)!==(d[2]>=.08))poly.push(pt(a.map((p,l)=>p+(d[l]-p)*(.08-a[2])/(d[2]-a[2]))));\n       }\n       for(let j=2;j\u003cpoly.length;j++)tri(poly[0],poly[j-1],poly[j],[b[i+3],b[i+4],b[i+5]],b[i+8]);\n     }\n   }\n   c.putImageData(pix,0,0);\n   if(w.zoom>.25){c.fillStyle=\"rgba(13,176,224,.13)\";c.fillRect(0,0,W,H);}\n };\n}\nfunction rect(c,x,y,w,h,t){c.fillStyle=t;c.fillRect(x,y,w,h);}\nfunction circle(c,x,y,r,t,stroke=0,arc=tau){\n c.beginPath();c.arc(x,y,r,-piN/2,arc-piN/2);\n if(stroke){c.lineWidth=stroke;c.strokeStyle=t;c.stroke();}else{c.fillStyle=t;c.fill();}\n}\nfunction label(c,s,x,y,n,color=\"#fff4d2\",align=\"center\",bold=700){\n c.font=bold+\" \"+n+\"px Arial,sans-serif\";c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y);\n}\nfunction stroke(c,x,y,u,v,col,size=1){\n c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=size;c.strokeStyle=col;c.stroke();\n}\nfunction gradient(c,x,y,u,v,...colors){const t=c.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>t.addColorStop(i/(colors.length-1),s));return t;}\nfunction glow(c,x,y,r,t){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,t);g.addColorStop(1,t.slice(0,7)+\"00\");rect(c,x-r,y-r,r*2,r*2,g);}\nfunction cameraArt(){\n const image=document.createElement(\"canvas\");image.width=960;image.height=500;\n const c=image.getContext(\"2d\");c.scale(2,2);\n const round=(x,y,w,h,r,t)=>{c.fillStyle=t;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};\n const metal=(x,w)=>gradient(c,x,0,x+w,0,\"#17172b\",\"#966345\",\"#edc393\",\"#633e36\",\"#39222d\",\"#cd9163\",\"#191527\");\n const rubber=gradient(c,0,90,0,260,\"#453540\",\"#171421\",\"#0a0d18\");\n c.shadowBlur=22;c.shadowColor=\"#0009\";\n round(90,27,173,164,45,metal(90,173));round(86,44,181,125,24,rubber);\n for(let i=0;i\u003c30;i++)rect(c,95+i*5.7,62,1.3,25,\"#80624f\");\n round(56,76,382,204,27,metal(56,382));\n round(50,93,386,195,23,rubber);\n round(83,103,276,150,15,\"#100e1a\");\n c.shadowBlur=0;\n for(let j=0;j\u003c44;j++)for(let k=0;k\u003c14;k++)rect(c,89+j*6,151+k*5,3,2,(j+k)%2?\"#251f2b\":\"#1d1723\");\n round(121,85,110,56,11,metal(121,110));round(126,90,100,46,9,\"#161422\");\n round(134,95,84,35,6,gradient(c,141,95,192,132,\"#111627\",\"#357281\",\"#eab38a\",\"#3e2539\",\"#0b0b17\"));\n rect(c,141,99,36,2,\"#fff9ce\");label(c,\"A U R O R A\",176,167,11,\"#efcc9a\");\n round(245,110,76,29,4,\"#15101c\");label(c,\"35 mm\",283,129,12,\"#f1bc72\");\n for(const [x,y,r] of [[79,91,28],[339,72,41],[365,151,23]]){\n   circle(c,x,y,r+3,metal(x-r,2*r));circle(c,x,y,r,\"#241c25\");\n   for(let j=0;j\u003c30;j++){\n     const a=j*tau/30,b=r-(j%5===0?10:4);\n     stroke(c,x+b*cos(a),y+b*sin(a),x+(r-1)*cos(a),y+(r-1)*sin(a),\"#eaca95\",1.3);\n   }\n   circle(c,x,y,r*.54,metal(x-r*.5,r));circle(c,x,y,r*.36,\"#15111c\");\n }\n round(12,135,78,158,30,gradient(c,12,125,92,190,\"#d49770\",\"#583340\",\"#110e1b\"));\n round(374,75,97,195,37,gradient(c,389,60,461,140,\"#f9b17a\",\"#763f40\",\"#211527\"));\n round(328,118,86,42,19,gradient(c,340,118,330,160,\"#bf765a\",\"#4b2833\",\"#1e1724\"));\n for(let i=0;i\u003c4;i++){round(29+i*5,130+i*28,62,24,11,gradient(c,22,125+i*28,67,156+i*28,\"#b66f51\",\"#5d3340\",\"#1c1524\"));}\n return image;\n}\nconst teal=\"#66fae7\",gold=\"#ffcf78\",red=\"#ff5874\";\nfunction radar(c,w,x,y,r){\n c.save();c.translate(x,y);\n circle(c,0,0,r,\"#090d1bdd\");circle(c,0,0,r,\"#eab77288\",1.25);\n c.beginPath();c.arc(0,0,r-2,0,tau);c.clip();c.rotate(-w.yaw);\n const k=r/(w.room>=0?14:23);\n const X=p=>(p.x-w.p.x)*k,Y=p=>(w.p.z-p.z)*k;\n for(const b of (w.room>=0?furniture:nWalls))rect(c,X(b)-b.w*k/2,Y(b)-b.d*k/2,b.w*k,b.d*k,b.y>4?\"#344059\":\"#616270\");\n for(const p of interactions(w))circle(c,X(p),Y(p),2.6,teal);\n if(w.room>=0&&!w.relics.includes(w.room))circle(c,X(trophy),Y(trophy),2.6,\"#ff9bce\");\n if(w.room\u003c0)for(let j=0;j\u003cnPatrol(w);j++){\n   const g=w.guards[j],a=X(g),b=Y(g);\n   if(!g.blind){\n     c.fillStyle=g.focus?\"#ff334d66\":\"#ff435236\";c.beginPath();c.moveTo(a,b);c.arc(a,b,k*11,g.angle-piN/2-.68,g.angle-piN/2+.68);c.closePath();c.fill();\n   }\n   circle(c,a,b,2.7,g.blind?\"#858999\":red);\n }\n const p=wayPoint(w);\n if(w.path.length){\n   c.beginPath();c.moveTo(0,0);\n   for(const a of w.path)c.lineTo(X(a),Y(a));c.strokeStyle=\"#ffe19cbe\";c.lineWidth=1.6;c.stroke();\n }\n if(w.developed)circle(c,X(w.spot),Y(w.spot),k*3.65,'#ffe6a864');\n const f=min(1,(r-7)/(ndist(p,w.p)*k||1));circle(c,X(p)*f,Y(p)*f,4,gold);\n c.rotate(w.yaw);c.fillStyle=\"#fff\";c.beginPath();c.moveTo(0,-7);c.lineTo(5.5,5);c.lineTo(0,3);c.lineTo(-5.5,5);c.fill();c.restore();\n}\nfunction paintHud(c,w,v,W,H,cam,touch){\n const cx=W*.5,cy=H*.5,t=w.clock,narrow=W\u003c620,playing=w.phase===\"play\",hi=H\u003c415;\n c.clearRect(0,0,W,H);\n c.save();\n const shadow=c.createRadialGradient(cx,cy,0,cx,cy,Math.hypot(cx,cy));\n shadow.addColorStop(0,\"#09061900\");shadow.addColorStop(.58,\"#0906190d\");shadow.addColorStop(1,\"#04031491\");rect(c,0,0,W,H,shadow);\n c.beginPath();for(let i=0;i\u003c(w.room>=0?0:min(180,W*.19));i++){\n   const x=(i*127.31+sin(i)*184+t*(48+i%33))%W,y=(i*87.17+t*(310+i%11*28))%H;\n   c.moveTo(x,y);c.lineTo(x+1.5,y+7+i%8);\n }\n c.lineWidth=.85;c.strokeStyle=\"#b7daff33\";c.stroke();c.restore();\n if(!playing)return;\n if(w.hit>0){c.save();c.globalAlpha=w.hit*1.9;rect(c,0,0,W,H,\"#e212393f\");c.restore();}\n if(w.zoom>.01){\n   c.save();c.globalAlpha=w.zoom;\n   const a=min(W,H)*.29,k=19;\n   for(const xs of [-1,1])for(const ys of [-1,1]){\n     const x=cx+xs*a*1.11,y=cy+ys*a*.76;\n     stroke(c,x,y,x-xs*k,y,teal,1.4);stroke(c,x,y,x,y-ys*k,teal,1.4);\n   }\n   for(let i=0;i\u003c19;i++){const x=cx+(i-9)*a/10,y=cy+a*.75;stroke(c,x,y,x,y-(i%3?3:7),\"#ceffea88\");}\n   c.restore();\n }\n const scale=clamp(min(W/1050,H/575),.5,1.2);\n c.save();c.translate(W*.74+cos(w.bob)*w.speed,H+8+sin(w.bob*2)*w.speed+210*w.zoom*scale+min(1,w.cool)*15);\n c.rotate(-.08+sin(t)*.018);c.scale(scale,scale);\n c.drawImage(cam,-240,-196,480,250);c.restore();\n const target=w.target;\n c.shadowBlur=5;c.shadowColor=\"#060b15\";\n const waypoint=wayPoint(w);\n if(w.path.length&&ndist(w.p,waypoint)>5){\n   let last=w.p,steps=0;\n   for(const a of w.path){\n     const dist=ndist(last,a);if(dist\u003c.1)continue;\n     for(let q=.85;q\u003cdist&&steps\u003c12;q+=1.33){\n       const x=last.x+(a.x-last.x)*q/dist,z=last.z+(a.z-last.z)*q/dist;\n       const [u,h,d]=project(v,[x,.12,z],W,H);\n       if(d>.15&&h\u003cH-42&&nLine(nEye(w),npos(x,z,.12)))circle(c,u,h,clamp(15/d,1.3,4),gold);\n       steps++;\n     }\n     last=a;if(steps>=12)break;\n   }\n }\n for(const o of nCandidates(w)){\n   const door=[\"door\",\"lift\",\"exit\"].includes(o.kind),key=door&&o.kind===waypoint.kind&&(o.kind!==\"door\"||o.i===waypoint.i);\n   const d=ndist(o,w.p),trace=key||o.kind===\"trace\"||o.kind===\"cinema\",roof=o.kind===\"roof\",press=o.kind===\"press\";\n   if(door&&!key&&w.room\u003c0&&(d>9||!nLine(nEye(w),o)))continue;\n   if(o.kind===\"trace\"&&waypoint.kind===\"door\")continue;\n   if(roof&&(!w.negative||d>32||ndist(nRoofs[o.i],w.p)\u003c8&&w.p.y>=nRoofs[o.i].y-.5))continue;\n   if(press&&(!w.guards[o.i].focus&&!w.negative||d>17||!nLine(nEye(w),o)))continue;\n   if(o.kind===\"film\"&&d>9)continue;\n   let [x,y,dep]=project(v,[o.x,o.y,o.z],W,H);\n   const col=press?red:roof?teal:gold;\n   const selected=target&&o.kind===target.kind&&o.i===target.i;\n   if(dep\u003c.1||x\u003c26||x>W-26||y\u003c46||y>H-42){\n     if(!trace)continue;\n     const a=wrapN(nAngle(w.p,o)-w.yaw),up=Math.atan2(o.y-w.p.y-1.6,d)-w.pitch;\n     x=dep\u003c=0||x\u003c26||x>W-26?(a>0?W-27:27):clamp(x,35,W-35);y=dep\u003c=0?cy:clamp(y,74,H-71);\n     label(c,dep\u003c=0||x===27||x===W-27?(a>0?\"▶\":\"◀\"):(up>0?\"▲\":\"▼\"),x,y,18,gold);\n     label(c,Math.round(d)+\" m\",x,y+16,11,gold);continue;\n   }\n   const r=selected?13:8;\n   if(door||o.kind===\"relic\"){\n     const name=o.kind===\"relic\"?\"★ PAMIĄTKA\":o.kind===\"lift\"?\"↑ WINDA\":o.kind===\"exit\"?\"WYJŚCIE\":places[o.i].toUpperCase();\n     const desc=name+(key?\" · \"+Math.ceil(d)+\" m\":\"\");\n     const tint=key?gold:o.kind===\"relic\"?\"#ffc3dd\":teal;\n     c.font=\"700 11px Arial\";const r=c.measureText(desc).width/2+8;\n     const tx=clamp(x,r+5,W-r-5),ty=clamp(y-39,86,H-25);\n     rect(c,tx-r,ty-13,r*2,21,\"#100e20dd\");label(c,desc,tx,ty+1,11,tint);\n     circle(c,x,y,5,tint,2);\n   }else if(press){\n     const g=w.guards[o.i];label(c,g.focus?\"!\":\"●\",x,y-28,15,col);if(g.focus){rect(c,x-18,y-25,36,3,\"#1a1622\");rect(c,x-18,y-25,36*g.focus,3,red);}\n   }else if(o.kind===\"film\")label(c,\"+ 420\",x,y-15,11,gold);\n   else{\n     c.save();c.translate(x,y);c.rotate(piN/4);c.strokeStyle=col;c.lineWidth=selected?2.3:1.55;c.strokeRect(-r,-r,r*2,r*2);c.restore();\n     if(!selected&&(!roof||d\u003c20))label(c,(roof?\"DACH  \":\"\")+Math.ceil(d)+\" m\",x,y-19,11,col);\n   }\n }\n c.shadowBlur=0;\n const col=target?(target.kind===\"press\"?red:target.kind===\"roof\"?teal:gold):\"#fffcf0\";\n if(w.exposure>.01){\n   const bar=narrow?H*.28:12;\n   rect(c,cx-72,bar,144,5,\"#201421\");rect(c,cx-72,bar,144*w.exposure,5,red);\n   label(c,\"W KADRZE\",cx,bar+19,10,red);\n   for(const g of w.guards)if(g.focus>0){\n     const a=nAngle(w.p,g)-w.yaw;circle(c,cx+sin(a)*61,cy-cos(a)*61,3.8,red);\n   }\n }\n circle(c,cx,cy,2.1,col);\n circle(c,cx,cy,18,\"#110e23a0\",3);\n circle(c,cx,cy,18,col,w.lock?3:1,w.lock?w.lock*tau:tau);\n if(w.cool>0)circle(c,cx,cy,23,teal,2,min(1,w.cool)*tau);\n for(const sign of [-1,1]){stroke(c,cx+sign*10,cy,cx+sign*21,cy,col,1);stroke(c,cx,cy+sign*10,cx,cy+sign*21,col,1);}\n const objective=nGoal(w);\n const near=nearDoor(w),action=touch?\"\":\"E  •  \";\n let prompt=null;\n if(near)prompt=action+nAction(w).toUpperCase();\n else if(target?.kind===\"trace\"){\n   prompt=w.pending>0?\"UTRZYMAJ KADR\":!w.negative?action+\"SFOTOGRAFUJ\":w.lock\u003c.99?\"OSTRZENIE…\":action+\"ZRÓB ZDJĘCIE\";\n }else if(target?.kind===\"press\")prompt=action+\"OŚLEP\";\n else if(target?.kind===\"roof\")prompt=action+\"SKOCZ NA DACH\";\n else if(traceReady(w)&&ndist(w.p,objective)\u003c13&&abs(w.p.y-objective.y)\u003c2){\n   prompt=!w.negative&&w.hard?(touch?\"WŁĄCZ NEGATYW\":\"Q  •  WŁĄCZ NEGATYW\"):\"WYCELUJ W ZŁOTY ROMB\";\n }else if(w.room\u003c0&&w.p.y>2&&waypoint.y\u003cw.p.y-2)prompt=\"ZESKOCZ NA ULICĘ\";\n if(w.develop>0&&!w.developed)prompt=\"WYWOŁYWANIE   \"+Math.floor(100*w.develop/2.2)+\"%\";\n else if(w.burn>.02)prompt=\"UCIEKAJ ZE ŚWIATŁA\";\n else if(w.exposure>.27&&!target&&!near)prompt=\"SCHOWAJ SIĘ ZA ROGIEM\";\n if(prompt){\n   c.font=\"700 11px Arial\";const r=c.measureText(prompt).width/2+10;\n   rect(c,cx-r,cy+32,r*2,24,\"#0a0e20e8\");label(c,prompt,cx,cy+48,11,col);\n }\n const radius=hi?39:narrow?45:58;\n radar(c,w,16+radius,15+radius,radius);\n const x=radius*2+30;\n c.shadowBlur=4;c.shadowColor=\"#080817\";\n label(c,w.room>=0?places[w.room].toUpperCase():w.clue===4?\"FINAŁ\":(\"DOWÓD 0\"+(w.clue+1)+\" / 04\"),x,31,10,gold,\"left\");\n c.font=\"800 \"+(narrow?13:17)+\"px Arial\";c.fillStyle=\"#fff7df\";c.textAlign=\"left\";\n c.fillText(nTask(w),x,51,max(106,W-x-(W\u003c381?81:136)));\n if(w.room>=0)label(c,\"★ \"+w.relics.length+\"/6\",x+75,72,11,gold,\"left\");\n for(let j=0;j\u003c(w.hard?2:3);j++)rect(c,x+j*23,62,19,5,j\u003cw.health?red:\"#3e3348\");\n rect(c,x,73,65,2,\"#242b3f\");rect(c,x,73,65*w.stamina,2,teal);\n if(!narrow)label(c,\"ROLKI   \"+w.film.length+\" / 5     •     \"+w.points+\" PKT\",W-18,80,11,gold,\"right\");\n if(!touch||!hi)label(c,w.negative?\"NEGATYW     /     55 mm\":\"AURORA     /     35 mm\",cx,H-(touch?19:15),10,w.negative?teal:\"#fff1ca\");\n c.shadowBlur=0;\n if(w.flash>0||w.warp>0){\n   c.save();c.globalAlpha=max(w.flash*3.2,w.warp*1.65);rect(c,0,0,W,H,w.warp?teal:\"#fff8de\");c.restore();\n }\n}\n\n\nconst $=id=>document.getElementById(id);\nconst root=$(\"city\"),hud=$(\"visor\"),ctx=hud.getContext(\"2d\"),camera=cameraArt(),keys=new Set();\nlet canvas=$(\"world\"),draw=null,isGPU=false,scene=null,w=nGame(),interest=false,touch=matchMedia(\"(pointer:coarse)\").matches;\nlet look=null,stick=null,joyX=0,joyZ=0,autoRun=false,manual=false,photo=[],bestScore=0,hard=false;\nlet dirty=true,quality=1,prev=0,frames=0,countFrom=0,slow=0,reduceMotion=matchMedia(\"(prefers-reduced-motion:reduce)\").matches;\nlet sound=null,music=0,active=false,audioBus=null,dragOnly=false;\ntry{bestScore=Number(localStorage.getItem(nRecord))||0;}catch{}\nfunction beep(seq,duration=.08,volume=.05,type=\"sine\"){\n if(!sound||!active||sound.state!==\"running\")return;\n for(let i=0;i\u003cseq.length;i++){\n   const at=sound.currentTime+i*duration*.71,o=sound.createOscillator(),v=sound.createGain();\n   o.type=type;o.frequency.value=seq[i];\n   v.gain.setValueAtTime(.0001,at);v.gain.exponentialRampToValueAtTime(volume,at+.013);\n   v.gain.exponentialRampToValueAtTime(.0001,at+duration);\n   o.connect(v);v.connect(audioBus);o.start(at);o.stop(at+duration+.01);\n }\n}\nfunction fx(what){\n const notes={warn:[594,810],snap:[185,1110,174],proof:[220,880,440,523,659,987],hit:[145,84,66],jump:[185,247,370,740],land:[70,55],won:[261,392,523,659,784,1046],foot:[81]};\n if(notes[what])beep(notes[what],what===\"snap\"?.038:what===\"won\"?.23:what===\"foot\"?.075:.097,what===\"foot\"?.034:.09,what===\"foot\"||what===\"land\"?\"sine\":\"triangle\");\n}\nfunction toggleSound(){\n try{\n   if(!sound){sound=new AudioContext();audioBus=sound.createGain();audioBus.gain.value=.8;audioBus.connect(sound.destination);}\n   active=!active;if(active){void sound.resume();beep([392,587,784]);}else void sound.suspend();\n   $(\"sound\").setAttribute(\"aria-pressed\",String(active));\n }catch{$(\"sound\").hidden=true;}\n}\nfunction fallback(){\n const target=document.createElement(\"canvas\");target.id=\"world\";canvas.replaceWith(target);canvas=target;\n isGPU=false;draw=software(canvas.getContext(\"2d\",{alpha:false}),scene);dirty=true;\n}\nfunction setup(){\n if(!scene)scene=town();\n try{\n   const gl=canvas.getContext(\"webgl\",{antialias:false,alpha:false,depth:true,powerPreference:\"high-performance\"});\n   if(!gl){fallback();return;}\n   draw=nRenderer(gl,scene);isGPU=true;\n   canvas.addEventListener(\"webglcontextlost\",e=>{e.preventDefault();pause();fallback();});\n }catch{fallback();}\n}\nfunction fit(){\n const W=root.clientWidth,H=root.clientHeight;\n const k=isGPU?min(1.75,devicePixelRatio||1,Math.sqrt(1760000/(W*H)))*quality:min(480/W,350/H);\n canvas.width=max(1,Math.round(W*k));canvas.height=max(1,Math.round(H*k));\n const r=min(2,devicePixelRatio||1);hud.width=Math.round(W*r);hud.height=Math.round(H*r);\n ctx.setTransform(r,0,0,r,0,0);dirty=false;\n}\nfunction snap(index){\n const c=document.createElement(\"canvas\");c.width=640;c.height=396;\n const u=c.getContext(\"2d\"),x=canvas.width,y=canvas.height,ratio=min(x/640,y/396);\n u.drawImage(canvas,(x-640*ratio)*.5,(y-396*ratio)*.5,640*ratio,396*ratio,0,0,640,396);\n rect(u,0,327,640,69,gradient(u,0,327,0,396,\"#10102100\",\"#080714de\"));\n label(u,\"0\"+(index+1)+\"   /   \"+nClues[index].name.toUpperCase(),22,373,17,\"#ffdfa0\",\"left\");\n label(u,(w.t.toFixed(1))+\" s\",615,373,14,\"#fff8dd\",\"right\");\n photo[index]=c;\n}\nfunction poster(){\n if(!photo.length)return;\n const page=document.createElement(\"canvas\");page.width=1370;page.height=1100;\n const c=page.getContext(\"2d\");rect(c,0,0,1370,1100,\"#16111b\");\n label(c,\"NEGATYW.\",36,102,79,\"#fff0d1\",\"left\",900);label(c,\"GALA HOLLYWOOD    /    NOC PREMIERY\",1320,94,23,gold,\"right\");\n for(let i=0;i\u003c4;i++){\n   const x=35+(i%2)*660,y=145+Math.floor(i/2)*419;\n   rect(c,x-3,y-3,646,402,\"#3d3140\");if(photo[i])c.drawImage(photo[i],x,y);\n }\n label(c,w.points+\" PKT     /     \"+photo.length+\" Z 4 ŚLADÓW     /     \"+Math.round(w.t)+\" s\",36,1050,26,gold,\"left\");\n const a=document.createElement(\"a\");a.href=page.toDataURL();a.download=\"Negatyw-kontaktowka.png\";a.click();\n}\nfunction resetInput(){\n keys.clear();look=stick=null;joyX=joyZ=0;autoRun=false;w.trigger=w.jump=false;\n $(\"run\").setAttribute(\"aria-pressed\",\"false\");$(\"pad\").firstElementChild.style.transform=\"\";\n}\nfunction releaseMouse(){if(document.pointerLockElement===hud)document.exitPointerLock?.();}\nfunction grabMouse(){\n if(touch||dragOnly||!hud.requestPointerLock)return;\n try{const p=hud.requestPointerLock();if(p&&p.catch)p.catch(()=>{dragOnly=true;});}catch{dragOnly=true;}\n}\nfunction sync(){\n const play=w.phase===\"play\",menu=w.phase===\"menu\",paused=w.phase===\"pause\";\n $(\"story\").hidden=play||menu;$(\"intro\").hidden=!menu;$(\"hint\").hidden=!menu;\n $(\"bar\").hidden=!(play||menu);$(\"pause\").hidden=!play;$(\"strip\").hidden=!play||touch;$(\"touch\").hidden=!play||!touch;\n $(\"best\").textContent=bestScore?\"Twój rekord  /  \"+bestScore+\" pkt\":\"4 dowody   •   6 wnętrz   •   1 noc\";\n $(\"info\").hidden=true;$(\"meter\").textContent=\"\";\n if(!play){resetInput();releaseMouse();}\n if(!(play||menu)){\n   const end=w.phase===\"win\";\n   $(\"chapter\").textContent=manual?\"INSTRUKCJA\":paused?\"PAUZA   /   AKTA SPRAWY\":end?\"DOWODY DOSTARCZONE\":\"PAPARAZZI WYGRALI\";\n   $(\"heading\").textContent=manual?\"Jak grać?\":paused?\"Twoje śledztwo\":end?\"Premiera uratowana.\":\"Jutro na okładce.\";\n   $(\"recap\").textContent=manual?\"Zdobądź cztery dowody, wywołaj film przy furgonetce i zanieś go do kina Royale.\":paused?(w.developed?\"Zanieś wywołane zdjęcia do kina i unikaj światła śmigłowca.\":w.clue?nClues[w.clue-1].desc:\"Idź do limuzyny. Wyceluj w złoty romb i sfotografuj złodzieja.\"):(end?\"Twoje zdjęcia oczyściły Cię z zarzutów. \":\"Paparazzi zdążyli opublikować Twoje zdjęcia. \")+w.points+\" pkt • \"+Math.round(w.t)+\" s • \"+w.film.length+\"/5 rolek\";\n   $(\"guide\").hidden=!manual&&!paused;\n   $(\"next\").textContent=manual?\"Wejdź do miasta\":paused?\"Wznów\":!end&&w.checkpoint?\"Od ostatniego dowodu\":\"Kolejna próba\";\n   if(!manual)$(\"recap\").textContent+=\"   •   Pamiątki \"+w.relics.length+\"/6\";\n   $(\"album\").hidden=!photo.length;\n   $(\"shots\").replaceChildren();\n   for(let i=0;i\u003cphoto.length;i++){\n     const figure=document.createElement(\"figure\"),img=document.createElement(\"img\"),caption=document.createElement(\"figcaption\");\n     img.src=photo[i].toDataURL(\"image/jpeg\",.88);img.alt=nClues[i].name;caption.textContent=img.alt;figure.append(img,caption);$(\"shots\").append(figure);\n   }\n   $(\"story\").scrollTop=0;\n }\n dirty=true;prev=0;frames=0;countFrom=0;\n}\nfunction start(){\n w=nGame(hard);music=0;w.phase=\"play\";manual=false;photo=[];resetInput();sync();root.focus({preventScroll:true});if(active)void sound.resume();grabMouse();\n nSay(w,touch?\"Podejdź do limuzyny lewym kciukiem. Prawym wyceluj w romb.\":hard?\"W • Podejdź do limuzyny. Włącz Negatyw (Q), wyceluj i wciśnij E.\":\"W • Podejdź do limuzyny. Wyceluj w złoty romb i wciśnij E.\",4.2);\n}\nfunction pause(){\n if(w.phase!==\"play\")return;\n w.phase=\"pause\";manual=false;sync();\n}\nfunction resume(){\n if(w.phase===\"lose\"&&w.checkpoint){\n   w=fromCheckpoint(w);photo=photo.slice(0,w.clue);\n }else if(w.phase!==\"pause\"||manual)return start();\n w.phase=\"play\";sync();root.focus({preventScroll:true});if(active)void sound.resume();grabMouse();\n}\nfunction toggle(){\n if(w.phase!==\"play\")return;\n w.negative=!w.negative;w.lock=0;beep(w.negative?[264,528]:[528,264],.1);\n if(w.negative&&w.clue>=2&&w.clue\u003c4&&w.p.y\u003c2)nSay(w,\"Spójrz w górę. Zdjęcie turkusowego rombu przenosi na dach.\",3.1);\n else if(w.clue===0)w.until=0;\n}\nasync function full(){\n try{\n   if(document.fullscreenElement)await document.exitFullscreen();\n   else if(root.requestFullscreen)await root.requestFullscreen();\n   else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen();\n   else throw Error();\n }catch{window.parent.postMessage(\"negative-expand\",\"*\");}\n root.focus({preventScroll:true});\n}\n$(\"start\").onclick=start;$(\"next\").onclick=resume;$(\"pause\").onclick=pause;$(\"sound\").onclick=toggleSound;$(\"full\").onclick=full;\n$(\"hard\").onclick=()=>{hard=!hard;$(\"hard\").setAttribute(\"aria-pressed\",String(hard));$(\"hard\").textContent=hard?\"Trudny ✓\":\"Tryb trudny\";};\n$(\"manual\").onclick=()=>{manual=true;w.phase=\"pause\";sync();};\n$(\"back\").onclick=()=>{manual=false;w=nGame(hard);photo=[];sync();};\n$(\"album\").onclick=poster;$(\"focus\").onclick=toggle;\n$(\"run\").onclick=()=>{autoRun=!autoRun;$(\"run\").setAttribute(\"aria-pressed\",String(autoRun));};\n$(\"fire\").onpointerdown=e=>{e.preventDefault();w.trigger=true;};\n$(\"vault\").onpointerdown=e=>{e.preventDefault();w.jump=true;};\nconst pad=$(\"pad\");\nfunction steer(e){\n const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=r.top+r.height/2-e.clientY;\n const d=max(1,Math.hypot(x,z)/(r.width*.34));joyX=x/d/(r.width*.34);joyZ=z/d/(r.width*.34);\n pad.firstElementChild.style.transform=\"translate(\"+x/d+\"px,\"+-z/d+\"px)\";\n}\npad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);stick=e.pointerId;steer(e);};\npad.onpointermove=e=>{if(stick===e.pointerId)steer(e);};\npad.onlostpointercapture=pad.onpointercancel=()=>{stick=null;joyX=joyZ=0;pad.firstElementChild.style.transform=\"\";};\nfunction rotate(dx,dy,k){\n w.yaw=wrapN(w.yaw+dx*k*(1-w.zoom*.28));\n w.pitch=clamp(w.pitch-dy*k*(1-w.zoom*.26),-1.25,1.2);\n}\ndocument.addEventListener(\"mousemove\",e=>{if(document.pointerLockElement===hud&&w.phase===\"play\")rotate(e.movementX,e.movementY,.0023);});\ndocument.addEventListener(\"pointerlockerror\",()=>{dragOnly=true;});\ndocument.addEventListener(\"pointerlockchange\",()=>{if(!document.pointerLockElement&&w.phase===\"play\"&&!dragOnly)pause();});\nhud.oncontextmenu=e=>e.preventDefault();\nhud.onpointerdown=e=>{\n if(w.phase!==\"play\")return;e.preventDefault();root.focus({preventScroll:true});\n if(e.button===2){toggle();return;}\n if(document.pointerLockElement===hud){w.trigger=true;return;}\n if(e.pointerType===\"touch\"&&!touch){touch=true;$(\"touch\").hidden=false;$(\"strip\").hidden=true;}\n hud.setPointerCapture(e.pointerId);look={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};\n};\nhud.onpointermove=e=>{\n if(!look||look.id!==e.pointerId||document.pointerLockElement===hud)return;\n const x=e.clientX-look.x,y=e.clientY-look.y;\n rotate(x,y,touch?.0065:.0049);look.moved+=abs(x)+abs(y);look.x=e.clientX;look.y=e.clientY;\n};\nhud.onpointerup=e=>{if(look?.id===e.pointerId){if(look.moved\u003c7)w.trigger=true;look=null;}};\nhud.onpointercancel=()=>{look=null;};\nwindow.addEventListener(\"keydown\",e=>{\n if(e.ctrlKey||e.altKey||e.metaKey)return;\n const k=e.code;\n if(k===\"KeyF\"&&!e.repeat){void full();return;}\n if((k===\"KeyP\"||k===\"Escape\"||e.key===\"?\")&&!e.repeat){\n   if(w.phase===\"play\")pause();else if(w.phase===\"pause\"&&!manual)resume();return;\n }\n if(w.phase!==\"play\")return;\n if([\"Space\",\"ArrowUp\",\"ArrowLeft\",\"ArrowRight\",\"ArrowDown\"].includes(k))e.preventDefault();\n keys.add(k);if(e.repeat)return;\n if(k===\"KeyQ\")toggle();if(k===\"KeyE\"||k===\"Enter\")w.trigger=true;\n if(k===\"Space\")w.jump=true;\n if(k===\"KeyL\"){dragOnly=!dragOnly;if(dragOnly)releaseMouse();else grabMouse();}\n});\nwindow.addEventListener(\"keyup\",e=>keys.delete(e.code));\nfunction leave(){resetInput();pause();if(sound&&active)void sound.suspend();}\nwindow.addEventListener(\"blur\",leave);\nwindow.addEventListener(\"focus\",()=>{if(active&&interest)void sound.resume();});\ndocument.addEventListener(\"visibilitychange\",()=>{if(document.hidden)leave();});\nwindow.addEventListener(\"message\",e=>{if(e.source===parent&&e.data===\"negative-pause\")leave();});\nwindow.addEventListener(\"resize\",()=>{dirty=true;});\nconst down=k=>keys.has(k)?1:0;\nfunction frame(now){\n requestAnimationFrame(frame);\n if(!interest||document.hidden||!root.clientWidth||!root.clientHeight){prev=0;return;}\n if(!dirty&&![\"menu\",\"play\"].includes(w.phase)){prev=0;return;}\n if(!draw)setup();\n if(!dirty&&prev&&(now-prev\u003c(!isGPU?33:w.phase===\"menu\"?32:0)))return;\n let dt=prev?min(.12,(now-prev)*.001):0;prev=now;\n if(w.phase===\"play\"){\n   if(isGPU){\n     slow=clamp(slow+(dt>.024?1:-.35),0,31);\n     if(slow>=30&&quality>.56){quality*=.83;dirty=true;slow=0;}\n   }\n   const input={x:joyX+down(\"KeyD\")-down(\"KeyA\"),z:joyZ+down(\"KeyW\")-down(\"KeyS\"),run:autoRun||keys.has(\"ShiftLeft\")||keys.has(\"ShiftRight\"),rot:down(\"ArrowRight\")-down(\"ArrowLeft\"),tilt:down(\"ArrowUp\")-down(\"ArrowDown\")};\n   while(dt>0){const step=min(dt,1/90);nTick(w,input,step);dt-=step;}\n   if(w.beep){fx(w.beep);w.beep=\"\";}\n   if(active&&w.t>music){\n     const n=[110,130.81,98,82.4][Math.floor(w.t/4)%4];\n     beep([n,n*1.5,n*2],1.29,.019,\"triangle\");music=w.t+(w.exposure?1.5:3.85);\n   }\n   if(w.phase!==\"play\"){\n     if(w.phase===\"win\"&&w.points>bestScore){bestScore=w.points;try{localStorage.setItem(nRecord,String(bestScore));}catch{}}\n     sync();\n   }\n   $(\"focus\").setAttribute(\"aria-pressed\",String(w.negative));\n   if($(\"fire\").textContent!==nAction(w))$(\"fire\").textContent=nAction(w);\n   $(\"info\").hidden=w.until\u003c=w.t||w.phase!==\"play\";\n   if($(\"info\").textContent!==w.notice)$(\"info\").textContent=w.notice;\n   if(!countFrom)countFrom=now;\n   if(++frames>0&&now-countFrom>950){\n     $(\"meter\").textContent=Math.round(1000*frames/(now-countFrom))+\" FPS\";countFrom=now;frames=0;\n   }\n }else if(!reduceMotion)w.clock+=dt;\n if(dirty)fit();\n const W=root.clientWidth,H=root.clientHeight,v=nView(w,W/H);\n try{draw(w,v,canvas.width,canvas.height,quality);}catch(e){if(!isGPU)throw e;fallback();return;}\n if(w.capture>=0){snap(w.capture);w.capture=-1;}\n paintHud(ctx,w,v,W,H,camera,touch);\n}\nnew IntersectionObserver(es=>{interest=es[0].isIntersecting;prev=0;dirty=true;if(!interest)leave();}).observe(root);\nsync();requestAnimationFrame(frame);\n\n})();\n\u003c/script>\u003c/body>\u003c/html>";
