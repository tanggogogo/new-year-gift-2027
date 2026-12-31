/* Procedural paper, foil and curved double-sided satin, no external model. */
(() => {
'use strict';
const T = window.THREE;
if (!T) return;
const V = (x,y,z) => new T.Vector3(x,y,z);
const lerp = (a,b,u) => a + (b-a)*u;
const clamp = x => Math.min(1,Math.max(0,x));
function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const m = new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}
function texture(w,h,paint) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  paint(c.getContext('2d'),w,h);
  const t = new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;
  return t;
}
function studio(){
  const map = texture(512,256,(ctx,w,h)=>{
    ctx.fillStyle='#261923';ctx.fillRect(0,0,w,h);
    for (const [x,y,r,c] of [
      [132,64,80,'#fffbea'],[282,93,30,'#fffaff'],[368,192,55,'#ffb370'],
      [455,120,69,'#ffefa9'],[220,198,53,'#b08050'],[30,106,45,'#fbd5af']
    ]){
      const g=ctx.createRadialGradient(x,y,.2*r,x,y,r);
      g.addColorStop(0,c);g.addColorStop(1,'rgba(45,30,5,0)');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    ctx.fillStyle='#ffffff';
    for(const rect of [[21,52,12,138],[180,79,28,105],[239,0,20,128],[324,33,22,147],[388,90,49,25],[473,139,10,100],[0,18,512,22]]){
      ctx.fillRect(...rect);
    }
  });
  map.mapping=T.EquirectangularReflectionMapping;
  return map;
}
// A bevel is formed by projecting the last two rows of each edge onto a quarter circle.
function bevel(w,h,d,r) {
  const g=new T.BoxGeometry(w,h,d,5,5,5), p=g.getAttribute('position'), n=g.getAttribute('normal');
  const e=V(w/2,h/2,d/2), core=e.clone().addScalar(-r);
  for(let i=0;i<p.count;i++){
    const q=V(p.getX(i),p.getY(i),p.getZ(i));
    for(const k of ['x','y','z']){
      const t=Math.round(Math.abs(q[k]/e[k])*5);
      q[k]=Math.sign(q[k])*(t===1?core[k]:t===3?core[k]+r*.55:e[k]);
    }
    const b=q.clone().clamp(core.clone().negate(),core);
    const v=q.sub(b).normalize();
    const a=b.addScaledVector(v,r);
    p.setXYZ(i,a.x,a.y,a.z); n.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}
function cuboid(o,m,x,y,z,w,h,d,r=.012) {
  return mesh(o,bevel(w,h,d,Math.min(w*.49,h*.49,d*.49,r)),m,x,y,z);
}
function foilPrint() {
  return texture(1024,672,(c,w,h)=>{
    let seed=9725;
    const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
    c.strokeStyle='#ffe898';c.lineWidth=2.4;
    c.strokeRect(19,18,w-38,h-36);c.lineWidth=.95;c.strokeRect(27,25,w-54,h-50);
    c.fillStyle='#ffdf87';
    for(let i=0;i<185;i++){
      const x=44+(w-88)*rand(),y=45+(h-90)*rand(),r=1+rand()*2.6;
      c.globalAlpha=.39+.6*rand();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    }
    for(const [x,y,r] of [[.11,.25,14],[.31,.46,17],[.21,.71,31],[.12,.59,9],[.35,.77,8],[.68,.26,35],[.82,.38,12],[.74,.7,16],[.89,.58,26],[.85,.79,8],[.28,.14,9]]){
      c.save();c.translate(w*x,h*y);c.globalAlpha=1;
      for(let j=0;j<4;j++){
        c.beginPath();c.moveTo(0,0);c.lineTo(0,-r);c.quadraticCurveTo(.08*r,-.11*r,r,0);c.fill();c.rotate(Math.PI/2);
      }
      c.restore();
    }
    for(const [x,y,angle] of [[.18,.42,-.35],[.32,.63,.24],[.79,.56,.34],[.65,.8,-.29]]){
      c.save();c.translate(w*x,h*y);c.rotate(angle);c.globalAlpha=.95;
      for(const [a,b,r] of [[0,8,21],[-30,-10,9],[-13,-28,10],[13,-28,10],[30,-10,9]]){
        c.beginPath();c.ellipse(a,b,r*1.14,r,0,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
  });
}
function material(color,metalness,roughness,extras={}) {
  return new T.MeshStandardMaterial({color,metalness,roughness,...extras});
}
function silk(parent,controls,width,kind,mat,edge){
  const path=new T.CatmullRomCurve3(controls.map(v=>V(...v)));
  const pos=[],tri=[],cols=[],rows=kind==='bow'?78:53,strips=12;
  const seam=[[],[]];
  for(let i=0;i<=rows;i++){
    const t=i/rows,center=path.getPointAt(t),tan=path.getTangentAt(t);
    const axis=kind==='bow'?V(0,0,1):V(1,0,kind==='tail' ? .15 : 0);
    axis.addScaledVector(tan,-axis.dot(tan)).normalize();
    axis.applyAxisAngle(tan,kind==='bow'?(.72*Math.cos(4.3*t)-.2):.24*Math.sin(t*7));
    const norm=tan.clone().cross(axis).normalize();
    const fold=Math.cos(Math.PI*2*t)**6;
    for(let k=0;k<=strips;k++){
      const u=2*k/strips-1;
      const point=center.clone().addScaledVector(axis,u*width*.5*(kind==='bow'?1.04-.28*fold:1));
      point.addScaledVector(norm,(1-u*u)*(.032+.014*Math.sin(t*9))+Math.cos(2*Math.PI*u)*.014*fold);
      if(kind==='tail')point.addScaledVector(tan,-.115*(1-Math.abs(u))*t**19);
      pos.push(...point.toArray());
      if(k===0||k===strips)seam[k?1:0].push(point);
      const val=(k===1||k===strips-1) ? .74 : 1;
      cols.push(val,val,val);
      if(i&&k){
        const a=i*(strips+1)+k,b=a-strips-1;
        tri.push(a-1,b-1,b,a-1,b,a);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.setIndex(tri);g.computeVertexNormals();
  mesh(parent,g,mat);
  for(const pts of seam)mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts),rows,.0065,5,false),edge);
}
function makeBox(body,lid) {
  const dyed=texture(512,512,c=>{
    const g=c.createLinearGradient(40,0,465,512);
    for(const [u,col] of [[0,'#03514f'],[.21,'#15ac8c'],[.46,'#008d76'],[.84,'#006052'],[1,'#003e3b']])g.addColorStop(u,col);
    c.fillStyle=g;c.fillRect(0,0,512,512);
    let v=1;
    for(let i=0;i<12500;i++){
      v=v*48271%2147483647;
      c.fillStyle=i%2?'#ffcc8217':'#25050919';
      c.fillRect(v%512,Math.floor(v/512)%512,1,1);
    }
  });
  const weave=texture(256,128,c=>{
    const g=c.createLinearGradient(0,0,256,26);
    for(const [t,col] of [[0,'#bd5d13'],[.14,'#fff4a8'],[.30,'#ffc655'],[.54,'#ffdd75'],[.79,'#d08120'],[.99,'#ffd867']])g.addColorStop(t,col);
    c.fillStyle=g;c.fillRect(0,0,256,128);
  });
  const scarlet=material(0xffffff,.32,.48,{map:dyed,envMapIntensity:.48});
  const cap=material(0xffffff,.24,.41,{map:dyed,envMapIntensity:.64});
  const gold=material(0xffffff,.56,.29,{envMapIntensity:1.42,map:weave});
  const satin=material(0xffbb4c,.69,.24,{side:T.DoubleSide,vertexColors:true,envMapIntensity:1.37});
  const trim=material(0xffdf85,.52,.23);
  const paper=new T.MeshBasicMaterial({map:foilPrint(),transparent:true,depthWrite:false});
  const baseH=1.34;
  // Four separate walls let the bear emerge from behind the front edge.
  cuboid(body,scarlet,0,-.879,0,1.98,.092,1.78);
  for(const side of [-1,1]){
    cuboid(body,scarlet,0,-.255,side*.863,2,baseH,.074,.024);
    cuboid(body,scarlet,side*.963,-.255,0,.074,baseH,1.69,.022);
    cuboid(body,trim,0,.416,side*.86,1.99,.024,.08,.012);
    cuboid(body,trim,side*.962,.416,0,.075,.024,1.66,.012);
  }
  const inner=texture(256,256,c=>{
    const g=c.createRadialGradient(128,128,5,128,128,159);
    g.addColorStop(0,'#fffef1');g.addColorStop(.58,'#fff7b7');g.addColorStop(1,'#ff9818');
    c.fillStyle=g;c.fillRect(0,0,256,256);
  });
  const lightPlane=mesh(body,new T.PlaneGeometry(1.92,1.712),new T.MeshBasicMaterial({map:inner}),0,-.21,0);
  lightPlane.rotation.x=-Math.PI/2;
  mesh(body,new T.PlaneGeometry(1.978,1.298),paper,0,-.254,.902);
  for(const s of [-1,1]){
    const panel=mesh(body,new T.PlaneGeometry(1.78,1.298),paper,s*1.002,-.254,0);
    panel.rotation.y=s*Math.PI/2;
  }
  cuboid(lid,cap,0,.615,0,2.105,.403,1.91,.035);
  for(const y of [.459,.763])cuboid(lid,trim,0,y,0,2.11,.012,1.915,.005);
  // Satin bands and narrow woven selvedges extend across the four faces.
  for(const [part,cx,cy,cz,h] of [[body,1,-.252,.9,1.347],[lid,1.054,.616,.958,.408]]){
    for(const s of [-1,1]){
      cuboid(part,gold,0,cy,s*cz,.365,h,.034,.015);
      cuboid(part,gold,s*cx,cy,0,.034,h,.35,.015);
      for(const off of [-.161,.161]){
        cuboid(part,trim,off,cy,s*(cz+.017),.009,h,.006,.002);
        cuboid(part,trim,s*(cx+.017),cy,off,.006,h,.009,.002);
      }
    }
  }
  cuboid(lid,gold,0,.817,0,2.12,.033,.35);
  cuboid(lid,gold,0,.834,0,.368,.03,1.93);
  const shade=mesh(body,new T.PlaneGeometry(2,1),new T.MeshBasicMaterial({
    map:texture(16,128,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#460018');g.addColorStop(1,'#46001800');c.fillStyle=g;c.fillRect(0,0,w,h);
    }),transparent:true,depthWrite:false}),0,.321,.921);
  shade.scale.y=.19;
  const bow=new T.Group();lid.add(bow);bow.rotation.y=.22;
  const ao=mesh(lid,new T.PlaneGeometry(2.07,1.45),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:texture(256,256,c=>{
      const g=c.createRadialGradient(128,128,8,128,128,127);
      g.addColorStop(0,'#410c00bf');g.addColorStop(1,'#43040000');c.fillStyle=g;c.fillRect(0,0,256,256);
    })}),0,.853,0);
  ao.rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    const wing=new T.Group();bow.add(wing);wing.scale.x=s;
    if(s<0){wing.rotation.y=.14;wing.scale.y=.984}
    silk(wing,[[.05,.99,0],[.27,1.22,0],[.58,1.443,-.048],[.83,1.466,-.078],
      [.975,1.296,-.046],[.962,1.093,-.008],[.72,.988,.025],[.29,.967,.041],[.07,.997,.05]],.425,'bow',satin,trim);
  }
  silk(lid,[[-.05,.98,.06],[-.36,.943,.21],[-.63,.918,.55],[-.709,.846,.891],[-.744,.70,1.024],[-.732,.38,1.048],[-.624,.156,1.165]],.304,'tail',satin,trim);
  silk(lid,[[.06,.974,.02],[.343,.938,.25],[.545,.91,.59],[.57,.864,.878],[.584,.737,1.018],[.572,.56,1.05],[.705,.37,1.167]],.286,'tail',satin,trim);
  cuboid(bow,gold,0,1.055,.006,.39,.319,.427,.114).rotation.z=-.09;
  cuboid(bow,trim,0,1.057,.006,.22,.328,.438,.094).rotation.z=-.09;
  const cord=new T.CatmullRomCurve3([V(.1,1.02,.24),V(.18,.95,.7),V(.235,.835,.974),V(.293,.25,1.06),V(.36,.048,1.065)]);
  mesh(lid,new T.TubeGeometry(cord,28,.009,6,false),trim);
  const charm=new T.Group();lid.add(charm);
  charm.position.set(.362,.002,1.072);
  charm.rotation.z=.16;
  mesh(charm,new T.TorusGeometry(.032,.011,7,18),trim);
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const r=i%2?.073:.159,a=Math.PI*i/5;
    star[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a)-.174);
  }
  star.closePath();
  mesh(charm,new T.ExtrudeGeometry(star,{depth:.024,bevelThickness:.014,bevelSize:.011,bevelSegments:2}),trim);
  mesh(charm,new T.ExtrudeGeometry(star,{depth:.01,bevelEnabled:false}),gold,0,-.031,.04).scale.setScalar(.82);
  return shade;
}

