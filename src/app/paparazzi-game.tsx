<!doctype html>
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

const SKY_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
`;

const SKY_FS = `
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
`;

// ============================================================================
// Shadow Map Pass
// ============================================================================
const SHADOW_VS = `
attribute vec3 aPos;
uniform mat4 uLightVP;
void main(){
  gl_Position = uLightVP * vec4(aPos, 1.0);
}
`;
const SHADOW_FS = `
precision mediump float;
void main(){
  gl_FragColor = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0);
}
`;

// ============================================================================
// Główny PBR World Shader z 8 teksturami 512px i dynamicznymi światłami!
// ============================================================================
const WORLD_VS = `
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
`;

const WORLD_FS = `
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
`;

// ============================================================================
// Post-Processing: Bright Pass + Gaussian Bloom + ACES Composite
// ============================================================================
const POST_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BRIGHT_FS = `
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
`;

const BLUR_FS = `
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
`;

const COMP_FS = `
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
`;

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
  c.font = weight + " " + s + "px \"Segoe UI\",Arial,sans-serif";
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
</html>
