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
  blueSpawned: boolean; bonus: number; effect: CoinKind | "save" | "series" | null;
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
  blueSpawned: false, bonus: 0, effect: null, effectTime: 0, lastPoints: 0, lastLane: 1,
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

// Normal rows trace a route between adjacent lanes. A stunt leaves both exits open.
function spawn(w: RunnerWorld, random: () => number) {
  const roll = random();
  const turn = random();
  if (w.row % 3 !== 1 && (turn < .8 || w.row % 3 === 2)) {
    w.route = w.route === 1 ? (turn < .4 ? 0 : 2) : 1;
  }
  const route = w.route;
  const lane = (route + (random() < .5 ? 1 : 2)) % 3;
  let kind: CoinKind = "coin";
  if (w.level >= 10 && !w.flight && (!w.blueSpawned || roll < .075)) {
    kind = "blue";
    w.blueSpawned = true;
  } else if (roll >= .15 && roll < .39) {
    kind = (["shield", "magnet", "slow", "double"] as const)[Math.floor(random() * 4)];
  }
  const elevated = kind === "coin" && w.row % 4 === 1 && w.level >= 2 && w.level < 10;
  const pair = w.level >= 3 && w.row % 4 === 3 && !w.flight;
  w.objects.push({ lane: elevated ? route : lane, depth: 0, kind: "camera" });
  if (pair) w.objects.push({ lane: 3 - lane - route, depth: 0, kind: "camera" });
  w.objects.push({ lane: route, depth: 0, kind, elevated });
  w.row++;
  w.next += Math.max(.68, 1.24 - (w.level - 1) * .046);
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
  w.level = 1 + Math.floor(w.elapsed / 12);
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
  // Compress only the late-game acceleration to keep a readable approach time.
  const pace = runnerSpeed(w.level);
  const speed = pace <= .55 ? pace : .55 + .29 * (1 - Math.exp(-((pace - .55) / .29)));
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


// Obie gry zachowują własne rekordy. Zmiana gry ukrywa i pauzuje poprzednią.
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



// KASKADER 3D — wszystkie odległości w metrach, czas w sekundach.
type V3=[number,number,number];
type Shot={name:string;x:number;z:number;wind:number;slide:number;gates:number[];flips:number;sky:string[]};
const movies:Shot[]=[
  {name:"Pierwszy lot",x:0,z:39,wind:0,slide:0,gates:[.52],flips:0,sky:["#0e0b35","#692c83","#ff6570","#ffbc76"]},
  {name:"Zakręt nad miastem",x:-9,z:46,wind:0,slide:0,gates:[.38,.7],flips:0,sky:["#060e38","#244c93","#fc4986","#ffa066"]},
  {name:"Pełny obrót",x:8,z:49,wind:0,slide:0,gates:[.56],flips:1,sky:["#110828","#682066","#f33b63","#ffb340"]},
  {name:"Boczny wiatr",x:-7,z:55,wind:8,slide:0,gates:[.32,.68],flips:1,sky:["#07182c","#105778","#27bcc6","#ffd795"]},
  {name:"Ruchomy cel",x:5,z:51,wind:-6,slide:5,gates:[.48],flips:1,sky:["#0b0925","#363685","#ac50b3","#ff9363"]},
  {name:"Ostatni dubel",x:0,z:61,wind:7,slide:5.5,gates:[.33,.68],flips:2,sky:["#100831","#542974","#f53973","#ffc067"]}
];
const filmKey="gh-stunt-v1";
type Mode3="title"|"aim"|"fly"|"finish"|"result";
function stuntWorld(index=0) {
  const shot=movies[index];
  return {index,shot,phase:"title" as Mode3,aim:0,range:29,clock:0,time:0,duration:2.85+.08*index,
    rolling:false,turn:0,spin:0,covers:0,photo:0,passed:0,checked:0,flash:0,end:0,points:0,why:"",plan:0,
    replay:false,tape:[] as number[],events:[] as {p:V3;age:number;bad:boolean}[]};
}
type Jump3=ReturnType<typeof stuntWorld>;
function landingX(w:Jump3,clock=w.clock) {return w.shot.x+w.shot.slide*sin(clock*1.1);}
function carAt(w:Jump3,t:number):V3 {
  const u=clamp(t/w.duration,0,1);
  return [w.aim*u+w.shot.wind*u*u,.56+4*(9+w.index*.47)*u*(1-u),w.range*u];
}
function gateAt(w:Jump3,u:number):V3 {
  return [w.shot.x*u+w.shot.wind*u*(u-1),.56+4*(9+w.index*.47)*u*(1-u),w.shot.z*u];
}
function stuntStart(w:Jump3,replay=false) {
  w.phase="fly"; w.replay=replay;
  if(replay)w.clock=w.plan;
  else { w.plan=w.clock; w.tape=[]; }
  w.time=w.turn=w.spin=w.covers=w.photo=w.end=w.points=w.passed=w.checked=w.flash=0;
  w.why=""; w.rolling=false; w.events=[];
}
function spinOffset(turn:number) { return turn-Math.round(turn); }
function judge(w:Jump3) {
  const p=carAt(w,w.duration), x=p[0]-landingX(w), z=p[2]-w.shot.z;
  const flips=Math.round(w.turn);
  if(abs(z)>6)w.why=z<0?"Za krótko. Dodaj "+Math.round(-z)+" m.":"Za daleko. Odejmij "+Math.round(z)+" m.";
  else if(abs(x)>4.4)w.why="Przesuń cel o "+Math.round(abs(x))+" m w "+(x<0?"prawo.":"lewo.");
  else if(abs(spinOffset(w.turn))>.132)w.why="Ląduj na kołach. Puść obrót przy pełnym salcie.";
  else if(flips<w.shot.flips)w.why="W tej scenie wykonaj "+(w.shot.flips===1?"jedno pełne salto.":"dwa pełne salta.");
  else if(w.passed<w.shot.gates.length)w.why="Pominięta obręcz. Poprowadź tor przez złoty środek.";
  else w.points=500+w.covers*700+w.passed*300+flips*450+Math.round(500*max(0,1-Math.hypot(x,z)/7.5));
  w.phase="finish"; w.flash=1;w.rolling=false;
  w.events.push({p,age:0,bad:!!w.why});
}
// Stały krok daje identyczny obrót i położenie ruchomego dachu w powtórce.
const jumpHz=120;
function stuntStep(w:Jump3) {
  const dt=1/jumpHz;
  for(const event of w.events) event.age+=dt;
  w.flash=max(0,w.flash-dt*4);w.photo=max(0,w.photo-dt);
  if(w.phase==="title"||w.phase==="aim") {w.clock+=dt;return;}
  if(w.phase==="finish"){
    w.end+=dt;
    if(w.end>1.1)w.phase="result";
    return;
  }
  if(w.phase!=="fly")return;
  const n=Math.round(w.time*jumpHz);
  const rotate=w.replay?!!w.tape[n]:w.rolling;
  if(!w.replay)w.tape.push(rotate?1:0);
  w.time=min(w.duration,(n+1)*dt);w.clock=w.plan+w.time;
  w.spin+=((rotate?1.06:0)-w.spin)*(rotate?.13:.24);
  w.turn+=w.spin*dt;
  if(!rotate && w.spin<.17 && abs(spinOffset(w.turn))<.145) w.turn-=spinOffset(w.turn)*.075;
  const p=carAt(w,w.time);
  if(w.checked<w.shot.gates.length) {
    const g=gateAt(w,w.shot.gates[w.checked]);
    if(p[2]>=g[2]) {
      w.checked++;
      if(Math.hypot(p[0]-g[0],p[1]-g[1])<=3.35){
        if(abs(spinOffset(w.turn))>=.4){w.covers++;w.photo=.78;}
        w.passed++;w.flash=.6;w.events.push({p:g,age:0,bad:false});
      }
    }
  }
  if(w.time>=w.duration)judge(w);
}

const sub3=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot3=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function normal3(p:V3):V3 {const d=Math.hypot(...p)||1;return [p[0]/d,p[1]/d,p[2]/d];}
function look3(eye:V3,target:V3,f:number) {
  const z=normal3(sub3(target,eye)),x=normal3([z[2],0,-z[0]]);
  const y:V3=[z[1]*x[2],z[2]*x[0]-z[0]*x[2],-z[1]*x[0]];
  return {eye,x,y,z,f};
}
type View3=ReturnType<typeof look3>;
// Trójkąty z wypalonym światłem. Statyczna geometria trafia na GPU raz na scenę.
class Mesh3 {
  data=new Float32Array(16384);
  count=0;
  tri(a:V3,b:V3,c:V3,col:number,light=1) {
    if(this.count+18>this.data.length) {
      const buf=new Float32Array(this.data.length*2);buf.set(this.data);this.data=buf;
    }
    const r=(col>>16)*light,g=((col>>8)&255)*light,v=(col&255)*light;
    let n=this.count;
    for(const p of [a,b,c]) {
      this.data[n++]=p[0];this.data[n++]=p[1];this.data[n++]=p[2];
      this.data[n++]=r;this.data[n++]=g;this.data[n++]=v;
    }
    this.count=n;
  }
  quad(a:V3,b:V3,c:V3,d:V3,col:number,k=1) {this.tri(a,b,c,col,k);this.tri(a,c,d,col,k);}
  block(x:number,y:number,z:number,dx:number,dy:number,dz:number,col:number) {
    const l=x-dx/2,r=x+dx/2,b=y-dy/2,t=y+dy/2,n=z-dz/2,f=z+dz/2;
    this.quad([l,b,n],[l,t,n],[r,t,n],[r,b,n],col,.76);
    this.quad([l,b,f],[l,t,f],[r,t,f],[r,b,f],col,.93);
    this.quad([l,b,n],[l,t,n],[l,t,f],[l,b,f],col,.55);
    this.quad([r,b,n],[r,t,n],[r,t,f],[r,b,f],col,.88);
    this.quad([l,t,n],[l,t,f],[r,t,f],[r,t,n],col,1.15);
    this.quad([l,b,n],[l,b,f],[r,b,f],[r,b,n],col,.46);
  }
  transform(start:number,center:V3,yaw:number,flip:number) {
    const a=cos(yaw),b=sin(yaw),c=cos(flip),d=sin(flip),p=this.data;
    for(let i=start;i<this.count;i+=6) {
      const x=p[i],y=p[i+1]*c+p[i+2]*d,z=p[i+2]*c-p[i+1]*d;
      p[i]=center[0]+a*x+b*z;p[i+1]=center[1]+y;p[i+2]=center[2]+a*z-b*x;
    }
  }
}
function city3(m:Mesh3,small:boolean,scene:number) {
  let seed=295+scene*51;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const gold=0xffac5b,cyan=0x5df6ff,pink=0xff376d;
  for(let i=0;i<118;i++) {
    const side=i%2?1:-1,z=-24+((i*37)%138),x=side*(21+rnd()*61);
    const top=(abs(x)<36?-5:6)+rnd()*26-15;
    const w=4+rnd()*7,d=4+rnd()*7;
    const color=[0x302349,0x191e42,0x473258,0x17233f,0x362144][i%5];
    m.block(x,top-29,z,w,58,d,color);
    m.block(x,top+.48,z,w*.65,1,d*.67,color);
    const lit=[cyan,gold,pink,0x947bff][i%4];
    m.block(x,top-.12,z,w+.06,.18,d+.08,lit);
    if(i%3===0) {
      m.block(x,top+2,z,.17,4,.17,0x34304f);m.block(x,top+4,z,.25,.3,.25,pink);
    }
    if(small && (abs(x)>46 || i>59))continue;
    for(let a=1;a<=(small?5:13);a++) {
      const h=top-a*1.53;
      for(let j=0;j<4;j++) {
        const xx=x+w*(j-1.5)*.216,zz=z+d*(j-1.5)*.216;
        const tone=rnd()>.72?lit:0xffba70;
        const f=z-d*.5-.01,u=x-side*(w*.5+.01);
        if(rnd()>.38)m.quad([xx-.49,h,f],[xx+.49,h,f],[xx+.49,h+.48,f],[xx-.49,h+.48,f],tone,.4+rnd()*.6);
        if(rnd()>.34)m.quad([u,h,zz-.5],[u,h,zz+.5],[u,h+.48,zz+.5],[u,h+.48,zz-.5],tone,.36+rnd()*.63);
      }
    }
  }
  for(let i=0;i<29;i++) {
    const x=i*7-98,top=rnd()*25-13;
    m.block(x,top-32,103+rnd()*19,6,64,7,0x432952);
  }
  // Rampa startowa i podświetlane krawędzie.
  m.block(0,-16,-11,15,31.98,28,0x20243c);
  if(small)for(let i=0;i<28;i++){
    const z=3-i;
    m.quad([-7.5,0,z],[7.5,0,z],[7.5,0,z-1],[-7.5,0,z-1],0x20243c);
  }
  for(const s of [-1,1]){
    for(const x of [3.6,6.85])m.block(s*x,.014,-11,.12,.034,28,x>4?pink:0xffcb70);
    m.block(s*7.37,.11,-11,.28,.22,28,0x986196);
    for(let i=0;i<8;i++){
      m.block(s*7.33,.53,2.4-3.5*i,.15,1.07,.2,0xf29a50);
      m.block(s*7.33,1.04,2.4-3.5*i,.23,.27,.25,0xfff0a2);
    }
    for(let i=0;i<15;i++) {
      const z=2.8-i*1.9;
      m.quad([s*4,.03,z],[s*5.8,.03,z-1.5],[s*6.37,.03,z-1.5],[s*4.5,.03,z],i%2?0xb2455d:0xf99158);
    }
  }
  for(let i=0;i<22;i++)m.block(0,.01,2.8-1.24*i,13.8,.018,.024,0x574465);
  m.block(0,0,2.9,14.7,.09,.16,0xffca69);
}
function pad3(m:Mesh3,w:Jump3) {
  const x=landingX(w),z=w.shot.z;const c=0x56ffe1;
  m.block(x,-1.23,z,11.4,2.4,16,0x263454);
  m.block(x,-.56,z,11.5,.24,16.1,c);
  if(!w.shot.slide)m.block(x,-24,z,10.8,45,15,0x142440);
  for(const s of [-1,1]){
    m.block(x+s*5.52,.04,z,.2,.13,16,c);
    m.block(x,.04,z+s*7.7,11,.16,.28,c);
    for(let j=-1;j<=1;j++){
      m.block(x+s*5.6,.64,z+j*7.6,.18,1.2,.18,0x283444);
      m.block(x+s*5.6,1.23,z+j*7.6,.26,.4,.26,c);
      if(w.shot.slide)m.block(x+s*4,-3,z+j*6,1.1,2.7,1.1,c);
    }
  }
  for(let i=0;i<40;i++) {
    const a=i*tau/40,b=(i+1)*tau/40;
    const pt=(t:number,r:number):V3=>[x+sin(t)*r,.01,z+cos(t)*r];
    m.quad(pt(a,3.8),pt(a,4.1),pt(b,4.1),pt(b,3.8),c);
    m.tri([x,.02,z],pt(a,i%8===0?2.9:1.28),pt(b,(i+1)%8===0?2.9:1.28),0xffcf6c);
  }
}
function hoop3(m:Mesh3,p:V3,t:number) {
  for(let i=0;i<48;i++){
    const a=i*tau/48+t*.28,b=a+tau/48;
    const v=(ang:number,r:number,d:number):V3=>[p[0]+r*cos(ang),p[1]+r*sin(ang),p[2]+d];
    m.quad(v(a,4.16,-.15),v(b,4.16,-.15),v(b,4.54,-.15),v(a,4.54,-.15),i%4?0xffbe38:0xfffbad);
    m.quad(v(a,4.16,-.15),v(b,4.16,-.15),v(b,4.16,.19),v(a,4.16,.19),0xff6932);
    m.quad(v(a,4.54,-.15),v(b,4.54,-.15),v(b,4.54,.19),v(a,4.54,.19),0xff9461);
    if(i%6===0)m.tri(v(a,4.76,0),v(a+.105,5.48,0),v(a+.21,4.76,0),0xffea74);
  }
}
function coupe3(m:Mesh3,w:Jump3,p:V3,yaw:number,flip:number) {
  const start=m.count,black=0x111222,red=0xe9203c,orange=0xff6142,gold=0xffb055;
  // Paired sections shape the hood, cabin and flared rear fenders.
  const body=(z:number,y:number,width:number,zz:number,yy:number,ww:number,col:number)=>{
    m.quad([-width,y,z],[width,y,z],[ww,yy,zz],[-ww,yy,zz],col);
    for(const s of [-1,1]) {
      m.quad([s*width,y,z],[s*ww,yy,zz],[s*1.12,-.28,zz],[s*1.12,-.28,z],red,s===1?.96:.63);
    }
  };
  m.block(0,-.28,0,2.21,.2,4.55,black);
  body(-2.31,.24,1.09,-1.92,.47,1.17,orange);
  body(-1.92,.47,1.17,-1.35,.49,1.12,red);
  body(-1.35,.49,1.12,-.56,.95,.83,0x272447);
  body(-.56,.95,.83,.33,.94,.81,orange);
  body(.33,.94,.81,1.17,.35,1.08,0x302c50);
  body(1.17,.35,1.08,2.37,.05,1,orange);
  m.block(0,0,-2.31,2.22,.55,.09,red);m.block(0,-.09,2.31,2.12,.34,.15,red);
  m.block(0,.09,-2.375,2.1,.29,.06,black);
  m.block(0,.12,-2.412,1.94,.054,.04,0xff3242);
  m.block(0,-.135,-2.39,.51,.17,.03,0xffda7c);
  m.block(0,.76,-2,2.52,.068,.36,black);
  m.block(0,.8,-2.17,2.5,.038,.06,orange);
  for(let i=0;i<5;i++)m.block(0,.53+i*.085,-1.31+i*.144,1.77-i*.068,.037,.08,0x121221);
  for(const s of [-1,1]) {
    m.quad([s*1.091,.39,-1.18],[s*.852,.9,-.51],[s*.852,.89,.31],[s*1.094,.33,1.05],0x191f3d);
    m.block(s*.76,.6,-1.99,.07,.29,.19,black);
    m.block(s*1.23,.75,-2,.055,.23,.43,red);
    m.block(s*1.14,.42,.49,.33,.13,.22,orange);
    m.block(s*.81,.076,2.39,.38,.081,.05,0xfff9c4);
    m.block(s*.77,.115,-2.426,.49,.127,.032,0xff8862);
    m.block(s*.73,-.215,-2.4,.28,.18,.16,black);
    m.block(s*1.11,-.24,0,.094,.1,2.24,gold);
    for(const z of [-1.47,1.52]) {
      const wheel=(a:number,r:number,width:number):V3=>[s*width,-.16+sin(a)*r,z+cos(a)*r];
      for(let i=0;i<14;i++){
        const a=i*tau/14,b=a+tau/14;
        m.quad(wheel(a,.41,.88),wheel(b,.41,.88),wheel(b,.41,1.205),wheel(a,.41,1.205),0x111325);
        m.quad(wheel(a,.41,1.205),wheel(b,.41,1.205),wheel(b,.27,1.205),wheel(a,.27,1.205),black);
        m.tri(wheel(0,0,1.207),wheel(a,.27,1.207),wheel(b,.27,1.207),i%2?gold:0x493650);
      }
    }
    if(w.phase==="fly"){
      const end=-3.3-.45*sin(w.time*49+s);
      m.tri([s*.73-.145,-.23,-2.51],[s*.73+.145,-.23,-2.51],[s*.73,-.23,end],0x3befff);
      m.tri([s*.73,-.36,-2.51],[s*.73,-.08,-2.51],[s*.73,-.23,end+.2],0xffefa8);
    }
  }
  m.transform(start,p,yaw,flip);
}

function chase3(w:Jump3,aspect:number) {
  const title=w.phase==="title",aim=w.phase==="aim",end=w.phase==="finish"||w.phase==="result";
  const p=carAt(w,w.time),r=w.time/w.duration,vertical=aspect<1.17;
  const yaw=Math.atan2(w.aim+2*w.shot.wind*r,w.range);
  let flip=tau*w.turn;
  if(end){
    if(w.why && (abs(p[0]-landingX(w))>5.6 || abs(p[2]-w.shot.z)>7.8))p[1]-=9*w.end*w.end;
    else if(!w.why)flip=Math.round(w.turn)*tau;
    else flip+=min(1,w.end)*1.5;
  }
  let view:View3;
  if(title) {
    const swing=sin(w.clock*.46)*.85;
    view=vertical?look3([4.1+swing,3,-8.4],[0,1.84,0],1.86):
      look3([4.65+swing,2.36,-5.7],[-4.5,1.12,.33],2.02);
  } else if(aim) {
    view=look3([(vertical?3.5:7)+.018*w.aim,6.1,-13.1],[.22*w.aim,1.15,14],vertical?1.42:1.65);
  } else if(w.replay) {
    view=look3([p[0]+12,6+r*4,p[2]-6.4],[p[0],p[1]+1.05,p[2]+2],vertical?1.26:1.93);
  } else {
    const tail=9.6+sin(Math.PI*r)*3;
    view=look3([p[0]-sin(yaw)*tail,p[1]+3.1+3*r,p[2]-cos(yaw)*tail],
      [p[0]+sin(yaw)*3,p[1]+2.5-4*r,p[2]+4],vertical?1.5:1.91);
  }
  return {view,p,yaw,flip};
}
function liveMesh(m:Mesh3,w:Jump3,aspect:number) {
  m.count=0;
  const cam=chase3(w,aspect);
  pad3(m,w);
  for(let i=0;i<w.shot.gates.length;i++){
    if(i>=w.checked)hoop3(m,gateAt(w,w.shot.gates[i]),w.clock);
  }
  if(w.phase==="aim"){
    for(let i=1;i<=27;i++){
      const p=carAt(w,i*w.duration/28);
      const size=.06+i*.009;
      m.block(...p,size,size,size,0xeafffb);
    }
    const p=carAt(w,w.duration);
    for(const s of [-1,1]) {
      m.block(p[0]+s*.96,.24,p[2],1.45,.17,.22,0xfffcab);
      m.block(p[0],.24,p[2]+s*.96,.22,.17,1.45,0xfffcab);
    }
  }
  const p=cam.p;
  if(p[1]<2 && p[1]>0 && (p[2]<3 || (abs(p[0]-landingX(w))<4.4 && abs(p[2]-w.shot.z)<6)))
    m.block(p[0],.063,p[2],2.5,.018,4.73,0x100d22);
  coupe3(m,w,p,cam.yaw,cam.flip);
  for(const event of w.events) {
    const t=event.age;if(t>1.3)continue;
    for(let i=0;i<53;i++) {
      const a=i*2.39,b=t*(4+i%10),h=.14+(i%5)*.032;
      const x=event.p[0]+cos(a)*b,y=event.p[1]+t*(4+i%13)-13*t*t,z=event.p[2]+sin(a)*b;
      m.tri([x-h,y,z],[x+h,y+h,z+h],[x+h*cos(t*17),y+.38,z-h],event.bad?(i%2?0xff393c:0xff9f37):[0xffcf51,0xff498a,0x8cfff8,0xffffff][i%4]);
    }
  }
  return cam.view;
}
function sky3(ctx:Ctx,w:Jump3,width:number,height:number) {
  const colors=w.shot.sky;
  box(ctx,0,0,width,height,gradient(ctx,0,0,0,height*.68,...colors));
  const x=width*.736,y=height*.316,r=min(width*.167,height*.191);
  glow(ctx,x,y,r*1.94,"#ff6d5994");
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.clip();
  box(ctx,x-r,y-r,2*r,2*r,gradient(ctx,0,y-r,0,y+r,"#fff9c6","#ffcd6a","#ff445f"));
  for(let i=0;i<9;i++)box(ctx,x-r,y+r*(.03+i*.11),r*2,r*(.012+i*.009),colors[1]+"c2");
  ctx.restore();
  for(let i=0;i<124;i++){
    const u=(i*.618%1)*width,v=(i*i*.0124%1)*height*.33;
    if(Math.hypot(u-x,v-y)>r)shine(ctx,u,v,i%12===0?2.1:.88,"#fff3beae");
  }
  for(let i=0;i<3;i++) {
    for(let n=0;n<65;n++) {
      const h=height*(.45+i*.07+.035*sin(n*.4+i*8)+.052*sin(n*6+i));
      box(ctx,n*width/65,h,width/65+1,height,["#763b71","#492958","#1d143e"][i]);
    }
  }
}
function project3(v:View3,x:number,y:number,z:number,width:number,height:number):V3 {
  const a:V3=[x-v.eye[0],y-v.eye[1],z-v.eye[2]],d=dot3(v.z,a),s=height*v.f/(2*max(.1,d));
  return [width*.5+dot3(v.x,a)*s,height*.5-dot3(v.y,a)*s,d];
}
// Software path used when hardware acceleration is unavailable.
function softDraw(c:Ctx,meshes:Mesh3[],v:View3,limit=1) {
  const {width,height}=c.canvas;
  const tris:{a:V3;b:V3;c:V3;d:number;fill:string}[]=[];
  c.clearRect(0,0,width,height);
  for(const mesh of meshes) {
    const buf=mesh.data;
    const at=(i:number)=>project3(v,buf[i],buf[i+1],buf[i+2],width,height);
    for(let i=0;i<mesh.count;i+=18) {
      const a=at(i),b=at(i+6),p=at(i+12),d=(a[2]+b[2]+p[2])/3;
      if(min(a[2],b[2],p[2])<.13||min(a[0],b[0],p[0])>width||max(a[0],b[0],p[0])<0||
        min(a[1],b[1],p[1])>height||max(a[1],b[1],p[1])<0)continue;
      const fog=clamp((d-24)*.006*limit,0,.7);
      const col=[118,56,131].map((n,j)=>Math.round(n*fog+buf[i+3+j]*(1-fog)));
      tris.push({a,b,c:p,d:d+(mesh===meshes[0]?4:0),fill:"rgb("+col.join(",")+")"});
    }
  }
  tris.sort((a,b)=>b.d-a.d);
  for(const t of tris)poly(c,t.fill,t.a[0],t.a[1],t.b[0],t.b[1],t.c[0],t.c[1]);
}
const vSource=`
attribute vec3 pos;
attribute vec3 tint;
uniform vec3 eye;
uniform vec3 rightAxis;
uniform vec3 upAxis;
uniform vec3 forwardAxis;
uniform vec2 lens;
varying vec3 rgb;
void main(){
  vec3 p=pos-eye;
  float d=dot(p,forwardAxis);
  gl_Position=vec4(dot(p,rightAxis)*lens.x,dot(p,upAxis)*lens.y,d*1.001-0.28,d);
  rgb=mix(tint/255.,vec3(.46,.22,.51),clamp((d-24.)*.006,0.,.70));
}`;
const fSource=`
precision mediump float;
varying vec3 rgb;
void main(){ gl_FragColor=vec4(rgb,1.0); }`;
function webRenderer(gl:WebGLRenderingContext) {
  const program=gl.createProgram()!;
  function attach(type:number,src:string) {
    const sh=gl.createShader(type)!;
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)||"GLSL");
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  attach(gl.VERTEX_SHADER,vSource);attach(gl.FRAGMENT_SHADER,fSource);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("WebGL");
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
  const a=gl.getAttribLocation(program,"pos"),b=gl.getAttribLocation(program,"tint");
  gl.enableVertexAttribArray(a);gl.enableVertexAttribArray(b);
  const loc=(name:string)=>gl.getUniformLocation(program,name);
  const eye=loc("eye"),x=loc("rightAxis"),y=loc("upAxis"),z=loc("forwardAxis"),lens=loc("lens");
  const town=gl.createBuffer(),action=gl.createBuffer();
  let city:Mesh3|null=null;
  function paint(buf:WebGLBuffer|null,m:Mesh3,stream:boolean) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    if(stream || m!==city)gl.bufferData(gl.ARRAY_BUFFER,m.data.subarray(0,m.count),stream?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    if(!stream)city=m;
    gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(b,3,gl.FLOAT,false,24,12);
    gl.drawArrays(gl.TRIANGLES,0,m.count/6);
  }
  return {
    render(m:Mesh3,d:Mesh3,v:View3) {
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(eye,v.eye);gl.uniform3fv(x,v.x);gl.uniform3fv(y,v.y);gl.uniform3fv(z,v.z);
      gl.uniform2f(lens,v.f*gl.drawingBufferHeight/gl.drawingBufferWidth,v.f);
      paint(town,m,false);paint(action,d,true);
    },
    release(){gl.deleteBuffer(town);gl.deleteBuffer(action);gl.deleteProgram(program);}
  };
}

