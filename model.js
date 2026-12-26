"use strict";
// Orthographic solid renderer. All positions, cell axes and cutting planes live in 3D.
const TAU=Math.PI*2;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length3=a=>Math.hypot(...a), unit=a=>mul(a,1/(length3(a)||1));
const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smooth(a,b,t){let u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)}
function noise(i){let n=Math.sin(i*53.215+48.32)*43758.5453;return n-Math.floor(n)}
const pigments={ect:[130,181,209],end:[249,196,95],primary:[218,103,103],secondary:[235,146,69],filaments:[208,133,67],cilia:[117,157,166],tuft:[104,149,157],spicule:[217,205,172]};
function anatomy(t){
  const cells=[],anchors={},primaryCells=[],secondaryCells=[];
  const first=smooth(2.42,2.95,t),second=smooth(3.2,4.8,t),late=smooth(4.3,5.75,t),prism=smooth(5.05,6,t);
  const migration=smooth(1,2.18,t),clusters=smooth(2.02,3.8,t);
  function body(theta,a){
    const sy=Math.cos(theta),r=Math.sin(theta), x=r*Math.cos(a),z=r*Math.sin(a);
    const mouth=Math.exp(-((sy-.39)**2/.020+z*z/.036))*Math.max(0,Math.cos(a))**8;
    const triangular=1+prism*.085*Math.cos(3*a);
    const oralFlattening=prism*.56*Math.max(0,x-.53);
    return [x*triangular-oralFlattening-.15*late*mouth-.09*prism*sy,1.055*sy-.025*prism*x,z*triangular*(1-.12*prism*sy)];
  }
  const rimAngle=2.57,rim=Math.sin(rimAngle),base=1.055*Math.cos(rimAngle);
  const approach=smooth(4.38,5.0,t);
  const oralTarget=body(Math.acos(.48-.09*prism),0);
  const rise=lerp(.56*first+.80*second+.10*late,oralTarget[1]-base+.02,approach);
  const bend=lerp(.08*second+.62*smooth(3.8,5.25,t),oralTarget[0]-.10,approach);
  function gut(s,a){
    let taper=Math.sqrt(Math.max(0,1-s**5));
    let tubular=(.32-.125*second+(rim-.32+.125*second)*Math.exp(-s*10))*taper;
    let r=lerp(rim*(1-s),tubular,first);
    let y=base-.02*s-.045*Math.sin(s*Math.PI)+rise*s;
    const turn=bend*s**2.5;
    // The local cross section turns with the gut near its oral end.
    const tilt=Math.atan2(2.5*bend*s**1.5,rise||1);
    const position=[turn+r*Math.cos(a)*Math.cos(tilt),y-r*Math.cos(a)*Math.sin(tilt),r*Math.sin(a)];
    const rimShift=sub(body(rimAngle,a),[rim*Math.cos(a),base,rim*Math.sin(a)]);
    return add(position,mul(rimShift,(1-s)**4));
  }
  function solid(p,u,v,w,ru,rv,rw,type,seed=0,tags=[],nucleus=true){
    const c={p,u,v,w,ru,rv,rw,type,seed,tags,nucleus};cells.push(c);return c;
  }
  function bead(p,r,type,seed,tags=[]){
    return solid(p,[1,0,0],[0,1,0],[0,0,1],r*1.1,r*.92,r,type,seed,tags);
  }
  function thread(p,q,width,type,seed=0,tags=[]){
    const d=sub(q,p),l=length3(d);if(l<.0005||width<.0002)return;
    const u=unit(d),v=unit(cross(u,Math.abs(u[1])>.9?[1,0,0]:[0,1,0]));
    solid(mix(p,q,.5),u,v,cross(u,v),l*.54,width,width,type,seed,tags,false);
  }
  function tissue(p,across,along,ru,rv,thick,type,seed,tags=[]){
    const u=unit(across),w=unit(cross(u,along)),v=unit(cross(w,u));
    return solid(p,u,v,w,ru,rv,thick,type,seed,tags);
  }
  const rows=16,step=rimAngle/(rows-.44);
  for(let j=0;j<rows;j++){
    const theta=(j+.5)*step,n=Math.max(4,Math.round(TAU*Math.sin(theta)/(.167)));
    for(let i=0;i<n;i++){
      const id=j*70+i,a=TAU*(i+.48*(j%2)+.15*(noise(id)-.5))/n+.017*j;
      const th=theta+.18*step*(noise(id+80)-.5),p=body(th,a);
      const along=sub(body(th+.005,a),body(th-.005,a)),across=sub(body(th,a+.005),body(th,a-.005));
      const cell=tissue(p,across,along,TAU*Math.sin(th)/n*.64,step*.65,.063+(j/rows)**7*.028,"ect",id);
      if((i+j)%2===0){
        const out=dot(cell.w,p)>0?cell.w:mul(cell.w,-1);
        const start=add(p,mul(out,.05)),tip=add(add(p,mul(out,.093+.025*noise(id))),mul(cell.u,.019));
        thread(start,tip,.0035,"cilia",id);
      }
    }
  }
  const tuftGrowth=smooth(.48,.98,t);
  for(let i=0;i<16;i++){
    const a=TAU*i/16,r=.095*Math.sqrt((i+.5)/16),start=[r*Math.cos(a),1.095,r*Math.sin(a)];
    const q=add(start,[.038*Math.cos(a)-.028,.168*tuftGrowth+.025,.031*Math.sin(a)]);
    thread(start,q,.005,"tuft",i);
  }
  anchors.tuft=[-.02,1.13+.095*tuftGrowth,0];
  // Alternating offsets and axial displacements represent intercalation of the epithelium.
  const bands=7;
  for(let j=0;j<bands;j++){
    const n=[23,20,17,14,12,10,7][j];
    for(let i=0;i<n;i++){
      const id=1400+j*30+i,a=TAU*(i+.5*(j%2))/n+.18*second*Math.sin(i*2.4+j);
      const sh=.18*second*Math.sin(a*3+j*.9),s=(j+.5+sh)/bands,p=gut(s,a);
      const across=sub(gut(s,a+.01),gut(s,a-.01)),along=sub(gut(s+.004,a),gut(s-.004,a));
      const ru=Math.max(.018,length3(across)/.02*TAU/n*.74),rv=Math.max(.035,length3(along)/.008/bands*.76);
      tissue(p,across,along,ru,rv,.059+.014*(1-first),"end",id,["gut",...(s<.15?["pore"]:[]),...(!first?["plate"]:[])]);
    }
  }
  const tip=gut(1,0);
  bead(tip,.063,"end",1800,["gut","plate"]);
  anchors.gut=gut(.62,Math.PI);anchors.end=gut(.35,Math.PI);anchors.pore=[0,base,0];
  anchors.plate=gut(.48,Math.PI);anchors.cavity=[-.43,.25,-.1];anchors.ect=body(1.05,Math.PI);
  for(let i=0;i<20;i++){
    const id=2000+i,a=TAU*(i+.22*noise(i))/20,entrance=smooth(.2+.40*noise(i),.66+.36*noise(i),t);
    if(entrance<.008)continue;
    const side=Math.sin(a)>=0?1:-1,target=side*.82;
    const offset=Math.atan2(Math.sin(target-a),Math.cos(target-a));
    const finalA=a+offset*.67*clusters*(.25+.75*smooth(-.7,.4,Math.cos(a)));
    const r=lerp(.14+.24*noise(i+9),.77+.065*Math.sin(a*3),migration);
    const y=lerp(base-.015,lerp(-.73+.11*noise(i+4),-.49+.11*Math.cos(2*a)+.06*noise(id),migration),entrance);
    const p=[r*Math.cos(finalA),y,r*Math.sin(finalA)],radius=.068*entrance*(.84+.27*noise(id));
    bead(p,radius,"primary",id,["ring"]);primaryCells.push(p);
    for(let k=0;k<4;k++){
      const ang=k*1.57+a+noise(id),q=add(p,[Math.cos(ang)*radius*1.8,(noise(k+id)-.5)*radius*2.5,Math.sin(ang)*radius*1.8]);
      thread(p,q,radius*.26,"primary",id,["ring"]);
    }
  }
  for(let i=0;i<primaryCells.length;i++){
    const p=primaryCells[i],q=primaryCells[(i+1)%primaryCells.length];
    thread(p,mix(p,q,smooth(1.8,2.6,t)),.010,"primary",i,["ring"]);
  }
  anchors.primary=primaryCells.filter(p=>p[2]<=0).sort((a,b)=>a[0]-b[0])[0]||primaryCells[0];
  anchors.ring=anchors.primary;
  for(const sign of [-1,1]){
    const focus=[.59,-.49,sign*.55];
    const p=primaryCells.reduce((best,c)=>length3(sub(c,focus))<length3(sub(best,focus))?c:best,primaryCells[0]||focus),growth=smooth(3.25,5.6,t);
    for(const dir of [[-.35,.93,.1],[.98,-.25,-.15],[-.65,-.70,.25]]){
      thread(p,add(p,mul(dir,.32*growth)),.012*growth,"spicule");
    }
  }
  const secondary=smooth(3.25,3.86,t),reach=smooth(3.58,4.18,t)*(1-smooth(5.36,5.68,t));
  for(let i=0;i<7;i++){
    const a=TAU*i/7,p=add(gut(.97,a),[.018,.048*secondary,0]);
    if(secondary>.001){bead(p,.061*secondary,"secondary",2500+i);secondaryCells.push(p)}
    if(reach<.001)continue;
    const target=mul(body(.48+.098*i,-1.62+.23*i),.922);
    const q=mix(p,target,reach),middle=add(mix(p,q,.48),[.025*Math.sin(a),.024,-.014]);
    thread(p,middle,.010*reach,"filaments");thread(middle,q,.0075*reach,"filaments");
    if(i===4)anchors.filaments=middle;
  }
  anchors.secondary=secondaryCells[4];anchors.mouth=body(Math.acos(.39),-.04);
  return {cells,anchors};
}

