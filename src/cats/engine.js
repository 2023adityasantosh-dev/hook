// @ts-nocheck
/** How the cats move and play. Runs outside React, so the animation never slows the dashboard down. */
import { BREEDS, CAT_DEFAULTS, catSVG } from './breeds';

let COUNTS = { late: 0, review: 0 };
/** Lets the cats mention how many tasks are late or waiting. */
export const setCatCounts = (late, review) => { COUNTS = { late, review }; };
const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Where the last click was: confetti starts there, and the nearest cat talks. */
const PT = { x: 0, y: 0 };
if (typeof window !== 'undefined') addEventListener('pointerdown', e => { PT.x = e.clientX; PT.y = e.clientY; }, true);

export function burst(){if(RM)return;const fx=$("#fx"),cols=["var(--signal)","var(--good)","#e8527a","#f5a524","var(--ink)"];
 for(let i=0;i<22;i++){const e=document.createElement("i"),a=Math.random()*Math.PI*2,r=50+Math.random()*90;
  e.style.cssText=`left:${PT.x}px;top:${PT.y}px;background:${cols[i%5]};--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r-30}px;--r:${Math.random()*540}deg;animation-delay:${Math.random()*60}ms`;
  fx.appendChild(e);setTimeout(()=>e.remove(),1100)}}
function hearts(x,y,ch="♥"){const fx=$("#fx");for(let i=0;i<5;i++){const e=document.createElement("i");e.className="heart";e.textContent=ch;e.style.cssText=`left:${x+(Math.random()*30-15)}px;top:${y}px;--x:${Math.random()*40-20}px;animation-delay:${i*90}ms`;fx.appendChild(e);setTimeout(()=>e.remove(),1500)}}
const R=a=>a[Math.floor(Math.random()*a.length)];
function brawl(x,y,ms){const d=document.createElement("div");d.className="brawl";d.style.transform=`translate(${x-48}px,${y-34}px)`;
 d.innerHTML='<i style="left:2px;top:18px;width:50px;height:50px"></i><i style="left:34px;top:8px;width:54px;height:54px;animation-delay:.12s"></i><i style="left:20px;top:30px;width:46px;height:46px;animation-delay:.24s"></i><i style="left:52px;top:34px;width:40px;height:40px;animation-delay:.07s"></i><b></b>';
 document.body.append(d);const W=["POW!","BAM!","HISS!","WHAP!","MRRP!","BOOP!"],b=d.querySelector("b");let k=0;
 const tick=()=>{b.textContent=W[k++%W.length];b.style.animation="none";void b.offsetWidth;b.style.animation=""};tick();const iv=setInterval(tick,330);setTimeout(()=>{clearInterval(iv);d.remove()},ms)}
