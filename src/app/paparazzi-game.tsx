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

export function PaparazziGame({copy}: {copy: typeof defaultCopy}) {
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
    window.addEventListener("blur",pause);
    return ()=>{
      cancelAnimationFrame(frame); resize.disconnect(); observer.disconnect(); pointer.current=null;
      document.removeEventListener("visibilitychange",onVisibility);
      window.removeEventListener("blur",pause);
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

  return <section className="gh-pap-section" id="game" aria-labelledby="paparazzi-title">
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