function filmHUD(w:Jump3) {
  const {phase,index,shot,range,aim,turn,passed,time,duration,points,why,replay}=w;
  return {phase,index,shot,range,aim,turn,passed,time,duration,points,why,replay,photo:w.photo,covers:w.covers};
}
function loadFilm(){
  try{
    const saved=JSON.parse(localStorage.getItem(filmKey)||"[]");
    return movies.map((_,i)=>Number.isSafeInteger(saved?.[i])&&saved[i]>0?saved[i]:0);
  }catch{return movies.map(()=>0);}
}
function Stunt({active}:{active:boolean}){
  const area=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null);
  const world=useRef(stuntWorld()),paused=useRef(false);
  const drag=useRef<{id:number;x:number;y:number;aim:number;range:number}|null>(null);
  const record=useRef(movies.map(()=>0)),audio=useRef<AudioContext|null>(null);
  const [scores,setScores]=useState(()=>movies.map(()=>0));
  const [hud,show]=useState(()=>filmHUD(stuntWorld()));
  const [frozen,freeze]=useState(false),[sound,mute]=useState(false);
  function focus(){area.current?.focus({preventScroll:true});}
  function pauseGame(){
    const w=world.current;
    if(w.phase==="title"||w.phase==="result")return;
    drag.current=null;w.rolling=false;paused.current=true;freeze(true);
  }
  function resume(){paused.current=false;freeze(false);focus();}
  function select(index:number,again=false){
    const w=stuntWorld(max(0,index));
    if(index>=0)w.phase="aim";
    if(again){w.aim=world.current.aim;w.range=world.current.range;}
    world.current=w;drag.current=null;show(filmHUD(w));resume();
  }
  function launch(replay=false){
    const w=world.current;
    if(paused.current||w.phase!==(replay?"result":"aim"))return;
    drag.current=null;stuntStart(w,replay);show(filmHUD(w));focus();
    playCue(audio.current,[82,123,164,246],.16,"triangle",.1);
  }
  function toggleAudio(){
    if(!sound) {
      try {audio.current=new AudioContext();void audio.current.resume();playCue(audio.current,[523,784]);mute(true);}catch{}
    }else{void audio.current?.close();audio.current=null;mute(false);}
    focus();
  }
  useEffect(()=>()=>{void audio.current?.close();},[]);
  useEffect(()=>{
    const host=stage.current;
    if(!host||!active)return;
    const sky=document.createElement("canvas"),ctx=sky.getContext("2d")!;
    let surface=document.createElement("canvas");
    let gpu:ReturnType<typeof webRenderer>|null=null;
    try{
      const gl=surface.getContext("webgl",{antialias:true,alpha:true,depth:true,powerPreference:"high-performance"});
      if(gl)gpu=webRenderer(gl);
    }catch{surface=document.createElement("canvas");}
    const soft=gpu?null:surface.getContext("2d");
    host.replaceChildren(sky,surface);
    const live=new Mesh3();
    let town=new Mesh3(),scene=-1,dirty=true,visible=false,raf=0,previous=0,carry=0,lastHUD=0;
    let quality=1,slow=0,lastPaint=0;
    const resize=()=>{dirty=true;};
    const ro=new ResizeObserver(resize);ro.observe(host);
    const io=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(!visible)pauseGame();
      else{dirty=true;previous=0;}
    });io.observe(host);
    const stop=()=>{if(document.hidden)pauseGame();};
    const restore=()=>{
      const gl=surface.getContext("webgl");
      if(gl)gpu=webRenderer(gl);
      dirty=true;
    };
    const lost=(e:Event)=>{e.preventDefault();pauseGame();};
    surface.addEventListener("webglcontextlost",lost);
    surface.addEventListener("webglcontextrestored",restore);
    window.addEventListener("blur",pauseGame);
    window.addEventListener("gh-rules",pauseGame);
    document.addEventListener("visibilitychange",stop);
    record.current=loadFilm();
    let shown:Jump3|null=null;
    function frame(now:number){
      raf=requestAnimationFrame(frame);
      const w=world.current;
      if(!visible||document.hidden){previous=0;return;}
      if(!shown)setScores(record.current);
      const changed=w!==shown;
      if(!dirty&&!changed&&(paused.current||w.phase==="result")){previous=0;return;}
      if(!gpu&&now-lastPaint<32&&!dirty&&!changed)return;
      const dt=previous?min(.095,(now-previous)/1000):0;
      previous=lastPaint=now;
      const phase=w.phase,passed=w.passed;
      if(changed)carry=0;
      if(!paused.current){
        carry+=dt*jumpHz*(w.replay?.63:1);
        while(carry>=1){stuntStep(w);carry--;}
      }
      if(w.passed!==passed)playCue(audio.current,w.photo?[784,1175,1568]:[659,988],.1);
      if(phase==="fly"&&w.phase==="finish"){
        playCue(audio.current,w.points?[523,659,784,1047]:[146,98,55],.17,"triangle",.14);
        if(!w.replay&&w.points>record.current[w.index]){
          const next=record.current.slice();next[w.index]=w.points;record.current=next;setScores(next);
          try{localStorage.setItem(filmKey,JSON.stringify(next));}catch{}
        }
      }
      if(gpu&&quality>.56&&dt>.023&&++slow>30){quality*=.8;slow=0;dirty=true;}
      else if(dt<.019)slow=max(0,slow-1);
      const nextScene=scene!==w.index;
      if(nextScene){scene=w.index;town=new Mesh3();city3(town,!gpu,scene);}
      if(dirty||nextScene){
        const width=host!.clientWidth,height=host!.clientHeight;
        if(!width||!height)return;
        const ratio=min(window.devicePixelRatio||1,gpu?1.8:1,Math.sqrt(1760000/(width*height)))*quality;
        surface.width=sky.width=Math.round(width*ratio);
        surface.height=sky.height=Math.round(height*ratio);
        sky3(ctx,w,sky.width,sky.height);dirty=false;
      }
      const view=liveMesh(live,w,sky.width/sky.height);
      if(gpu)gpu.render(town,live,view);
      else if(soft)softDraw(soft,[town,live],view);
      if(changed||phase!==w.phase||passed!==w.passed||w.phase==="fly"&&now-lastHUD>=45){
        show(filmHUD(w));lastHUD=now;
      }
      shown=w;
    }
    raf=requestAnimationFrame(frame);
    return ()=>{
      cancelAnimationFrame(raf);io.disconnect();ro.disconnect();gpu?.release();
      window.removeEventListener("blur",pauseGame);window.removeEventListener("gh-rules",pauseGame);
      document.removeEventListener("visibilitychange",stop);
      surface.removeEventListener("webglcontextlost",lost);surface.removeEventListener("webglcontextrestored",restore);
      host.replaceChildren();
    };
  },[active]);
  function aimAt(x:number,z:number){
    const w=world.current;
    if(w.phase!=="aim"||paused.current)return;
    w.aim=clamp(Math.round(x),-20,20);w.range=clamp(Math.round(z),26,73);show(filmHUD(w));
  }
  function press(e:PointerEvent<HTMLDivElement>){
    const w=world.current;
    if(paused.current||e.button!==0||!e.isPrimary)return;
    focus();e.currentTarget.setPointerCapture(e.pointerId);
    if(w.phase==="aim")drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,aim:w.aim,range:w.range};
    else if(w.phase==="fly"&&!w.replay)w.rolling=true;
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const d=drag.current;
    if(d?.id!==e.pointerId)return;
    const scale=clamp(e.currentTarget.clientWidth/58,7,13);
    aimAt(d.aim+(e.clientX-d.x)/scale,d.range+(d.y-e.clientY)/scale);
  }
  function release(){world.current.rolling=false;drag.current=null;}
  const {index,shot,phase,turn,aim,range,passed,replay,points,why}=hud;
  const title=phase==="title",aiming=phase==="aim",flying=phase==="fly",result=phase==="result";
  const total=scores.reduce((s,n)=>s+n,0),last=index===movies.length-1;
  const unlocked=scores.indexOf(0),start=unlocked<0?0:unlocked;
  function proceed(){
    if(frozen)resume();
    else if(title)select(start);
    else if(aiming)launch();
    else if(result)select(points?(last?-1:index+1):index,!points);
  }
  function keyboard(e:KeyboardEvent<HTMLDivElement>){
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const key=e.key.toLowerCase(),w=world.current;
    if(key==="escape"||key==="p"){
      if(!e.repeat){if(paused.current)resume();else pauseGame();}return;
    }
    if(key===" "||key==="enter"){
      if(e.target instanceof HTMLButtonElement)return;
      e.preventDefault();if(e.repeat)return;
      if(!paused.current&&w.phase==="fly"&&!w.replay)w.rolling=true;
      else proceed();
      return;
    }
    const dir:Record<string,[number,number]>={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,1],w:[0,1],arrowdown:[0,-1],s:[0,-1]};
    if(dir[key]&&aiming){e.preventDefault();aimAt(w.aim+dir[key][0],w.range+dir[key][1]);}
  }
  const meters=(n:number)=>n===0?"0 m":(n<0?"← ":"→ ")+abs(n)+" m";
  const ready=abs(spinOffset(turn))<.132;
  return <div hidden={!active} className="sk-root" ref={area} tabIndex={0} role="group" aria-label="Kaskader 3D"
    onKeyDown={keyboard} onKeyUp={e=>{if(e.key===" "||e.key==="Enter")release();}} onBlur={release}>
    <div className="sk-screen">
      <div ref={stage} className={"sk-art"+(aiming?" sk-drag":"")+(flying?" sk-tap":"")} role="img"
        aria-label="Tor skoku samochodu przez złote obręcze na turkusowy dach"
        onPointerDown={press} onPointerMove={move} onLostPointerCapture={release} onPointerCancel={release} onPointerUp={release}/>
      {title?<div className="sk-intro">
        <small>GALA HOLLYWOOD &nbsp; / &nbsp; STUNT UNIT</small>
        <h2>KASKADER <i>3D</i></h2>
        <p>Sześć skoków nad miastem.<br/>Jeden film. Ty za kierownicą.</p>
        <button type="button" className="sk-hot" onClick={proceed}><Icon name="play"/>{start?"Kontynuuj":"Akcja!"}</button>
      </div>:<div className="sk-hud">
        <div><small>{replay?"POWTÓRKA  •  0,63×":"SCENA 0"+(index+1)+" / 06"}</small><strong>{shot.name}</strong></div>
        <div className="sk-goals"><b>◎ {passed}/{shot.gates.length}</b><b>↻ {shot.flips?Math.floor(turn+.13)+"/"+shot.flips:"bonus"}</b></div>
      </div>}
      <div className="sk-tools">
        <button type="button" onClick={toggleAudio} aria-pressed={sound} aria-label="Dźwięk"><Icon name={sound?"sound":"mute"}/></button>
        {!title&&!result&&<button type="button" onClick={pauseGame} aria-label="Pauza"><Icon name="pause"/></button>}
      </div>
      {aiming&&<div className="sk-mark">Dach &nbsp;{shot.z} m &nbsp;·&nbsp; {meters(shot.x)}{shot.slide?"  ⟷":""}{shot.wind!==0&&<b>Wiatr {meters(shot.wind)}</b>}</div>}
      {flying&&hud.photo>0&&<div className="sk-photo" key={hud.covers}><b>OKŁADKA! &nbsp; +700</b></div>}
      {flying&&<div className="sk-turn" style={{color:ready?"#77ffe7":"#ffcb71"}}>↻ {turn.toFixed(2).replace(".",",")} &nbsp;·&nbsp; {(hud.duration-hud.time).toFixed(1).replace(".",",")} s
        <i style={{transform:"scaleX("+hud.time/hud.duration+")"}}/></div>}
      {(result||frozen)&&<div className="sk-overlay" role="status">
        <small>{frozen?"PAUZA":points?last?"KONIEC FILMU":"UJĘCIE PRZYJĘTE":"CIĘCIE!"}</small>
        <strong>{frozen?shot.name:points?"+"+points+" pkt":"Jeszcze raz!"}</strong>
        <p>{frozen?"Przeleć przez obręcze i wyląduj na kołach.":why||(last?"Suma rekordów filmu · "+total+" pkt":"Obręcze "+passed+"/"+shot.gates.length+"   ·   Salta "+Math.round(turn))}
          {!!points&&!frozen&&hud.covers>0&&<><br/>Premia za okładki · +{hud.covers*700} pkt</>}</p>
        <button type="button" className="sk-hot" onClick={proceed}>{frozen?"Wznów":points?last?"Wybór scen":"Następna scena":"Popraw skok"}</button>
        <div className="sk-row">
          {!frozen&&<button type="button" onClick={()=>launch(true)}>▶ Powtórka</button>}
          {(!!points||frozen)&&<button type="button" onClick={()=>select(index,true)}>Od nowa</button>}
          {(!points||!last)&&<button type="button" onClick={()=>select(-1)}>Menu</button>}
        </div>
      </div>}
    </div>
    {title?<div className="sk-deck">
      <span>Sceny</span>
      <div className="sk-row">{movies.map((m,i)=><button type="button" key={m.name} title={m.name}
        aria-label={"Scena "+(i+1)+" "+m.name} disabled={i>0&&!scores[i-1]} className={scores[i]?"sk-done":start===i?"sk-first":""} onClick={()=>select(i)}>0{i+1}</button>)}</div>
      <b>{total} pkt</b>
    </div>:<div className="sk-deck">
      {aiming?<><div className="sk-meters"><small>ZASIĘG &nbsp; / &nbsp; KIERUNEK</small><strong>{range} m &nbsp; {meters(aim)}</strong></div>
        <span className="sk-hint">{index===0?"Przeciągnij w górę lub użyj ↑, żeby dolecieć na dach.":index===1?"Przeciągnij w lewo i w górę. Możesz też użyć strzałek.":shot.slide?"Dach się rusza. Wyczuj moment skoku.":"Przeleć do góry kołami przez obręcz za dodatkowe 700 pkt!"}</span>
        <button type="button" className="sk-hot" disabled={frozen} onClick={()=>launch()}>Skok <Icon name="play"/></button></>:
      flying&&!replay?<><span className="sk-hint">Trzymaj, żeby zrobić salto. Puść przy pełnym obrocie.</span>
        <button type="button" disabled={frozen} className="sk-hot sk-roll"
          onKeyDown={e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();world.current.rolling=true;}}}
          onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);world.current.rolling=true;}}
          onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release} onContextMenu={e=>e.preventDefault()}>↻ Salto</button></>:
        <><span>{replay?"Kamera boczna":"Rekord sceny"}</span><b>{scores[index]} pkt</b>
        {replay&&flying&&<button type="button" onClick={()=>select(index,true)}>Pomiń</button>}</>}
    </div>}
  </div>;
}