function orientation(yaw,pitch){
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
  return [[c,0,-s],[-s*b,a,-c*b],[s*a,b,c*a]];
}
function rotate(v,m){return [dot(v,m[0]),dot(v,m[1]),dot(v,m[2])]}
// Solve each ellipsoid along the viewing ray. The nearest retained intersection
// determines depth, including the flat face where a plane crosses a single cell.
function raster(canvas,model,view){
  const ctx=canvas.getContext("2d"),box=canvas.getBoundingClientRect();
  const ratio=Math.min(Math.max(1.25,window.devicePixelRatio||1),1.5);
  const width=Math.max(1,Math.round(box.width*ratio)),height=Math.max(1,Math.round(box.height*ratio));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const m=orientation(view.yaw,view.pitch),scale=Math.min(height*.363,width*.345)*view.zoom;
  const ox=width*.49+view.panX*ratio,oy=height*.516+view.panY*ratio;
  const frame=ctx.createImageData(width,height),pixels=frame.data,depth=new Float32Array(width*height).fill(-Infinity);
  const cp=view.normal?rotate(view.normal,m):[0,0,0],split=!!view.normal;
  const selected=view.selected;
  for(const c of model.cells){
    const center=rotate(c.p,m),u=rotate(c.u,m),v=rotate(c.v,m),w=rotate(c.w,m);
    const {ru,rv,rw}=c;
    if(split&&dot(c.p,view.normal)-Math.max(ru,rv,rw)>view.cut)continue;
    const rx=Math.hypot(ru*u[0],rv*v[0],rw*w[0]),ry=Math.hypot(ru*u[1],rv*v[1],rw*w[1]);
    const x0=Math.max(0,Math.floor(ox+(center[0]-rx)*scale)),x1=Math.min(width-1,Math.ceil(ox+(center[0]+rx)*scale));
    const y0=Math.max(0,Math.floor(oy-(center[1]+ry)*scale)),y1=Math.min(height-1,Math.ceil(oy-(center[1]-ry)*scale));
    const U=mul(u,1/ru),V=mul(v,1/rv),W=mul(w,1/rw);
    const q=(i,j)=>U[i]*U[j]+V[i]*V[j]+W[i]*W[j];
    const xx=q(0,0),yy=q(1,1),zz=q(2,2),xy=q(0,1),xz=q(0,2),yz=q(1,2);
    const highlight=selected&&(selected===c.type||c.tags.includes(selected));
    const color=view.colors?pigments[c.type]:[177,185,170];
    const fade=selected&&!highlight&&selected!=="cavity"?.33:0;
    const rgb=color.map(v=>lerp(v,190,fade)),hue=(noise(c.seed)-.5)*.065;
    for(let py=y0;py<=y1;py++){
      const y=(oy-py-.5)/scale-center[1];
      for(let px=x0;px<=x1;px++){
        const x=(px+.5-ox)/scale-center[0],b=x*xz+y*yz;
        const disc=b*b-zz*(x*x*xx+y*y*yy+2*x*y*xy-1);if(disc<0)continue;
        const root=Math.sqrt(disc),high=(-b+root)/zz;
        let z=high,cap=false;
        if(split){
          const gap=cp[0]*(x+center[0])+cp[1]*(y+center[1])+cp[2]*(z+center[2])-view.cut;
          if(gap>0){if(cp[2]<=.00001)continue;z-=gap/cp[2];if(z<(-b-root)/zz)continue;cap=true}
        }
        const iz=z+center[2],index=py*width+px;if(iz<=depth[index])continue;depth[index]=iz;
        let nx=x*xx+y*xy+z*xz,ny=x*xy+y*yy+z*yz,nz=x*xz+y*yz+z*zz;
        if(cap){[nx,ny,nz]=cp}
        const norm=1/Math.sqrt(nx*nx+ny*ny+nz*nz);nx*=norm;ny*=norm;nz*=norm;
        const light=Math.max(0,-.44*nx+.66*ny+.60*nz);
        const innerWall=split&&c.type==="ect"&&!cap&&center[2]<0;
        const innerGut=split&&c.type==="end"&&!cap&&nx*w[0]+ny*w[1]+nz*w[2]>.1;
        const shade=.70+.24*light+.11*nz+hue;
        let nu=0;
        if(c.nucleus){
          const a=x*U[0]+y*U[1]+z*U[2]-.10,d=x*V[0]+y*V[1]+z*V[2]+.095;
          const rr=a*a*1.15+d*d*1.48;
          if(rr<.12)nu=(1-smooth(.006,.12,rr))*(cap?.22:innerWall?.10:.20);
        }
        const spec=Math.pow(Math.max(0,-nx*.26+ny*.37+nz*.89),10)*.13;
        const pale=(cap?.34:innerGut?.16:.045)+(highlight?.09:0)+spec;
        const p=index*4;
        for(let k=0;k<3;k++){
          const base=rgb[k]*shade*(1-nu);
          pixels[p+k]=base+(255-base)*pale;
        }
        // Optical clearing of the distant wall makes the unfilled cavity legible.
        // Cut faces retain their opacity, so wall thickness remains visible.
        const clearing=innerWall?smooth(0,.66,-center[2]):0;
        pixels[p+3]=innerGut?175:255-clearing*(selected==="cavity"?210:174);
      }
    }
  }
  ctx.putImageData(frame,0,0);
  const project=p=>{let v=rotate(p,m);return [(ox+v[0]*scale)/ratio,(oy-v[1]*scale)/ratio,v[2]]};
  return {ctx,project,ratio,width:box.width,height:box.height,depth,scale,bufferWidth:width};
}
