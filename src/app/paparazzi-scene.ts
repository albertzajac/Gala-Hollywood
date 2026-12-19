export type CoinKind = "coin" | "blue" | "shield" | "magnet" | "slow" | "double";
export type RunnerObject = { lane: number; depth: number; kind: "camera" | CoinKind; checked?: boolean };
export type RunnerWorld = {
  lane: number; jump: number; elapsed: number; next: number; objects: RunnerObject[];
  coins: number; passed: number; level: number; pickup: number;
  flight: number; shield: number; magnet: number; slow: number; double: number; grace: number;
  blueSpawned: boolean; bonus: number; effect: CoinKind | null; effectTime: number;
};

export const freshWorld = (): RunnerWorld => ({
  lane: 1, jump: 0, elapsed: 0, next: 1.1, coins: 0, passed: 0, level: 1, pickup: 0,
  flight: 0, shield: 0, magnet: 0, slow: 0, double: 0, grace: 0,
  blueSpawned: false, bonus: 0, effect: null, effectTime: 0,
  objects: [{ lane: 0, depth: 0.3, kind: "camera" }, { lane: 1, depth: 0.05, kind: "coin" }],
});

export const runnerScore = (w: RunnerWorld) => Math.floor(w.elapsed * 5 + w.coins * 25 + w.passed * 10 + w.bonus);
const laneX = (lane: number, d: number) => 360 + (lane - 1) * (37 + 157 * d);
const floorY = (d: number) => 64 + 180 * d * d;

