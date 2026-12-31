/* Two independent plush rigs. World coordinates are in metres relative to the clearing. */
(() => {
'use strict';
const T = window.THREE;
if(!T) return;
const vec=(...a)=>new T.Vector3(...a);
const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
const limit=x=>Math.min(1,Math.max(0,x));
const ease=x=>limit(x)**2*(3-2*limit(x));
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
};
const mat=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.88,...options});
const flat=color=>new T.MeshBasicMaterial({color});
const white=flat(0xfffff4),black=mat(0x250f0b,{roughness:.3}),pink=mat(0xf58178);
const pearl=mat(0xfff1cf),honey=mat(0xffb72d,{roughness:.38,metalness:.18,emissive:0x462000});
const earth=mat(0x713c22),caramel=mat(0xbd7040);
const sphere=new T.SphereGeometry(1,24,16), bead=new T.SphereGeometry(1,12,9);
function add(parent,geo,m,x=0,y=0,z=0){
  const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;
}
function oval(parent,m,x,y,z,a,b=a,c=a,shape){
  const o=add(parent,shape||(a<.1?bead:sphere),m,x,y,z);o.scale.set(a,b,c);return o;
}
function stroke(parent,m,points,r){
  return add(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>vec(...p))),Math.max(9,points.length*3),r,6,false),m);
}
let seed=8137;
const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
function tex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
// A continuous painted coat: the markings, nap and cheeks follow the round head.
function coat(cat,head=false){
  const map=tex(768,384,(g,w,h)=>{
    const image=g.createImageData(w,h),pixels=image.data;
    for(let j=0;j<h;j++){
      const phi=Math.PI*j/h, y=cos(phi),r=sin(phi);
      for(let i=0;i<w;i++){
        const theta=tau*i/w,x=Math.abs(cos(theta)*r),z=sin(theta)*r;
        let base=cat?[248,147,48]:[156,87,52];
        const wave=.019*sin(32*x)+.025*cos(9*y);
        if(cat&&head){
          const side=x+.09*y;
          const stripe=y>.34&&Math.abs(x)<.085*Math.sqrt(y-.34)*2.05 ||
            y>.485&&Math.abs(x-.28+.045*y)<.122*Math.sqrt(y-.485)*1.3 ||
            y>.645&&Math.abs(x-.48)<.072 ||
            (side>.66&&y<.32&&Math.abs(y-.015-.45*(side-.69))<.035+.16*(side-.66))||
            (x>.72&&Math.abs(y+.20-.2*(x-.72))<.045+.15*(x-.72));
          if(stripe)base=[191,78,19];
          if(y<-.34+Math.exp(-x*x*15)*.56+wave&&z>.27)base=[255,242,205];
        }else if(cat&&Math.abs(y-.3)<.06&&x>.7)base=[195,78,23];
        if(!head&&z>.3&&x*x/.45+(y+.15)**2/.61<1+wave)base=cat?[255,237,197]:[210,145,89];
        let m=1+random()*.17-.08;
        if(!cat)m+=.055*y+.032*sin(i*.8+j*.18);
        if(head&&z>.35){
          const blush=Math.exp(-((x-.595)**2*48+(y+.23)**2*75))*.83;
          base=base.map((v,q)=>v+( [255,cat?113:121,cat?92:83][q]-v)*blush);
        }
        const index=4*(j*w+i);
        for(let ch=0;ch<3;ch++)pixels[index+ch]=base[ch]*m;
        pixels[index+3]=255;
      }
    }
    g.putImageData(image,0,0);
    for(let k=0;k<19000;k++){
      const u=random()*w,v=random()*h;
      g.strokeStyle=k%2?'#fff2bf37':'#37121020';g.lineWidth=.5+random()*.65;
      g.beginPath();g.moveTo(u,v);
      g.lineTo(u+sin(tau*u/w-Math.PI/2)*2+random()*3-1.5,v+2+random()*3);g.stroke();
    }
  });
  return mat(0xffffff,{map});
}
function tufted(parent,material,x,y,z,w,h,d,n=1){
  const geom=new T.SphereGeometry(1,52,36);
  const body=oval(parent,material,x,y,z,w,h,d,geom);
  // Fine tufts extend from the silhouette. Each picks up the adjacent coat colour.
  const pos=[],normal=[],uv=[];
  for(let i=0;i<Math.round(n*4500);i++){
    const u=random(),v=Math.acos(2*random()-1)/Math.PI;
    const a=u*tau,b=v*Math.PI;
    const v0=vec(-cos(a)*sin(b),cos(b),sin(a)*sin(b));
    const t=vec(random()-.5,random()-.87,random()-.5).normalize();
    const s=t.clone().cross(v0).normalize();
    const p=v0.clone().multiplyScalar(.996),q=v0.clone().multiplyScalar(1.005+.026*random()).addScaledVector(t,.035);
    const size=.005+random()*.006;
    const m=v0.clone().addScaledVector(t,.23).normalize();
    for(const b of [p.clone().addScaledVector(s,-size),p.clone().addScaledVector(s,size),q]){
      pos.push(...b.toArray());normal.push(...m.toArray());uv.push(u,1-v);
    }
  }
  const tufts=new T.BufferGeometry();
  for(const [key,data,step] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])tufts.setAttribute(key,new T.Float32BufferAttribute(data,step));
  const fur=material.clone();fur.side=T.DoubleSide;
  add(body,tufts,fur);return body;
}
function knit(red){
  const map=tex(96,96,(ctx,w,h)=>{
    ctx.fillStyle=red?'#de2733':'#0a8883';ctx.fillRect(0,0,w,h);
    for(let i=-1;i<6;i++)for(let j=-1;j<5;j++){
      const x=i*16,y=j*24;
      for(const a of [-1,1]){
        ctx.beginPath();ctx.ellipse(x+a*4,y,4.4,13,-a*.34,0,tau);
        ctx.fillStyle=red?'#a51721':'#065650';ctx.fill();
        ctx.beginPath();ctx.ellipse(x+a*4,y-2,2.9,10,-a*.34,0,tau);
        ctx.fillStyle=red?'#f7473b':'#23b5a0';ctx.fill();
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(10,1.7);
  return mat(0xffffff,{map});
}
function makeFace(head,cat) {
  const eyes=[],ears=[];
  const radius=cat?.955:1, f=cat?.765:.79;
  const face=tufted(head,coat(cat,true),0,0,0,radius,cat?.794:.872,f,1.35);
  const earMat=cat?mat(0xfa9337):mat(0x995633);
  const earInner=mat(cat?0xffa58f:0x633222);
  for(const sign of [-1,1]){
    const ear=group(head,sign*(cat?.59:.707),cat?.53:.61,-.07);ears.push(ear);
    ear.rotation.z=-sign*(cat?.29:.03);
    if(cat){
      const tri=new T.SphereGeometry(1,29,20),p=tri.attributes.position;
      for(let i=0;i<p.count;i++){
        const k=1-.73*p.getY(i);
        p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k);
      }
      p.needsUpdate=true;tri.computeVertexNormals();
      oval(ear,earMat,0,.105,0,.316,.47,.25,tri);
      oval(ear,earInner,0,.124,.108,.231,.335,.158,tri);
      for(let k=0;k<3;k++)oval(ear,pearl,sign*(.16-.044*k),.025,.259,.031,.07+.036*k,.018).rotation.z=-sign*(.65-.21*k);
    }else{
      tufted(ear,earMat,0,0,0,.32,.32,.204,.18);
      oval(ear,earInner,sign*.005,0,.143,.222,.222,.115);
      oval(ear,caramel,0,-.028,.202,.16,.155,.074);
    }
    const eye=group(head,sign*(cat?.364:.39),cat?-.005:.015,f*.927);
    eye.rotation.y=sign*.21;
    const iris=group(eye);
    oval(iris,black,0,0,0,cat?.123:.107,cat?.149:.126,.078);
    oval(iris,white,-.035,.044,.066,.033,.035,.019);
    oval(iris,white,.042,-.035,.072,.013);
    const happy=stroke(eye,black,[[-.103,-.025,.032],[-.055,.031,.045],[.006,.047,.048],[.064,.025,.04],[.103,-.023,.032]],.022);
    eyes.push({eye,iris,happy});
    if(cat){
      for(let i=0;i<3;i++){
        const y=-.203-i*.086;
        stroke(head,mat(0x7b3d20),[[.53*sign,y,.672],[.78*sign,y+.055-i*.06,.621],[1.012*sign,y+.087-i*.101,.539]],.009);
      }
    }
  }
  const muzzle=group(head,0,cat?-.172:-.149,cat?.739:.744);
  if(cat){
    for(const s of [-1,1])oval(muzzle,pearl,s*.102,-.033,.016,.164,.121,.090);
  }else oval(muzzle,mat(0xffd198),0,-.009,.007,.368,.282,.153);
  const mouth=group(muzzle,0,-.124,cat?.102:.162);
  oval(mouth,mat(0x5f1d18),0,-.026,0,.098,.104,.02);
  oval(mouth,mat(0xf5786d),.002,-.084,.015,.069,.042,.01);
  const noseMat=cat?mat(0xcf5951):black;
  oval(muzzle,noseMat,0,cat?.026:.075,cat?.123:.155,cat?.082:.14,cat?.059:.095,cat?.049:.077);
  const zz=cat?.127:.167;
  stroke(muzzle,black,[[0,.02,zz],[0,-.047,zz],[0,-.061,zz]],.012);
  for(const s of [-1,1]){
    stroke(muzzle,black,[[0,-.048,zz],[s*.04,-.084,zz],[s*.094,-.09,zz],[s*.134,-.057,zz-.008]],.014);
  }
  let ribbon=null;
  if(!cat){
    for(let i=-1;i<=1;i++){
      oval(head,earMat,.03+.08*i,.81,.025,.085,.129+.03*i,.075).rotation.z=-.62;
    }
    const knot=group(head,.568,.636,.465);
    ribbon=knot;
    knot.rotation.z=-.31;
    const satin=mat(0xd62727,{roughness:.4});
    for(const sign of [-1,1]){
      oval(knot,satin,.13*sign,.012,0,.152,.103,.098).rotation.z=sign*.30;
      oval(knot,satin,.093*sign,-.082,-.013,.066,.138,.054).rotation.z=sign*.41;
    }
    oval(knot,honey,0,.008,.078,.086);
  }
  return {eyes,ears,mouth,face,ribbon,muzzle};
}
function makeArm(root,cat,sign,colour) {
  const upper=group(root,sign*.462,.95,.22);
  const under=group(root);
  const paw=group(root);
  const flesh=cat?pearl:colour, pad=cat?pink:mat(0x542919);
  const links=[oval(upper,colour,0,0,0,.185,.33,.19),oval(under,colour,0,0,0,.178,.27,.18)];
  oval(paw,flesh,0,0,0,.211,.228,.18);
  for(let i=-1;i<=1;i++){
    const toe=.123-Math.abs(i)*.036;
    oval(paw,flesh,.106*i,toe+.045,0,.09,.1,.143);
    oval(paw,pad,.101*i,toe+.009,.151,.042,.052,.026);
  }
  oval(paw,pad,0,-.035,.174,.094,.073,.013);
  function move(end) {
    const start=upper.position;
    const elbow=start.clone().lerp(end,.47);
    elbow.x+=sign*.084;elbow.y-=.101;elbow.z+=.05;
    const axis=vec(0,1,0);
    for(const [k,from,to] of [[0,start,elbow],[1,elbow,end]]){
      const delta=to.clone().sub(from);
      const link=links[k];link.position.copy(delta).multiplyScalar(.5);
      link.scale.y=delta.length()*.5+.12;
      link.quaternion.setFromUnitVectors(axis,delta.normalize());
    }
    under.position.copy(elbow);
    paw.position.copy(end);
  }
  return {sign,move,paw};
}
function friend(scene,cat) {
  const root=group(scene),head=group(root,0,cat?1.792:1.88,0);
  const colour=mat(cat?0xf69a43:0x995734);
  const face=makeFace(head,cat);
  const body=tufted(root,coat(cat),0,.752,-.03,cat?.626:.71,.762,.579,.42);
  const scarf=group(root,0,1.141,0);
  const yarn=knit(cat),bright=mat(cat?0xd8262b:0x149081);
  const muff=add(scarf,new T.TorusGeometry(.556,.169,17,50),yarn);muff.rotation.x=Math.PI*.5;muff.scale.x=cat?1.01:1.09;
  scarf.rotation.z=cat?.09:-.074;
  const strip=group(scarf,cat?-.276:.272,-.022,.535);
  oval(strip,bright,0,-.211,.012,.153,.353,.086).rotation.z=.23;
  oval(strip,pearl,-.06,-.438,.016,.13,.026,.091).rotation.z=.22;
  for(let i=0;i<4;i++)oval(strip,bright,(i-1.5)*.061-.064,-.535,.024,.025,.075,.034).rotation.z=.23;
  const bell=group(scarf,0,.071,.72);
  oval(bell,honey,0,-.103,0,.113);
  stroke(bell,mat(0x80461e),[[-.052,-.132,.096],[0,-.137,.113],[.052,-.132,.096]],.009);
  oval(bell,earth,0,-.153,.095,.019);
  const arms=[],feet=[];
  for(const s of [-1,1]){
    const foot=group(root,s*(cat?.45:.485),.292,.37);
    foot.rotation.x=-.28;foot.rotation.y=s*.24;
    oval(foot,colour,0,0,0,.293,.281,.358);
    oval(foot,cat?pearl:caramel,0,.003,.202,.258,.242,.185);
    const pad=cat?mat(0xfa9681):mat(0x633428);
    oval(foot,pad,0,-.026,.38,.103,.086,.018);
    for(let i=-1;i<=1;i++)oval(foot,pad,.101*i,.129-.039*Math.abs(i),.35,.043,.049,.026);
    arms.push(makeArm(root,cat,s,colour));feet.push(foot);
  }
  const tail=group(root,-.42,.259,-.265);
  if(cat) {
    const stripe=mat(0xc1521c);
    const curve=new T.CatmullRomCurve3([vec(0,0,0),vec(-.448,-.029,0),vec(-.757,.026,.1),vec(-.946,.268,.12),vec(-.926,.593,.119)]);
    const tube=new T.TubeGeometry(curve,45,.132,15,false);
    tube.clearGroups();
    for(const [start,end,index] of [[0,16,0],[16,19,1],[19,26,0],[26,30,1],[30,37,0],[37,41,1],[41,45,2]])tube.addGroup(start*90,(end-start)*90,index);
    add(tail,tube,[colour,stripe,pearl]);oval(tail,pearl,-.926,.593,.119,.132);
  }
  const ao=tex(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,2,64,64,64);
    g.addColorStop(0,'#210e18c9');g.addColorStop(.5,'#31224072');g.addColorStop(1,'#04091600');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const shadow=add(scene,new T.PlaneGeometry(2.45,.395),new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false}),cat?-1.125:1.125,.043,-1.1);
  return {root,head,body,arms,feet,tail,strip,scarf,bell,shadow,cat,...face};
}
function pose(r,t,elapsed,action,parcel){
  const {root,head,body,feet,arms,ears,eyes,mouth,tail,strip,cat}=r,s=cat?1:-1;
  const age=action?.age??-999;
  const speaking=action?.speaker===(cat?'cat':'bear');
  const speech=pulse(age,0,90,1160,1550);
  const voice=speaking?speech:0;
  const listen=speaking?0:speech;
  const solo=action?.id===(cat?'cat':'bear')?age:-999;
  const part=solo>=0?action?.part:null;
  const side=action?.side||-s;
  const response=pulse(solo,0,205,855,1420);
  const amount=name=>part===name?response:0;
  const earTwitch=amount('ear'), pat=amount('head'), nuzzle=amount('face');
  const chime=amount('scarf'), tickle=amount('belly'), kick=amount('foot');
  const swish=amount('tail'), bowTie=amount('bow');
  const tick=Math.sin(solo*.019),wiggle=sin(solo*.013);
  const beat=Math.max(pulse(elapsed,2720,3270,3660,4260),action?.id==='both'?pulse(age,0,490,735,1210):0);
  const lean=pulse(elapsed,0,325,610,865);
  const lookUp=pulse(elapsed,460,794,980,1420)+pulse(elapsed,1740,2120,2250,2660);
  const lookAtBox=1-ease((elapsed-2470)/500);
  const hop=limit((elapsed-1780)/886);
  const peek=ease((elapsed-666)/587);
  const wait=pulse(elapsed,1160,1320,1580,1820);
  const launch=pulse(elapsed,1490,1740,1770,1910);
  const landing=pulse(elapsed,2580,2700,2730,2950);
  const bearUp=.40*(1-hop)+4*hop*(1-hop)*1.59;
  const catHop=limit((elapsed-1760)/494);
  const jump=cat?4*catHop*(1-catHop)*.216:bearUp;
  const boxShake=elapsed<0?Math.pow(.5+.5*sin(t*2.6),9):0;
  const size=cat?1:.271+.423*peek+.306*ease((elapsed-2000)/542);
  const final=ease((elapsed-1830)/797);
  root.visible=cat||elapsed>667;
  if(!cat){
    r.shadow.visible=true;
    r.shadow.position.x=1.025+.1*final;
    r.shadow.material.opacity=1-.65*pulse(elapsed,2100,2350,2470,2630);
    r.shadow.scale.x=1-.22*pulse(elapsed,2150,2360,2510,2680);
    if(!root.visible)return;
  }
  const waving=part&&part!=='paw'?0:pulse(solo,0,250,1220,1620);
  const idle=t+(cat?0:1.93);
  const periodic=elapsed>4400?pulse((idle*1000)%7600,3900,4370,5240,5800)*.75*(1-speech):0;
  const hello=Math.max(waving,periodic*(1-beat))*(1-beat);
  const bow=(cat||part?0:waving*(.5-.5*cos(solo*.008))*.65)+pat*(.58-.39*cos(solo*.012));
  const crouch=cat?lean*.51:launch*.83+landing*.8;
  const close=beat*(cat?.048:.029);
  root.scale.set(size,size*(1-.055*crouch),size);
  root.position.set(cat?-1.165+close+.107*lean:1.025+.14*final-close+.142*sin(hop*Math.PI),
    .026+jump-crouch*.028,cat?0:-.14*(1-final)+.28*sin(hop*Math.PI));
  root.rotation.z=s*(sin(idle*1.92)*.018-.026*beat+.025*hello)+(cat?-.084*lean+.05*lookUp:.12*sin(hop*tau));
  root.rotation.z+=tickle*.069*tick+chime*.079*wiggle+kick*.073*side;
  root.position.y+=tickle*Math.abs(tick)*.112+kick*.074+swish*.087;
  if(cat){r.shadow.material.opacity=1-jump*1.53;r.shadow.scale.x=1+jump*.34}
  body.scale.y=.75+.014*sin(idle*3)+tickle*.072*tick;
  head.position.y=(cat?1.792:1.88)+.023*sin(idle*3)-.08*crouch-.101*bow+.04*earTwitch;
  head.position.x=.087*side*nuzzle+.032*tickle*wiggle;
  head.rotation.set(.046*sin(idle*1.67)+bow*.36-.055*beat+
      (cat?.095*lookAtBox+.16*lean-.321*lookUp:-.11*wait-.146*sin(hop*tau)+.145*launch),
    s*(.115+.077*sin(idle*1.44)+beat*.201-.12*hello+
      (cat?.296*lookAtBox+.14*lean+.10*boxShake:.46*wait+.224*sin(hop*Math.PI))),
    s*(.044+.053*sin(idle*1.68)+.09*hello-.114*beat)+
      (cat?-.158*lean+.055*boxShake:.081*wait));
  if(elapsed>4170){
    head.rotation.y+=s*(.15*voice+.25*listen);
    head.rotation.x+=voice*.057*sin(age*.016)+listen*.058*sin(age*.009);
    head.rotation.z+=s*.053*listen;
  }
  head.rotation.z+=side*(-.28*earTwitch+.22*nuzzle-.175*bowTie)+.10*tickle*wiggle;
  head.rotation.y+=side*(.19*earTwitch+.25*nuzzle*wiggle)+.32*bowTie*wiggle-.54*swish;
  head.rotation.x-=nuzzle*.13+tickle*.27+kick*.12+bowTie*.11;
  r.muzzle.position.z=(cat?.739:.744)+.027*nuzzle;
  r.bell.rotation.z=chime*.98*sin(solo*.019);
  r.bell.scale.setScalar(1+chime*.36);
  r.scarf.rotation.z=(cat?.09:-.074)+.165*chime*wiggle;
  if(r.ribbon){
    r.ribbon.rotation.z=-.31+bowTie*.55*sin(solo*.020);
    r.ribbon.scale.setScalar(1+bowTie*.45);
  }
  ears.forEach((ear,i)=>{
    const a=i?1:-1;
    ear.rotation.z=-a*(cat?.29:.02)+a*(.11*beat+.16*Math.pow(Math.max(0,sin(idle*1.5+i)),18)*sin(idle*16));
    ear.rotation.z+=a*(a===side?1:.28)*earTwitch*(.53*tick-.10)-a*.34*pat;
    ear.rotation.x=earTwitch*(a===side?.44:.1)*wiggle;
    ear.position.y=(cat?.53:.61)+(a===side?.095:.02)*earTwitch*(.5+.5*tick);
  });
  const blink=Math.max(pulse((idle*1000)%3980,1050,1130,1154,1240),pulse((idle*1000)%7120,2060,2115,2140,2215));
  const smile=beat>.82||bow>.48||waving>.8||!cat&&hop>.22&&hop<.68||tickle>.31||nuzzle>.46||kick>.64;
  eyes.forEach((eye,i)=>{
    const closed=smile||((i?1:-1)===side&&(earTwitch>.82||bowTie>.57));
    eye.iris.visible=!closed;eye.iris.scale.y=1-.96*blink;eye.happy.visible=closed;
  });
  const chatter=.24+.85*Math.abs(sin(age*.017)*.79+sin(age*.011)*.21);
  const idleMouth=.46+.46*beat+.49*hello+.13*sin(idle*2.6)+(cat?.62*lookUp:.42*sin(hop*Math.PI));
  mouth.scale.y=idleMouth*(1-voice)+chatter*voice+.37*tickle;
  tail.rotation.z=-.195-.23*sin(idle*2.51)-.16*waving+swish*(-.53+.43*wiggle)-.15*tickle;
  strip.rotation.z=-.24*s+.092*sin(idle*2.44)+s*jump*.29+chime*.41*wiggle;
  arms.forEach(({sign,paw,move},i)=>{
    const inner=sign===s;
    const clap=inner?beat:0;
    const wave=part==='paw'?(sign===side?hello:0):inner?0:hello;
    const shake=sin((waving?solo*.001:idle)*11.5);
    const x=.332+wave*(.466+shake*.14)+clap*(.616)+.014*cos(idle*2+i)*(1-clap);
    const y=.838+.043*cos(idle*3+i*.85)+wave*(.719+.066*shake)+clap*(.839);
    const z=.655+wave*.061+clap*.137;
    const hand=vec(x*sign,y,z);
    if(nuzzle&&sign===side)hand.lerp(vec(.47*sign,1.49+.064*wiggle,.82),nuzzle);
    if(tickle)hand.lerp(vec(sign*.232,.681+.061*tick,.621),tickle);
    if(chime)hand.lerp(vec(sign*.32,1.04+.066*sign*wiggle,.768),chime);
    if(kick)hand.lerp(vec(sign*.65,.99,.59),kick);
    const reach=cat&&inner?pulse(elapsed,20,362,646,998):0;
    const grip=cat?0:pulse(elapsed,986,1236,1764,1945);
    const flying=cat?0:pulse(elapsed,1780,2050,2360,2700);
    if(reach>0){
      // Track the actual moving lid corner in the kitten's local coordinates.
      const target=root.worldToLocal(parcel.edge());
      hand.lerp(target,reach);
      hand.y+=.16*sin(Math.PI*reach);hand.z+=.17*sin(Math.PI*reach);
    }
    if(grip>0){
      const top=parcel.root.localToWorld(vec(sign*.437,.49,.855));
      hand.lerp(root.worldToLocal(top),grip);
    }
    if(flying>0)hand.lerp(vec(.98*sign,1.39,.61),flying);
    move(hand);
    paw.rotation.set(1.61-1.63*(clap+wave),sign*(-.26+clap*.705),
      sign*(.28-.60*clap-wave*(.46+.41*shake)));
    paw.rotation.x-=1.92*reach+1.69*flying+1.14*grip+(sign===side?1.08*nuzzle:0);
    paw.rotation.z-=sign*(.86*reach+.77*flying);
    const step=kick*(sign===side?.78+.22*wiggle:.25-.25*wiggle);
    feet[i].rotation.x=-.285+.066*cos(idle*3+i)-jump*.25+.62*step;
    feet[i].position.y=.292+.238*step;
    feet[i].position.z=.37+.266*step;
    feet[i].rotation.z=-sign*step*.42;
  });
}
class ForestPair {
  constructor(canvas){
    this.canvas=canvas;
    const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setClearColor(0,0);
    const scene=this.scene=new T.Scene();
    const camera=this.camera=new T.OrthographicCamera(-2.76,2.76,5.65,-.15,.1,30);
    camera.position.set(0,0,9);
    scene.add(new T.HemisphereLight(0xfff3df,0xffd1b0,1.35));
    for(const [col,intensity,x,y,z] of [[0xfff1d8,2.05,-4,6,5],[0xffdea9,2.31,1,4,-3],[0xe3f6ff,.6,3,.5,3]]){
      const light=new T.DirectionalLight(col,intensity);light.position.set(x,y,z);scene.add(light);
    }
    this.spot=new T.PointLight(0xffbe58,0,4.3,1.5);
    this.spot.position.set(0,2.37,1.54);scene.add(this.spot);
    this.buddies=[friend(scene,true),friend(scene,false)];
    this.parcel=new window.Parcel(scene);
    this.resize();
  }
  resize(){
    const width=Math.min(1080,Math.max(1,Math.ceil(this.canvas.clientWidth*Math.min(2.5,devicePixelRatio||1))));
    this.renderer.setSize(width,Math.round(width*5.80/5.52),false);
  }
  draw(t,elapsed,reduce=false,action=null){
    const seconds=reduce?.9:t/1000,ms=reduce&&elapsed>=0?4500:elapsed;
    this.parcel.pose(seconds,ms);
    for(const r of this.buddies)pose(r,seconds,ms,reduce?null:action,this.parcel);
    this.spot.intensity=reduce?0:1.15*pulse(elapsed,360,590,780,1150)+.72*pulse(elapsed,2640,3280,3700,4140)+.82*pulse(action?.age??-1,0,470,635,1200);
    this.renderer.render(this.scene,this.camera);
  }
}
window.ForestPair=ForestPair;
})();
