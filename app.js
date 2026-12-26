"use strict";
const $=id=>document.getElementById(id);
const paths={book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',moon:'<path d="M20 14a8 8 0 0 1-10-10 8.5 8.5 0 1 0 10 10z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',tag:'<path d="M3 4h8l10 10-7 7L3 10z"/><circle cx="7.5" cy="7.5" r=".8"/>',plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',mouse:'<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',palette:'<circle cx="8" cy="9" r="5"/><circle cx="16" cy="9" r="5"/><circle cx="12" cy="16" r="5"/>',timeline:'<path d="M3 17h18M5 11v6m7-12v12m7-9v9"/><circle cx="5" cy="10" r="1"/><circle cx="12" cy="4" r="1"/><circle cx="19" cy="7" r="1"/>',prev:'<path d="m15 6-7 6 7 6"/>',next:'<path d="m9 6 7 6-7 6"/>',play:'<path fill="currentColor" stroke="none" d="M6 3l15 9-15 9z"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',focus:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m10 7h-3M2 12h3m7 7v3"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>'};
function icon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'}
document.querySelectorAll("[data-icon]").forEach(el=>el.insertAdjacentHTML("afterbegin",icon(el.dataset.icon)));
const logo=$("logo").getContext("2d");logo.fillStyle="#176c61";logo.fillRect(0,0,72,72);
for(let i=0;i<13;i++){const a=i*TAU/13;logo.fillStyle=i>6?"#deefe3":"#a8d7c6";logo.beginPath();logo.ellipse(36+21*Math.cos(a),36+22*Math.sin(a),4.6,6,a,0,TAU);logo.fill()}
logo.strokeStyle="#f1ca7c";logo.lineWidth=5;logo.lineCap="round";logo.beginPath();logo.moveTo(38,51);logo.bezierCurveTo(32,43,43,38,38,32);logo.stroke();
const state={t:4,playing:false,speed:1,plane:"sag",depth:50,locked:false,lockNormal:null,yaw:-.22,pitch:.055,panX:0,panY:0,zoom:1,selected:"",labels:true,colors:true};
const descriptions={whole:"Зародыш целиком",sag:"Сагиттальный срез",front:"Фронтальный срез",cross:"Поперечный срез",camera:"Срез по камере",structure:"Срез по структуре"};
const available=(key)=>key&&state.t>=structures[key][1]&&state.t<=structures[key][2];
const stageNumber=()=>clamp(Math.floor(state.t+.5),0,6);
const visibleSelect=()=>available(state.selected)?state.selected:"";
function normal(){
  if(state.plane==="whole"||state.depth===0)return null;
  if(state.locked&&state.lockNormal)return state.lockNormal;
  if(state.plane==="camera")return orientation(state.yaw,state.pitch)[2];
  return ({front:[1,0,0],cross:[0,1,0],sag:[0,0,1],structure:[0,0,1]})[state.plane];
}
let model,lastT=-1,renderQueued=false,previousTimestamp=0;
const cutAt=()=>1.32*(1-state.depth/50);
function draw(){
  renderQueued=false;
  if(state.t!==lastT){model=anatomy(state.t);lastT=state.t}
  const selected=visibleSelect(),n=normal();
  const result=raster($("embryo"),model,{...state,selected,normal:n,cut:cutAt()});
  annotate(result,n,selected);
}
function redraw(){if(!renderQueued){renderQueued=true;requestAnimationFrame(draw)}}
function annotate({ctx,project,ratio,width,height},n,selected){
  const dark=document.body.classList.contains("dark"),ink=dark?"#deeee9":"#3b5f5a";
  ctx.save();ctx.scale(ratio,ratio);ctx.font="11px Segoe UI, sans-serif";ctx.lineWidth=1;
  const pole=(point,name,below)=>{
    const [x,y]=project(point),end=y+(below?13:-13),textY=clamp(end+(below?12:-5),16,height-12);
    if(x<60||x>width-55||y<0||y>height)return;
    const offset=!below&&end<20?46:0;
    ctx.strokeStyle=dark?"#88aba2":"#7e9f96";ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+offset,clamp(end,20,height-18));ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=ink;ctx.textAlign="center";ctx.font="10px Segoe UI, sans-serif";ctx.fillText(name,x+offset,textY);
  };
  if(state.labels||selected){
    pole([0,1.10+.16*smooth(.48,.98,state.t),0],"Анимальный полюс",false);
    pole([0,-.99,0],"Вегетативный полюс",true);
  }
  if(!state.labels&&!selected){ctx.restore();return}
  const used=[];
  function callout(p,name,side,offset,color,force=false){
    if(!p||(n&&dot(p,n)>cutAt()+.025))return;
    const [x,y]=project(p);
    if(x<3||x>width-3||y<8||y>height-8)return;
    ctx.font=(force?"600 ":"")+"11px Segoe UI, sans-serif";
    const tw=ctx.measureText(name).width+14;
    const edge=side<0?width*.18:width*.81;
    const right=side<0?clamp(Math.min(edge,x-22),tw+7,width-tw):clamp(Math.max(edge,x+22),8,width-tw-56);
    const left=side<0?right-tw:right, top=clamp(y+offset-10,52,height-63);
    if(!force&&used.some(b=>left<b[0]+b[2]+2&&left+tw+2>b[0]&&Math.abs(top-b[1])<24))return;
    used.push([left,top,tw]);const attach=side<0?left+tw:left;
    ctx.strokeStyle=dark?"#aac8bb":"#648b80";ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(attach-side*13,top+10);ctx.lineTo(attach,top+10);ctx.stroke();
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,2.7,0,TAU);ctx.fill();ctx.strokeStyle=dark?"#557369":"#bfd2c9";ctx.fillStyle=dark?"#263c37":"#fbfdf8f2";ctx.beginPath();ctx.roundRect(left,top,tw,21,5);ctx.fill();ctx.stroke();ctx.fillStyle=ink;ctx.textAlign="left";ctx.fillText(name,left+7,top+14);
  }
  if(selected){callout(model.anchors[selected],structures[selected][0],-1,-35,"#1b816d",true)}
  else if(state.labels&&n){
    const keys=["cavity","gut","primary"];
    keys.forEach((key,i)=>{if(available(key))callout(model.anchors[key],structures[key][0],i===1?1:-1,[-24,22,32][i],["#5b9990","#c99334","#b56060"][i])});
    if(width>550&&available("filaments"))callout(model.anchors.filaments,"Филоподии",1,-31,"#c28b47");
  }
  if(state.labels&&state.t>=2.15&&width>510&&!selected){
    // Axis captions travel with the oral and aboral surface points.
    for(const [sign,name] of [[-1,"Дорсальная / аборальная"],[1,"Вентральная / оральная"]]){
      callout([sign*.97,.06,0],name,sign,-10,"#638b81");
    }
  }
  ctx.restore();
}
function thumbnail(el,j){
  const c=el.getContext("2d");el.width=76;el.height=62;c.scale(2,2);
  const x=18,y=15,rx=12,ry=12.4;c.fillStyle="#e2eff1";c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
  for(let i=0;i<19;i++){const a=TAU*i/19;c.fillStyle=(i>3&&i<7)?"#e8bf72":"#8bb4c2";c.beginPath();c.ellipse(x+rx*Math.cos(a),y+ry*Math.sin(a),2.1,2.4,a,0,TAU);c.fill()}
  if(j>2){c.strokeStyle="#cf9e4c";c.lineWidth=3.1;c.lineCap="round";c.beginPath();c.moveTo(18,27);c.quadraticCurveTo(17,21,18+(j-3)*1.5,23-(j-3)*4);c.stroke()}
  if(j>0){c.fillStyle="#ca7974";for(let i=0;i<4;i++){c.beginPath();c.arc(12+i*3.7,23-(j>1?Math.abs(i-1.6)*2:0),1.3,0,TAU);c.fill()}}
}
stages.forEach(([name],i)=>{
  const b=document.createElement("button");b.className="stage";b.innerHTML='<em>'+String(i+1).padStart(2,"0")+'</em><canvas aria-hidden="true"></canvas><strong>'+name+'</strong>';
  b.onclick=()=>jump(i);$("stages").appendChild(b);thumbnail(b.querySelector("canvas"),i);
});
$("structure").add(new Option("Зародыш целиком",""));
Object.entries(structures).forEach(([key,s])=>$("structure").add(new Option(s[0],key)));
function sync(){
  const j=stageNumber(),selected=visibleSelect(),choice=state.selected;
  $("stagecount").textContent=String(j+1).padStart(2,"0")+" / 07";$("stagename").textContent=stages[j][0];$("stagedesc").textContent=stages[j][1];
  $("time").value=state.t;$("time").setAttribute("aria-valuetext",stages[j][0]);
  [...$("stages").children].forEach((b,i)=>i===j?b.setAttribute("aria-current","step"):b.removeAttribute("aria-current"));
  $("prev").disabled=state.t<.001;$("next").disabled=state.t>5.999;
  $("play").innerHTML=icon(state.playing?"pause":"play")+(state.playing?"Пауза":"Пуск");$("play").title=(state.playing?"Пауза":"Воспроизвести")+" (P)";
  $("plane").value=state.plane;$("plane").disabled=state.locked;$("depth").value=state.depth;$("depthval").textContent=state.depth+" %";$("depth").disabled=state.locked;
  $("lock").checked=state.locked;$("lock").disabled=state.plane==="whole"||state.depth===0;
  $("viewname").textContent=selected?structures[selected][0]:!normal()?descriptions.whole:descriptions[state.plane];
  $("labels").setAttribute("aria-pressed",String(state.labels||!!selected));
  $("selection").hidden=!choice;$("structure").value=choice;
  if(choice){$("selname").textContent=structures[choice][0];$("seldesc").textContent=selected?structures[choice][3]:"На этой стадии структура не показана. "+structures[choice][4]+"."}
  [...$("structure").options].slice(1).forEach(o=>{o.textContent=structures[o.value][0]+(available(o.value)?"":" · вне стадии")});
  $("key").hidden=!state.colors;$("colornote").textContent=(state.colors?"Условные цвета тканей.":"Нейтральная окраска тканей.")+" Число клеток на модели схематическое.";
  redraw();
}
function jump(t){state.t=clamp(t,0,6);state.playing=false;sync()}
function play(){if(!state.playing&&state.t>=6)state.t=0;state.playing=!state.playing;previousTimestamp=0;sync();if(state.playing)requestAnimationFrame(advance)}
let animationRequest=0;
function advance(ts){
  if(!state.playing||ts===animationRequest)return;animationRequest=ts;
  if(previousTimestamp)state.t=Math.min(6,state.t+Math.min((ts-previousTimestamp)/1000,.25)*state.speed*.13);
  previousTimestamp=ts;if(state.t>=6)state.playing=false;sync();if(state.playing)requestAnimationFrame(advance);
}
function baseView(){Object.assign(state,{yaw:-.22,pitch:.055,panX:0,panY:0,zoom:1})}
function whole(){baseView();Object.assign(state,{selected:"",plane:"whole",depth:0,locked:false,lockNormal:null});sync()}
function selectStructure(key){
  if(!key){whole();return}
  state.selected=key;state.playing=false;
  if(available(key)){
    if(lastT!==state.t){model=anatomy(state.t);lastT=state.t}
    const p=model.anchors[key];baseView();state.zoom=1.15;
    if(!state.locked){
      state.plane="structure";
      const exterior=["ect","tuft","mouth","plate"].includes(key);
      state.depth=exterior?0:Math.round(50*(1-clamp((p?.[2]||0)+.022,-.7,.7)/1.32));
      if(key==="mouth")state.yaw=.94;
      if(key==="pore"||key==="plate")state.pitch=-.65;
    }
    if(p){const v=rotate(p,orientation(state.yaw,state.pitch));const scl=Math.min($("scene").clientHeight*.363,$("scene").clientWidth*.345)*state.zoom;state.panX=-v[0]*scl*.38;state.panY=v[1]*scl*.48}
  }sync();
}
$("play").onclick=play;$("prev").onclick=()=>jump(Math.ceil(state.t-.001)-1);$("next").onclick=()=>jump(Math.floor(state.t+.001)+1);
$("time").oninput=e=>jump(+e.target.value);$("speed").onchange=e=>state.speed=+e.target.value;
$("structure").onchange=e=>selectStructure(e.target.value);$("clear").onclick=whole;$("reset").onclick=whole;
$("plane").onchange=e=>{state.plane=e.target.value;state.selected="";if(state.plane==="whole"){whole();return}if(!state.depth)state.depth=50;
  Object.assign(state,{panX:0,panY:0,zoom:1});if(state.plane!=="camera"){state.yaw=state.plane==="front"?1.43:-.22;state.pitch=state.plane==="cross"?1.31:.055}sync()};
