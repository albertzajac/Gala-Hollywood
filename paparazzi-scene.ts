export type RunnerObject = { lane: number; depth: number; kind: "camera" | "coin"; checked?: boolean };
export type RunnerWorld = {
  lane: number; jump: number; elapsed: number; next: number; objects: RunnerObject[];
  coins: number; passed: number; level: number; pickup: number;
};

export const freshWorld = (): RunnerWorld => ({
  lane: 1, jump: 0, elapsed: 0, next: 1.1, coins: 0, passed: 0, level: 1, pickup: 0,
  objects: [{ lane: 0, depth: 0.3, kind: "camera" }, { lane: 1, depth: 0.05, kind: "coin" }],
});

export const runnerScore = (w: RunnerWorld) => Math.floor(w.elapsed * 5) + w.coins * 25 + w.passed * 10;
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
    if(o.kind==="coin") drawCoin(c,w.elapsed+o.lane); else drawCamera(c,w.elapsed+o.lane);
    c.restore();
  }
  drawRunner(c,w);
  if(w.pickup>0) star(c,laneX(w.lane,.94)+20,177-w.pickup*35,8*w.pickup,"#ffe29a");
}