export const Cats=(()=>{
 const all=[];let lastSay=0;
 const pickLine=()=>{const c=COUNTS,L=["You've got this!","Small steps still count.","Purr-fect progress today.",
  c.late?`${c.late} late tasks. We can catch them.`:"Nothing late. Treats for everyone!",
  c.review?`${c.review} waiting for review. Quick wins!`:"Review queue is clear.",
  "Stretch break? I just had one.","Ship it. Then nap.","Deep breath. One task at a time.",
  "I believe in this team.","Hydrate. We'll watch the dashboard.","Proud of you, human."];return L[Math.floor(Math.random()*L.length)]};
 const mobile=()=>innerWidth<=820;
 const want=()=>innerWidth>=600?BREEDS.length:innerWidth>=520?5:innerWidth>=400?3:2;
 const applyCount=()=>{all.forEach((c,i)=>{const hide=i>=want();c.el.classList.toggle("extra",hide);if(hide){c.busy=false;clearTimeout(c.timer)}})};
 const minX=()=>mobile()?6:236;
 const wait=(c,ms)=>new Promise(r=>c.timer=setTimeout(r,ms));
 function make(b,i){
  const el=document.createElement("div");el.className="cat";el.tabIndex=0;el.setAttribute("role","button");
  el.setAttribute("aria-label",`${b.name} the ${b.breed}. Click to rename.`);el.style.setProperty("--w",b.w+"px");
  el.innerHTML=`<div class="bubble" style="--cc:${b.cc?b.cc:b.ear==="#ffffff"?b.body:b.tail}"></div><div class="flip">${catSVG(b)}</div>`;
  const yarn=document.createElementNS("http://www.w3.org/2000/svg","svg");yarn.setAttribute("viewBox","0 0 20 20");yarn.setAttribute("class","yarn");
  yarn.innerHTML=`<circle cx="10" cy="10" r="8" fill="${b.yarn}"/><path d="M4 7c4 1 9 5 11 10M5 13c3-3 8-6 12-6M9 2.5c-1 4 0 10 3 15" stroke="#fff" stroke-opacity=".55" fill="none" stroke-width="1.2"/>`;
  document.body.append(el,yarn);
  const W=b.w,H=Math.round(b.w*.75),bub=el.querySelector(".bubble");
  const c={b,el,W,H,x:0,y:0,busy:false,timer:0};
  const floor=()=>innerHeight-H-(mobile()?62:4);
  const maxX=()=>innerWidth-W-8;
  const set=k=>{if(c.held)return;el.classList.remove("walk","sit","sleep","play","loaf","scream","pee","crouch");if(k)el.classList.add(k)};
  const put=(nx,ny,ms)=>{el.style.transitionDuration=ms+"ms";el.style.transform=`translate(${nx}px,${ny}px)`;c.x=nx;c.y=ny};
  const place=(nx,ny,ms)=>{if(!c.held)put(nx,ny,ms)};
  const up=()=>c.y<floor()-4;
  c.say=(t,ms=3200,force)=>{if(!force&&Date.now()-lastSay<5000)return;lastSay=Date.now();bub.innerHTML=`<b>${esc(b.name)}</b>${esc(t)}`;bub.classList.toggle("l",c.x<140);bub.classList.toggle("r",c.x>innerWidth-W-150);bub.classList.add("on");clearTimeout(c.bt);c.bt=setTimeout(()=>bub.classList.remove("on"),ms)};
  async function walkTo(nx,sp=1){nx=Math.max(minX(),Math.min(maxX(),nx));const d=Math.abs(nx-c.x);if(d<4)return;
   el.classList.toggle("left",nx<c.x);set("walk");el.style.setProperty("--ws",sp);const ms=d/((70+W*.15)*sp)*1000;place(nx,c.y,ms);await wait(c,ms);set("sit")}
  async function jumpTo(nx,ny){el.classList.add("jump");el.classList.toggle("left",nx<c.x);place(nx,ny,500);await wait(c,520);el.classList.remove("jump")}
  function perchSpot(){const r=[...document.querySelectorAll("#main .gate,#main .tw")].map(e=>e.getBoundingClientRect()).filter(r=>r.top>110&&r.top<innerHeight-160&&r.width>200);
   if(!r.length)return null;const q=r[Math.floor(Math.random()*r.length)];return{x:q.left+q.width*.55+Math.random()*Math.max(1,q.width*.45-W-16),y:q.top-H+3}}
  async function play(){
   if(up())await jumpTo(c.x,floor());
   const dir=c.x>(minX()+maxX())/2?-1:1;let bx=c.x+(dir>0?W+4:-22),by=floor()+H-19;
   yarn.style.transform=`translate(${bx}px,${by}px)`;yarn.classList.add("on");el.classList.toggle("left",dir<0);
   const n=3+Math.floor(Math.random()*3);for(let i=0;i<n;i++){set("play");await wait(c,550);
    const nbx=Math.max(minX(),Math.min(innerWidth-26,bx+dir*(60+Math.random()*60)));
    yarn.animate([{transform:`translate(${bx}px,${by}px) rotate(0)`},{transform:`translate(${nbx}px,${by}px) rotate(${dir*540}deg)`}],{duration:700,easing:"cubic-bezier(.2,.7,.3,1)",fill:"forwards"});
    bx=nbx;await walkTo(dir>0?bx-W-2:bx+20)}
   set("sit");if(Math.random()<.5)c.say("Again! Again!",1800);await wait(c,900);
   yarn.classList.remove("on");yarn.getAnimations().forEach(a=>a.cancel());
  }
  async function visit(){
   const o=all.filter(x=>x!==c&&!x.busy&&x.y>=x.floor()-4);if(!o.length)return;const t=o[Math.floor(Math.random()*o.length)];
   if(up())await jumpTo(c.x,floor());
   const side=c.x<t.x?-1:1;await walkTo(t.x+side*(W*.8));
   el.classList.toggle("left",t.x<c.x);t.el.classList.toggle("left",c.x<t.x);
   const r=el.getBoundingClientRect();hearts(r.left+W/2+(t.x<c.x?-W/2:W/2),r.top+10);c.say(`Hi ${t.b.name}!`,2000,true);
   await wait(c,1400);
  }
  async function snuggle(){
   const o=all.filter(x=>x!==c&&!x.busy&&!x.up());if(!o.length)return;const t=o[Math.floor(Math.random()*o.length)];t.busy=true;
   try{if(up())await jumpTo(c.x,floor());const side=c.x<t.x?-1:1;await walkTo(t.x+side*(W*.62));
    el.classList.toggle("left",t.x<c.x);t.el.classList.toggle("left",c.x<t.x);set("loaf");t.set("loaf");c.say(`*snuggles ${t.b.name}*`,2600,true);
    for(let i=0;i<4;i++){const r=el.getBoundingClientRect();hearts(r.left+W/2+(t.x<c.x?-W*.3:W*.3),r.top+6);await wait(c,1500)}
    t.set("sit");set("sit")}finally{t.busy=false}}
  async function swatThing(){
   const els=[...document.querySelectorAll("#main .item,#main tbody tr:not(.grp),#main .camp,#main .person,#main .fact,#main .mytask,#main .onb")].filter(e=>{const r=e.getBoundingClientRect();return r.top>130&&r.top<innerHeight-120&&r.width>160&&r.left>=minX()-4});
   if(!els.length)return;const tgt=els[Math.floor(Math.random()*els.length)],r=tgt.getBoundingClientRect();
   const px=Math.max(minX(),Math.min(maxX(),r.left+r.width*(.35+Math.random()*.4)-W/2));
   if(up())await jumpTo(c.x,floor());await walkTo(px);await jumpTo(px,r.top-H+8);
   el.classList.toggle("left",Math.random()<.5);set("play");c.say(["*boop*","What's this?","Mine now.","*swat swat*"][Math.floor(Math.random()*4)],1800);
   for(let i=0;i<3;i++){await wait(c,330);tgt.animate([{transform:"none"},{transform:"translateX(-4px) rotate(-.6deg)"},{transform:"translateX(4px) rotate(.6deg)"},{transform:"none"}],{duration:280,easing:"ease-in-out"})}
   await wait(c,500);set("sit");await wait(c,1200);await jumpTo(c.x,floor());set("sit")}
  async function scream(){if(up())await jumpTo(c.x,floor());set("scream");
   all.filter(x=>x!==c&&!x.busy&&!x.up()&&Math.abs(x.x-c.x)<380&&!x.el.classList.contains("sleep")).forEach(x=>{x.el.classList.add("startle");x.say(R(["!?","Rude.","Shh!","WHAT?!"]),1200,true);setTimeout(()=>x.el.classList.remove("startle"),600)});c.say(["MEOWWWW!!","MRRROWW!","FEED ME!","AAAOOWW!"][Math.floor(Math.random()*4)],1800,true);await wait(c,1600);set("sit")}
  async function pee(){if(up())await jumpTo(c.x,floor());set("pee");await wait(c,500);
   const pd=document.createElement("div");pd.className="puddle";const bx=el.classList.contains("left")?c.x+W*.62:c.x+W*.1;pd.style.setProperty("--p",`translate(${bx}px,${c.y+H-6}px)`);document.body.appendChild(pd);setTimeout(()=>pd.remove(),6200);
   await wait(c,2200);set("sit");c.say(["Oops.","Don't tell Sai.","Nobody saw that.","*innocent face*"][Math.floor(Math.random()*4)],2200);
   el.classList.toggle("left");await walkTo(c.x+(el.classList.contains("left")?-120:120))}

  const others=()=>all.filter(x=>x!==c&&!x.busy&&!x.up()&&!x.el.classList.contains("sleep")&&!x.el.classList.contains("extra"));
  const pickO=()=>{const o=others();return o.length?o[Math.floor(Math.random()*o.length)]:null};
  const mid=t=>{const r=el.getBoundingClientRect(),q=t.el.getBoundingClientRect();return{x:(r.left+r.width/2+q.left+q.width/2)/2,y:Math.min(r.top,q.top)+H*.4}};
  const face=t=>{el.classList.toggle("left",t.x<c.x);t.el.classList.toggle("left",c.x<t.x)};
  async function approach(t,gap){if(up())await jumpTo(c.x,floor());const side=c.x<t.x?-1:1;await walkTo(t.x+side*gap);face(t);return side}
  async function tag(){const t=pickO();if(!t)return;t.busy=true;clearTimeout(t.timer);
   try{if(up())await jumpTo(c.x,floor());c.say(`Tag, ${t.b.name}! You're it!`,1800,true);
    let a=c,r=t;const rounds=4+Math.floor(Math.random()*3);
    for(let i=0;i<rounds;i++){let dest=minX()+Math.random()*(maxX()-minX());if(Math.abs(dest-r.x)<200)dest=r.x<(minX()+maxX())/2?maxX()-20:minX()+20;
     const run=r.walkTo(dest,2.3);await wait(c,260);const hunt=a.walkTo(dest+(dest>r.x?-1:1)*a.W*.7,2.7);await Promise.all([run,hunt]);
     const rc=a.el.getBoundingClientRect();hearts(rc.left+a.W/2,rc.top+6,"✦");a.say(R(["Got you!","Tag!","You're it!","Too slow!"]),1100,true);r.say(R(["Hey!","No fair!","Rematch!"]),1100,true);
     [a,r]=[r,a];await wait(c,380)}
    c.say("Best game ever.",2000,true)}finally{t.busy=false}}
  async function fight(){const t=pickO();if(!t)return;t.busy=true;clearTimeout(t.timer);
   try{const mean=Math.random()<.5;await approach(t,W*.7);
    c.set(mean?"scream":"play");t.set(mean?"scream":"play");
    c.say(mean?R(["HISSSS!","That was MY yarn!","Fight me."]):R(["Wrestle time!","Bet you can't pin me!"]),1500,true);t.say(mean?R(["Try me!","SSSSS!","Mine!"]):R(["Oh it's ON!","Bring it!"]),1500,true);await wait(c,900);
    const m=mid(t);brawl(m.x,m.y,2600);el.classList.add("shake");t.el.classList.add("shake");c.set("play");t.set("play");
    for(let i=0;i<6;i++){await wait(c,420);hearts(m.x+Math.random()*40-20,m.y,R(["✦","★","!","✧"]))}
    el.classList.remove("shake");t.el.classList.remove("shake");
    if(mean){const far=t.x<c.x?minX():maxX();t.say(R(["I'm telling Sai!","Rude!","Ow!"]),1600,true);const fl=t.walkTo(far,2.7);await wait(c,350);await c.walkTo(c.x+(far<c.x?-1:1)*200,2.1);c.say("And stay out!",1800,true);await fl;
     await wait(c,1200);if(Math.random()<.6){t.say("...sorry?",1800,true);await t.walkTo(c.x+(t.x<c.x?-1:1)*W*.7,1);face(t);c.set("loaf");t.set("loaf");c.say("Fine. Friends.",2200,true);for(let i=0;i<3;i++){const r=el.getBoundingClientRect();hearts(r.left+W/2,r.top+6);await wait(c,900)}}
     else t.say("Hmph.",1600,true)}
    else{c.set("loaf");t.set("loaf");c.say("*pant pant*",1800,true);t.say("Again?",1800,true);await wait(c,2400)}
    c.set("sit");t.set("sit")}finally{el.classList.remove("shake");t.el.classList.remove("shake");t.busy=false}}
  async function pounce(){const t=pickO();if(!t)return;t.busy=true;clearTimeout(t.timer);
   try{const side=await approach(t,W*2.4);set("crouch");c.say("...",1200,true);await wait(c,1100);
    await walkTo(t.x+side*W*1.4,.45);set("crouch");await wait(c,800);
    await jumpTo(t.x+side*W*.25,floor()-H*.55);t.set("scream");t.el.classList.add("startle");t.say(R(["EEK!","WHO—?!","Rude!"]),1200,true);await wait(c,450);
    await jumpTo(t.x+side*W*.95,floor());t.el.classList.remove("startle");t.set("sit");set("sit");c.say("Gotcha!",1300,true);await wait(c,450);
    const far=side<0?minX():maxX();t.say("I'll get you back!",1500,true);const run=walkTo(far,2.5);await wait(c,300);await t.walkTo(far+(side<0?1:-1)*W*.8,2.7);await run;c.say("Can't catch me!",1500,true)}finally{t.busy=false}}
  async function groom(){const t=pickO();if(!t)return;t.busy=true;clearTimeout(t.timer);
   try{await approach(t,W*.65);t.set("loaf");set("play");c.say("*lick lick*",1800,true);
    for(let i=0;i<5;i++){const r=el.getBoundingClientRect();hearts(r.left+W/2+(t.x<c.x?-1:1)*W*.4,r.top+4);await wait(c,900)}
    t.say("Mmm. You're forgiven.",2000,true);set("sit");await wait(c,800);t.set("sit")}finally{t.busy=false}}
  async function passYarn(){const t=pickO();if(!t)return;t.busy=true;clearTimeout(t.timer);
   try{await approach(t,W*2.1);const y0=floor()+H-19;let px=c.x+(t.x>c.x?W:-20);
    yarn.style.transform=`translate(${px}px,${y0}px)`;yarn.classList.add("on");c.say("Catch!",1200,true);
    let from=c,to=t;
    for(let i=0;i<5;i++){const tx=to.x+(to.x>from.x?-18:to.W-6);from.set("play");await wait(c,350);
     yarn.animate([{transform:`translate(${px}px,${y0}px)`},{transform:`translate(${(px+tx)/2}px,${y0-70}px) rotate(270deg)`},{transform:`translate(${tx}px,${y0}px) rotate(540deg)`}],{duration:750,easing:"ease-in-out",fill:"forwards"});await wait(c,780);px=tx;
     to.set("play");to.say(R(["Got it!","Nice!","Again!","Mine!"]),900,true);await wait(c,350);to.set("sit");from.set("sit");[from,to]=[to,from]}
    await wait(c,500);yarn.classList.remove("on");yarn.getAnimations().forEach(a=>a.cancel())}finally{t.busy=false;t.set("sit");set("sit")}}
  c.zoom=async()=>{if(c.busy||document.hidden||c.el.classList.contains("sleep")||el.classList.contains("extra"))return;c.busy=true;clearTimeout(c.timer);
   try{if(up())await jumpTo(c.x,floor());c.say("ZOOMIES!!",1200,true);for(let i=0;i<3;i++)await walkTo(minX()+Math.random()*(maxX()-minX()),3.3);set("sit")}finally{c.busy=false}};
  c.chase=async mouse=>{c.busy=true;clearTimeout(c.timer);try{if(up())await jumpTo(c.x,floor());set("sit");c.say("!!!",900,true);await wait(c,450);
   await walkTo(mouse.endX,2.4);set("sit");c.say(["So close!","Next time, mouse.","I let it win.","Hmph."][Math.floor(Math.random()*4)],2200,true)}finally{c.busy=false}};

  /* drag and drop */
  let dg=null;
  el.addEventListener("pointerdown",e=>{if(e.button)return;dg={sx:e.clientX,sy:e.clientY,ox:c.x,oy:c.y,moved:false,lx:e.clientX};try{el.setPointerCapture(e.pointerId)}catch(_){}});
  el.addEventListener("pointermove",e=>{if(!dg)return;const dx=e.clientX-dg.sx,dy=e.clientY-dg.sy;
   if(!dg.moved){if(Math.hypot(dx,dy)<6)return;dg.moved=true;c.busy=true;clearTimeout(c.pt);el.classList.remove("walk","sit","sleep","play","loaf","scream","pee","crouch","jump","fall","land");c.held=true;el.classList.add("held");
    c.say(R(["Put me down!","Whee?!","Unhand me, human!","I'm flying!","This is undignified."]),1800,true)}
   put(dg.ox+dx,dg.oy+dy,0);const vx=e.clientX-dg.lx;dg.lx=e.clientX;
   if(Math.abs(vx)>1)el.classList.toggle("left",vx<0);
   el.style.setProperty("--tilt",Math.max(-24,Math.min(24,vx*2.2))+"deg")});
  const drop=async()=>{if(!dg)return;const d=dg;dg=null;if(!d.moved)return;c.justDragged=true;setTimeout(()=>{c.justDragged=false},120);
   el.classList.remove("held");el.style.setProperty("--tilt","0deg");c.held=false;
   const nx=Math.max(minX(),Math.min(maxX(),c.x)),fy=floor(),dist=Math.max(0,fy-c.y);
   if(dist>6){el.classList.add("fall");put(nx,fy,Math.min(900,260+dist*.9));await wait(c,Math.min(900,260+dist*.9)+30);el.classList.remove("fall")}
   else put(nx,fy,150);
   el.classList.add("land");hearts(c.x+W/2,fy+4,"✦");set("sit");c.say(R(["Ow.","Nailed it!","Again! Again!","I meant to do that."]),1600,true);
   setTimeout(()=>el.classList.remove("land"),520);c.busy=false};
  el.addEventListener("pointerup",drop);el.addEventListener("pointercancel",drop);
  c.set=set;c.up=up;c.walkTo=walkTo;c.jumpTo=jumpTo;c.social={tag,fight,pounce,groom,passYarn};
  c.act=async()=>{
   if(c.busy||document.hidden||document.body.classList.contains("catoff")||el.classList.contains("extra"))return;c.busy=true;
   try{const r=Math.random();
    if(up()&&r<.55)await jumpTo(c.x,floor());
    else if(r<.08)await walkTo(minX()+Math.random()*(maxX()-minX()));
    else if(r<.13){const p=perchSpot();if(p){if(up())await jumpTo(c.x,floor());await walkTo(p.x);await jumpTo(p.x,p.y);set("sit");if(Math.random()<.5)c.say(pickLine())}}
    else if(r<.21)await play();
    else if(r<.25){set("sleep");await wait(c,6000+Math.random()*5000);set("sit")}
    else if(r<.30){if(up())await jumpTo(c.x,floor());set("loaf");if(Math.random()<.4)c.say("*loafing*",1800);await wait(c,7000+Math.random()*4000);set("sit")}
    else if(r<.37)await visit();
    else if(r<.45)await snuggle();
    else if(r<.54)await tag();
    else if(r<.63)await fight();
    else if(r<.70)await pounce();
    else if(r<.77)await groom();
    else if(r<.84)await passYarn();
    else if(r<.90)await swatThing();
    else if(r<.93)await scream();
    else if(r<.95)await pee();
    else{set("sit");if(Math.random()<.6)c.say(pickLine())}
   }finally{c.busy=false}};
  c.cheer=(t,talk)=>{el.classList.remove("happy");void el.offsetWidth;el.classList.add("happy");if(!el.classList.contains("walk"))set("sit");
   if(talk){c.say(t,2600,true);const r=el.getBoundingClientRect();hearts(r.left+W/2,r.top+8)}};
  c.drop=()=>{if(c.held)return;if(up()){clearTimeout(c.timer);c.busy=false;el.classList.add("jump");place(c.x,floor(),500);setTimeout(()=>{el.classList.remove("jump");set("sit")},520)}};
  c.floor=floor;
  c.fit=(i)=>{if(c.busy)return;const span=maxX()-minX();place(c.x<minX()+4||c.x>maxX()?minX()+span*(.03+i*.94/BREEDS.length):c.x,floor(),0)};
  c.near=(px,py)=>{if(c.busy)return;const cx=c.x+W/2,cy=c.y+H/2;if(Math.hypot(px-cx,py-cy)<110){el.classList.toggle("left",px<cx);if(!el.classList.contains("sleep")&&!el.classList.contains("play")){set("play");clearTimeout(c.pt);c.pt=setTimeout(()=>{if(!c.busy)set("sit")},900)}}};
  el.addEventListener("click",()=>{if(c.justDragged)return;c.cheer(pickLine(),true);dispatchEvent(new CustomEvent('hook-cat',{detail:i}))});
  el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click()}});
  const span=maxX()-minX();place(minX()+span*(.03+i*.94/BREEDS.length)+Math.random()*20,floor(),0);set(i===3?"sleep":"sit");
  return c;
 }
 function start(){
  try{JSON.parse(localStorage.getItem("hook-cat-names")||"[]").forEach((n,i)=>{if(BREEDS[i]&&typeof n==="string"&&n.trim())BREEDS[i].name=n.slice(0,14)})}catch(e){}
  BREEDS.forEach((b,i)=>all.push(make(b,i)));applyCount();
  if(RM){all[0].say("Hi! We're the Hook cats.",3000,true);return}
  setTimeout(()=>all[0].say("Hi! We're the Hook cats. Let's get stuff done.",3200,true),900);
  const show=['tag','pounce','fight','passYarn','groom'];
  show.forEach((k,n)=>setTimeout(()=>{const c=all[n%all.length];if(c.busy||c.el.classList.contains('extra'))return;c.busy=true;c.social[k]().finally(()=>c.busy=false)},5000+n*14000));
  all.forEach((c,i)=>setTimeout(function loop(){c.act();setTimeout(loop,4000+Math.random()*4000)},1800+i*1300));
  let ls=0;addEventListener("scroll",()=>{if(Date.now()-ls>400){ls=Date.now();all.forEach(c=>c.drop())}},{passive:true});
  addEventListener("resize",()=>{applyCount();all.forEach((c,i)=>c.fit(i))});
  addEventListener("pointermove",e=>all.forEach(c=>c.near(e.clientX,e.clientY)));
  setTimeout(function zl(){zoomies();setTimeout(zl,60000+Math.random()*50000)},30000);
  setTimeout(function mloop(){mouse();setTimeout(mloop,18000+Math.random()*22000)},7000);
 }
 function mouse(){
  if(document.hidden||document.body.classList.contains("catoff"))return;
  const dir=Math.random()<.5?1:-1,y=innerHeight-16-(mobile()?62:4),sx=dir>0?minX()-30:innerWidth+10,ex=dir>0?innerWidth+40:minX()-60;
  const m=document.createElement("div");m.className="mouse"+(dir<0?" left":"");
  m.innerHTML=`<svg viewBox="0 0 26 16"><path d="M3 11 C-2 10 -1 4 2 5" stroke="#a79e96" stroke-width="1.2" fill="none" stroke-linecap="round"/><ellipse cx="12" cy="10" rx="9" ry="5.5" fill="#b9b1a9"/><circle cx="19" cy="6" r="3.2" fill="#b9b1a9"/><circle cx="19" cy="5.6" r="1.8" fill="#f2b6b6"/><circle cx="22" cy="9" r="1" fill="#1c1c1a"/><circle cx="25" cy="10.5" r=".9" fill="#f08c9c"/><path d="M8 15v1M15 15v1" stroke="#8d847c" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  document.body.appendChild(m);m.style.transform=`translate(${sx}px,${y}px)`;
  const dur=Math.abs(ex-sx)/260*1000;
  requestAnimationFrame(()=>{m.style.transition=`transform ${dur}ms linear`;m.style.transform=`translate(${ex}px,${y}px)`});
  setTimeout(()=>m.remove(),dur+200);
  const free=all.filter(c=>!c.busy&&!c.el.classList.contains("sleep"));
  const chasers=free.sort((a,b)=>Math.abs(a.x-sx)-Math.abs(b.x-sx)).slice(0,1+Math.floor(Math.random()*2));
  chasers.forEach((c,i)=>setTimeout(()=>c.chase({endX:dir>0?innerWidth-c.W-8:minX()}),400+i*350));
 }
 function zoomies(){if(document.body.classList.contains("catoff"))return;all.filter(c=>!c.busy&&!c.el.classList.contains("sleep")).forEach((c,i)=>setTimeout(()=>c.zoom(),i*160))}
 function cheer(t){if(document.body.classList.contains("catoff")||!all.length)return;
  const near=all.slice().sort((a,b)=>Math.hypot(a.x-PT.x,a.y-PT.y)-Math.hypot(b.x-PT.x,b.y-PT.y))[0];
  all.forEach((c,i)=>setTimeout(()=>c.cheer(t,c===near),i*90))}
 const save=()=>{try{localStorage.setItem("hook-cat-names",JSON.stringify(BREEDS.map(b=>b.name)))}catch(e){}};
 const rename=(i,v)=>{v=v.trim().slice(0,14);BREEDS[i].name=v||CAT_DEFAULTS[i];if(all[i])all[i].el.setAttribute("aria-label",`${BREEDS[i].name} the ${BREEDS[i].breed}. Click to rename.`);save()};
 const resetNames=()=>{BREEDS.forEach((b,i)=>rename(i,CAT_DEFAULTS[i]))};
 return{start,cheer,mouse,all,zoomies,rename,resetNames,drop:()=>all.forEach(c=>c.drop())};
})();