const rules={
  stunt:["Przeciągnij po scenie lub użyj strzałek. W górę zwiększasz zasięg, na boki zmieniasz kierunek. Biała linia uwzględnia wiatr.",
    "Przeleć przez złote obręcze i wyląduj na turkusowym dachu. Jeśli dach się porusza, wybierz moment startu.",
    "Kliknij „Skok” lub naciśnij spację. W locie przytrzymaj „Salto” lub spację i puść przy pełnym obrocie. Symbol ↻ pokazuje wymagane salta.",
    "Zdobądź okładkę! Jeśli w obręczy auto będzie do góry kołami, paparazzi zrobią zdjęcie warte 700 pkt. Musisz jeszcze wylądować."],
  dubler:["Ruszaj się strzałkami, WASD lub palcem. Kiedy stoisz, czas staje. Zaplanuj przejście między aparatami.",
    "Zbierz wszystkie gwiazdy i dojdź do VIP. Uciekaj z czerwonego pola, zanim aparat zrobi zdjęcie.",
    "Spacja lub „Dubler” zostawia kopię, która odciąga pobliskie aparaty za 180 pkt. Gwiazda odnawia moc."],
  classic:["Omijaj paparazzich. Strzałkami ← → zmieniasz pas, a ↑ lub spacją skaczesz.",
    "Na telefonie przesuń palcem w bok lub w górę. Możesz też użyć przycisków pod grą.",
    "Zbieraj monety i bonusy. Za każde pięć monet z rzędu dostajesz dodatkowe punkty. Po monety nad aparatami wyskakuj."]
};
export function PaparazziGame({copy}:{copy:typeof defaultCopy}){
  const [mode,choose]=useState<keyof typeof rules>("stunt");
  const help=useRef<HTMLDialogElement>(null);
  const games={stunt:"Kaskader 3D",dubler:"Dubler",classic:copy.gameTitle};
  function openHelp(){window.dispatchEvent(new Event("gh-rules"));help.current?.showModal();}
  return <section className="gh-cine" id="game" aria-label="Gry na gali"
    onKeyDown={e=>{if(e.key==="?"&&!help.current?.open){e.preventDefault();openHelp();}}}>
    <style>{cinemaCss+stuntCss}</style>
    <div className="gh-choice">
      <span>Wybierz grę</span>
      <div role="group" aria-label="Wybierz grę">
        {(["stunt","dubler","classic"] as const).map(key=><button type="button" key={key} aria-pressed={mode===key}
          aria-label={games[key]} onClick={()=>{if(mode!==key){window.dispatchEvent(new Event("gh-rules"));choose(key);}}}>
          {key==="classic"?<><span className="gh-long">{games[key]}</span><span className="gh-short">Ucieczka</span></>:games[key]}
        </button>)}
        <button type="button" className="gh-faq" aria-label={"Jak grać? "+games[mode]} title="Szybkie zasady" onClick={openHelp}>?</button>
      </div>
    </div>
    <dialog ref={help} className="gh-quick" aria-labelledby="gh-quick-title" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
      <div><small>JAK GRAĆ?</small><h3 id="gh-quick-title">{games[mode]}</h3>
        <ol>{rules[mode].map(s=><li key={s}>{s}</li>)}</ol>
        <button type="button" className="sk-hot" onClick={()=>help.current?.close()}>Jasne!</button>
      </div>
    </dialog>
    <Stunt active={mode==="stunt"}/>
    <Dubler active={mode==="dubler"}/>
    <div hidden={mode!=="classic"}><ClassicRunner copy={copy}/></div>
  </section>;
}
const stuntCss=`
.gh-cine .gh-short{display:none}
.gh-choice button.gh-faq{width:42px;padding:0;justify-content:center;align-items:center;font:bold 21px Georgia;color:#ffdd93;background:#39252e;margin-left:4px}
.gh-quick{padding:0;border:1px solid #dcb16880;border-radius:20px;background:#1f1422;color:#fff4db;max-width:min(445px,92vw);text-align:left;margin:auto}
.gh-quick::backdrop{background:#0e0812d9}
.gh-quick>div{padding:clamp(20px,4vw,34px)}
.gh-quick h3{margin:6px 0 16px;font:bold 29px/1.1 Georgia;color:#ffedc5}
.gh-quick ol{padding:0 0 0 20px;line-height:1.55;margin:0 0 24px}
.gh-quick li{padding-left:6px;margin-bottom:12px}
.gh-quick li::marker{font-weight:bold;color:#ffcb78}
.sk-root{position:relative;max-width:1060px;margin:auto;border-radius:20px;background:#100e21;box-shadow:0 20px 60px #06061180,0 0 0 1px #e6ba7660;overflow:hidden;color:#fff8ec;font:500 15px/1.3 Arial,Helvetica,sans-serif;user-select:none;-webkit-user-select:none;font-variant-numeric:tabular-nums}
.sk-root:focus{outline:none}
.sk-root button,.gh-quick button{display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;background:#201e36;color:inherit;font:bold 14px/1.2 Arial;border:1px solid #ffebc638;border-radius:11px;min-height:42px;padding:8px 14px;touch-action:manipulation;transition:filter .15s,background .15s}
.sk-root button:disabled{opacity:.42;cursor:default}
.sk-root button:focus-visible,.gh-quick button:focus-visible{outline:2px solid #79ffe6;outline-offset:2px}
.sk-root button:hover:enabled,.gh-quick button:hover{filter:brightness(1.16)}
.sk-root svg{width:20px;height:20px}
.sk-root button.sk-hot,.gh-quick button.sk-hot{background:linear-gradient(115deg,#fff1ad,#ffbc5f);border:0;color:#20112a;font:bold 16px Arial;min-height:46px;padding:10px 24px;box-shadow:0 3px 0 #c9783d,0 6px 22px #ff8e351a}
.sk-root button.sk-hot:active{transform:translateY(2px);box-shadow:none;background:#79ffe6}
.sk-screen{position:relative;isolation:isolate;height:clamp(380px,min(50vw,64svh),565px);overflow:hidden;background:#160e35}
.sk-art,.sk-art canvas,.sk-intro,.sk-overlay{position:absolute;inset:0;width:100%;height:100%;display:block}
.sk-art.sk-drag,.sk-art.sk-tap,.sk-root button.sk-roll{touch-action:none;cursor:grab;-webkit-touch-callout:none}
.sk-art.sk-drag:active{cursor:grabbing}
.sk-art.sk-tap{cursor:pointer}
.sk-intro,.sk-overlay{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:left;background:linear-gradient(90deg,#0e0a26db,#180f3166 40%,transparent 67%);padding:5.5%}
.sk-root small,.gh-quick small{display:block;color:#ffdc91;letter-spacing:.18em;font:800 11px/1.3 Arial}
.sk-intro h2{color:#fffcf0;font:italic 1000 clamp(42px,6.1vw,76px)/1 Arial,Helvetica,sans-serif;letter-spacing:-.072em;margin:12px 0 0;text-shadow:0 4px #a32658,0 8px #2b1539;transform:scaleX(.92);transform-origin:left center}
.sk-intro i{font-size:.46em;letter-spacing:-.045em;vertical-align:top;display:inline-block;padding:.12em .17em .08em .12em;color:#20122e;background:#ffca76;border-radius:6px;transform:skewX(-11deg);text-shadow:none}
.sk-intro p{font-size:clamp(15px,1.58vw,19px);color:#fff3e1;line-height:1.45;margin:22px 0;text-shadow:0 1px 5px #0f0925}
.sk-intro button.sk-hot{min-width:145px}
.sk-tools,.sk-hud,.sk-mark,.sk-turn{position:absolute;display:flex;align-items:center;gap:8px}
.sk-tools{top:16px;right:16px}
.sk-tools button{width:41px;padding:0;background:#100d23cb}
.sk-hud{top:16px;left:16px;text-align:left;pointer-events:none}
.sk-hud>div,.sk-mark,.sk-turn{padding:10px 14px;background:#0e0c24d9;border:1px solid #ffe4ab30;border-radius:12px;box-shadow:0 4px 12px #16082424}
.sk-hud strong{display:block;margin-top:3px;font-size:16px}
.sk-goals b,.sk-mark b{display:block;color:#ffda8e;font-size:14px}
.sk-goals b+b,.sk-mark b{color:#83fce7}
.sk-turn,.sk-mark{bottom:15px;left:50%;transform:translateX(-50%);white-space:nowrap;pointer-events:none;font-size:15px;font-weight:bold}
.sk-photo{position:absolute;inset:0;pointer-events:none;display:flex;align-items:flex-start;justify-content:center;padding-top:88px;animation:sk-flash .28s ease-out}
.sk-photo b{padding:7px 12px;color:#2a0a28;background:#ffdd79;transform:rotate(-5deg);font:italic 1000 18px Arial;box-shadow:4px 4px #d92469}
@keyframes sk-flash{from{box-shadow:inset 0 0 130px 12px #fff9dbcd}to{box-shadow:inset 0 0 0 transparent}}
@media(prefers-reduced-motion:reduce){.sk-photo{animation:none}}
.sk-turn{overflow:hidden;padding:10px 22px;font-size:19px}
.sk-turn i{position:absolute;bottom:0;left:0;right:0;height:4px;background:currentColor;transform-origin:left}
.sk-overlay{align-items:center;text-align:center;padding:15px;background:radial-gradient(ellipse,#0d0a23f5,#120826b8)}
.sk-overlay strong{font:italic 900 clamp(29px,4vw,51px)/1.1 Arial;letter-spacing:-.05em;margin-top:10px}
.sk-overlay p{max-width:400px;margin:12px 0 22px;color:#ffefd6;font-size:16px}
.sk-row,.sk-deck{display:flex;align-items:center;justify-content:center;gap:8px}
.sk-overlay .sk-row{margin-top:19px;flex-wrap:wrap}
.sk-deck{position:relative;min-height:84px;gap:20px;padding:14px 4%;background:linear-gradient(115deg,#1d172f,#101025);border-top:1px solid #ffffff25}
.sk-deck>span{font-size:14px;color:#e3daf4}
.sk-deck>b{color:#ffdaa0;white-space:nowrap}
.sk-deck button.sk-first{color:#ffdf92;border-color:#ffc56e}
.sk-deck button.sk-done{color:#8effec;background:#143039}
.sk-deck .sk-meters{white-space:nowrap;text-align:left}
.sk-meters strong{font:bold 20px/1.5 Arial}
.sk-hint{flex:1}
.sk-deck button.sk-hot{min-width:144px}
@media(max-width:760px){
 .gh-cine .gh-short{display:inline}.gh-cine .gh-long{display:none}
 .sk-screen{height:clamp(364px,57svh,510px)}
 .sk-intro{justify-content:flex-start;background:linear-gradient(165deg,#120923b8,transparent 71%);padding:46px 6% 0}
 .sk-intro h2{font-size:clamp(38px,10.6vw,60px);margin-top:8px}
 .sk-intro p{margin:15px 0;font-size:14px}
 .sk-tools,.sk-hud{top:9px;gap:5px}.sk-tools{right:9px}.sk-hud{left:9px}
 .sk-tools button{width:36px;min-height:38px}
 .sk-hud>div{padding:6px 8px}.sk-hud strong,.sk-goals b{font-size:12px}
 .sk-hud small,.sk-deck small{font-size:9px;letter-spacing:.1em}
 .sk-mark,.sk-mark b{font-size:12px}
 .sk-deck{min-height:76px;padding:10px;gap:9px;flex-wrap:wrap}
 .sk-deck>span:not(.sk-hint){display:none}
 .sk-deck .sk-row{gap:4px}
 .sk-deck .sk-row button{min-height:38px;padding:6px;width:34px;font-size:13px}
 .sk-deck button.sk-hot{min-width:110px;padding:8px 14px}
 .sk-deck .sk-hint{font-size:12px;line-height:1.3;flex:1 1 112px}
 .sk-meters strong{font-size:16px}
 .sk-overlay .sk-row button{font-size:12px;padding:6px 9px}
}
@media(max-width:480px){
 .sk-deck .sk-meters+.sk-hint{order:3;flex-basis:100%}
 .gh-choice button{font-size:clamp(11px,3.3vw,13px);padding:5px 2.45vw;min-height:38px}
 .gh-choice button.gh-faq{width:35px;font-size:18px}
 .sk-intro small{font-size:9px}
}
@media(max-height:520px) and (orientation:landscape){
 .sk-screen{height:max(245px,72svh)}.sk-intro{padding:14px 5%}.sk-intro p{margin:10px 0}
 .sk-deck{min-height:62px;padding:7px 12px}
 .sk-overlay .sk-row{margin-top:10px}.sk-overlay p{margin:6px 0 10px}
}
`;