$("depth").oninput=e=>{state.depth=+e.target.value;if(state.plane==="whole"&&state.depth)state.plane="camera";sync()};
$("lock").onchange=e=>{const n=normal();state.locked=e.target.checked;state.lockNormal=state.locked?n:null;sync()};
$("labels").onclick=()=>{const wasOn=state.labels||!!visibleSelect();state.selected="";state.labels=!wasOn;sync()};
$("colors").onchange=e=>{state.colors=e.target.checked;sync()};
function zoom(f){state.zoom=clamp(state.zoom*f,.55,2.8);redraw()}
$("plus").onclick=()=>zoom(1.16);$("minus").onclick=()=>zoom(1/1.16);
$("theme").onclick=()=>{const dark=document.body.classList.toggle("dark");$("theme").innerHTML=icon(dark?"sun":"moon");$("theme").title=dark?"Светлая тема":"Тёмная тема";$("theme").setAttribute("aria-label",$("theme").title);redraw()};
$("about").onclick=()=>{state.playing=false;sync();$("info").showModal()};$("close").onclick=()=>$("info").close();
const stageCanvas=$("embryo");let drag=null;
stageCanvas.onpointerdown=e=>{if(drag||e.button!==0&&e.button!==2)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey};stageCanvas.setPointerCapture(e.pointerId)};
stageCanvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(drag.pan){state.panX+=dx;state.panY+=dy}else{state.yaw-=dx*.009;state.pitch=clamp(state.pitch+dy*.009,-1.55,1.55)}redraw()};
stageCanvas.onlostpointercapture=()=>drag=null;stageCanvas.oncontextmenu=e=>e.preventDefault();
stageCanvas.addEventListener("wheel",e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015))},{passive:false});
document.addEventListener("keydown",e=>{if($("info").open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==="KeyP"){e.preventDefault();if(!e.repeat)play()}
  if(e.key==="0")whole();
  if(e.target===stageCanvas&&e.key.startsWith("Arrow")){e.preventDefault();const dx=(e.key==="ArrowRight")-(e.key==="ArrowLeft"),dy=(e.key==="ArrowDown")-(e.key==="ArrowUp");if(e.shiftKey){state.panX+=dx*12;state.panY+=dy*12}else{state.yaw+=dx*.13;state.pitch=clamp(state.pitch+dy*.13,-1.55,1.55)}redraw()}
});
new ResizeObserver(redraw).observe($("scene"));sync();