class Parcel {
  constructor(scene) {
    const base=this.root=new T.Group(), hinge=this.hinge=new T.Group();
    const body=this.body=new T.Group(),lid=this.lid=new T.Group();
    scene.add(base);base.add(body,hinge);hinge.add(lid);
    lid.position.set(-1.01,-.413,0);
    this.shade=makeBox(body,lid);
    const env=studio();
    base.traverse(m=>{if(m.material?.isMeshStandardMaterial)m.material.envMap=env});
    const glow=this.glow=new T.PointLight(0xffc460,0,2.6,1.7);
    glow.position.set(0,.55,.43);base.add(glow);
    const g=texture(128,128,(c,w,h)=>{
      const fill=c.createRadialGradient(64,64,1,64,64,64);
      fill.addColorStop(0,'#fffddc');fill.addColorStop(.27,'#ffe272b9');fill.addColorStop(1,'#ffac1700');
      c.fillStyle=fill;c.fillRect(0,0,w,h);
    });
    const spark=this.light=new T.Sprite(new T.SpriteMaterial({map:g,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    base.add(spark);spark.position.set(0,.60,.65);spark.scale.set(2.45,.82,1);
  }
  pose(sec,ms){
    const step=x=>clamp(x)**2*(3-2*clamp(x));
    const shake=ms<0?Math.pow(.5+.5*Math.sin(sec*2.6),9)*Math.sin(sec*22):0;
    // The paw levers up the left edge while the opposite edge stays on the rim.
    // After release the lid spins off on a short ballistic arc.
    const lever=clamp((ms-404)/236),fly=clamp((ms-640)/720);
    const fold=step((ms-2050)/465);
    this.root.visible=ms<2515;
    this.root.position.set(1.025+fold*.55,.99-fold*.87,-.07-fold*1.1);
    this.root.rotation.set(.175,.225+fold*.61,-fold*.21);
    this.root.scale.setScalar(.943*(1-fold));
    this.hinge.position.set(1.01+1.50*fly,.413+fly*(3.78-3.86*fly)+.029*Math.abs(shake),-.8*fly);
    this.hinge.rotation.set(-fly*.96,fly*1.0,-.34*lever**1.68-2.6*fly+.018*shake);
    this.hinge.scale.setScalar(1-step((fly-.44)/.54));
    this.hinge.visible=fly<.98;
    this.shade.material.opacity=.58*(1-lever);
    this.light.material.opacity=step((ms-401)/201)*(.85-.76*step((ms-701)/426));
    this.glow.intensity=step((ms-415)/197)*(1.35-1.31*step((ms-640)/505));
  }
  edge(){
    return this.lid.localToWorld(V(-1.06,.342,.57));
  }
}
window.Parcel=Parcel;
})();
