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
    "Jako Maks musisz odzyskać nagranie, usunąć fałszywy montaż Vox i dotrzeć na galę. Złoty romb wskazuje aktualny cel.",
    "Poruszaj się przez WASD albo lewy drążek. Obracaj kamerę strzałkami lub przeciągając widok. Shift to sprint, C to skradanie, a spacja to skok.",
    "Podejdź do drzwi, postaci albo oznaczonego auta. Naciśnij E lub złoty przycisk. W samochodzie W to gaz, S to hamulec i cofanie, A i D służą do skręcania.",
    "Gdy reporter cię namierza, użyj błysku (Q) lub schowaj się za rogiem. M otwiera mapę i dziennik. Po każdym etapie gra zapisuje postęp na tym urządzeniu."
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
<title>Ostatni błysk • Gala Hollywood</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:root{color-scheme:dark;--gold:#ffda87;--milk:#fff3dc;--panel:#151329f5;--pink:#ff7798}
body{width:100%;height:100vh;margin:0;background:#111127;color:var(--milk);font:15px/1.48 system-ui,Arial,sans-serif;overflow:hidden;user-select:none}
button,input,select{font:inherit;accent-color:var(--gold)}
button,select{display:inline-flex;gap:6px;align-items:center;justify-content:center;min-height:42px;border-radius:12px;padding:10px 17px;border:1px solid #fff3;background:#25223d;color:var(--milk);font-weight:690;cursor:pointer;line-height:1.25}
button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #7df5ff;outline-offset:2px}
button:active{transform:translateY(1px)}
@media(hover:hover){button:hover{filter:brightness(1.19);border-color:#ffda8799}}
button.go{background:var(--gold);color:#281426;border-color:transparent}
button.secondary{background:#131127cf}
button.small{font-size:13px;min-height:34px;padding:7px 12px}
button:disabled{opacity:.55}
[hidden]{display:none!important}
canvas.stage{width:100%;height:100%;position:absolute;inset:0;outline:0;touch-action:none}
#view{cursor:grab}
#top{position:absolute;top:10px;right:11px;display:flex;gap:5px}
#top button,#wide{width:37px;height:37px;padding:0;min-height:37px;background:#14142de8;border-radius:10px}
#wide{position:absolute;top:12px;right:12px;display:grid;place-items:center}
#top:not([hidden])~#wide{top:10px;right:11px}
#top{right:53px}
#top svg,#wide svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8}
#panel{position:absolute;inset:0;overflow:auto;display:flex;padding:clamp(12px,3vw,34px);background:#08071c85;overscroll-behavior:contain}
#panel.home{background:transparent;padding:0 6%}
#panel.dialogue{background:linear-gradient(transparent 8%,#0a0a210a 35%,#070621dc)}
#panel.dialogue article{margin:auto auto 0}
#panel.home article{background:none;box-shadow:none;border:0;margin:auto 0;padding:24px 0;width:min(460px,92%)}
article{margin:auto;width:min(574px,100%);background:var(--panel);border:1px solid #ffdfaa38;border-radius:20px;padding:clamp(19px,3.8vw,38px);box-shadow:0 24px 75px #06021470}
article p{margin:10px 0 16px}
h1,h2,h3{margin:0;line-height:1.05;letter-spacing:-.043em}
h2{font-size:clamp(25px,4vw,39px)}
h3{font-size:20px;margin-top:16px}
small,.eyebrow{display:block;color:var(--gold);font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:800;margin-bottom:10px}
.eyebrow{display:flex;align-items:center;gap:12px;color:#ffe1ad;letter-spacing:.3em}
.eyebrow:before{content:"";width:34px;height:2px;background:#ff658a}
h1{font:italic 1000 clamp(58px,min(9.7vw,15vh),122px)/.86 Arial,sans-serif;letter-spacing:-.083em;transform:skewX(-4deg);margin:20px 0 16px -3px;text-shadow:0 5px #482146}
h1 em{color:var(--pink);font-style:inherit}
.home p{max-width:330px;font-size:clamp(14px,1.8vw,17px);text-shadow:0 1px 5px #08041f;font-weight:500;line-height:1.42}
.home button.go{box-shadow:0 7px 27px #ff9a5540}
.home .row{margin-top:12px}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:18px}
.stack{display:grid;gap:9px}
blockquote{border-left:3px solid var(--pink);background:#ff96b00b;margin:14px 0;padding:10px 14px;border-radius:0 10px 10px 0}
blockquote b{display:block;font-size:12px;color:var(--pink);margin-bottom:5px}
.hint{color:#c6c2da;font-size:13px}
#panel .reply{font-size:clamp(17px,2.4vw,22px);margin:9px 0}
#panel .portrait{float:left;border-radius:50%;width:58px;height:58px;margin:0 14px 8px 0;background:#383053}
.dialogue .row{clear:both;justify-content:flex-end}
.slider{display:grid;grid-template-columns:110px 1fr 40px;gap:10px;align-items:center;margin:14px 0}
input[type=range]{width:100%}
select{max-width:100%}
#track{height:36px;border-radius:8px;background:#3a3349;position:relative;margin:22px 0}
#track span{position:absolute;left:35.5%;width:29%;height:100%;background:#df9941}
#needle{position:absolute;top:-7px;bottom:-7px;width:5px;border-radius:4px;background:white;box-shadow:0 0 12px #fff}
#action{position:absolute;left:50%;transform:translateX(-50%);bottom:33px;max-width:min(420px,85vw);box-shadow:0 5px 25px #0e0a2670}
#keys{position:absolute;bottom:6px;left:0;right:0;text-align:center;pointer-events:none;color:white;text-shadow:0 2px 3px #000;font-weight:600;font-size:12px}
#touch{position:absolute;inset:0;pointer-events:none}
#touch>*{pointer-events:auto;touch-action:none;position:absolute}
#pad{bottom:15px;left:14px;width:104px;height:104px;border:1px solid #fff8;background:#100e265e;border-radius:50%}
#thumb{position:absolute;top:30px;left:30px;width:42px;height:42px;background:#ffe8bfe0;border-radius:50%}
#touch button{width:55px;min-height:48px;font-size:12px;padding:2px;background:#171229cf}
#flash{right:9px;bottom:73px}
#leap{right:69px;bottom:14px}
#rush{right:9px;bottom:14px}
body.mobile #action{bottom:139px;padding:9px 14px;min-height:39px;font-size:13px}
#atlas{display:block;width:min(100%,54vh);height:auto;margin:8px auto}
#journal{max-height:34vh;overflow:auto}
#journal p{border-top:1px solid #fff2;padding-top:8px;font-size:14px}
@media(max-width:570px){
  body{font-size:14px}
  .home h1{font-size:clamp(51px,16vw,80px)}
  #panel.home{background:linear-gradient(90deg,#0c09235c,transparent)}
  .home .row{gap:6px}
  .home button{font-size:13px;padding:9px 12px}
  .home p{max-width:242px}
  #top button,#wide{width:31px;height:32px;min-height:32px}
  #top{right:47px}
  #keys{font-size:10px;padding:0 8px}
  .slider{grid-template-columns:86px 1fr 30px}
}
@media(max-height:430px){
  #panel{padding:10px}
  article{padding:15px 20px}
  h1{font-size:52px;margin:8px 0}
  .home p{font-size:13px;margin:4px 0}
  .home .eyebrow{font-size:10px;margin-bottom:4px}
  #panel.home article{padding:10px 0}
  .row{margin-top:10px}
  body.mobile #action{bottom:18px;max-width:46%}
  button{font-size:13px;min-height:36px;padding:8px 12px}
}
</style>
</head>
<body>
<canvas class="stage" id="sky"></canvas>
<canvas class="stage" id="world"></canvas>
<canvas class="stage" id="view" tabindex="0" aria-label="Ostatni błysk • gra trójwymiarowa"></canvas>
<div id="top" hidden>
<button id="map" aria-label="Mapa i dziennik" title="Mapa i dziennik (M)"><svg viewBox="0 0 24 24"><path d="M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17m6-14v17"/></svg></button>
<button id="pause" aria-label="Pauza" title="Pauza (Esc)"><svg viewBox="0 0 24 24"><path stroke-width="4" d="M8 5v14m8-14v14"/></svg></button>
</div>
<div id="keys" hidden></div>
<div id="touch" hidden>
  <div id="pad"><div id="thumb"></div></div>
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
// Miasto i scenariusz. Numery adresów rosną od plaży na północ.
const PI=Math.PI, TAU=2*PI;
const {sin,cos,abs,min,max,floor,round,sqrt,hypot,atan2}=Math;
const clamp=(v,a,b)=>max(a,min(v,b));
const smooth=(a,b,t)=>a+(b-a)*t;
const rad=a=>atan2(sin(a),cos(a));
const point=(x,z,y=0)=>({x,z,y});
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const offset=(p,x,z,y=0)=>point(p.x+x,p.z+z,(p.y||0)+y);
function randomSeries(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const districts=["Złote Wybrzeże","Wzgórza Miramar","Śródmieście","Neonowa Aleja","Dzielnica Mediów"];
const palette=["#fe9664","#6de4bc","#ffcc65","#ff6596","#67cbff"];
const names=[
  "Latarnia","Przystań 7","Hotel Aurora","Klub Żeglarski","Lody Palma","Ocean FM","Molo",
  "Villa Sol","Poczta","Foto Iris","Warsztat Reno","Targ Rybny","Archiwum","Kino Fala",
  "Willa Vela","Galeria","Kawiarnia Rosa","Dworzec","Apteka","Klub Éden","Winyle",
  "Ogród Róż","Willa Rity","Pasaż Lux","Grand Hotel","Skyline","Teatr Luna","Drukarnia",
  "Taras Mirage","Muzeum","Sąd","Studio B","Radio Prąd","Montażownia","Wieża Vox",
  "Obserwatorium","Restauracja Oliwa","Lotnisko","Pałac Gali","Dach 39","Plan zdjęciowy","Serwerownia"
];
const sites=names.map((name,i)=>{
  const col=i%7,row=floor(i/7);
  const zone=row===0?0:col<2?1:col>3&&row>=4?4:col>3?3:2;
  const h=[9,7,22,14,25][zone]+(i*17%6)*2;
  const s={i,name,zone,h,...point((col-3)*80,row*80-200)};
  s.front=offset(s,0,-14.5);
  s.back=offset(s,0,14.5);
  s.park=offset(s,-9,-28);
  s.kiosk=offset(s,18,-20);
  s.seat=offset(s,-17,-20);
  s.stop=offset(s,23,-31);
  return s;
});
const cast={
  Ida:["Ida","menedżerka","f"],
  Leon:["Leon","nocny recepcjonista","m"],
  Saba:["Saba","ratowniczka","f"],
  Jan:["Jan","szyper","m"],
  Lila:["Lila","fotografka","f"],
  Rita:["Rita","reżyserka","f"],
  Bruno:["Bruno","mechanik","m"],
  Sara:["Sara","kuratorka","f"],
  Iwo:["Iwo","kurier","m"],
  Ada:["Ada","didżejka","f"],
  Noel:["Noel","portier","m"],
  Olga:["Olga","dźwiękowczyni","f"],
  Nina:["Nina","kaskaderka","f"],
  Eryk:["Eryk","montażysta","m"],
  Wiktor:["Wiktor Kord","właściciel Vox","m"],
  Maks:["Maks","aktor","m"],
  Eliza:["Eliza","prowadząca galę","f"]
};
const talk=(id,who,line,reply,answer,out=false)=>({
  id,who,line,reply,answer,kind:"talk",room:!out,title:"Porozmawiaj • "+cast[who][0]
});
const find=(id,title,detail,room=false)=>({id,title,detail,room,kind:"find"});
const solve=(id,title,question,options,right,detail,room=true)=>({
  id,title,question,options,right,detail,room,kind:"solve"
});
const tune=(id,title,detail,room=true)=>({id,title,detail,room,kind:"tune"});
const road=(x,z,title,kind="pass")=>({pos:point(x,z),title,kind});
const roof=(id,title,detail)=>({id,title,detail,kind:"roof",roof:true});
const ride=(id,title)=>({id,title,kind:"ride"});
const chapters=[
  {
    name:"Kadr bez końca",hour:17,heat:1,
    intro:"Tu Maks. Gram w filmie „Ostatni błysk”. Dziś na gali mamy przekazać diament z planu na aukcję. Tyle że diament zniknął. A portal Vox pokazał zdjęcie, na którym chowam go do kieszeni.",
    call:"Maks, ktoś zabrał z twojego pokoju kartę z nagraniem próby. Bez niej nikt nie uwierzy, że oddałeś kamień. Zacznij od recepcji. Będę na telefonie.",
    steps:[
      talk(2,"Leon","Winda po północy stanęła tylko raz. Na pana piętrze. W księdze mam podpis serwisanta.","Znasz go?","Nie. Zostawił czerwony kwit przy pralni na zewnątrz."),
      find(2,"Podnieś kwit przed hotelem","Na odwrocie ktoś narysował kotwicę i siódemkę. Kwit wystawiono o 00:14."),
      solve(1,"Sprawdź księgę portową","Jaki znak widniał na kwicie z hotelu?",["Kotwica z siódemką","Czarna róża","Dwa klucze"],0,"Jan wynajmuje nabrzeże numer 7. Jest przy latarni."),
      talk(0,"Jan","Ten serwisant? Wyskoczył z motorówki w garniturze. Tak się nie ubiera do naprawy klimatyzacji.","Co miał przy sobie?","Futerał na aparat. Upuścił go przy budce z lodami.",true),
      find(4,"Przeszukaj futerał","Futerał jest pusty. W zaszewce tkwi identyfikator Vox i kluczyk do radiowego wozu."),
      tune(5,"Dostrój radio do pasma Vox","Słychać zlecenie Korda. „Zdjęcie dajcie na okładkę. Kartę zabierze kurier z plaży”."),
      talk(3,"Saba","Widziałam go przy molo. Telefon wypadł mu do piasku, gdy wyciągał kartę.","Możesz go odnaleźć?","Boję ratunkową ściągnęłam na brzeg. Tam zacznij szukać.",true),
      find(6,"Obejrzyj boję przy molo","Obok boi leży mokry telefon z logo Vox. Wyświetlacz błyska i gaśnie.")
    ]
  },
  {
    name:"Sól w obiektywie",hour:18,heat:1,
    intro:"Mam telefon człowieka, który wyniósł kartę. Woda uszkodziła ekran. Zanim znajdę złodzieja, muszę odzyskać jego wiadomości.",
    call:"Znam Lilę z Foto Iris. Kiedyś robiła zdjęcia dla Vox. Jeśli ktoś wie, jak ich podejść, to ona.",
    steps:[
      talk(9,"Lila","Podłączę telefon do czytnika. Brakuje mi tylko starego przewodu do tego modelu.","Gdzie go kupię?","Na targu. Zapytaj o kabel do wagi portowej. Ma identyczną wtyczkę."),
      find(11,"Odbierz przewód z targu","Sprzedawca dorzucił woreczek na mokry telefon. Na kablu nadal wisi metka z ceną."),
      tune(9,"Ustaw napięcie czytnika","Ekran ożywa. Ostatni SMS mówi o czerwonym samochodzie i skrytce z numerem 14."),
      talk(10,"Bruno","Czerwone auto? Tak, wymieniałem w nim szybę. Oj, tu mam jego nagranie z kamery.","Rozpoznajesz kierowcę?","Iwo. Rozwozi zdjęcia po całym mieście. Ostatnio odbierał paczki na poczcie.",true),
      find(8,"Znajdź skrytki kurierskie","Na każdej kłódce jest inny numer. Jedna ma farbę z czerwonego lakieru.",true),
      solve(8,"Otwórz skrytkę kuriera","Który numer był w ostatniej wiadomości?",["7","14","40"],1,"W środku jest paragon z kawiarni Rosa. Ktoś dopisał „Rita, stolik pod zegarem”."),
      talk(16,"Rita","Reżyserowałam tę scenę. Widziałam, jak oddajesz diament. Ktoś wyciął drugą połowę ujęcia.","Masz drugą kopię?","Na planie pracowały dwie kamery. Dokumenty są w mojej willi. Zgubiłam klucz przy kinie."),
      find(13,"Odszukaj klucz Rity","Brelok w kształcie klapsa filmowego. Z tyłu jest adres na wzgórzach.")
    ]
  },
  {
    name:"Dom z widokiem",hour:18.8,heat:2,
    intro:"Rita chce mi pomóc. W jej domu jest plan zdjęć z nazwiskami ekipy. Vox już wie o naszym spotkaniu.",
    call:"Schowaj się za budynkiem, kiedy fotograf zacznie cię namierzać. Błysk na chwilę oślepi całą grupę. W środku możesz odetchnąć.",
    steps:[
      find(22,"Wejdź do willi i zabierz plan zdjęć","Kamera A filmowała mnie. Kamera B patrzyła na sejf. Operatorką była Lila.",true),
      roof(22,"Sprawdź kamerę na dachu","Na podjeździe stoi furgonetka Vox. Tablica kończy się liczbą 83."),
      find(21,"Odszukaj skrzynkę ogrodnika","W środku ktoś ukrył kopię rejestru pojazdów."),
      solve(14,"Porównaj numery w rejestrze","Który samochód stał przy willi?",["Vox 38","Taxi 18","Vox 83"],2,"Wóz należy do Wiktora Korda, szefa Vox. Parkował także przy galerii."),
      talk(15,"Sara","Kord wynajął salę na próbę aukcji. Poprosił o odlew diamentu. Podobno do oświetlenia.","Odlew z czego?","Ze szkła. Został rachunek. Oddałam go do archiwum."),
      find(12,"Zabierz rachunek za replikę","Zamówienie podpisał Kord dzień przed próbą. Zamierzał podmienić kamień.",true),
      tune(7,"Odtwórz sygnał nadajnika Vox","Iwo dostał trasę. Najpierw warsztat, potem drukarnia. Karta jest w jego samochodzie."),
      talk(10,"Bruno","Masz moje klucze. Samochód czeka przed warsztatem. Trzymaj się świecących bram na jezdni.","A jeśli go zgubię?","Znam jego trasę. Przy ostatniej bramie dam ci znać, gdzie skręcił.",true)
    ]
  },
  {
    name:"Czerwone światła",hour:19.4,heat:3,
    intro:"Karta jest w samochodzie Iwa. Muszę dotrzeć do niego przed ludźmi Korda. Bruno pożyczył mi samochód.",
    call:"Podejdź do auta i wsiądź. Przyspieszaj klawiszem W. Hamuj klawiszem S. Skręcaj A i D. Jeśli utkniesz, możesz wysiąść i zabrać inne auto.",
    steps:[
      ride(10,"Wsiądź do auta Bruna"),
      road(40,-160,"Jedź na wschód do pierwszej bramy"),
      road(120,-160,"Trzymaj się wybrzeża"),
      road(120,-80,"Skręć w stronę klubu"),
      road(200,-80,"Podążaj za czerwonym autem"),
      road(200,0,"Przejedź przez Neonową Aleję"),
      road(280,0,"Skręć w prawo za teatrem"),
      road(280,80,"Zatrzymaj się za drukarnią"),
      talk(27,"Iwo","Nie włączaj nagrywania! Chciałem tylko zarobić. Nie wiedziałem, że przez to oskarżą cię o kradzież.","Oddaj mi kartę.","Schowałem ją w projektorze w kinie. Oryginał jest cały, ale Kord ma kopię na serwerze.",true),
      tune(13,"Przewiń taśmę projektora","W skrytce jest skradziona karta. Widać, jak oddaję diament Ninie. Potem film urywa się. Muszę znaleźć drugie ujęcie.")
    ]
  },
  {
    name:"Lista gości",hour:20.3,heat:3,
    intro:"Materiał z karty oczyszcza mnie, lecz teraz podejrzenie spadłoby na Ninę. Nie wydam jej. Muszę zobaczyć, kto otworzył sejf po próbie.",
    call:"Lila schowała drugie nagranie w studiu. Potrzebujesz przepustki. Człowiek, który je wydaje, spędza wieczory w Édenie.",
    steps:[
      talk(19,"Noel","Wstęp za zaproszeniem. Widzę, że ci zależy. Potrzebuję kogoś do obsługi konsolety.","Zastąpię technika.","Przynieś zieloną płytę z Winylów. Ada pozna, że cię przysłałem.",true),
      find(20,"Odbierz zieloną płytę","Na okładce widać zachód słońca. Tytuł płyty to „Fala powrotna”.",true),
      talk(19,"Ada","Brakuje mi odsłuchu w lewej słuchawce. Pomożesz z mikserem?","Umiem ustawiać dźwięk.","Podświetlone pole to właściwy zakres. Zatrzymaj w nim wskazówkę."),
      tune(19,"Zsynchronizuj mikser","Na parkiet wraca bas. Ada wskazuje człowieka z radia, który zostawił ci kopertę w teatrze."),
      find(26,"Otwórz kopertę w garderobie","Zamiast przepustki leży tu kartka. „Jeśli jesteś od Ady, podaj tytuł płyty w Radiu Prąd”.",true),
      solve(32,"Podaj hasło w radiu","Jak nazywała się zielona płyta?",["Fala powrotna","Niebieska fala","Noc nad zatoką"],0,"Ochrona wręcza ci przepustkę i kurtkę technika. Po zmianie stroju trudniej cię rozpoznać."),
      talk(30,"Olga","Wejście główne do Studio B jest obstawione. Dotrzyj tam po dachach. Na tarasie znajdziesz kolejkę serwisową.","Gdzie jest początek trasy?","W wieżowcu Skyline. Wjedź windą na dach.",true),
      roof(25,"Uruchom kolejkę na dachu Skyline","Na linie nad ulicą stoi niewielka gondola. Zawiesia są całe. Możesz ruszać.")
    ]
  },
  {
    name:"Ponad miastem",hour:21,heat:4,
    intro:"Znam drogę do Studio B. Drony Vox przeczesują dachy. W torbie mam już zagłuszacz. Zadziała razem z lampą.",
    call:"Na dachu podejdź do świecącego punktu. Kolejka przeniesie cię nad ulicą. Jeśli zejdziesz na dół, do każdego dachu dojedziesz też windą.",
    steps:[
      { ...roof(25,"Przejedź gondolą do Grand Hotelu",""),kind:"cable",to:24 },
      roof(24,"Odbierz zapasową baterię","Nowa bateria skraca czas oczekiwania na następny błysk."),
      { ...roof(24,"Przejedź gondolą na północ",""),kind:"cable",to:31 },
      roof(31,"Zdejmij blokadę anteny Studio B","Na antenie jest mały nadajnik Vox. Odłączasz go. Zejdź windą do studia."),
      talk(31,"Lila","Wstydzę się, że sprzedałam Kordowi to jedno zdjęcie. Mówił, że to reklama filmu.","Potrzebuję reszty ujęcia.","Złożyłam film z trzech ścieżek. Brakuje dźwięku. Olga przechowuje go w radiu."),
      tune(32,"Oczyść nagranie Olgi","Słychać Korda. „Nina już wyszła. Teraz podmień kamień”. Głos w tle należy do montażysty."),
      talk(33,"Eryk","Byłem wtedy w reżyserce. Nie dotknąłem diamentu! Kamera B nagrała całą podmianę.","Gdzie jest prawdziwy kamień?","W skrytce na planie. Kord chce go zabrać po gali. Nina już po niego poszła."),
      talk(40,"Nina","Mam diament i oryginalną plombę. Włożę go do sejfu na gali. Ty zajmij się kopią Korda.","Nie chcę, żeby oskarżyli ciebie.","Pokaż oba ujęcia, razem z dźwiękiem. Wtedy zobaczą, kto trzymał replikę.",true),
      tune(33,"Połącz oba ujęcia z dźwiękiem","Widać Korda przy sejfie. Zabezpieczasz pełny film w pamięci aparatu. Vox nadal planuje pokazać skrót.")
    ]
  },
  {
    name:"Wydanie specjalne",hour:22,heat:5,
    intro:"Kord chce puścić fałszywy materiał w chwili otwarcia gali. Tylko jego stacja ma kopię zmontowaną tak, by mnie pogrążyć.",
    call:"Kopia jest na serwerze Vox. Najpierw zabezpiecz pełne nagranie w muzeum. Dopiero potem skasuj fałszywy montaż.",
    steps:[
      talk(29,"Sara","Podpiszę protokół odbioru filmu i rachunku. Nikt ich stąd nie zabierze.","Gdzie zostawić nośnik?","W czytelni na końcu sali. Później znajdź Elizę. Tylko ona może zmienić program gali."),
      find(29,"Zdeponuj pełne nagranie","Dostajesz potwierdzenie. Kopia dowodowa jest bezpieczna.",true),
      talk(37,"Eliza","Jeżeli zatrzymasz emisję Vox, pokażę prawdziwy film. Ale Kord już obstawił wieżę.","Znasz inną drogę?","Zapasowe wejście przez drukarnię. Tam znajdziesz identyfikator serwisowy.",true),
      find(27,"Odbierz identyfikator serwisowy","Identyfikator otwiera techniczną część wieży. Na odwrocie jest notatka. „Linia emisyjna 3”.",true),
      solve(34,"Odłącz automatyczną emisję","Którą linię oznaczono na identyfikatorze?",["Linię 1","Linię 2","Linię 3"],2,"Automat milknie. Teraz trzeba usunąć materiał z kolejki w serwerowni."),
      roof(34,"Wyłącz antenę zapasową","Cichnie buczenie anteny. Dzwoni telefon służbowy. Kord czeka w sąsiednim budynku."),
      talk(41,"Wiktor","Spóźniłeś się, Maks. Ludzie pamiętają pierwszą stronę. Sprostowania nikt nie czyta.","A oglądają transmisje na żywo?","Spróbuj. Zanim dojedziesz na galę, wszyscy moi fotografowie będą na twojej drodze."),
      tune(41,"Odszukaj plik emisyjny Vox","Na panelu widać trzy pozycje. Zlecenie Korda ma nazwę „Vox • skrót”."),
      solve(41,"Usuń fałszywą kopię","Który plik chcesz usunąć?",["Archiwum miasta","Vox • skrót","Kronika gali"],1,"Fałszywy film usunięty. Pozostał ostatni krok. Dostarcz aparat Elizie.")
    ]
  },
  {
    name:"Czerwony dywan",hour:23,heat:5,
    intro:"Nina dotarła na galę z diamentem. Eliza czeka na pełny materiał. Vox rzucił na ulice wszystko, co ma.",
    call:"Zamknęli most przy gali. Pojedź objazdem przez port. Zegar ruszy, gdy wsiądziesz. Przy każdej bramie zapiszę twój postęp. Na placu wysiądź i podejdź do Elizy.",
    steps:[
      ride(41,"Wsiądź do samochodu pod serwerownią"),
      road(280,160,"Wyjedź na obwodnicę"),
      road(280,0,"Jedź na południe obok teatru"),
      road(280,-160,"Miń wschodnią blokadę"),
      road(120,-160,"Skręć w stronę portu"),
      road(40,-240,"Zjedź na bulwar przy plaży"),
      road(-120,-240,"Przejedź przez promenadę"),
      road(-280,-240,"Do końca nabrzeża"),
      road(-280,-80,"Jedź na północ przez wzgórza"),
      road(-280,80,"Zgub ostatni patrol"),
      road(-120,80,"Skręć w stronę muzeum"),
      road(-120,160,"Przejedź obok sądu"),
      road(-40,160,"Zaparkuj przy pałacu"),
      talk(38,"Eliza","Wchodzimy na żywo. Mam diament od Niny. Masz nagranie?","Tak. Puść obie kamery, od początku do końca.","Światła na ekran. Panie i panowie, dziś po raz pierwszy zobaczycie całą scenę.",true)
    ]
  }
];
const finale=[
  ["Eliza","Na pierwszym ujęciu Maks oddaje diament Ninie. Oto drugie ujęcie, wykonane chwilę później."],
  ["Nina","Zamykam sejf i wychodzę. Spójrzcie na odbicie w szybie. To Wiktor Kord wkłada do środka szklaną kopię."],
  ["Ida","Policja dostała nagranie i rachunek za replikę. Korda zatrzymano przy wyjściu. Aukcja może się zacząć."],
  ["Maks","Cały dzień uciekałem przed aparatami. Teraz staję obok Niny. Tym razem nikt nie musi wychodzić z kadru."]
];

// Układ ulic, mieszkańcy i ruch. Oś Z wskazuje północ.
const blocks=[];
const props=[];
const wall=(x,z,w,d,h)=>blocks.push({x,z,w:w/2,d:d/2,h});
for(const s of sites){
  wall(s.x,s.z,30,26,s.h);
  for(const sign of [-1,1]){
    const p=offset(s,sign*24,15);
    p.h=5+(s.i*13+(sign+1)*5)%17;
    p.sign=sign;
    p.kind=(s.i+sign+1)%4;
    props.push(p);
    if(p.kind<3)wall(p.x,p.z,10,16,p.h);
  }
}
function nearest(p){
  return sites[clamp(round(p.x/80)+3,0,6)+7*clamp(round((p.z+200)/80),0,5)];
}
function obstruct(x,z,r=.35,y=0){
  if(abs(x)>295-r||z>256-r||z< -274+r)return true;
  const s=nearest({x,z});
  if(abs(x-s.x)<15+r&&abs(z-s.z)<13+r&&y<s.h)return true;
  if(abs(abs(x-s.x)-24)<5+r&&abs(z-s.z-15)<8+r){
    const q=props[2*s.i+(x>s.x?1:0)];
    return q.kind<3&&y<q.h;
  }
  return false;
}
function clearLine(a,b){
  const n=Math.ceil(dist(a,b)/1.7);
  for(let i=1;i<n;i++){
    const t=i/n;
    if(obstruct(smooth(a.x,b.x,t),smooth(a.z,b.z,t),0,smooth(a.y||0,b.y||0,t)))return false;
  }
  return true;
}
// Gruboziarnista siatka nawigacji. Ścieżki są obliczane poza pętlą renderera.
const NW=147,NH=133;
const cell=i=>point(i%NW*4-292,floor(i/NW)*4-272);
const grid=new Uint8Array(NW*NH);
for(let i=0;i<grid.length;i++){
  const p=cell(i);
  grid[i]=+!obstruct(p.x,p.z,1.8);
}
function snap(p){
  const o=clamp(round((p.x+292)/4),0,NW-1)+NW*clamp(round((p.z+272)/4),0,NH-1);
  let k=o,d=Infinity;
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const n=o+i*NW+j;
    if(!grid[n])continue;
    const cost=dist(cell(n),p);
    if(cost<d&&clearLine(p,cell(n))){k=n;d=cost}
  }
  return k;
}
const from=new Int32Array(grid.length),queue=new Int32Array(grid.length);
function route(a,b){
  if(clearLine(a,b))return [a,b];
  const start=snap(a),end=snap(b);
  let head=0,tail=1;
  queue[0]=start;from.fill(-1);from[start]=start;
  while(head<tail&&from[end]===-1){
    const i=queue[head++];
    for(const n of [i+NW,i-NW,i+1,i-1]){
      if(!grid[n]||from[n]!==-1||abs(n%NW-i%NW)>1)continue;
      queue[tail++]=n;from[n]=i;
    }
  }
  if(from[end]===-1)return [a,b];
  const result=[b];
  let prev=0;
  for(let i=end;i!==start;i=from[i]){
    const delta=from[i]-i;
    if(delta!==prev)result.push(cell(i));
    prev=delta;
  }
  result.push(cell(start),a);
  return result.reverse();
}
const professions=[
  ["student informatyki","Notatki mokre, kawa zimna. Rekurencję zrozumiem, jak zrozumiem rekurencję.","Jeśli kiedyś otworzą AGH nad morzem, przenoszę się jutro."],
  ["kurierka","W tej uliczce są dwa numery siedem. Kto to wymyślił?","Mam do oddania paczkę. Potem idę na koncert."],
  ["muzyk uliczny","Stroję gitarę do szumu morza. Dziś fale grają trochę za wysoko.","Na bis zawsze gram coś, czego nikt nie zna."],
  ["lekarka","Wracam po dyżurze. Daj mi jeszcze minutę ciszy.","W automacie jest woda. Warto mieć przy sobie butelkę."],
  ["kwiaciarz","Wożę dziś róże do pałacu. Zamówili dokładnie tysiąc.","Białe dla Niny. Podobno zawsze zostawia jedną na planie."],
  ["turystka","Robię zdjęcia tylko starym szyldom. Ludzie mi ciągle wchodzą w kadr.","O, to ty z tego filmu! Spokojnie, nie wyciągnę telefonu."],
  ["biegacz","Na ostatnim kilometrze zawsze udaję, że goni mnie pies.","Jedno kółko wokół przecznicy i wracam do domu."],
  ["kelnerka","Trzeci raz ktoś prosi o stolik z widokiem na zachód. Mamy okna na wschód.","Została mi jeszcze godzina pracy, a w domu czekają dwa koty."],
  ["taksówkarz","Kiedyś woziłem gwiazdy. Dziś głównie ich walizki.","Te turkusowe przystanki mają całkiem niezłe połączenia."],
  ["florystka","Od rana plotę wianki na afterparty. Wolisz z liści czy z kwiatów?","Na plaży jest świetne światło do zdjęć."],
  ["kinoman","Najlepsze sceny dają po napisach. Dlaczego wszyscy wtedy wychodzą?","W kinie Fala puszczają dziś stare filmy z Katowic."],
  ["reporterka","Kord wycina wszystko, co nie pasuje do tytułu. Dlatego już u niego nie pracuję.","Nie ufaj zdjęciom, na których nie widać drugiej ręki."],
  ["sprzedawca","Kwas chlebowy się skończył. Została woda kokosowa.","Dopiero po gali otwieram drugie stoisko."],
  ["architektka","Pierwszą wieżę w mieście zaprojektowała moja babcia.","Patrz czasem w górę. Te neony to prawdziwe dzieła sztuki."],
  ["wędkarz","Ryby dziś nie biorą. Przynajmniej mewy są zadowolone.","O świcie czasem widzę delfiny tuż przy pomoście."],
  ["wiolonczelistka","Jeszcze jedna próba przed występem i chyba zasnę w futerale.","Wiesz, ile schodów jest w pałacu? Z instrumentem dwa razy więcej."]
];
const first=["Alan","Marta","Kaj","Lucy","Karol","Maja","Dawid","Julia","Paweł","Pola","Oskar","Zoe","Leonard","Laura","Tomek","Iza","Emil","Kinga","Kamil","Ewa","Aleks","Mika","Filip","Zuza","Rafał","Anna","Wojtek","Marysia","Artur","Daria","Olaf","Hania"];
const surnames=["Lis","Sowa","Kruk","Biel","Kot"];
const colors=["#1a2947","#bb384d","#f0b858","#329b9e","#f4dac6","#7473a4","#bc7648","#588076"];
const skin=["#dda17c","#8e5544","#f6c6a0","#ac6b4c","#c18b64"];
const folk=Array.from({length:126},(_,i)=>{
  const s=sites[i%42],a=i%16;
  const home=offset(s,i%2?7:-7,-16);
  const x=i%2?31:-31;
  const loop=[home,offset(s,x,-26),offset(s,x,29),offset(s,-x,29),offset(s,-x,-26),offset(s,11,-24)];
  const j=(i*17+floor(i/42))%6;
  return {...loop[j],loop,j:(j+1)%6,i,name:first[i%32]+" "+surnames[floor(i/32)],job:professions[a],gender:i%2?"f":"m",angle:0,walking:false,wait:i%6,run:0,style:i,home:s};
});
function daily(n,dt){
  const d=dist(n,G.p);
  if(n.wait>0){
    n.wait-=dt;n.walking=false;
    if(d<5)n.angle=bearing(n,G.p);
    if(d<12&&(G.car!==null||G.focus>.25))n.wait=0;
    else return;
  }
  if(d>.9&&d<2.8&&G.car===null&&!G.room&&G.focus<.2){
    n.walking=false;n.angle=bearing(n,G.p);return;
  }
  const b=n.loop[n.j];
  if(dist(n,b)<.6){
    n.wait=n.j===0?16:n.j===5?9:2+n.i%5;
    n.j=(n.j+1)%6;
    return;
  }
  n.walking=true;n.angle=bearing(n,b);
  const speed=d<13&&(G.focus>.2||G.car!==null)?4.9:n.i%16===6?3.5:rain()?2.45:1.55+n.i%4*.17;
  const step=min(dist(n,b),dt*speed);
  n.x+=sin(n.angle)*step;n.z+=cos(n.angle)*step;
}
const traffic=Array.from({length:62},(_,i)=>({
  i,axis:i%2,dir:i%4<2?1:-1,lane:(i*17%7)*80-240,k:(i*93)%560-280,
  hue:colors[i%colors.length],speed:8+i*7%9,...point(0,0)
}));
function driveTraffic(c,dt){
  const red=(floor(G.time/7)+c.axis)%2===0;
  const gap=c.axis?(c.k+280)%80:(c.k+320)%80;
  const stop=red&&(c.dir>0?gap>69&&gap<72:gap<11&&gap>8);
  if(!stop)c.k+=dt*c.dir*c.speed;
  const limit=c.axis?253:290;
  if(abs(c.k)>limit)c.k=-Math.sign(c.k)*(limit-1);
  c.x=c.axis?c.lane+40+c.dir*3:c.k;
  c.z=c.axis?c.k:c.lane-c.dir*3;
  c.angle=c.axis?(c.dir===1?0:PI):c.dir*PI/2;
}
const lobby=point(0,-8),rear=point(0,8),lift=point(7,5),desk=point(-4,3);
const roofExit=s=>offset(s,7,5,s.h);
const roofSpot=s=>offset(s,-6,-5,s.h);
const outdoor=s=>offset(s,5,-21);
function place(t=task()){
  if(t.pos)return t.pos;
  const s=sites[t.id];
  if(t.room)return desk;
  if(t.roof)return roofSpot(s);
  if(t.kind==="ride")return G.cars[t.id];
  return outdoor(s);
}
function goal(){
  const t=task(),s=sites[t.id];
  if(isGate()&&G.car===null&&!G.room&&!G.roof){
    return G.cars.reduce((a,b)=>dist(G.p,a)<dist(G.p,b)?a:b);
  }
  if(G.room){
    if(t.id!==G.room.i)return lobby;
    if(t.roof)return lift;
    return t.room?desk:lobby;
  }
  if(G.roof)return t.roof&&G.roof.i===t.id?place():roofExit(G.roof);
  if(t.room||t.roof)return dist(G.p,s.back)+1<dist(G.p,s.front)?s.back:s.front;
  return place();
}
function here(t=task()){
  if(G.room)return !!t.room&&G.room.i===t.id;
  if(G.roof)return !!t.roof&&G.roof.i===t.id;
  return !t.room&&!t.roof;
}
function instruction(){
  const t=task();
  if(G.car!==null&&!isGate()&&dist(G.p,goal())<11)return "Wysiądź z auta";
  if(G.room&&!here())return t.roof&&G.room.i===t.id?"Wjedź windą na dach":"Wyjdź na ulicę";
  if(G.roof&&!here())return "Zjedź windą na parter";
  if(!here())return "Wejdź • "+sites[t.id].name;
  if(isGate()&&G.car===null)return "Wsiądź do auta przy budynku";
  return t.title;
}
function task(){return chapters[G.ch].steps[G.step]}
function isGate(){return task().kind==="pass"}
function rain(){return G.ch===3||G.ch===6}
function threat(){return chapters[G.ch].heat}
function roadsign(p){
  return districts[nearest(p).zone];
}
function hour(){
  const h=(chapters[G.ch].hour+G.step*.035+min(.25,G.time/10800))%24;
  return String(floor(h)).padStart(2,"0")+":"+String(floor(h*60)%60).padStart(2,"0");
}
function taskName(){
  const t=task();
  return t.title+(t.id!==undefined?" • "+sites[t.id].name:"");
}
function findNear(){
  const p=G.p,t=task(),s=G.room||G.roof||nearest(p);
  const all=[];
  function add(pos,title,act,range=3.1,priority=0){
    const d=dist(p,pos);
    if(d<=range)all.push({d,pos,title,act,priority});
  }
  if(G.car!==null){
    add(p,"Wysiądź z auta",()=>leaveCar());
    return all[0];
  }
  if(here()&&!isGate())add(place(),t.title,mission,3.8,5);
  if(G.room){
    add(lobby,"Wyjdź na ulicę",()=>exitRoom(false));
    add(rear,"Wyjdź na tyły",()=>exitRoom(true));
    add(lift,"Winda na dach",()=>goUp(),3.4,t.roof?3:0);
    add(point(-7,-3),"Zagraj na pianinie",piano,2.4);
    add(point(-7.3,.1),"Obejrzyj pocztówkę",collectPostcard,2.45);
    add(point(5,-3),"Obejrzyj wiadomości",news,2.5);
  }else if(G.roof){
    add(roofExit(s),"Winda na parter",()=>enter(s,"lift"),3.6);
  }else{
    for(const a of sites){
      add(a.front,"Wejdź • "+a.name,()=>enter(a,"front"),3.5,2);
      add(a.back,"Tylne drzwi • "+a.name,()=>enter(a,"back"),3.5,2);
      add(a.kiosk,"Napój • odzyskaj siły",drink,3);
      add(a.seat,"Usiądź i odpocznij",sit,3);
      add(a.stop,"Sprawdź połączenia",bus,3.4);
    }
    G.cars.forEach((v,i)=>add(v,"Wsiądź do auta",()=>takeCar(i),4.4,isGate()?4:1));
    for(const n of folk)add(n,"Rozmawiaj • "+n.name,()=>chat(n),2.85);
  }
  return all.filter(a=>a.title).sort((a,b)=>b.priority-a.priority||a.d-b.d)[0];
}

// Stan gry, punkty kontrolne i przejścia między miejscami.
const saveKey="gala.flash.campaign.3";
const prefKey="gala.flash.prefs.3";
function read(key){
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
function persist(key,data){
  try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
}
const prefs={voice:80,music:36,fx:65,quality:1,hints:true,...read(prefKey)};
let phase="home",checkpoint=read(saveKey),phaseBeforeMap="play";
let path=[],routeWait=0,interact=null,runTime=0,shake=0,glint=0;
let message="",messageTime=0,cut=null,board=null;
const controls={keys:new Set(),stickX:0,stickZ:0,dragX:0,dragY:0};
function initial(){
  const p=offset(sites[2],-4,-28);
  return {
    ch:0,step:0,p,yaw:.265,tilt:.126,time:0,room:null,roof:null,
    energy:100,rep:100,focus:0,safe:8,cool:0,car:null,velocity:0,
    cars:sites.map(s=>({...s.park,angle:PI/2})),
    press:[],spawnIn:4,blind:0,ground:true,speed:0,vy:0,heading:0,walk:0,
    talks:{},albums:[],stamps:[],log:[],best:0,meters:0,timer:0,
    drinkTime:0,disguise:0,lastPhoto:0,failed:0,slow:false,sitting:false,
    lampTime:0,signal:0,chase:0,depart:null,seen:[],courier:null
  };
}
let G=initial();
function valid(c){
  return c&&c.v===3&&chapters[c.ch]?.steps[c.step]&&Number.isFinite(c.p?.x)&&
    Number.isFinite(c.p?.z)&&c.cars?.length===42;
}
function save(){
  const {ch,step,time,p,yaw,car,cars,talks,albums,stamps,log,meters,timer,failed,seen}=G;
  const obj={v:3,ch,step,time,p,yaw,car,cars,talks,albums,stamps,log,meters,timer,failed,seen,
    room:G.room?.i,roof:G.roof?.i};
  checkpoint=JSON.parse(JSON.stringify(obj));
  if(!persist(saveKey,checkpoint))toast("Zapis tylko w tej karcie. Przeglądarka blokuje pamięć.",5);
}
function resumeSave(retry=false){
  if(!valid(checkpoint))return home();
  const c=JSON.parse(JSON.stringify(checkpoint));
  G={...initial(),...c,room:sites[c.room]||null,roof:sites[c.roof]||null};
  G.heading=G.yaw;
  if(retry)G.failed++;
  if(G.ch===7&&G.timer>0)G.timer=max(G.timer,70);
  G.safe=10;
  play();
  resetWay();
  toast(retry?"Wracasz do ostatniego celu. Masz 10 sekund osłony.":instruction(),3);
}
function resetWay(){
  path=[];routeWait=0;interact=null;
  controls.keys.clear();
  controls.dragX=controls.dragY=controls.stickX=controls.stickZ=0;
}
function silence(){
  if(speaking&&window.speechSynthesis)window.speechSynthesis.cancel();
  speaking=false;
}
function transition(next){
  silence();
  phase=next;
  resetWay();
  if(next!=="play"&&document.pointerLockElement)document.exitPointerLock?.();
  drawPanel();
}
function play(){
  transition("play");
  G.safe=max(G.safe,1.35);
  canvas.focus({preventScroll:true});
}
function toast(line,t=3){message=line;messageTime=t}
function fresh(){
  G=initial();
  save();briefing();
}
function briefing(){
  transition("intro");
  tone(220,.45);
  say("Ida",chapters[G.ch].call);
}
function finish(detail){
  if(detail)record(detail);
  tone(510,.14);
  tone(762,.23,.11);
  G.step++;G.rep=min(100,G.rep+9);
  G.safe=max(G.safe,3);
  G.focus=0;
  if(G.step===chapters[G.ch].steps.length){
    if(G.ch===7){
      G.step--;
      G.timer=0;
      dialogue(finale,()=>{
        checkpoint={v:3,won:true};
        persist(saveKey,checkpoint);
        transition("won");
      });
      return;
    }
    G.ch++;G.step=0;G.rep=100;G.safe=9;G.press=[];G.courier=null;
    G.spawnIn=4;G.cool=0;G.focus=0;G.timer=0;
    save();briefing();return;
  }
  if(G.ch===7&&G.step===1)G.timer=210;
  if(G.ch===7&&G.step===13)G.timer=0;
  if(G.ch===3&&isGate())G.courier={...G.p,angle:G.yaw};
  else G.courier=null;
  save();
  play();
  if(isGate())toast(task().title,2.4);
  else toast("Zapisano etap • "+instruction(),3);
}
function record(s){
  G.log.push({ch:G.ch,step:G.step,s});
}
function mission(){
  const t=task();
  if(t.kind==="talk"){
    dialogue([[t.who,t.line],["Maks",t.reply],[t.who,t.answer]],()=>finish(cast[t.who][0]+" • "+t.answer));
  }else if(t.kind==="solve"){
    transition("quiz");
  }else if(t.kind==="tune"){
    board={hits:0,at:0,prob:0,freeze:0,msg:"",angle:0};
    transition("tune");
  }else if(t.kind==="ride"){
    takeCar(t.id);finish("Samochód odebrany.");
  }else if(t.kind==="cable"){
    cut={a:{...G.p},b:roofSpot(sites[t.to]),t:0,to:t.to};
    transition("cable");
  }else discovery();
}
function discovery(){
  dialogue([["Maks",task().detail]],()=>finish(task().detail));
}
function align(){
  if(phase!=="tune"||board.freeze>0)return;
  const good=abs(board.at-.5)<.145;
  if(good){
    board.hits++;tone(520+board.hits*125,.2);
    board.msg="Sygnał złapany";
    if(board.hits===3){discovery();return}
  }else{
    board.msg="Jeszcze raz. Celuj w złoty pasek.";
    tone(135,.2);
  }
  board.freeze=.52;
  drawPanel();
}
function dialogue(lines,done){
  cut={lines,done,i:0};
  transition("dialogue");
  say(...lines[0]);
}
function advance(){
  if(phase==="dialogue"){
    silence();
    if(++cut.i>=cut.lines.length){const cb=cut.done;cut=null;cb()}
    else {drawPanel();say(...cut.lines[cut.i])}
  }else if(phase==="intro"){
    play();toast(G.ch===0?"Podejdź do złotych drzwi. Naciśnij E, żeby wejść.":instruction(),5);
  }else if(phase==="tune")align();
}
function enter(s,door){
  G.room=s;G.roof=null;
  G.p=door==="lift"?point(5,4):point(0,door==="front"?-5.7:5.7);
  G.heading=G.yaw=door==="front"?0:door==="back"?PI:-PI/2;
  settle();
  if(!G.seen.includes(s.i)){G.seen.push(s.i);remember()}
  toast(s.name+" • "+(here()?task().title:"Tu jesteś bezpieczny."),2.3);
}
function settle(){
  G.ground=true;G.vy=0;G.velocity=0;G.tilt=.18;G.focus=0;G.safe=4;
  G.walk=0;G.speed=0;
  resetWay();
  tone(330,.12);
}
function exitRoom(back){
  const s=G.room;
  G.p=offset(s,0,back?17:-17);
  G.room=null;
  G.yaw=G.heading=back?0:PI;
  settle();
}
function goUp(){
  G.roof=G.room;G.room=null;
  G.p=offset(G.roof,6,3,G.roof.h);
  G.yaw=G.heading=bearing(G.p,roofSpot(G.roof));settle();
  toast("Dach • "+G.roof.name+"   /   Powrót windą",3);
}
function takeCar(i){
  G.car=i;G.p={...G.cars[i]};G.heading=G.yaw=G.cars[i].angle;
  G.vy=0;G.ground=true;G.tilt=.21;G.velocity=0;G.safe=3;
  tone(80,.4);
  resetWay();
  toast("W / S • gaz i hamulec    A / D • skręt    E • wysiądź",3);
}
function leaveCar(){
  for(let r=2.7;r<9;r+=1.3)for(let k=0;k<8;k++){
    const a=G.yaw+PI/2+k*PI/4;
    const p=offset(G.p,sin(a)*r,cos(a)*r);
    if(!obstruct(p.x,p.z)){
      G.p=p;G.car=null;G.velocity=0;G.safe=2;resetWay();return;
    }
  }
  toast("Przestaw samochód, żeby otworzyć drzwi.");
}
function chat(n){
  const count=G.talks[n.i]||0;
  let line=n.job[1+count%2];
  if(!count&&rain()&&n.i%3===0)line="Ten deszcz zmyje mi cały plan dnia. Masz parasol?";
  if(G.focus>.12)line="Chyba ktoś cię śledzi. Widzisz ten aparat za rogiem?";
  if(count>=2&&n.i%3===1)line="Znowu się widzimy! Wracam do domu. Mieszkam przy budynku "+n.home.name+".";
  G.talks[n.i]=count+1;remember();
  n.angle=bearing(n,G.p);n.wait=3;
  if(!count)G.rep=min(100,G.rep+6);
  dialogue([[n.name,line,n.gender,n.job[0]]],()=>{
    play();
    if(!count)toast("Nowa znajomość • "+Object.keys(G.talks).length+" / "+folk.length+"   +6 reputacji",2.5);
  });
}
function sit(){
  G.sitting=true;
  G.rep=min(100,G.rep+12);G.energy=100;
  G.p={...nearest(G.p).seat};G.heading=G.yaw=PI;
  transition("rest");
}
function drink(){
  if(G.drinkTime>0){toast("Automat się chłodzi • "+Math.ceil(G.drinkTime)+" s");return}
  G.drinkTime=32;G.energy=100;G.rep=min(100,G.rep+24);
  tone(700,.25);toast("Zimna lemoniada • +24 reputacji i pełny sprint");
}
function piano(){
  [293,369,440,554,493,440,369,329].forEach((v,i)=>tone(v,.45,i*.18));
  toast("Pianino • motyw z filmu „Ostatni błysk”");
}
function news(){
  const text=[
    "Aktor podejrzany o kradzież! Vox publikuje zdjęcie z planu.",
    "Policja szuka świadków na nabrzeżu. Tajemnicza motorówka zniknęła przed świtem.",
    "Niespodziewana kontrola w galerii. Kto zamówił szklany odlew?",
    "Uwaga, kierowcy. Za drukarnią tłoczą się reporterzy.",
    "Radio Prąd nadaje koncert z Édenu. Ada wraca do winyli.",
    "Widzowie dostrzegli ruch gondoli nad hotelem. Wraca stara linia?",
    "Vox zapowiada nocne wydanie. Redaktor naczelny odmówił komentarza.",
    "Nina jest już w pałacu. Aukcja ruszy po przemówieniu Elizy."
  ];
  dialogue([["Eliza",text[G.ch]]],play);
}
function bus(){
  if(isGate()||G.ch===7){toast("Objazd • podczas pościgu autobusy nie kursują.");return}
  transition("bus");
}
function travel(i){
  G.p=offset(sites[i].stop,-3,1);G.yaw=G.heading=0;G.safe=6;G.time+=15;
  G.press=[];G.spawnIn=3;play();toast("Przystanek • "+sites[i].name);
}
function interactNow(){
  if(phase!=="play")return;
  const a=findNear();
  if(a)a.act();
  else toast(instruction()+" • "+Math.ceil(dist(G.p,goal()))+" m",1.6);
}
function gadget(){
  if(phase!=="play")return;
  if(G.cool>0){toast("Lampa gotowa za "+Math.ceil(G.cool)+" s",1.4);return}
  G.cool=G.ch>=6||G.ch===5&&G.step>1?8:12;
  G.lampTime=.28;
  G.focus=0;G.safe=3;
  for(const n of G.press)if(dist(n,G.p)<34||n.type>=3&&G.ch>=5)n.blind=5;
  glint=.4;tone(880,.12);toast(G.ch>=5?"Błysk i zagłuszacz • 3 s osłony":"Błysk • 3 s osłony",1.5);
}
function lookAhead(){
  if(phase!=="play")return;
  const next=path.find(q=>dist(q,G.p)>4)||goal();
  G.yaw=bearing(G.p,next);
  G.tilt=G.car===null?.17:.21;
  if(G.car!==null)G.heading=G.yaw;
}
function jump(){
  if(phase==="play"&&G.ground&&G.car===null&&!G.room){
    G.vy=6.9;G.ground=false;tone(140,.07);
  }
}
function spawn(){
  const p=G.p;
  for(let k=0;k<12;k++){
    const a=G.yaw+(Math.random()-.5)*5;
    const b=offset(p,sin(a)*25,cos(a)*25);
    if(obstruct(b.x,b.z)||!clearLine(p,b))continue;
    const type=G.signal++%threat();
    G.press.push({...b,type,angle:a+PI,alert:8,blind:0,last:{...p},next:0,way:[],seed:Math.random()*6});
    break;
  }
}
function hazards(dt){
  G.spawnIn-=dt;
  const aerial=G.roof!==null;
  if(G.spawnIn<=0&&G.press.length<2+threat()){
    if(!aerial)spawn();
    else if(threat()>=4)G.press.push({...offset(G.p,-10,8),type:3,angle:0,alert:4,blind:0,last:{...G.p},next:0,way:[],seed:0});
    G.spawnIn=max(2.4,6-threat()*.65);
  }
  let risk=0;
  G.press=G.press.filter(n=>dist(n,G.p)<72&&(n.type>=3||abs(n.y-G.p.y)<2));
  for(const n of G.press){
    n.blind-=dt;
    if(n.blind>0)continue;
    const air=n.type>=3;
    const d=dist(n,G.p);
    const seen=d<([18,23,26,30,39][n.type])*(G.slow?.57:1)*(G.ch>=5?.88:1)&&
      (air||clearLine(n,G.p));
    if(seen){n.last={...G.p};n.alert=5;n.way=[]}
    else n.alert-=dt;
    n.next-=dt;
    if(!seen&&n.next<=0&&!air){
      n.way=route(n,n.last).slice(1);n.next=1.5;
    }
    if(n.way[0]&&dist(n,n.way[0])<1.6)n.way.shift();
    const dest=n.way[0]||n.last;
    if(n.alert< -6){n.x+=200;continue}
    if(n.alert<=0)n.angle+=dt*.95;
    else if(d>3||!seen){
      n.angle=bearing(n,dest);
      const v=[2.6,4.7,8.2,6.1,9][n.type]*dt;
      const x=n.x+sin(n.angle)*v,z=n.z+cos(n.angle)*v;
      if(air||!obstruct(x,n.z))n.x=x;
      if(air||!obstruct(n.x,z))n.z=z;
    }
    if(air)n.y=smooth(n.y,G.p.y,dt*2);
    if(!seen||G.safe>0)continue;
    if(d<[12,14,16,19,23][n.type])risk+=.32+.045*n.type;
  }
  G.focus=clamp(G.focus+dt*(risk?min(.92,risk):-.67),0,1);
  if(G.focus>=1){
    G.rep=max(0,G.rep-25);G.safe=6;G.focus=0;G.lastPhoto=2;
    // Reporterzy muszą przesłać materiał. Po zdjęciu nie mogą bez końca iść za graczem.
    G.press=G.press.filter(n=>dist(G.p,n)>27);
    G.spawnIn=5.5;
    glint=.63;shake=.18;tone(95,.42);
    toast("Zdjęcie trafiło do Vox • −25 reputacji. Użyj błysku lub wejdź do środka.",3.4);
    if(!G.rep)transition("fail");
  }
}
function movement(dt){
  const held=k=>controls.keys.has(k);
  let x=+held("KeyD")-held("KeyA")+controls.stickX;
  let z=+held("KeyW")-held("KeyS")+controls.stickZ;
  const turn=+held("ArrowRight")-held("ArrowLeft");
  const pitch=+held("ArrowUp")-held("ArrowDown");
  G.tilt=clamp(G.tilt-controls.dragY*.003-pitch*dt*.8,-.25,.84);
  const drive=G.car!==null;
  let dx=0,dz=0;
  if(drive){
    G.velocity+=dt*(clamp(z,-1,1)*16-G.velocity*(z?.55:2.55));
    G.velocity=clamp(G.velocity,-10,26);
    G.yaw+=dt*clamp(x+turn,-1,1)*(abs(G.velocity)>14?1.55:2.22)*(G.velocity<-.5?-1:1);
    G.heading=G.yaw;G.slow=false;
    dx=sin(G.yaw)*G.velocity*dt;dz=cos(G.yaw)*G.velocity*dt;
  }else{
    G.yaw+=dt*turn*2.35+controls.dragX*.004;
    const size=max(1,hypot(x,z));x/=size;z/=size;
    G.slow=held("KeyC");
    const run=!G.slow&&hypot(x,z)>.1&&(held("ShiftLeft")||held("ShiftRight")||held("Run"))&&G.energy>0;
    if(G.energy<1)G.tired=true;
    if(G.energy>24)G.tired=false;
    const sprint=run&&!G.tired;
    G.energy=clamp(G.energy+dt*(sprint?-6:9),0,100);
    const pace=(G.room?3.9:G.slow?2.45:sprint?8.4:4.7)*dt;
    dx=(x*cos(G.yaw)+z*sin(G.yaw))*pace;
    dz=(z*cos(G.yaw)-x*sin(G.yaw))*pace;
    if(hypot(dx,dz)>.001)G.heading+=rad(atan2(dx,dz)-G.heading)*min(1,dt*15);
  }
  controls.dragX=controls.dragY=0;
  const p=G.p,ox=p.x,oz=p.z;
  if(G.room){
    const free=(x,z)=>!(
      (x< -6.5&&z> -5.3&&z< -3.76)||
      (x>3.37&&x<6.65&&z> -4.85&&z< -3.86)||
      (x< -1.68&&x> -6.3&&z>3.88&&z<5.64)||
      (x>5.16&&z>5.9)||
      (abs(x)>6.9&&z>-.04&&z<5.1)||
      (x< -2.6&&z>6.56)
    );
    if(free(p.x+dx,p.z))p.x=clamp(p.x+dx,-8.6,8.6);
    if(free(p.x,p.z+dz))p.z=clamp(p.z+dz,-8.6,8.6);
  }else if(G.roof){
    p.x=clamp(p.x+dx,G.roof.x-14,G.roof.x+14);
    p.z=clamp(p.z+dz,G.roof.z-12,G.roof.z+12);
  }else{
    const r=drive?1.25:.38;
    if(!obstruct(p.x+dx,p.z,r))p.x+=dx;
    if(!obstruct(p.x,p.z+dz,r))p.z+=dz;
  }
  G.speed=hypot(p.x-ox,p.z-oz)/dt;
  G.meters+=G.speed*dt;
  G.walk+=dt*G.speed*2.1;
  if(drive){
    if(G.speed<abs(G.velocity)*.35)G.velocity*=.65;
    G.cars[G.car]={...p,angle:G.yaw};
  }
  if(!G.ground){
    G.vy-=17*dt;p.y+=G.vy*dt;
    if(p.y<=(G.roof?.h||0)){G.ground=true;p.y=G.roof?.h||0}
  }
}
function tick(dt){
  runTime+=dt;
  if(phase==="tune"){
    if(board.freeze>0)board.freeze-=dt;
    else board.angle+=dt*(2.15+.28*board.hits+.09*G.ch);
    board.at=.5-.48*cos(board.angle);
    return;
  }
  if(phase==="cable"){
    cut.t+=dt/5;
    const t=min(1,cut.t);
    G.p=point(smooth(cut.a.x,cut.b.x,t),smooth(cut.a.z,cut.b.z,t),smooth(cut.a.y,cut.b.y,t)+sin(t*PI)*11);
    G.yaw=G.heading=bearing(cut.a,cut.b);G.tilt=.29;
    if(t>=1){G.roof=sites[cut.to];G.p={...cut.b};settle();finish("Przejazd • "+G.roof.name)}
    return;
  }
  if(phase!=="play")return;
  G.time+=dt;
  messageTime-=dt;shake-=dt;glint-=dt;
  for(const k of ["safe","cool","drinkTime","lampTime","lastPhoto"])G[k]=max(0,G[k]-dt);
  movement(dt);
  if(G.timer>0){
    G.timer=max(0,G.timer-dt);
    if(!G.timer){transition("fail");return}
  }
  for(const n of folk)daily(n,dt);
  for(const c of traffic)driveTraffic(c,dt);
  if(!G.room){
    hazards(dt);
    if(phase!=="play")return;
  }
  if(isGate()&&G.car!==null){
    const target=goal();
    if(G.courier){
      const car=G.courier;
      car.angle=bearing(car,target);
      const f=min(1,dt*14/max(1,dist(car,target)));
      car.x=smooth(car.x,target.x,f);car.z=smooth(car.z,target.z,f);
    }
    if(dist(G.p,target)<10){
      const held=new Set(controls.keys),x=controls.stickX,z=controls.stickZ;
      finish();
      if(isGate()){controls.keys=held;controls.stickX=x;controls.stickZ=z}
      return;
    }
  }
  interact=findNear();
  routeWait-=dt;
  if(routeWait<0){
    path=G.room||G.roof?[{...G.p},goal()]:route({...G.p},goal());
    routeWait=.35;
  }
}

// Obraz jest składany z trzech warstw: nieba, geometrii i optyki.
const $=id=>document.getElementById(id);
const canvas=$("view"),sky=$("sky"),world=$("world");
const ctx=canvas.getContext("2d"),bg=sky.getContext("2d");
let W=960,H=540,pixel=1,C={},dark=0,light=0,fog=[190,133,145],horizon=0;
let gl=null,cpu=null,gpu=null,staticBuffer=null,frameN=0;
const CREAM="#fff1cd",GOLD="#ffcf63",PINK="#ff5879",BLUE="#55e9f2",INK="#111126";
let vertices=new Float32Array(524288),size=0;
const groups=[],colorsByName=new Map();
let staticData=null;
const tx=(x,y,z)=>[x,y,z];
function rgb(col){
  if(typeof col!=="string")return col;
  let c=colorsByName.get(col);
  if(!c){
    const n=parseInt(col.slice(1),16);
    c=[n>>16,(n>>8)&255,n&255];
    colorsByName.set(col,c);
  }
  return c;
}
function blend(a,b,t){
  a=rgb(a);b=rgb(b);
  return a.map((v,i)=>smooth(v,b[i],t));
}
function css(c,a=1){
  const v=rgb(c);
  return "rgba("+round(v[0])+","+round(v[1])+","+round(v[2])+","+a+")";
}
function vert(a,c,f){
  const k=size;
  vertices[k]=a[0];vertices[k+1]=a[1];vertices[k+2]=a[2];
  vertices[k+3]=c[0]*abs(f);vertices[k+4]=c[1]*abs(f);vertices[k+5]=c[2]*abs(f);
  vertices[k+6]=f<0?1:0;size+=7;
}
function tri(a,b,c,col,f=1){
  if(size+21>vertices.length){
    const store=new Float32Array(vertices.length*2);
    store.set(vertices);vertices=store;
  }
  const r=rgb(col);
  vert(a,r,f);vert(b,r,f);vert(c,r,f);
}
function face(a,b,c,d,col,f=1){
  tri(a,b,c,col,f);tri(c,d,a,col,f);
}
function flat(x,y,z,w,d,col,f=1){
  w/=2;d/=2;
  face([x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d],col,f);
}
// Parametry x, z wyznaczają środek podstawy, a y jej wysokość.
function box(x,y,z,w,h,d,col,a=0,lit=false){
  const ca=cos(a),sa=sin(a);
  const u=w*.5*ca,v=-w*.5*sa,m=d*.5*sa,n=d*.5*ca;
  const A=[x-u-m,y,z-v-n],B=[x+u-m,y,z+v-n],D=[x-u+m,y,z-v+n],E=[x+u+m,y,z+v+n];
  const F=[A[0],y+h,A[2]],J=[B[0],y+h,B[2]],K=[D[0],y+h,D[2]],L=[E[0],y+h,E[2]];
  face(A,B,J,F,col,lit?-1:.89);
  face(B,E,L,J,col,lit?-1:.64);
  face(E,D,K,L,col,lit?-1:.72);
  face(D,A,F,K,col,lit?-1:.98);
  face(F,J,L,K,col,lit?-1:1.13);
  if(y>.12)face(A,D,E,B,col,lit?-1:.46);
}
function pole(x,y,z,r,h,col,top=r,N=7,lit=false){
  const cap=tx(x,y+h,z);
  for(let i=0;i<N;i++){
    const a=TAU*i/N,b=TAU*(i+1)/N;
    const A=tx(x+r*sin(a),y,z+r*cos(a)),B=tx(x+r*sin(b),y,z+r*cos(b));
    const F=tx(x+top*sin(a),y+h,z+top*cos(a)),J=tx(x+top*sin(b),y+h,z+top*cos(b));
    face(A,B,J,F,col,lit?-1:.83-.2*sin(a+.7));
    if(top)tri(F,J,cap,col,lit?-1:1.1);
  }
}
function rod(a,b,w,col,f=1){
  const x=b[0]-a[0],z=b[2]-a[2],d=hypot(x,z)||1;
  const u=z/d*w,v=-x/d*w;
  const A=[a[0]-u,a[1],a[2]-v],B=[a[0]+u,a[1],a[2]+v];
  face(A,B,[b[0]+u,b[1],b[2]+v],[b[0]-u,b[1],b[2]-v],col,f);
  face([a[0]-w,a[1]-w,a[2]],[a[0]+w,a[1]+w,a[2]],[b[0]+w,b[1]+w,b[2]],[b[0]-w,b[1]-w,b[2]],col,f*.86);
  face([a[0],a[1]-w,a[2]-w],[a[0],a[1]+w,a[2]+w],[b[0],b[1]+w,b[2]+w],[b[0],b[1]-w,b[2]-w],col,f*.72);
}
function shade(x,y,z,w,d){
  for(let i=0;i<10;i++){
    const a=i/10*TAU,b=a+TAU/10;
    tri([x,y,z],[x+w*sin(a),y,z+d*cos(a)],[x+w*sin(b),y,z+d*cos(b)],"#282036",.65);
  }
}
function model(x,y,z,a){
  const c=cos(a),s=sin(a);
  return (X,Y,Z,w,h,d,col,rot=0,lit=false)=>box(x+c*X+s*Z,y+Y,z+c*Z-s*X,w,h,d,col,a+rot,lit);
}
function cache(x,z,r,lod,build){
  const start=size;
  build();
  groups.push({x,z,r,lod,start:start/7,count:(size-start)/7});
}
function camera(){
  const p=G.p,a=G.yaw,drive=G.car!==null;
  const f=sin(a),g=cos(a),tilt=G.tilt;
  const high=drive?1.62:G.sitting?.8:G.slow?1:1.38;
  let arm=drive?8.6:G.room?3.5:4.7;
  if(phase==="cable")arm=8;
  const valid=d=>{
    const x=p.x-f*d,z=p.z-g*d;
    if(G.room)return abs(x)<9.7&&abs(z)<9.7;
    return G.roof||phase==="cable"||!obstruct(x,z,.13,p.y+high);
  };
  for(let d=.28;d<arm;d+=.22)if(!valid(d)){arm=max(.08,d-.24);break}
  const angle=tilt+.098;
  const scale=H*(W<H?.75:.9)*(drive?.91:1);
  C={x:p.x-f*arm,z:p.z-g*arm,y:p.y+high+arm*(.085+Math.tan(tilt))+(drive?.4:.23),
    f,g,cs:cos(angle),sn:sin(angle),scale,arm,ox:W*.5,oy:H*.48};
  if(shake>0)C.ox+=sin(runTime*157)*3;
  horizon=C.oy-scale*C.sn/C.cs;
  dark=clamp((chapters[G.ch].hour-17.35)/3.45,0,1);
  light=G.room?.85:1-dark*.48;
  fog=blend("#ffb48e",rain()?"#454462":"#38254f",dark);
}
function project(x,y,z){
  const dx=x-C.x,dy=y-C.y,dz=z-C.z;
  const side=dx*C.g-dz*C.f,front=dx*C.f+dz*C.g;
  const depth=front*C.cs-dy*C.sn;
  if(depth<.12)return null;
  const k=C.scale/depth;
  return {x:C.ox+side*k,y:C.oy-(dy*C.cs+front*C.sn)*k,depth,k};
}
function visible(p,r,limit){
  const dx=p.x-C.x,dz=p.z-C.z,depth=C.f*dx+C.g*dz;
  return depth>-r&&depth<limit+r&&abs(C.g*dx-C.f*dz)<max(0,depth)*(.65*W/C.scale)+r*2;
}
const vs=\`
  attribute vec3 pos;
  attribute vec3 col;
  attribute float neon;
  uniform vec3 eye;
  uniform vec4 axes;
  uniform vec4 lens;
  uniform vec3 haze;
  uniform float light;
  varying lowp vec3 tint;
  varying mediump vec3 ground;
  void main(){
    vec3 d=pos-eye;
    float x=d.x*axes.y-d.z*axes.x;
    float z=d.x*axes.x+d.z*axes.y;
    float depth=z*axes.z-d.y*axes.w;
    float height=d.y*axes.z+z*axes.w;
    gl_Position=vec4(x*lens.x+depth*lens.z,height*lens.y+depth*lens.w,depth*1.0004-.18,depth);
    vec3 rgb=col*mix(vec3(light,light,.17+.86*light),vec3(1.13),neon);
    ground=pos;
    tint=mix(rgb,haze,smoothstep(23.,174.,length(d.xz))*.96)/255.;
  }
\`;
const fs=\`precision mediump float;
varying lowp vec3 tint;
varying mediump vec3 ground;
uniform mediump float weather;
void main(){
  vec3 c=tint;
  if(ground.y<0.03){
    vec2 g=ground.xz;
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
    if(ground.y<-.05){
      vec2 curb=abs(mod(g+vec2(0.,40.),80.)-40.);
      float offset=min(curb.x,curb.y);
      float streak=abs(offset-3.1);
      c+=vec3(.11,.076,.065)*(1.-smoothstep(.0,1.8,streak))*(.36+weather*.55);
      c+=vec3(.09,.053,.08)*weather*(.45+.4*sin(g.x*.81+g.y*.7));
      c+=(grain-.5)*.032;
    }else if(ground.y>.01){
      vec2 uv=fract(g*.5);
      float paving=min(uv.x,uv.y);
      c*=.93+.07*smoothstep(0.,.042,paving);
      c+=(grain-.5)*.019;
    }
  }
  gl_FragColor=vec4(c,1.);
}\`;
function setupRenderer(){
  gl=world.getContext("webgl",{antialias:true,alpha:true,preserveDrawingBuffer:false});
  if(!gl){cpu=world.getContext("2d");return}
  const prog=gl.createProgram();
  function shader(type,src){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog,sh);
  }
  shader(gl.VERTEX_SHADER,vs);shader(gl.FRAGMENT_SHADER,fs);
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const uniforms=["eye","axes","lens","haze","light","weather"].map(k=>gl.getUniformLocation(prog,k));
  const attr=["pos","col","neon"].map(k=>gl.getAttribLocation(prog,k));
  const dynamic=gl.createBuffer();
  staticBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,staticData,gl.STATIC_DRAW);
  function bind(buf){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    attr.forEach((v,i)=>{
      gl.enableVertexAttribArray(v);
      gl.vertexAttribPointer(v,i===2?1:3,gl.FLOAT,false,28,i*12);
    });
  }
  gpu=list=>{
    gl.viewport(0,0,world.width,world.height);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(uniforms[0],C.x,C.y,C.z);
    gl.uniform4f(uniforms[1],C.f,C.g,C.cs,C.sn);
    gl.uniform4f(uniforms[2],2*C.scale/W,2*C.scale/H,2*C.ox/W-1,1-2*C.oy/H);
    gl.uniform3fv(uniforms[3],fog);
    gl.uniform1f(uniforms[4],light);
    gl.uniform1f(uniforms[5],rain()?1:0);
    bind(staticBuffer);
    for(const g of list)gl.drawArrays(gl.TRIANGLES,g.start,g.count);
    bind(dynamic);
    gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,size),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,size/7);
  };
}
// Zapasowa rasteryzacja z buforem głębokości dla urządzeń bez WebGL.
let pixels,depths,packed;
function software(list){
  const w=world.width,h=world.height,s=w/W,t=h/H;
  if(!pixels||pixels.width!==w||pixels.height!==h){
    pixels=cpu.createImageData(w,h);
    packed=new Uint32Array(pixels.data.buffer);
    depths=new Float32Array(w*h);
  }
  packed.fill(0);depths.fill(0);
  function pt(v,k){
    const x=v[k]-C.x,y=v[k+1]-C.y,z=v[k+2]-C.z;
    const f=C.f*x+C.g*z;
    return [(C.g*x-C.f*z)*C.scale*s,(y*C.cs+f*C.sn)*-C.scale*t,f*C.cs-y*C.sn];
  }
  function rast(a,b,c,col){
    const A=1/a[2],B=1/b[2],D=1/c[2];
    const x=a[0]*A+C.ox*s,y=a[1]*A+C.oy*t;
    const u=b[0]*B+C.ox*s,v=b[1]*B+C.oy*t;
    const m=c[0]*D+C.ox*s,n=c[1]*D+C.oy*t;
    const l=max(0,Math.ceil(min(x,u,m))),r=min(w-1,floor(max(x,u,m)));
    const lo=max(0,Math.ceil(min(y,v,n))),hi=min(h-1,floor(max(y,v,n)));
    if(l>r||lo>hi)return;
    const den=(u-x)*(n-y)-(v-y)*(m-x);
    if(abs(den)<.002)return;
    const q=(n-y)/den,j=(y-v)/den;
    for(let iy=lo;iy<=hi;iy++){
      let beta=((l-x)*(n-y)-(iy-y)*(m-x))/den;
      let gamma=((iy-y)*(u-x)-(l-x)*(v-y))/den;
      for(let ix=l,k=iy*w+l;ix<=r;ix++,k++,beta+=q,gamma+=j){
        if(beta<-.00001||gamma<-.00001||beta+gamma>1.00001)continue;
        const iz=A+(B-A)*beta+(D-A)*gamma;
        if(iz>=depths[k]){depths[k]=iz;packed[k]=col}
      }
    }
  }
  function batch(buf,i,end){
    for(;i<end;i+=21){
      const a=pt(buf,i),b=pt(buf,i+7),c=pt(buf,i+14);
      if(max(a[2],b[2],c[2])<.12)continue;
      const d=clamp(((a[2]+b[2]+c[2])/3-23)/151,0,1);
      const f=d*d*(3-2*d)*.96;
      const k=(buf[i+6]?1.13:light)*(1-f);
      const col=0xff000000|min(255,buf[i+3]*k+fog[0]*f)|
        min(255,buf[i+4]*k+fog[1]*f)<<8|min(255,buf[i+5]*(k+(buf[i+6]?0:.17*(1-light)))+fog[2]*f)<<16;
      if(min(a[2],b[2],c[2])>.12)rast(a,b,c,col);
      else{
        const clipped=[];let prev=c;
        for(const p of [a,b,c]){
          if((p[2]>.12)!==(prev[2]>.12)){
            const t=(.12-prev[2])/(p[2]-prev[2]);
            clipped.push([smooth(prev[0],p[0],t),smooth(prev[1],p[1],t),.12]);
          }
          if(p[2]>.12)clipped.push(p);
          prev=p;
        }
        for(let l=2;l<clipped.length;l++)rast(clipped[0],clipped[l-1],clipped[l],col);
      }
    }
  }
  for(const g of list)batch(staticData,g.start*7,(g.start+g.count)*7);
  batch(vertices,0,size);
  cpu.putImageData(pixels,0,0);
}
function glow(c,x,y,r,col,a){
  if(r<.1)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,css(col,a));g.addColorStop(1,css(col,0));
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function skybox(){
  const y=max(10,horizon);
  const g=bg.createLinearGradient(0,0,0,y+20);
  g.addColorStop(0,css(blend("#413174","#0b102c",dark)));
  g.addColorStop(.58,css(blend("#e16b99","#382756",dark)));
  g.addColorStop(.98,css(fog));g.addColorStop(1,css(fog));
  bg.fillStyle=g;bg.fillRect(0,0,W,H);
  const rnd=randomSeries(888);
  const sx=W*.5+rad(1.21-G.yaw)*C.scale,sy=horizon-H*(dark>.7?.3:.146);
  glow(bg,sx,sy,H*.37,dark>.7?BLUE:"#ff9568",.52);
  bg.fillStyle=dark>.7?"#fbe4f3":"#ffe1a3";
  bg.beginPath();bg.arc(sx,sy,H*(dark>.7?.031:.076),0,TAU);bg.fill();
  for(let i=0;i<150;i++){
    const x=rad(rnd()*TAU-G.yaw)*C.scale+W*.5;
    const h=rnd()*H*.62;
    if(dark>.2){bg.fillStyle=css(CREAM,dark*rnd());bg.fillRect(x,y-h,1.5,1.5)}
    if(i<65){bg.fillStyle=css(blend("#60365f","#202142",dark),.43);bg.fillRect(x,horizon-h*.17,18+h*.08,h*.17+45)}
  }
  if(G.room){bg.fillStyle="#151529";bg.fillRect(0,0,W,H)}
}

// Architektura wybrzeża i umeblowanie.
const facade=["#d6897d","#f0b887","#87abb8","#ab798e","#587699","#c69eac","#e1a378"];
const glass="#293758";
function palm(x,z,h,k){
  const u=x+sin(k)*.76;
  pole(x,0,z,.27,h*.62,"#75473e",.18);
  rod([x,h*.59,z],[u,h,z],.17,"#70423b");
  for(let i=0;i<10;i++){
    const a=2.4*i+k,r=2.4+sin(i+5)*.8;
    const dx=sin(a),dz=cos(a),tip=tx(u+r*dx,h+cos(a*3)*.65-.74,z+dz*r);
    const p=tx(u,h,z),b=tx(u+r*.47*dx,h+.5,z+dz*r*.47);
    const left=tx(b[0]-dz*.46,b[1]-.12,b[2]+dx*.46);
    const right=tx(b[0]+dz*.46,b[1]-.12,b[2]-dx*.46);
    const col=["#286750","#165552","#528757","#256051"][i%4];
    tri(p,left,b,col);tri(p,right,b,col,.74);
    tri(tip,left,b,col,.78);tri(tip,right,b,col,.58);
  }
}
function lamp(x,z,a){
  const b=model(x,0,z,a);
  b(0,0,0,.32,.54,.32,INK);b(0,.54,0,.13,4.7,.13,INK);
  b(0,5.1,.64,.19,.16,1.43,INK);
  b(0,5,1.18,.44,.12,.76,CREAM,0,true);
}
function building(s){
  const {x,z,i,h}=s,c=palette[s.zone];
  const base=facade[(i*3+s.zone)%7];
  box(x,0,z,30,h,26,base);
  box(x,h,z,30.29,.21,26.29,glass);
  box(x,h+.22,z,28,.08,24,"#a37f81");
  for(let j=4;j<h-1;j+=3.4){
    box(x,j,z,30.12,2,26.12,glass);
    if(i%2)box(x,j-.26,z,30.46,.22,26.46,"#ffe1c1");
  }
  for(const a of [-1,1]){
    box(x+a*14.75,0,z,.8,h,26.26,base);
    box(x+a*14.99,1,z-13.2,.12,h-1,.12,c,0,true);
    box(x,0,z+a*13.1,29,3.54,.12,"#223753");
    box(x,3.64,z+a*14,9,.36,2.7,INK);
    box(x,3.72,z+a*15.37,9,.11,.08,c,0,true);
    box(x,0,z+a*13.32,3.2,3.33,.16,"#554360");
    for(const k of [-1,1])box(x+k*1.67,0,z+a*13.42,.12,3.4,.15,c,0,true);
    box(x,.02,z+a*14.6,3,.08,2.9,i===38?"#e42848":"#45324b");
    box(x+a*14.75,h+.21,z,.28,.74,26,base);
    box(x,h+.21,z+a*12.8,30,.74,.28,base);
  }
  for(let j=-12;j<=12;j+=4){
    if(j===0)continue;
    box(x+j,0,z-13.22,.3,3.62,.36,base);
  }
  box(x+7,h,z+7,4,3.9,3.2,"#5a5e79");
  box(x+7,h+.13,z+5.34,2,3,.18,c,0,true);
  box(x-8,h,z+6,3,1.55,3,"#515671");
  if(i%3===0){
    pole(x-8,h,z+6,.14,7,INK,.08);
    box(x-8,h+7,z+6,.32,.32,.32,PINK,0,true);
  }
  if(i===38){
    flat(x,.062,z-23,5,18,"#bf1946");
    for(const a of [-1,1])for(let n=0;n<6;n++){
      pole(x+3*a,0,z-16-3*n,.12,1.1,GOLD);
      box(x+3*a,1,z-16-3*n,.3,.3,.3,CREAM,0,true);
    }
  }
}
function street(s){
  const {x,z,i}=s,c=palette[s.zone];
  // Miejsca parkingowe, kratki ściekowe, zatoki i krawężniki.
  for(const a of [-1,1]){
    for(let n=0;n<4;n++){
      const X=x+a*(3+n*5.7);
      flat(X,.043,z-28,.08,4.4,CREAM);
      flat(X,.042,z-25.83,1,.08,CREAM);
    }
    for(let k=0;k<8;k++){
      const K=-28+k*8;
      box(x+K,.01,z+32*a,7.93,.105,.35,k%2?"#dbbead":"#d4ad9c");
      box(x+32*a,.01,z+K,.35,.105,7.93,"#c79e95");
      if(k===1||k===6){
        flat(x+K,.012,z+32.8*a,2.1,.63,INK);
        for(let y=-4;y<5;y++)flat(x+K+y*.21,.02,z+32.8*a,.065,.63,"#9f888d");
      }
    }
  }
  const rnd=randomSeries(i+303);
  for(let j=4;j<s.h-1;j+=3.4)for(let k=-13;k<=13;k+=2.6){
    for(const a of [-1,1]){
      const lit=rnd()<.26;
      box(x+k,j+.08,z+a*13.09,2,1.74,.06,lit?"#f7be87":"#44577b",0,lit);
      if(abs(k)<11)box(x+a*15.1,j+.12,z+k,.08,1.68,1.9,rnd()<.3?CREAM:"#495578");
    }
  }
  for(const a of [-1,1]){
    lamp(x+a*31,z-30,PI);lamp(x+a*31,z+30,0);
    for(let k=-1;k<=1;k++){
      palm(x+a*29,z+k*24,5.7+rnd()*3,i+k);
      box(x+a*29,0,z+k*24,1.3,.24,1.3,"#755558");
    }
    for(let k=0;k<4;k++){
      box(x+a*(6+k*2.15),2.7,z-13.7,2.12,.18,1.6,k%2?CREAM:c);
      box(x+a*(6+k*2.15),2.28,z-14.48,2.12,.46,.13,k%2?CREAM:c);
    }
    for(let k=0;k<2;k++){
      const X=x+a*(6+5*k);
      pole(X,.02,z-17,.4,.6,"#a75348",.55);
      pole(X,.61,z-17,.65,1.26,"#38855c",.12);
    }
  }
  const v=s.kiosk;
  box(v.x,0,v.z,1.3,2.1,.86,"#c53353");
  box(v.x,.81,v.z-.44,1,.97,.04,INK);
  for(let n=0;n<4;n++)for(let m=0;m<3;m++)box(v.x-.36+n*.24,1+m*.25,v.z-.48,.16,.2,.08,[BLUE,GOLD,PINK,CREAM][n],0,true);
  box(v.x,.28,v.z-.46,.72,.26,.1,INK);
  const b=s.seat;
  for(let n=-1;n<=1;n++)box(b.x,.5,b.z+n*.22,2.7,.1,.2,"#9f6350");
  for(const a of [-1,1])box(b.x+a,.02,b.z,.17,.48,.56,INK);
  box(b.x,.65,b.z+.31,2.7,.4,.11,"#985946");
  const t=s.stop;
  box(t.x,0,t.z,.14,3,.14,INK);
  box(t.x,2.2,t.z,.93,1,.17,BLUE,0,true);
  box(t.x,2.5,t.z-.12,.6,.35,.08,glass);
  for(let n=0;n<3;n++)box(x-22+n,0,z-9,.91,1,.82,["#3a526a","#396c63","#c4a147"][n]);
  for(let n=0;n<5;n++)box(x+19,.02,z+7+n*2.3,.08,.04,1.7,CREAM);
  for(let k=0;k<8;k++){
    flat(x-35,.043,z-29+k*.72,9,.36,"#cdc4bf");
    flat(x-29+k*.72,.043,z-35,.36,9,"#cdc4bf");
  }
  box(x-31,0,z-31,.14,3.1,.14,INK);
  box(x-31,2.5,z-31,.49,1.26,.46,INK);
}
function buildCity(){
  size=0;
  for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
    const x=j*80,z=k*80;
    cache(x,z,60,210,()=>{
      flat(x,-.09,z,80,80,"#383651");
      if(abs(x)<280&&abs(z)<=240){
        for(let l=-35;l<=35;l+=10)flat(x+l,-.048,z,5,.16,"#f7c581");
      }
      if(abs(z)<=240)for(let l=-35;l<=35;l+=10)flat(x+40,-.042,z+l,.16,5,"#fbd093");
    });
  }
  for(const s of sites){
    cache(s.x,s.z,46,164,()=>{
      flat(s.x,0,s.z,65,65,"#dcc3a9");
      flat(s.x,.018,s.z,63.8,63.8,s.zone===1?"#608776":"#967d83");
      flat(s.x,.026,s.z-23,60,15,"#ac9292");
      building(s);landmark(s);
      for(const q of props.slice(2*s.i,2*s.i+2)){
        if(q.kind<3){
          box(q.x,0,q.z,10,q.h,16,facade[(s.i+q.kind)%7]);
          for(let l=2;l<q.h-1;l+=3)box(q.x,l,q.z,10.11,1.3,16.12,glass);
          box(q.x,q.h,q.z,10.6,.38,16.5,INK);
        }else{
          flat(q.x,.045,q.z,10,16,"#52bcca");
          for(let n=0;n<5;n++)flat(q.x,.05,q.z-6+n*3,9,.08,CREAM);
        }
      }
    });
    cache(s.x,s.z,46,66,()=>street(s));
    if(s.i<7)cache(s.x,-267,52,130,()=>{
      const x=s.x;
      flat(x,.03,-265,80,31,"#ecb882");
      for(let j=0;j<5;j++){
        const u=x-32+j*16;
        pole(u,0,-260,.055,2.4,INK);
        pole(u,2,-260,2,.75,j%2?PINK:BLUE,.12,10);
        flat(u,.06,-263,1.3,3,CREAM);
        palm(u-5,-253,6,j);
      }
      for(let j=0;j<10;j++)flat(x,.05,-284-j*8,80,8.2,j%2?"#238299":"#307b98");
    });
  }
  staticData=vertices.slice(0,size);
  vertices=new Float32Array(400000);size=0;
}
function interior(s){
  const c=palette[s.zone],genre=s.i%6;
  flat(0,0,0,20,20,"#5e414d");
  for(let i=-9;i<=9;i++)flat(i,.012,0,.98,20,i%2?"#8e6257":"#916859");
  flat(0,.023,0,5,18,"#9f254c");
  for(const a of [-1,1]){
    box(a*10,0,0,.16,7,20,"#3d3049");
    box(0,0,a*10,20,7,.16,"#53384d");
    box(0,0,a*9.85,3,3,.15,glass);
    box(0,3,a*9.75,3.1,.15,.15,BLUE,0,true);
    box(a*2.4,.024,0,.08,.02,18,GOLD);
    for(let j=-8;j<=8;j+=4){
      box(a*9.78,.07,j,.2,5,.15,c,0,true);
      box(j,4,a*9.7,3.86,.13,.24,GOLD,0,true);
      if(j!==0){
        box(j,1.1,a*9.76,2.3,2.25,.25,GOLD);
        box(j,1.21,a*9.59,2.1,2.04,.15,colors[(j+8+genre)%8]);
        box(j,1.5,a*9.46,.97,.15,.12,CREAM);
      }
    }
    for(let i=0;i<2;i++){
      const z=1.1+i*3;
      box(a*8,0,z,2,.62,2.5,"#40233a");
      box(a*8,.62,z,2,.25,2.48,c);
      box(a*8.9,.85,z,.32,1,2.48,c);
    }
  }
  box(7,0,7.2,3.4,4,2.5,INK);
  for(const a of [-1,1])box(7+a*.62,0,5.91,1.16,3,.11,"#9691a4");
  box(7,3,5.84,2.4,.13,.1,GOLD,0,true);
  box(-4,0,4.65,4,1,1.4,glass);
  box(-4,1,4.65,4.3,.14,1.56,CREAM);
  box(-4,.32,3.92,3.3,.13,.1,c,0,true);
  box(5,0,-4.32,.25,1.25,.25,INK);
  box(5,1,-4.35,3,1.8,.22,INK);
  box(5,1.14,-4.21,2.7,1.48,.06,glass);
  box(5,1.28,-4.16,2.6,.2,.04,PINK,0,true);
  box(5.74,1.65,-4.16,.63,.61,.04,BLUE,0,true);
  box(-7,0,-4.58,2.9,1.52,1,INK);
  for(let i=0;i<23;i++){
    box(-8.31+.118*i,.88,-3.93,.11,.1,.44,CREAM);
    if(i%7!==2&&i%7!==6)box(-8.25+.118*i,.98,-4.07,.062,.1,.3,INK);
  }
  for(let i=0;i<5;i++){
    const x=-8+i*1.1;
    if([41,34,32,31,33,5,19,9].includes(s.i)){
      box(x,0,7.6,1,3.8,1.1,INK);
      for(let n=0;n<8;n++){
        box(x,.3+n*.4,7,.9,.27,.12,glass);
        box(x+.25,.38+n*.4,6.91,.12,.08,.1,n%3?BLUE:PINK,0,true);
      }
    }else{
      box(x,0,8.3,1,3.6,.7,"#462e37");
      for(let n=0;n<4;n++)for(let m=0;m<4;m++)
        box(x-.36+m*.22,.24+n*.77,7.8,.18,.38+(n+m)%3*.1,.34,colors[(n+m+s.i)%8]);
    }
  }
  for(let i=0;i<4;i++){
    const x=3.7+(i%2)*2.7,z=.4+floor(i/2)*2.7;
    if(s.i===19||s.i===26){
      pole(x,0,z,.73,1.8,INK);
      for(let j=0;j<3;j++)pole(x,.46+j*.46,z,.76,.1,j%2?PINK:BLUE,.76,8,true);
    }else{
      pole(x,0,z,.18,.78,glass);
      pole(x,.78,z,.72,.11,CREAM);
      pole(x,.89,z,.13,.22,c);
      box(x+.31,.91,z,.24,.14,.21,INK);
    }
  }
  for(let i=0;i<7;i++){
    const a=TAU*i/7;
    pole(2*sin(a),4.15,2*cos(a),.12,.75,GOLD,.1,6,true);
  }
}
function vehicle(p,a,color,hero=false){
  const b=model(p.x,p.y||0,p.z,a);
  shade(p.x,.083+(p.y||0),p.z,1.55,2.1);
  b(0,.32,0,2,.59,4.26,color);
  b(0,.86,-.26,1.68,.64,2.34,glass);
  b(0,1.49,-.27,1.75,.12,2,color);
  b(0,.96,1.01,1.86,.12,1.98,color);
  b(0,.47,-2.16,1.9,.3,.15,INK);
  b(0,.48,2.17,1.65,.21,.18,INK);
  b(0,.48,-2.26,.57,.17,.06,CREAM);
  for(const k of [-1,1]){
    b(k*.61,.75,-2.16,.61,.17,.13,PINK,0,true);
    b(k*.68,.82,2.12,.52,.17,.14,CREAM,0,true);
    b(k*.86,.88,-.25,.09,.63,.13,color);
    if(hero)b(k*.33,1.62,-.25,.18,.02,1.9,CREAM);
    for(const j of [-1,1]){
      b(k, .1,j*1.32,.25,.68,.71,"#171525");
      b(k*1.14,.23,j*1.32,.055,.37,.38,"#b6adac");
    }
  }
}
function person(p,a,style,walk=0,role="local",scale=1){
  const y=p.y||0,b=model(p.x,y,p.z,a);
  const hero=role==="hero",guard=role==="press";
  const shirt=hero?(G.ch>=5?"#4cd5ca":"#f2dcc2"):guard?"#311f3b":colors[style%8];
  const skinTone=skin[style%5],coat=hero?"#792441":guard?"#d74044":shirt;
  const crouch=hero&&(G.slow||G.sitting)?.32:0;
  const top=1.5-crouch+(style%4)*.036+.012*sin(runTime*3+style);
  const wave=sin(walk)*.29;
  const trousers=style%3?"#20223c":"#423247";
  shade(p.x,(hero&&!G.ground?G.roof?.h||0:y)+.084,p.z,.47,.33);
  for(const k of [-1,1]){
    const f=hero&&G.sitting?.46:wave*k;
    b(k*.137,.12+max(0,f)*.36,f,.19,.39,.2,trousers);
    b(k*.137,.48-crouch*.6,f*.53,.22,.4,.24,trousers);
    b(k*.137,.03+max(0,f)*.38,f+.06,.23,.14,.35,hero?CREAM:INK);
  }
  b(0,top-.69,0,.53,.66,.34,shirt);
  b(0,top-.66,-.156,.56,.58,.12,coat);
  b(0,top-.04,0,.19,.14,.19,skinTone);
  b(0,top+.05,0,.37,.39,.35,skinTone);
  const hair=["#302032","#592d26","#e7ad61","#23182a"][style%4];
  b(0,top+.37,-.035,.417,.14,.41,hair);
  b(0,top+.21,-.143,.395,style%2?.28:.18,.14,hair);
  if(style%2&&!guard)b(0,top-.045,-.214,.38,.42,.18,hair);
  if(hero||guard)b(0,top+.24,.185,.39,.088,.05,INK);
  else for(const k of [-1,1])b(k*.088,top+.24,.182,.047,.046,.026,INK);
  for(const k of [-1,1]){
    const z=guard?.23:-wave*k;
    b(k*.342,top-.38,z*.47,.157,.35,.194,coat);
    b(k*.34,top-(guard?.34:.59),z,.145,.27,.17,skinTone);
  }
  if(hero){
    b(0,top-.22,-.23,.29,.041,.03,CREAM);
    b(0,top-.305,-.23,.175,.038,.03,GOLD);
    b(.27,top-.74,-.08,.22,.24,.24,INK);
  }
  if(guard){
    b(0,top-.16,.36,.48,.33,.2,INK);
    b(0,top-.09,.52,.18,.16,.23,BLUE,0,true);
    b(-.12,top+.19,.41,.19,.16,.1,CREAM,0,true);
  }else if(!hero&&rain()&&!G.room){
    b(.38,top-.56,.1,.036,1.48,.036,INK);
    pole(p.x,top+.69,p.z,.88,.36,colors[(style+3)%8],.05,9);
  }
}
function aircraft(n){
  const heli=n.type===4,y=n.y+(heli?12:5.7)+sin(runTime*2+n.seed)*.37;
  const b=model(n.x,y,n.z,n.angle);
  if(heli){
    b(0,0,0,2,1.47,4,"#283047");
    b(0,.38,1.74,1.84,.93,1.1,"#7499a2");
    b(0,.74,-3.55,.47,.48,3.8,INK);
    b(0,1.1,-5,.24,1.45,.64,PINK);
    b(0,1.53,0,.16,.54,.16,INK);
    for(let k=0;k<2;k++)b(0,2,0,10,.06,.18,INK,runTime*21+k*PI/2);
    for(const k of [-1,1])b(k,-.4,0,.12,.11,4,INK);
  }else{
    b(0,0,0,1.18,.29,.64,INK);
    for(const k of [-1,1])b(k*.64,.25,0,.89,.06,.13,INK,runTime*31);
  }
  b(0,-.18,.24,.34,.3,.34,n.blind>0?BLUE:PINK,0,true);
}
function mobile(){
  if(G.room){interior(G.room);displayCase(G.room)}
  else{
    for(const s of sites){
      if(!visible(s,43,82))continue;
      box(s.x-31,2.72+(floor(G.time/7)%2)*.62,s.z-31.26,.28,.22,.1,floor(G.time/7)%2?PINK:"#50e9a1",0,true);
    }
    for(let i=0;i<G.cars.length;i++){
      const v=G.cars[i];
      if(G.car!==i&&visible(v,3,81))vehicle(v,v.angle,i%2?BLUE:"#d96142",true);
    }
    for(const v of traffic)if(visible(v,3,82))vehicle(v,v.angle,v.hue);
    if(G.courier)vehicle(G.courier,G.courier.angle,"#ec2543");
    for(const n of folk)if(visible(n,2,cpu?32:55))person(n,n.angle,n.style,n.walking?G.time*9+n.i:0);
    for(const n of G.press){
      if(n.type>=3)aircraft(n);
      else{
        person(n,bearing(n,G.p),2,n.blind?0:G.time*12,"press");
        if(n.type===2){
          const b=model(n.x,n.y,n.z,n.angle);
          for(const k of [-1,1])b(0,.08,k*.74,.25,.65,.59,INK);
          b(0,.57,0,.45,.37,1.6,PINK);
        }
      }
    }
    streetLife();
    const s=nearest(G.p);
    const cat=offset(s,-19+sin(G.time*.43)*3,-17);
    const b=model(cat.x,0,cat.z,cos(G.time*.43)>0?PI/2:-PI/2);
    b(0,.17,0,.23,.24,.61,"#de7f42");
    b(0,.34,.25,.26,.24,.25,"#ef9257");
    b(0,.25,-.35,.067,.41,.07,"#cc7643");
    for(const a of [-1,1]){
      b(a*.086,.55,.25,.07,.1,.11,"#d87a42");
      for(const j of [-1,1])b(a*.086,.026,j*.19,.074,.22,.082,CREAM);
    }
    if(G.p.z< -188){
      for(let i=0;i<12;i++){
        const x=G.p.x+sin(runTime*.24+i)*33,z=-251+cos(runTime*.28+i*2)*22;
        const y=2+abs(sin(i+runTime*.5))*3+max(0,7-hypot(G.p.x-x,G.p.z-z));
        for(const k of [-1,1])tri([x,y,z],[x+k*.6,y+sin(runTime*6+i)*.32,z],[x,y,z+.23],CREAM);
      }
    }
  }
  const t=task();
  if(here()&&t.who)person(place(),bearing(place(),G.p),Object.keys(cast).indexOf(t.who)+1);
  else if(here()&&!isGate()&&t.kind!=="ride"){
    const q=place();
    box(q.x,q.y+.12,q.z,.78,.67,.68,INK);
    box(q.x,q.y+.76,q.z,.82,.13,.74,GOLD,0,true);
  }
  if(G.car!==null)vehicle(G.p,G.heading,"#ef624b",true);
  else if(C.arm>1.06)person(G.p,G.heading,0,G.speed>.1?G.walk:0,"hero");
  if(phase==="cable"){
    box(G.p.x,G.p.y-.16,G.p.z,2.4,.15,2.6,GOLD);
    box(G.p.x,G.p.y+2.55,G.p.z,2.4,.15,2.6,PINK);
    for(const a of [-1,1])for(const k of [-1,1])box(G.p.x+a,G.p.y,G.p.z+k,.09,2.56,.09,GOLD);
  }
}
function scene(){
  camera();skybox();
  size=0;mobile();
  const list=G.room?[]:groups.filter(g=>visible(g,g.r,g.lod*(prefs.quality===0?.73:1)));
  if(gpu)gpu(list);else software(list);
}

// Plakat tytułowy. Warstwy zatoki i ręcznie zbudowana sylwetka auta.
function poster(){
  const c=ctx,w=W,h=H;
  c.clearRect(0,0,w,h);
  const ocean=h*.58;
  const g=c.createLinearGradient(0,0,0,h);
  ["#241b4f","#944072","#fa746e","#ffbf6b","#7c396b","#180f31"].forEach((col,i)=>g.addColorStop([0,.27,.46,.58,.66,1][i],col));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  const x=w*(w<560?.74:.72),y=h*.414,r=min(w*.21,h*.219);
  glow(c,x,y,r*1.78,"#ffaf5e",.96);
  const sg=c.createLinearGradient(0,y-r,0,y+r);
  sg.addColorStop(0,"#fff4c2");sg.addColorStop(1,"#ff9461");
  c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();c.fillStyle=sg;
  c.fillRect(x-r,y-r,2*r,r);
  for(let i=0;i<11;i++)c.fillRect(x-r,y+r*i/11,2*r,r*(.086-i*.005));
  c.restore();
  const rnd=randomSeries(24);
  for(let i=0;i<170;i++){
    const u=rnd()*w,v=rnd()*h*.47;
    if(hypot(u-x,v-y)<r)continue;
    dot(c,u,v,rnd()+.18,css(CREAM,rnd()*.68));
  }
  for(let i=0;i<24;i++){
    const a=rnd()*w,b=h*(.25+rnd()*.25);
    line(c,a,b,a+w*rnd()*.34,b+1,"#fff8d629",rnd()*3);
  }
  for(let row=0;row<3;row++){
    for(let b=0;b<w;){
      const size=(.016+rnd()*.042)*w;
      const height=(.05+rnd()*.29)*h*(.27+.85*min(1,abs(b-x)/r))*(1-row*.14);
      const top=ocean-height;
      const col=["#9c4a6b","#613760","#31204e"][row];
      c.fillStyle=col;c.fillRect(b,top,size,height);
      if(rnd()>.56){
        c.fillRect(b+size*.22,top-9,size*.56,11);
        line(c,b+size*.5,top,b+size*.5,top-26,col,2);
        dot(c,b+size*.5,top-26,1.3,PINK);
      }
      for(let j=top+4;j<ocean-3;j+=6)for(let k=b+3;k<b+size-3;k+=6){
        if(rnd()>.56){c.fillStyle=rnd()>.35?"#ffbb7a95":"#75ebff78";c.fillRect(k,j,3,2)}
      }
      b+=size+1+rnd()*3;
    }
  }
  for(let i=0;i<430;i++){
    const u=rnd()*w,v=ocean+rnd()*h*.2;
    line(c,u,v,u+2+rnd()*w*.055,v,abs(u-x)<r*rnd()?"#ffd89699":"#f5abd455",1+rnd()*1.4);
  }
  poly(c,[0,h*.78,w,h*.66,w,h,0,h],"#18132e");
  for(let i=0;i<6;i++)line(c,0,h*(.8+i*.038),w,h*(.67+i*.025),"#714067",1+i*.36);
  function frond(u,v,sz,lean){
    const dark="#19142f";
    const bx=u+sz*lean;
    poly(c,[bx-sz*.033,h*.78,u-sz*.011,v,u+sz*.011,v,bx+sz*.03,h*.78],dark);
    for(let i=0;i<12;i++){
      const side=i%2?1:-1,reach=sz*(.14+rnd()*.56),lift=sz*(.13+rnd()*.34),dip=sz*(rnd()*.47-.36);
      let px=u,py=v;
      for(let j=1;j<=23;j++){
        const f=j/23,X=u+side*reach*f,Y=v+dip*f-lift*f*(1-f)*2;
        const L=(.4+sin(f*PI))*sz*.1*(1-f*.67);
        line(c,px,py,X,Y,dark,max(.7,sz*.027*(1-f)));
        poly(c,[px,py,X,Y,X+side*L*.44,Y+L*(.8+rnd()*.52)],dark);
        px=X;py=Y;
      }
    }
  }
  frond(w*.52,h*.4,h*.3,-.17);
  frond(w*.966,h*.23,h*.57,.12);
  frond(w*.094,h*.27,h*.42,-.22);
  for(let i=0;i<7;i++){
    const u=x+r*(rnd()-.5)*1.5,v=y-r*.65+r*rnd()*.8;
    line(c,u-5,v-2,u,v+1,INK,1.3);line(c,u,v+1,u+4,v-3,INK,1.3);
  }
  c.save();c.translate(w*.754,h*.77);
  const unit=min(w/1150,h/640);c.scale(unit,unit);
  c.save();c.scale(1,.17);dot(c,0,277,236,"#0e0a20");c.restore();
  const body="#da395d";
  for(const u of [-136,148]){
    dot(c,u,18,42,"#100e23");dot(c,u,18,29,"#6e536e");dot(c,u,18,23,"#191932");
    for(let j=0;j<7;j++)line(c,u,18,u+21*sin(j*.898),18+21*cos(j*.898),"#ae8395",3);
  }
  poly(c,[-230,-10,-210,-38,-106,-51,-39,-99,91,-101,156,-53,220,-40,228,20,196,32,181,-5,166,-20,136,-23,109,-5,101,28,-92,28,-103,-6,-119,-22,-152,-23,-178,-4,-181,22,-230,14],body);
  poly(c,[-98,-51,-35,-94,87,-95,144,-52],"#211b39");
  poly(c,[-89,-55,-33,-92,4,-92,-3,-54],"#634269");
  poly(c,[20,-92,85,-92,139,-55,19,-55],"#75406b");
  poly(c,[-226,-20,120,-44,214,-34,107,-27,-98,-7],"#ff7b71");
  poly(c,[99,-38,220,-40,226,11,101,14],"#21112c");
  line(c,112,-23,214,-26,"#ff3469",12);line(c,113,-24,213,-27,CREAM,2.4);
  rect(c,140,-9,48,15,2,"#fbd99d");label(c,"FLASH",164,-1,10,INK,"center");
  line(c,-215,-26,-185,-30,CREAM,6);
  line(c,-87,23,92,19,"#ffa398",3);
  glow(c,185,-25,93,"#ff2856",.65);
  glow(c,-209,-25,60,"#ffd591",.55);
  c.restore();
  const mask=c.createLinearGradient(0,0,w,0);
  mask.addColorStop(0,"#0b0b22f5");mask.addColorStop(.38,"#150f2a88");mask.addColorStop(.7,"#180e2900");
  c.fillStyle=mask;c.fillRect(0,0,w,h);
}

// Widokówki są opcjonalne. Każda ma osobną historię, którą można przeczytać w aktach.
const postcards=[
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
function collectPostcard(){
  const s=G.room;
  if(!G.albums.includes(s.i)){
    G.albums.push(s.i);
    remember();
    tone(634,.18);
  }
  dialogue([["Maks",postcards[s.i]]],()=>{
    play();toast("Pocztówki • "+G.albums.length+" / 42. Obejrzysz je w dzienniku.");
  });
}
function remember(){
  if(!valid(checkpoint))return;
  checkpoint.albums=G.albums.slice();
  checkpoint.talks={...G.talks};checkpoint.seen=G.seen.slice();
  persist(saveKey,checkpoint);
}
function displayCase(s){
  const b=model(-7.3,0,.1,0);
  b(0,0,0,1.56,1.06,1.4,"#25243f");
  b(0,1.06,0,1.64,.12,1.45,GOLD,0,true);
  b(0,1.18,0,1.23,.84,.09,CREAM,.34);
  b(0,1.24,-.085,1.02,.58,.12,palette[s.zone],.34,true);
  b(0,1.25,-.16,.85,.07,.07,INK,.34);
  const x=4,z=8;
  const stand=model(x,0,z,0);
  stand(0,0,0,4,.32,1.85,"#26243c");
  if([38,15,29,30,22,14].includes(s.i)){
    // Szklana wystawa: pozłacany cokół i obracający się kryształ.
    pole(x,.32,z,.55,.95,GOLD,.39,10);
    for(let i=0;i<8;i++){
      const a=i*PI/4+G.time*.55;
      const A=tx(x+cos(a)*.67,2.1,z+sin(a)*.67);
      const B=tx(x+cos(a+PI/4)*.67,2.1,z+sin(a+PI/4)*.67);
      tri(A,B,tx(x,1.4,z),i%2?BLUE:"#7296ec",-1);
      tri(A,B,tx(x,2.63,z),i%2?CREAM:BLUE,-1);
    }
    for(const a of [-1,1])stand(a*1.52,.32,0,.11,3.8,.11,GOLD);
  }else if([13,26,31,40,33,9].includes(s.i)){
    for(const a of [-1,1]){
      rod([x,.32+1.6,z],[x+a*.77,.32,z+.33],.065,INK);
      pole(x+a*.35,2.3,z,.38,.28,INK);
      stand(.51*a,2.54,0,.8,.71,.23,glass);
      stand(.51*a,2.69,-.12,.42,.42,.04,GOLD);
    }
    stand(0,1.75,0,1.6,.89,.58,INK);
    stand(0,2,-.37,.48,.42,.5,"#5597af");
    stand(0,2,-.65,.31,.31,.06,BLUE,0,true);
  }else if([1,0,3,6,11].includes(s.i)){
    pole(x,.35,z,.12,3,INK);
    tri(tx(x,3.3,z),tx(x,1.04,z),tx(x+1.39,1.04,z),CREAM);
    tri(tx(x-.12,2.74,z),tx(x-.12,1.04,z),tx(x-1.42,1.04,z),PINK);
    stand(0,.47,0,3.5,.51,.71,"#8d4435");
    stand(0,.93,0,3.6,.11,.73,CREAM);
  }else if([4,16,36,19,20,5,32].includes(s.i)){
    for(const a of [-1,1]){
      stand(a*1.36,.32,0,1,1.97,.78,INK);
      for(const h of [.88,1.86]){
        stand(a*1.36,h-.32,-.4,.64,.64,.08,glass);
        stand(a*1.36,h-.18,-.46,.36,.36,.07,PINK,0,true);
      }
    }
    for(let i=0;i<8;i++){
      const h=.2+abs(sin(G.time*3+i*1.2))*.91;
      stand((i-3.5)*.177,.6,0,.122,h,.24,i%2?BLUE:GOLD,0,true);
    }
  }else{
    for(let i=0;i<6;i++){
      const h=.45+(s.i+i*7)%4*.51;
      stand(i*.52-1.34,.32,0,.4,h,.65,facade[(i+s.i)%7]);
      stand(i*.52-1.34,.32+h,0,.43,.09,.67,palette[s.zone],0,true);
    }
  }
}
function landmark(s){
  const x=s.x,z=s.z,y=s.h+.28;
  if(s.i===0||s.i===34||s.i===5||s.i===32){
    const tower=s.i===0;
    for(let i=0;i<5;i++)pole(x,y+i*2,z,tower?3-i*.36:.63,2,i%2?"#e04e52":CREAM,tower?2.64-i*.36:.5,10);
    pole(x,y+10,z,2,.4,INK);
    pole(x,y+10.4,z,1.3,2,GOLD,1.3,8,true);
    pole(x,y+12.4,z,2.2,1.5,PINK,0);
  }else if(s.zone===1){
    for(let k=0;k<8;k++){
      const X=x-12+k*3.4;
      box(X,0,z-13.52,.58,5.9,.68,"#efdbc2");
      box(X,5.69,z-13.52,.97,.45,.97,CREAM);
    }
    tri([x-15,6,z-13.66],[x,11,z-13.66],[x+15,6,z-13.66],"#f0caa9");
    box(x,6,z-13.52,30.6,.54,.91,"#c88575");
  }else if(s.zone===3||s.zone===4){
    for(const a of [-1,1]){
      for(let j=0;j<3;j++)box(x+a*(12-j*.69),0,z-13.43,.2,y-j*2,.24,j%2?BLUE:PINK,0,true);
      box(x+a*12,y,z,1.4,3.2,1.4,"#373551");
    }
    box(x,y+1,z-12,16,4.6,.6,INK);
    for(let n=0;n<11;n++)box(x-6+n*1.2,y+1.6,z-12.4,.6,.4+(n*7+s.i)%6*.45,.2,n%2?PINK:BLUE,0,true);
  }else if(s.zone===0){
    for(const a of [-1,1])for(let n=5;n<s.h;n+=3.4){
      box(x+a*7.7,n,z-14.1,8,.31,2.27,CREAM);
      box(x+a*7.7,n+.75,z-15.15,8,.09,.12,"#825361");
      for(let i=-3;i<=3;i++)box(x+a*7.7+i,n,z-15.15,.06,.75,.07,"#825361");
    }
  }else{
    box(x,y,0+z,9,2,6,glass);
    for(let m=0;m<4;m++)box(x-3+m*2,y+2,z,1.73,.37,4.6,"#82a3b8");
  }
  if(s.i===38){
    for(let j=-4;j<=4;j++){
      box(x+j*3,0,z-14,.75,9,.78,GOLD);
      box(x+j*3,8.7,z-14,1.27,.4,1.27,CREAM);
    }
    box(x,9,z-14,27,.56,1.83,GOLD);
  }
}
function streetLife(){
  for(const n of folk){
    if(!visible(n,2,26))continue;
    const b=model(n.x,0,n.z,n.angle);
    const job=n.i%16;
    if(job===1){
      b(0,.89,-.32,.56,.58,.44,"#db8e26");
      b(0,1.28,-.55,.47,.093,.05,CREAM);
    }
    if(job===2||job===15){
      b(.28,.65,.31,.47,.56,.14,"#d59148");
      b(.28,.86,.4,.19,.19,.04,INK);
      b(.28,1.16,.32,.091,.72,.07,"#7f5244");
    }
    if(job===4||job===9){
      for(let j=0;j<4;j++){
        b(.25+j*.065,.99,.32,.03,.37,.03,"#258859");
        b(.25+j*.065,1.36,.32,.09,.1,.09,j%2?PINK:CREAM);
      }
    }
    if(job===5||job===11)b(.31,1.03,.22,.21,.33,.06,INK);
    if(job===14)b(.32,.08,.23,.038,2.5,.038,"#816941");
    if(job===7)b(.38,1.09,.36,.54,.038,.44,CREAM);
  }
  if(G.p.z< -180){
    for(let i=0;i<7;i++){
      const x=-252+i*78+sin(G.time*.16+i)*5,z=-293-12*cos(i);
      if(abs(x-G.p.x)>105)continue;
      const h=sin(G.time+i)*.3;
      box(x,h,z,8,.9,2.7,"#ffddbc");
      box(x,h+.23,z,8.2,.23,2.76,"#db5455");
      pole(x,h+.8,z,.093,7,INK);
      tri([x,h+7.7,z],[x,h+1.2,z],[x+3.45,h+1.2,z],CREAM);
      tri([x-.2,h+6.6,z],[x-.2,h+1.2,z],[x-3.1,h+1.2,z],i%2?PINK:BLUE);
    }
  }
  if(G.ch===7&&isGate()){
    for(const [x,z] of [[-40,80],[40,80],[120,80],[200,160]]){
      if(!visible({x,z},9,72))continue;
      for(let k=-2;k<=2;k++){
        box(x+k*2,0,z,1.94,1.08,.46,k%2?"#c6484e":CREAM);
        box(x+k*2,1.09,z,.32,.22,.29,sin(G.time*10+k)>0?PINK:INK,0,true);
      }
    }
  }
}
function localDetail(){
  const t=nearest(G.p);
  if(G.room){
    marker(point(-7.3,.1),2.35,"POCZTÓWKA",GOLD,16);
    marker(point(-7,-4),1.78,"PIANINO",CREAM,7);
    return;
  }
  if(G.roof)return;
  for(const s of sites){
    if(dist(s,G.p)>92)continue;
    for(const a of [-1,1]){
      const near=offset(s,a*10,-13.6,1.2);
      if(G.p.z>=s.z-13||dist(G.p,near)>29||!clearLine(G.p,near))continue;
      const pt=project(near.x,near.y,near.z);
      if(!pt||pt.depth<2)continue;
      const w=min(pt.k*3,148),h=w*.44;
      const idx=(s.i+floor(G.time/8)+(a>0?1:0))%6;
      rect(ctx,pt.x-w/2,pt.y-h/2,w,h,3,INK);
      label(ctx,["VOX","GALA","RADIO","LUX","ÉDEN","FALA"][idx],pt.x,pt.y-h*.1,h*.43,idx%2?PINK:BLUE,"center");
      label(ctx,["NA ŻYWO","PREMIERA","106.2 FM","OTWARTE","DZIŚ • ADA","KINO"][idx],pt.x,pt.y+h*.25,h*.2,CREAM,"center");
    }
  }
  if(dist(G.p,t.seat)<9)marker(t.seat,1.4,"ODPOCZNIJ",CREAM);
  if(G.focus>.1||G.car!==null)return;
  const n=folk.find(n=>dist(n,G.p)<12&&dist(n,G.p)>7&&n.wait>0&&n.i%2===0);
  if(!n||!clearLine(n,G.p))return;
  const msg=["Za chwilę egzamin…","Zagram coś?","Róże na galę!","Jeszcze jedno kółko…","Kto zamawiał kurs?","Dwa bilety, proszę!","Zimna lemoniada!","Biorą!"][n.i%16/2];
  marker(n,2.6,msg,CREAM,12);
}

// Oznaczenia w przestrzeni, minimapa i przyrządy.
function rect(c,x,y,w,h,r,col){
  c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function label(c,line,x,y,s,col=CREAM,align="left",weight=700,limit=1000){
  c.textAlign=align;c.textBaseline="middle";
  c.font=weight+" "+s+"px Arial, sans-serif";c.fillStyle=col;
  c.fillText(line,x,y,limit);
}
function dot(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function line(c,x,y,u,v,col,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function poly(c,p,col){
  c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fill();
}
function clockLabel(t){
  return floor(t/60)+":"+String(floor(t%60)).padStart(2,"0");
}
function mapArt(c,x,y,r,full=false){
  const p=G.p,a=full?0:G.yaw;
  const inner=G.room||G.roof;
  const scale=full?r/307:inner?r/24:r/(G.car===null?58:103);
  const center=full?point(0,0):p;
  const pos=q=>{
    const dx=q.x-center.x,dz=q.z-center.z;
    return [x+scale*(dx*cos(a)-dz*sin(a)),y-scale*(dz*cos(a)+dx*sin(a))];
  };
  c.save();
  c.beginPath();
  if(full)c.roundRect(x-r,y-r,2*r,2*r,12);
  else c.arc(x,y,r,0,TAU);
  c.clip();c.fillStyle="#151631";c.fillRect(x-r,y-r,2*r,2*r);
  function block(q,w,h,col){
    const [u,v]=pos(q);
    c.save();c.translate(u,v);c.rotate(-a);
    c.fillStyle=col;c.fillRect(-w*scale/2,-h*scale/2,w*scale,h*scale);c.restore();
  }
  if(full||!inner){
    block(point(0,-299),680,44,"#20637c");
    for(const s of sites){
      if(!full&&dist(s,p)>155)continue;
      block(s,65,65,"#36344b");
      block(s,30,26,css(palette[s.zone],.53));
      if(full)label(c,String(s.i+1),...pos(s),max(9,r*.048),CREAM,"center");
      else{
        dot(c,...pos(s.kiosk),2.3,"#68eead");
        dot(c,...pos(s.stop),2.3,BLUE);
      }
    }
    if(!full){
      for(const v of G.cars)if(dist(v,p)<110)block(v,3.8,3.8,CREAM);
      for(const n of G.press)dot(c,...pos(n),3.7,n.blind>0?BLUE:PINK);
    }
  }else if(G.room){
    block(point(0,0),20,20,"#493c56");
    for(const q of [lobby,rear,lift])dot(c,...pos(q),3.2,BLUE);
  }else block(G.roof,30,26,"#504360");
  let target=goal();
  if(full&&inner){
    target=task().pos||sites[task().id];
  }
  const routeNow=full&&inner?[G.room||G.roof,target]:path;
  if(routeNow.length>1){
    c.beginPath();c.moveTo(...pos(routeNow[0]));
    for(const item of routeNow.slice(1))c.lineTo(...pos(item));
    c.lineWidth=full?2.3:3;c.lineJoin="round";c.strokeStyle=GOLD;c.stroke();
  }
  let [u,v]=pos(target);
  const d=hypot(u-x,v-y);
  if(!full&&d>r-7){u=x+(u-x)*(r-7)/d;v=y+(v-y)*(r-7)/d}
  dot(c,u,v,6,"#261d2d");dot(c,u,v,4,GOLD);
  c.translate(...pos(full&&inner?G.room||G.roof:p));c.rotate(G.yaw-a);
  poly(c,[0,-9,6,7,0,4,-6,7],"#ffffff");c.restore();
  if(!full){
    c.beginPath();c.arc(x,y,r,0,TAU);c.lineWidth=2;c.strokeStyle="#fff3";c.stroke();
  }
}
function marker(q,alt,text,col,cap=42){
  const d=dist(q,G.p);
  if(d>cap)return;
  const p=project(q.x,q.y+alt,q.z);
  if(!p||p.x<16||p.x>W-16||p.y<58||p.y>H-42)return;
  if(!G.room&&!G.roof&&!clearLine(G.p,q))return;
  const w=min(156,12+text.length*6);
  rect(ctx,p.x-w/2,p.y-10,w,20,5,"#101021d9");
  label(ctx,text,p.x,p.y+1,11,col,"center",700,w-6);
}
function lights(){
  if(G.room){
    marker(lift,2.52,"↑ DACH",GOLD,20);
    marker(rear,2.73,"TYLNE DRZWI",BLUE,22);
    marker(lobby,2.73,"ULICA",BLUE,22);
    marker(point(5,-4),2.04,"VOX • LIVE",PINK,15);
    return;
  }
  if(G.roof)marker(roofExit(G.roof),2.7,"↓ PARTER",BLUE);
  for(const s of sites){
    if(!visible(s,34,65))continue;
    for(const a of [-1,1]){
      const l=project(s.x,4.52,s.z+13.5*a);
      if(l&&l.depth<58&&a*(C.z-s.z)>13){
        const w=min(148,l.k*7.9),h=min(23,w*.17);
        if(l.y<88&&l.x<W/2+74)continue;
        if(h>9){
          rect(ctx,l.x-w/2,l.y-h/2,w,h,3,"#15142be6");
          label(ctx,s.name.toLocaleUpperCase("pl"),l.x,l.y+1,h*.69,palette[s.zone],"center",800,w-4);
        }
      }
      const top=project(s.x+a*31,5,s.z-31.18);
      if(top&&top.depth<62&&dark>.1){
        glow(ctx,top.x,top.y,min(60,top.k*2.7),GOLD,dark*.58);
        if(rain()){
          const b=project(s.x+a*31,.05,s.z-31.18);
          if(b){ctx.save();ctx.translate(b.x,b.y);ctx.scale(.28,1);glow(ctx,0,0,min(160,b.k*5),GOLD,.38);ctx.restore()}
        }
      }
    }
    marker(s.stop,3.6,"BUS",BLUE,16);
    marker(s.kiosk,2.6,"NAPÓJ","#84f3b4",13);
    const v=G.cars[s.i];
    if(s.i!==G.car)marker(v,2,"AUTO",CREAM,isGate()?44:16);
  }
  for(const n of folk){
    if(dist(n,G.p)<7&&!G.roof)marker(n,2.55,n.name,CREAM,7);
  }
  for(const n of G.press){
    const a=project(n.x,n.y+(n.type===4?14:n.type===3?6.6:2.55),n.z);
    if(!a||a.depth>40||(!clearLine(n,G.p)&&n.type<3))continue;
    const c=n.blind>0?BLUE:PINK;
    glow(ctx,a.x,a.y,20,c,.46);dot(ctx,a.x,a.y,4,c);
    if(n.type===4&&n.blind<=0){
      const b=project(n.x,0,n.z);
      if(b)poly(ctx,[a.x,a.y,b.x-2*b.k,b.y,b.x+2*b.k,b.y],"#ffe5ab20");
    }
  }
  if(rain()){
    for(let i=0;i<95;i++){
      const x=(i*371+runTime*80)%W,y=(i*193+runTime*500)%H;
      line(ctx,x,y,x+2,y+11,"#bcc9e24a");
    }
  }
}
function beacon(){
  const p=goal(),d=dist(G.p,p);
  if(prefs.hints&&path.length>1){
    let total=0;
    for(let i=1;i<path.length&&total<60;i++){
      const a=path[i-1],b=path[i],len=dist(a,b);
      for(let k=1.6;k<len;k+=2.6){
        const q=project(smooth(a.x,b.x,k/len),.32+(G.roof?.h||0),smooth(a.z,b.z,k/len));
        if(!q||q.depth>61||q.depth<C.arm+1.35)continue;
        if(abs(q.x-W/2)<W*.054&&q.y>H*.38&&q.y<H*.76)continue;
        dot(ctx,q.x,q.y,clamp(q.k*.072,1.4,4.5),css(GOLD,.89));
      }
      total+=len;
    }
  }
  const q=project(p.x,p.y+2.42+sin(runTime*3)*.13,p.z);
  const margin=W<560?38:56;
  const onscreen=q&&q.x>margin&&q.x<W-margin&&q.y>79&&q.y<H-80;
  const delta=rad(bearing(G.p,p)-G.yaw);
  const x=onscreen?q.x:delta>0?W-margin:margin,y=onscreen?q.y:H*.44;
  if(d<3&&interact)return;
  if(isGate()&&G.car!==null&&q&&d<68){
    const a=project(p.x,.4,p.z);
    if(a){
      ctx.strokeStyle=GOLD;ctx.lineWidth=4;
      ctx.beginPath();ctx.ellipse(a.x,a.y,4*a.k,4*a.k,0,PI,TAU);ctx.stroke();
    }
  }
  glow(ctx,x,y,30,GOLD,.48);
  poly(ctx,[x,y-13,x+11,y,x,y+13,x-11,y],GOLD);
  if(onscreen)poly(ctx,[x-5,y-2,x+5,y-2,x,y+5],INK);
  else label(ctx,delta>0?"›":"‹",x,y-1,21,INK,"center");
  const meters=Math.ceil(d)+" m";
  rect(ctx,x-26,y+16,52,19,6,"#101021e3");
  label(ctx,meters,x,y+26,12,GOLD,"center");
}
function hud(){
  ctx.clearRect(0,0,W,H);
  const small=W<600,r=small?38:55;
  lights();localDetail();
  const grad=ctx.createRadialGradient(W/2,H*.45,H*.22,W/2,H*.5,max(W,H)*.65);
  grad.addColorStop(0,"#0b082000");grad.addColorStop(1,"#0705198a");
  ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
  if(glint>0){ctx.fillStyle=css(CREAM,glint);ctx.fillRect(0,0,W,H)}
  if(phase!=="play")return;
  beacon();
  const panel=min(342,W-(small?132:166));
  rect(ctx,12,12,panel,68,12,"#101023ec");
  rect(ctx,12,26,3,38,1,GOLD);
  label(ctx,(G.ch+1)+" / 8    "+chapters[G.ch].name.toUpperCase()+"    ·    "+(G.step+1)+"/"+chapters[G.ch].steps.length,23,27,10,GOLD,"left",700,panel-20);
  label(ctx,instruction(),23,47,small?13:16,"#ffffff","left",700,panel-20);
  label(ctx,(G.room?G.room.name:G.roof?"Dach • "+G.roof.name:roadsign(G.p))+"   ·   "+hour(),23,67,11,"#cbc5da","left",400,panel-21);
  const mx=W-r-14,my=58+r;
  mapArt(ctx,mx,my,r);
  const base=2*r+70;
  rect(ctx,W-2*r-15,base,2*r+3,23,7,"#100e21dc");
  for(let i=0;i<5;i++){
    const pts=[];
    for(let k=0;k<10;k++){
      const radius=(k%2?.46:1)*(small?6.6:8.1);
      pts.push(mx+(i-2)*r*.37+sin(k*PI/5)*radius,base+11-cos(k*PI/5)*radius);
    }
    poly(ctx,pts,i<threat()?GOLD:"#655973");
  }
  const barW=min(190,panel);
  rect(ctx,12,86,barW,37,8,"#100e21d9");
  label(ctx,"Reputacja "+round(G.rep)+"   ·   Q "+(G.cool?Math.ceil(G.cool)+" s":"Błysk"),20,97,11,CREAM,"left",700,barW-16);
  rect(ctx,20,107,barW-16,4,2,"#443549");
  rect(ctx,20,107,(barW-16)*G.rep/100,4,2,G.rep>32?PINK:"#ff5735");
  rect(ctx,20,115,(barW-16)*G.energy/100,3,1,BLUE);
  if(G.focus>.02){
    const u=W*.5,v=H*.37;
    rect(ctx,u-84,v-14,168,28,8,"#300a1dea");
    label(ctx,"NAMIERZAJĄ CIĘ • Q",u,v-1,11,"#ffd1dc","center");
    rect(ctx,u-80,v+9,160*G.focus,4,2,PINK);
  }
  if(G.timer>0){
    rect(ctx,12,128,86,25,6,INK);
    label(ctx,clockLabel(G.timer),55,141,16,G.timer<30?PINK:GOLD,"center");
  }
  if(G.car!==null){
    const x=W/2;
    rect(ctx,x-50,H-87,100,24,7,INK);
    label(ctx,round(abs(G.velocity)*3.6)+" km/h",x,H-75,14,CREAM,"center");
  }
  if(messageTime>0&&!interact&&!G.focus){
    const w=min(490,W-24);
    rect(ctx,(W-w)/2,H-133,w,29,8,"#13112bed");
    label(ctx,message,W/2,H-118,13,CREAM,"center",600,w-18);
  }
}

// Dźwięk jest inicjowany dopiero po kliknięciu w grze.
let audio=null,speaking=false,beat=0,nextBeat=0,voices=[];
function voiceList(){
  voices=window.speechSynthesis?.getVoices().filter(v=>/^pl([-_]|$)/i.test(v.lang))||[];
}
function audioStart(){
  try{
    if(!audio&&window.AudioContext)audio=new AudioContext();
    if(audio?.state==="suspended")audio.resume().catch(()=>{});
  }catch{audio=null}
}
function tone(hz,len=.18,after=0,volume=.07,music=false,pan=0){
  if(!audio||audio.state!=="running")return;
  const level=volume*(music?prefs.music:prefs.fx)/100;
  if(!level)return;
  const osc=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+after;
  osc.frequency.value=hz;
  osc.type=music?"sine":"triangle";
  v.gain.setValueAtTime(.0001,t);
  v.gain.exponentialRampToValueAtTime(level,t+.018);
  v.gain.exponentialRampToValueAtTime(.0001,t+len);
  osc.connect(v);
  if(pan&&audio.createStereoPanner){
    const lr=audio.createStereoPanner();
    lr.pan.value=clamp(pan,-1,1);v.connect(lr);lr.connect(audio.destination);
  }else v.connect(audio.destination);
  osc.start(t);osc.stop(t+len+.02);
}
function say(who,line,gender){
  silence();
  if(!prefs.voice||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
  try{
    voiceList();
    const female=(gender||cast[who]?.[2])==="f";
    const voice=new SpeechSynthesisUtterance(line);
    const word=female?/zofia|paulina|ewa|maja|agnieszka|joanna/i:/marek|adam|krzysztof|jacek|janusz/i;
    const selected=voices.find(v=>word.test(v.name))||voices[female?0:1]||voices[0];
    voice.lang="pl-PL";
    if(selected)voice.voice=selected;
    voice.volume=prefs.voice/100;
    voice.pitch=(female?1.06:.86)+(who.charCodeAt(0)%5)*.032;
    voice.rate=who==="Wiktor"?.88:who==="Ida"?1.03:.98;
    speaking=true;
    window.speechSynthesis.speak(voice);
  }catch{speaking=false}
}
function ambience(){
  if(!audio||audio.currentTime<nextBeat)return;
  const alarm=G.focus>0||G.timer>0;
  nextBeat=audio.currentTime+(alarm?.23:.39);
  const chord=[110,87.31,130.81,98][floor(beat/8)%4];
  if(beat%4===0)tone(chord/2,.83,0,.178,true);
  tone(chord*[1,1.5,2,2.38,3,2,1.5,2][beat%8],.43,0,.045,true);
  if(alarm)tone(57,.12,0,.19,true);
  if(beat%2===0&&G.speed>1&&G.car===null&&G.ground)tone(88,.09,0,.043);
  if(G.car!==null)tone(50+abs(G.velocity)*3,.4,0,.09);
  if(!G.room&&beat%8===0){
    const s=sites[19],d=dist(G.p,s);
    if(d<48)tone(146,.29,0,.17*(1-d/48),false,sin(bearing(G.p,s)-G.yaw));
    if(G.p.z< -225)tone(975,.38,.2,.025,false,-.64);
  }
  beat++;
}
let touch=matchMedia("(pointer:coarse)").matches,backPhase="home",pausedFrom="play";
const panel=$("panel");
const buttons=new Map();
function btn(title,fn,style=""){
  const i=String(buttons.size);buttons.set(i,fn);
  return '<button type="button" class="'+style+'" data-id="'+i+'">'+title+'</button>';
}
const primary=(a,b)=>btn(a,b,"go");
const row=(...args)=>'<div class="row">'+args.join("")+'</div>';
const hint=t=>'<p class="hint">'+t+'</p>';
const head=(tag,title)=>'<small>'+tag+'</small><h2>'+title+'</h2>';
function home(){transition("home");poster()}
function submenu(menu){
  backPhase=phase;
  transition(menu);
}
function back(){
  if(backPhase==="home")home();
  else transition(backPhase);
}
function pause(){
  if(phase==="play"||phase==="cable"){
    pausedFrom=phase;transition("pause");
  }else if(phase==="dialogue"||phase==="intro")silence();
}
function unpause(){
  if(pausedFrom==="play")play();else transition(pausedFrom);
}
function mapOpen(){
  if(phase==="map"){if(phaseBeforeMap==="play")play();else transition(phaseBeforeMap);return}
  if(!["pause","play"].includes(phase))return;
  phaseBeforeMap=phase;transition("map");
}
function stats(){
  return "Czas gry "+clockLabel(G.time)+" · "+(G.meters/1000).toFixed(1).replace(".",",")+" km · "+Object.keys(G.talks).length+" poznanych mieszkańców · "+G.albums.length+"/42 pocztówek · "+G.seen.length+" odwiedzonych wnętrz";
}
function portrait(name){
  const c=$("face").getContext("2d");
  let seed=0;
  for(const a of name)seed=seed*31+a.charCodeAt(0)|0;
  const idx=abs(seed),hair=["#372137","#ee955a","#201b35","#9a4f3d"][idx%4],skinCol=skin[idx%5];
  dot(c,48,48,48,colors[idx%8]);
  rect(c,14,66,68,48,18,INK);
  rect(c,40,59,16,19,4,skinCol);
  rect(c,23,14,50,53,18,hair);
  rect(c,27,25,42,45,14,skinCol);
  poly(c,[26,43,21,28,29,14,47,10,69,14,76,41,60,29,47,35,38,31],hair);
  for(const a of [-1,1]){
    dot(c,48+a*9,45,2.4,INK);
    line(c,48+a*6,39,48+a*13,38,hair,2);
  }
  line(c,43,58,53,58,"#8e3845",2);
}
function drawPanel(){
  buttons.clear();
  const live=phase==="play";
  $("top").hidden=!live;
  $("touch").hidden=!live||!touch;
  $("keys").hidden=!live||touch||!prefs.hints;
  $("action").hidden=true;
  $("thumb").style.transform="";
  panel.hidden=live||phase==="cable";
  panel.className=phase;panel.scrollTop=0;
  if(panel.hidden){panel.innerHTML="";return}
  let content="";
  const ch=chapters[G.ch];
  switch(phase){
    case "home":{
      const saved=valid(checkpoint);
      content='<div class="eyebrow">Gala Hollywood</div><h1>OSTATNI<br><em>BŁYSK</em></h1>'+
        '<p>Jedno zdjęcie. Zaginiony diament.<br>Osiem rozdziałów do premiery.</p>'+
        row(saved?primary("Kontynuuj • "+(checkpoint.ch+1)+"/8  ›",()=>resumeSave()):primary("Rozpocznij grę  ›",fresh),
          btn("Jak grać",()=>submenu("help"),"secondary"))+
        row(...(saved?[btn("Nowa gra",()=>transition("reset"),"small secondary")]:[]),
          btn("Dźwięk i obraz",()=>submenu("options"),"small secondary"));
      break;
    }
    case "reset":
      content=head("Nowa gra","Zacząć od początku?")+"<p>Nowa rozgrywka zastąpi zapis tej kampanii na tym urządzeniu.</p>"+row(primary("Zachowaj zapis",home),btn("Zacznij od nowa",fresh));
      break;
    case "intro":
      content=head("Rozdział "+(G.ch+1)+" / 8   •   "+hour(),ch.name)+
        "<p>"+ch.intro+"</p><blockquote><b>IDA • TELEFON</b>"+ch.call+"</blockquote>"+
        hint("Pierwszy cel • "+taskName())+row(primary(G.ch?"Ruszaj dalej":"Idź do recepcji",advance),btn("Powtórz rozmowę",()=>say("Ida",ch.call)));
      break;
    case "dialogue":{
      const [who,line,,job]=cut.lines[cut.i],actor=cast[who];
      content='<canvas class="portrait" id="face" width="96" height="96"></canvas><small>'+
        (actor?actor[0]:who)+" • "+(actor?actor[1]:job)+'</small><p class="reply">'+line+"</p>"+
        row(btn("Powtórz",()=>say(...cut.lines[cut.i]),"small"),primary(cut.i+1===cut.lines.length?"Dalej":"Dalej  "+(cut.i+1)+"/"+cut.lines.length,advance));
      break;
    }
    case "pause":
      content=head("Pauza • "+(G.ch+1)+"/8",ch.name)+"<p>"+taskName()+"</p>"+hint(stats())+
        row(primary("Wróć do gry",unpause),btn("Mapa i akta",mapOpen),btn("Sterowanie",()=>submenu("help")),btn("Dźwięk i obraz",()=>submenu("options")))+
        hint("Gra zapisuje postęp po każdym etapie. Powrót do menu cofnie cię do ostatniego zapisu.")+
        row(btn("Od ostatniego celu",()=>resumeSave(true),"small"),btn("Menu główne",home,"small"));
      break;
    case "help":
      content=head("Sterowanie","Odzyskaj pełne nagranie")+
        "<p>Podążaj za złotym rombem. Strzałka z boku pokazuje, gdzie się obrócić. Złota linia na mapie prowadzi do celu. Naciśnij F lub stuknij minimapę, aby obrócić widok w stronę trasy.</p>"+
        "<p><b>Komputer</b> • WASD porusza postacią. Przeciągnij myszą lub użyj strzałek, żeby się rozejrzeć. Shift to bieg, C to skradanie, a spacja to skok. E obsługuje drzwi, auta i rozmowy. M otwiera mapę, Esc pauzę.</p>"+
        "<p><b>Telefon</b> • Lewy drążek służy do chodzenia i jazdy. Przeciągaj tło prawym palcem. Aby wejść lub porozmawiać, stuknij złoty przycisk.</p>"+
        "<p><b>Samochód</b> • W przyspiesza, S hamuje i cofa. A i D skręcają. Wsiądziesz do oznaczonych aut przed budynkami.</p>"+
        "<p><b>Uwaga na Vox</b> • Ukryj się za rogiem lub użyj błysku (Q), zanim zapełni się czerwony wskaźnik. Zdjęcie kosztuje 25 punktów reputacji. Przy zerze wracasz do ostatniego etapu. Napoje i odpoczynek na ławce przywracają reputację.</p>"+
        hint("Na mapie turkusowe punkty oznaczają przystanki, zielone automaty, a czerwone fotografów.")+row(primary("Wróć",back));
      break;
    case "options":
      voiceList();
      content=head("Ustawienia","Dźwięk i obraz")+
        [["voice","Głosy"],["music","Muzyka"],["fx","Otoczenie"]].map(([key,title])=>
          '<label class="slider">'+title+'<input type="range" min="0" max="100" data-pref="'+key+'" value="'+prefs[key]+'"><output>'+prefs[key]+'</output></label>').join("")+
        hint(voices.length?"Polskie głosy systemowe • "+voices.map(v=>v.name).join(", "):"Brak wykrytego polskiego głosu. Dialogi są też dostępne w napisach.")+
        btn("Sprawdź głos",()=>say("Ida","Maks, widzimy się przy recepcji."),"small")+
        '<p><label>Grafika <select data-pref="quality">'+["Płynność","Standard","Detale"].map((x,i)=>'<option value="'+i+'" '+(prefs.quality===i?"selected":"")+'>'+x+'</option>').join("")+'</select></label></p>'+
        '<label><input type="checkbox" data-pref="hints" '+(prefs.hints?"checked":"")+'> Ślady i podpowiedzi sterowania</label>'+
        row(primary("Gotowe",back));
      break;
    case "quiz":{
      const t=task();
      content=head("Wybierz odpowiedź",t.title)+"<p>"+t.question+'</p><div class="stack">'+t.options.map((o,i)=>btn(o,()=>{
        if(i===t.right)discovery();
        else{$("result").textContent="To nie pasuje. Ostatni trop • "+(G.log.at(-1)?.s||"Spróbuj ponownie.");tone(110,.2)}
      })).join("")+'</div><p id="result" aria-live="polite"></p>'+btn("Wróć do gry",play,"small");
      break;
    }
    case "tune":
      content=head("Kalibracja • "+board.hits+" / 3",task().title)+
        "<p>Zatrzymaj białą kreskę na złotym polu trzy razy. Użyj spacji albo przycisku poniżej.</p>"+
        '<div id="track"><span></span><i id="needle"></i></div>'+hint(board.msg||"Trafienia zostają po pomyłce.")+
        row(primary("Zatrzymaj",align),btn("Wróć do gry",play));
      break;
    case "map":{
      const site=task().id===undefined?null:sites[task().id];
      content=head("Mapa i akta • "+(G.ch+1)+"/8",ch.name)+
        "<p>"+taskName()+(site?" • nr "+(site.i+1):"")+'</p><canvas id="atlas" width="620" height="620"></canvas>'+
        hint("Północ u góry. Biała strzałka oznacza ciebie, złoty punkt wskazuje cel.")+
        row(primary("Wróć",mapOpen),btn("Dziennik",()=>transition("log")));
      break;
    }
    case "log":
      content=head("Dziennik","Zebrane tropy")+'<div id="journal">'+G.albums.map(i=>"<p>✦ "+sites[i].name+" • "+postcards[i]+"</p>").join("")+([...G.log].reverse().map(l=>"<p>"+(l.ch+1)+". "+l.s+"</p>").join("")||"<p>"+ch.intro+"</p>")+"</div>"+row(primary("Wróć do mapy",()=>transition("map")));
      break;
    case "bus":
      content=head("Linia nocna","Wybierz przystanek")+hint("Autobus zatrzymuje się w każdej z pięciu dzielnic.")+
        '<div class="stack">'+[3,14,17,19,33].map(i=>btn(districts[sites[i].zone]+" • "+sites[i].name,()=>travel(i))).join("")+"</div>"+row(btn("Zostań",play));
      break;
    case "rest":
      content=head("Chwila przerwy","Ławka • "+roadsign(G.p))+"<p>Sprint odnowiony. Reputacja wzrasta o maksymalnie 12 punktów.</p>"+row(primary("Wstań",()=>{G.sitting=false;play()}));
      break;
    case "fail":
      content=head("Etap nieudany",G.rep?"Transmisja się rozpoczęła":"Vox zdobył za dużo zdjęć")+
        "<p>"+(G.rep?"Spróbuj pokonać trasę szybciej.":"Kiedy celownik się zapełnia, użyj błysku albo schowaj się za rogiem.")+"</p>"+row(primary("Ponów etap",()=>resumeSave(true)),btn("Menu",home));
      break;
    case "won":
      content=head("8 / 8 • Gala Hollywood","Wszyscy w kadrze")+
        "<p>Diament trafia na aukcję. Na ekranie po raz pierwszy pojawia się całe nagranie. Nina bierze cię za rękę i wspólnie wychodzicie na czerwony dywan.</p>"+
        hint(stats())+row(primary("Menu główne",home));
      break;
  }
  panel.innerHTML="<article>"+content+"</article>";
  if(phase==="dialogue")portrait(cut.lines[cut.i][0]);
  if(phase==="map")mapArt($("atlas").getContext("2d"),310,310,306,true);
}
function interfaceTick(){
  if(phase==="play"){
    const act=$("action");
    act.hidden=!interact;
    const s=interact?(touch?"":"E  •  ")+interact.title:"";
    if(act.textContent!==s)act.textContent=s;
    const keys=G.car===null?"WASD ruch   ·   przeciągnij widok lub użyj strzałek   ·   Shift bieg   ·   E akcja   ·   Q błysk   ·   F kierunek   ·   M mapa":"W gaz   ·   S hamulec i cofanie   ·   A / D skręt   ·   E wysiądź";
    if($("keys").textContent!==keys)$("keys").textContent=keys;
    $("leap").hidden=$("rush").hidden=G.car!==null;
  }
  if(phase==="tune")$("needle").style.left=board.at*100+"%";
}
function resize(){
  W=max(1,innerWidth);H=max(1,innerHeight);
  pixel=min(2,devicePixelRatio||1);
  for(const c of [sky,canvas]){
    c.width=round(W*pixel);c.height=round(H*pixel);
    c.getContext("2d").setTransform(pixel,0,0,pixel,0,0);
  }
  const scale=gl?min(pixel,[.75,1.1,1.65][prefs.quality]):min(1,[420,600,820][prefs.quality]/W);
  world.width=max(1,round(W*scale));world.height=max(1,round(H*scale));
  dirty=true;
}
function bindUI(){
  document.body.classList.toggle("mobile",touch);
  panel.addEventListener("click",e=>{
    const b=e.target.closest("[data-id]");
    if(b){audioStart();buttons.get(b.dataset.id)?.();dirty=true}
  });
  panel.addEventListener("input",e=>{
    const k=e.target.dataset.pref;
    if(!k)return;
    prefs[k]=e.target.type==="checkbox"?e.target.checked:Number(e.target.value);
    if(e.target.type==="range")e.target.nextElementSibling.value=prefs[k];
    if(k==="quality")resize();
    persist(prefKey,prefs);
  });
  $("wide").onclick=()=>{
    if(parent!==window)parent.postMessage("negative-expand","*");
    else if(document.fullscreenElement)document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(()=>toast("Pełny ekran niedostępny."));
  };
  $("pause").onclick=pause;
  $("map").onclick=mapOpen;
  $("action").onclick=interactNow;
  $("flash").onclick=gadget;
  $("leap").onclick=jump;
  const rush=$("rush");
  rush.onpointerdown=e=>{rush.setPointerCapture(e.pointerId);controls.keys.add("Run")};
  rush.onlostpointercapture=()=>controls.keys.delete("Run");
  document.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==="INPUT"||e.target.tagName==="SELECT")return;
    const k=e.code;
    if(phase==="play"||["Space","KeyE","Escape"].includes(k)&&["dialogue","intro","tune","pause","map"].includes(phase))e.preventDefault();
    if(e.repeat)return;
    if(k==="Escape"){
      if(phase==="play")pause();
      else if(phase==="pause")unpause();
      else if(phase==="map")mapOpen();
      else if(["help","options"].includes(phase))back();
      else if(["tune","quiz","bus"].includes(phase))play();
      else if(phase==="log")transition("map");
      return;
    }
    if(k==="KeyM"||k==="KeyP"){mapOpen();return}
    if(phase!=="play"){
      if(["KeyE","Space"].includes(k))advance();
      return;
    }
    controls.keys.add(k);
    if(k==="KeyE")interactNow();
    if(k==="KeyQ")gadget();
    if(k==="KeyF")lookAhead();
    if(k==="Space")jump();
  });
  document.addEventListener("keyup",e=>controls.keys.delete(e.code));
  let drag=null;
  canvas.onpointerdown=e=>{
    if(phase!=="play")return;
    if(e.pointerType==="touch"&&!touch){touch=true;document.body.classList.add("mobile");drawPanel()}
    const r=W<600?38:55;
    if(hypot(e.clientX-(W-r-14),e.clientY-(58+r))<r){lookAhead();return}
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId||phase!=="play")return;
    controls.dragX+=e.clientX-drag.x;controls.dragY+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onlostpointercapture=()=>{drag=null};
  const pad=$("pad");
  function stick(e){
    if(!pad.hasPointerCapture(e.pointerId))return;
    const r=pad.getBoundingClientRect();
    let x=e.clientX-r.left-r.width/2,z=r.top+r.height/2-e.clientY;
    const length=max(34,hypot(x,z));x/=length;z/=length;
    controls.stickX=x;controls.stickZ=z;
    $("thumb").style.transform="translate("+x*32+"px,"+(-z*32)+"px)";
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick(e)};
  pad.onpointermove=stick;
  pad.onlostpointercapture=()=>{controls.stickX=controls.stickZ=0;$("thumb").style.transform=""};
  window.addEventListener("resize",resize);
  window.addEventListener("blur",()=>{resetWay();if(phase==="play")pause()});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
  window.addEventListener("message",e=>{if(e.source===parent&&e.data==="negative-pause")pause()});
  window.addEventListener("pagehide",silence);
  world.addEventListener("webglcontextlost",e=>{e.preventDefault();pause()});
  world.addEventListener("webglcontextrestored",()=>{setupRenderer();resize()});
}
let lastTime=0,dirty=true,lastPhase="",inView=true,started=false;
function frame(now){
  const delta=min(.1,max(0,(now-lastTime)/1000));
  lastTime=now;
  if(inView&&W>1&&H>1){
    const refresh=dirty||lastPhase!==phase;
    if(phase==="home"||phase==="options"&&backPhase==="home"||phase==="reset"||phase==="help"&&backPhase==="home"){
      if(refresh)poster();
    }else{
      if(!started){buildCity();setupRenderer();resize();started=true}
      if(["play","cable","tune"].includes(phase)||refresh){
        const steps=max(1,Math.ceil(delta/.023));
        for(let i=0;i<steps;i++)tick(delta/steps);
        if(phase==="play")ambience();
        if(phase!=="tune"||refresh){scene();hud()}
        interfaceTick();
      }
    }
    dirty=false;lastPhase=phase;
  }
  requestAnimationFrame(frame);
}
// START APP
bindUI();resize();voiceList();home();
if(window.speechSynthesis)window.speechSynthesis.addEventListener?.("voiceschanged",voiceList);
if(window.IntersectionObserver)new IntersectionObserver(items=>{
  inView=items[0].isIntersecting;
  if(!inView)pause();else dirty=true;
}).observe(document.body);
requestAnimationFrame(frame);

})();
</script>
</body></html>`;