function polygon(c: CanvasRenderingContext2D, points: number[][], fill: string | CanvasGradient) {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath(); c.fillStyle = fill; c.fill();
}
function circle(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
function line(c: CanvasRenderingContext2D, x: number, y: number, xx: number, yy: number, color: string, width: number) {
  c.beginPath(); c.moveTo(x, y); c.lineTo(xx, yy); c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  polygon(c, [[x, y-r], [x+r*.23, y-r*.23], [x+r, y], [x+r*.23, y+r*.23],
    [x, y+r], [x-r*.23, y+r*.23], [x-r, y], [x-r*.23, y-r*.23]], color);
}

function drawCoin(c: CanvasRenderingContext2D, t: number) {
  const width = 8 + Math.abs(Math.cos(t * 4)) * 4;
  const glow = c.createRadialGradient(0, -23, 3, 0, -23, 22);
  glow.addColorStop(0, "#ffeaa780"); glow.addColorStop(1, "#ffc65e00");
  circle(c, 0, -23, 22, glow);
  c.save(); c.translate(0, -23);
  c.beginPath(); c.ellipse(0, 0, width, 13, 0, 0, Math.PI*2); c.fillStyle = "#b36b25"; c.fill();
  c.beginPath(); c.ellipse(-1, -1, width-2, 10.5, 0, 0, Math.PI*2); c.fillStyle = "#f4ce70"; c.fill();
  star(c, -1, -1, 6, "#a66429"); c.restore();
  star(c, 13, -35, 3 + Math.sin(t*5)*1.5, "#fff3c9");
}

function drawPowerCoin(c: CanvasRenderingContext2D, kind: Exclude<CoinKind, "coin">, t: number) {
  const colors = {
    blue: ["#38adff", "#b8ecff"], shield: ["#ab68ef", "#ead2ff"],
    magnet: ["#2bc791", "#b6ffe2"], slow: ["#ff63ac", "#ffd0e8"], double: ["#ff793b", "#ffe29b"],
  };
  const [base, light] = colors[kind];
  const glow = c.createRadialGradient(0,-23,2,0,-23,25);
  glow.addColorStop(0,base+"aa"); glow.addColorStop(1,base+"00");
  circle(c,0,-23,25,glow);
  c.save(); c.translate(0,-23);
  c.beginPath(); c.ellipse(0,0,10 + Math.abs(Math.cos(t*3))*3,14,0,0,Math.PI*2);
  c.fillStyle=base; c.fill(); c.strokeStyle=light; c.lineWidth=1.5; c.stroke();
  if (kind === "blue") polygon(c,[[-8,3],[-1,-6],[0,-1],[8,-7],[3,5],[-2,7]],light);
  if (kind === "shield") polygon(c,[[-7,-6],[0,-9],[7,-6],[6,2],[0,9],[-6,2]],light);
  if (kind === "magnet") {
    c.beginPath(); c.arc(0,0,5,0,Math.PI); c.strokeStyle=light; c.lineWidth=3; c.stroke();
    line(c,-5,0,-5,-6,light,3); line(c,5,0,5,-6,light,3);
  }
  if (kind === "slow") {
    circle(c,0,0,8,light); line(c,0,-5,0,0,base,2); line(c,0,0,4,3,base,2);
  }
  if (kind === "double") star(c,0,0,8,light);
  c.restore(); star(c,14,-37,3,light);
}

function drawHelicopter(c: CanvasRenderingContext2D, t: number) {
  line(c,-19,-15,13,-15,"#26394e",2);
  polygon(c,[[-20,-30],[-34,-38],[-38,-35],[-24,-23],[-12,-20],[14,-20],[23,-27],[19,-35],[5,-40],[-13,-38]],"#364e68");
  polygon(c,[[2,-37],[13,-36],[20,-29],[4,-29]],"#9de1f1");
  line(c,-3,-40,-3,-46,"#28384a",3);
  const rotor=27*Math.cos(t*34);
  line(c,-3-rotor,-46,-3+rotor,-46,"#26394e",2.5);
  circle(c,-3,-46,2,"#d1e4ee"); circle(c,-22,-28,2,"#ff6c77");
}

function drawAirScene(c: CanvasRenderingContext2D, w: RunnerWorld) {
  const sky=c.createLinearGradient(0,0,0,260);
  sky.addColorStop(0,"#102d50"); sky.addColorStop(.55,"#347ca3"); sky.addColorStop(1,"#e4b7a0");
  c.fillStyle=sky; c.fillRect(0,0,720,260);
  circle(c,600,39,19,"#ffe5ae");
  for(let i=0;i<32;i++) circle(c,(i*83+11)%760-20,12+(i*29%92),1,"#c6ebff");
  for(let i=0;i<12;i++) {
    const x=((i*103+w.elapsed*20)%850)-65, y=28+(i*37%155);
    c.fillStyle="#d6edff44"; c.beginPath(); c.ellipse(x,y,30+i%3*9,6,0,0,Math.PI*2); c.fill();
    c.beginPath(); c.ellipse(x-9,y-4,17,6,0,0,Math.PI*2); c.fill();
  }
  for(let i=0;i<45;i++) {
    const x=i*18, h=10+i*17%33;
    c.fillStyle=i%2?"#415372":"#394967"; c.fillRect(x,260-h,17,h);
    c.fillStyle="#e9b995"; c.fillRect(x+4,264-h,2,3);
  }
  for (const o of [...w.objects].sort((a,b)=>a.depth-b.depth)) {
    const d=o.depth, scale=.28+d*.83;
    c.save(); c.translate(laneX(o.lane,d),floorY(d)-78); c.scale(scale,scale);
    if(o.kind==="camera") drawHelicopter(c,w.elapsed+o.lane);
    else if(o.kind==="coin") drawCoin(c,w.elapsed);
    else drawPowerCoin(c,o.kind,w.elapsed);
    c.restore();
  }
  c.save(); c.translate(0,-78+Math.sin(w.elapsed*5)*3);
  const x=laneX(w.lane,.94);
  for(const side of [-1,1]) {
    polygon(c,[[x+side*7,219],[x+side*12,217],[x+side*10,240+Math.sin(w.elapsed*30)*5]],"#68d9ff");
  }
  drawRunner(c,w); c.restore();
}

function drawCamera(c: CanvasRenderingContext2D, t: number) {
  line(c, 0, -22, -13, -1, "#201822", 4); line(c, 0, -22, 13, -1, "#201822", 4);
  line(c, 0, -22, 0, -1, "#74606a", 3);
  polygon(c, [[-22,-47],[16,-47],[22,-42],[22,-23],[-22,-23]], "#211b26");
  polygon(c, [[-19,-45],[15,-45],[19,-41],[-19,-41]], "#836975");
  c.fillStyle = "#493747"; c.fillRect(-18,-40,34,14);
  c.fillStyle = "#bca078"; c.fillRect(-13,-51,13,5);
  circle(c, 5, -33, 10, "#d4a970"); circle(c, 5, -33, 7, "#292337");
  circle(c, 3, -35, 2.5, "#86bad0");
  if (Math.sin(t*3) > .93) {
    const glow = c.createRadialGradient(-12,-52,0,-12,-52,21);
    glow.addColorStop(0, "#fffce8"); glow.addColorStop(1, "#fffce800");
    circle(c,-12,-52,21,glow); star(c,-12,-52,9,"#fff8d8");
  }
}

function drawRunner(c: CanvasRenderingContext2D, w: RunnerWorld) {
  const x = laneX(w.lane, .94), lift = w.jump > 0 ? Math.sin(Math.PI * w.jump / .78) * 55 : 0;
  c.beginPath(); c.ellipse(x, 232, 21-lift*.1, 5, 0, 0, Math.PI*2); c.fillStyle = "#190e1880"; c.fill();
  c.save(); c.translate(x, 226-lift);
  const stride = Math.sin(w.elapsed*15)*8;
  c.lineCap = "round";
  line(c,-5,-19,-9+stride,-5,"#302238",7); line(c,5,-19,9-stride,-5,"#48334b",7);
  line(c,-9+stride,-5,-14+stride,-2,"#e4b978",5); line(c,9-stride,-5,14-stride,-2,"#e4b978",5);
  line(c,-9,-34,-16,-23+stride,"#ad7653",5); line(c,9,-34,16,-23-stride,"#ad7653",5);
  const jacket = c.createLinearGradient(-12,-38,12,-16);
  jacket.addColorStop(0,"#f0ca77"); jacket.addColorStop(.5,"#b47a3c"); jacket.addColorStop(1,"#755036");
  polygon(c,[[-11,-37],[10,-37],[13,-29],[8,-16],[-8,-16],[-13,-29]],jacket);
  line(c,0,-34,0,-19,"#805235",1.5);
  polygon(c,[[-7,-37],[0,-30],[7,-37],[3,-39],[-4,-39]],"#f0ddba");
  circle(c,0,-45,9,"#b8805b"); circle(c,-2,-48,8,"#30202b");
  polygon(c,[[-9,-48],[-5,-55],[4,-56],[10,-50],[6,-46],[2,-50]],"#392631");
  c.restore();
}

export function drawRunnerScene(c: CanvasRenderingContext2D, w: RunnerWorld) {
  c.setTransform(c.canvas.width/720, 0, 0, c.canvas.height/260, 0, 0);
  if (w.flight > 0) { drawAirScene(c,w); return; }
  const sky = c.createLinearGradient(0,0,0,260);
  sky.addColorStop(0,"#181326"); sky.addColorStop(.28,"#663b51"); sky.addColorStop(.55,"#a16a60"); sky.addColorStop(1,"#25141e");
  c.fillStyle = sky; c.fillRect(0,0,720,260);
  for (let i=0;i<45;i++) circle(c,(i*137+23)%720,(i*31+7)%48, i%4===0 ? 1.1 : .55, "#f4dcad");
  // Soft premiere spotlights behind the skyline.
  for (const [x, phase] of [[85,0],[230,2],[490,4],[635,1]]) {
    const end = x + Math.sin(w.elapsed*.45+phase)*75;
    const beam = c.createLinearGradient(x,65,end,0);
    beam.addColorStop(0,"#ffe3a94a"); beam.addColorStop(1,"#ffe3a900");
    polygon(c,[[x-3,68],[x+3,68],[end+35,0],[end-35,0]],beam);
  }
  for (let i=0;i<34;i++) {
    const x=i*23-10, h=12+(i*29%36), top=68-h;
    c.fillStyle = i%2 ? "#302439" : "#392b40"; c.fillRect(x,top,21,h);
    c.fillStyle = "#4d3549"; c.fillRect(x+3,top-3,14,3);
    for(let row=0;row<Math.floor(h/7)-1;row++) for(let col=0;col<3;col++) {
      if ((i+row*3+col)%4!==0) { c.fillStyle = (i+col)%3 ? "#c39767" : "#e4c487"; c.fillRect(x+4+col*5,top+5+row*7,2,3); }
    }
  }
  const carpet = c.createLinearGradient(0,64,0,260);
  carpet.addColorStop(0,"#9c5751"); carpet.addColorStop(.45,"#762633"); carpet.addColorStop(1,"#421a2a");
  polygon(c,[[290,64],[430,64],[690,260],[30,260]],carpet);
  for(const side of [-1,1]) {
    line(c,360+side*70,64,360+side*330,260,"#e6b778",3);
    line(c,360+side*76,64,360+side*340,260,"#916347",1);
  }
  for(const lane of [.5,1.5]) line(c,laneX(lane,0),64,laneX(lane,1.15),260,"#e6a18b55",1.5);
  for(let i=0;i<13;i++) {
    const d=(i/13+w.elapsed*.24)%1, y=floorY(d);
    line(c,360-70-260*d,y,360+70+260*d,y,"#f5b69a20",1);
  }
  for(let i=0;i<10;i++) {
    const d=(i/10+w.elapsed*.24)%1, y=floorY(d), offset=76+264*d;
    for(const side of [-1,1]) {
      const x=360+side*offset, r=1.5+3*d;
      circle(c,x,y,r*2.7,"#ffca7028"); circle(c,x,y,r,"#efc477");
    }
  }
  for(const o of [...w.objects].sort((a,b)=>a.depth-b.depth)) {
    const d=o.depth, scale=.28+d*.83;
    c.save(); c.translate(laneX(o.lane,d),floorY(d)); c.scale(scale,scale);
    if(o.kind==="coin") drawCoin(c,w.elapsed+o.lane);
    else if(o.kind==="camera") drawCamera(c,w.elapsed+o.lane);
    else drawPowerCoin(c,o.kind,w.elapsed+o.lane);
    c.restore();
  }
  drawRunner(c,w);
  if(w.shield>0) {
    c.beginPath(); c.ellipse(laneX(w.lane,.94),197,27,39,0,0,Math.PI*2);
    c.strokeStyle="#c58bffbb"; c.lineWidth=2; c.stroke();
  }
  if(w.pickup>0) star(c,laneX(w.lane,.94)+20,177-w.pickup*35,8*w.pickup,"#ffe29a");
}
