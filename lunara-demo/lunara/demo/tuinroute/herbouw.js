import * as T from 'three';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const tau=2*Math.PI;

export function maakTuinpoort(kit,flowerBed,height,stops,envelope){
  const {world,m,group,mesh,profile,hoop,tube,gemGeo,moonGeo,crest,platformLantern,
    archBand,batchDetails}=kit;
  const gold=m.crownGold??m.gold;
  const stone=m.marble, white=m.paving, warm=m.blush;
  const blue=new T.MeshStandardMaterial({name:'Kobaltblauw geglazuurd dak',color:0x2646ab,
    roughness:.34,metalness:.27,envMap:stone.envMap,envMapIntensity:1.04});
  const skyBlue=new T.MeshStandardMaterial({name:'Saffierinleg',color:0x2995bf,emissive:0x062841,
    roughness:.24,metalness:.28,envMap:stone.envMap});
  const silk=new T.MeshStandardMaterial({name:'Paarse gewelfde draperie',color:0x6a247c,
    side:T.DoubleSide,roughness:.82,emissive:0x190923});
  const violet=new T.MeshStandardMaterial({name:'Amethist mozaïek',color:0x70409b,roughness:.45,
    metalness:.16,envMap:stone.envMap,side:T.DoubleSide});
  const candle=new T.MeshStandardMaterial({name:'Lantaarnkern',color:0xffe6ab,
    emissive:0xffae51,emissiveIntensity:1.2,roughness:.35});
  const basinWater=new T.MeshStandardMaterial({name:'Langzaam stromend terraswater',color:0x369caa,
    metalness:.25,roughness:.19,envMap:stone.envMap,emissive:0x053737});
  const flow={value:0};
  const fall=new T.MeshStandardMaterial({name:'Getrapte turquoise waterval',color:0x9de8e6,
    emissive:0x14515d,roughness:.27,transparent:true,opacity:.81,depthWrite:false,side:T.DoubleSide});
  fall.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=flow;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 streamUV;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nstreamUV=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float gardenTime; varying vec2 streamUV;')
      .replace('#include <color_fragment>','#include <color_fragment>\nfloat rib=sin(streamUV.x*81.+sin(streamUV.y*42.+gardenTime*3.));float falls=sin(streamUV.y*28.+gardenTime*4.9+rib);diffuseColor.rgb+=vec3(.17,.28,.28)*max(0.,rib*falls);diffuseColor.a*=smoothstep(0.,.065,streamUV.x)*smoothstep(1.,.92,streamUV.x);');
  };
  basinWater.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=flow;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 gardenSurface;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ngardenSurface=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float gardenTime; varying vec3 gardenSurface;')
      .replace('#include <color_fragment>','#include <color_fragment>\nfloat rip=sin(gardenSurface.x*8.+gardenSurface.z*5.-gardenTime*2.3)*sin(gardenSurface.z*10.+gardenTime*1.6);diffuseColor.rgb+=vec3(.11,.28,.27)*pow(max(0.,rip),4.);');
  };
  const sphere=new T.SphereGeometry(1,16,10), box=new T.BoxGeometry(1,1,1);

  function braid(parent,points,r,material){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(x,y,z)));
    mesh(parent,new T.TubeGeometry(path,Math.max(8,points.length*2),r,4),material);
  }

  function dome(parent,r,h){
    const shellY=t=>h*Math.sin(t*Math.PI*.49);
    const shellR=t=>r*Math.pow(Math.cos(t*Math.PI/2),.86);
    const p=(a,t,offset=.018)=>{
      const q=shellR(t)+offset;
      return [q*Math.sin(a),shellY(t)+offset,q*Math.cos(a)];
    };
    profile(parent,[[r,.002],[r*.997,.105],[r*.95,.167]],warm);
    const layout=Array.from({length:17},(_,j)=>[shellR(j/16),shellY(j/16)+.14]);
    profile(parent,layout,blue);
    const cover=group(parent,0,.142,0);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      braid(cover,Array.from({length:13},(_,j)=>p(a,j/13)),.016,gold);
      for(const sign of [-1,1]){
        const trail=Array.from({length:13},(_,j)=>p(a+sign*(j/14)*tau/6,j/16));
        braid(cover,trail,.009,m.lightGold);
      }
      const [x,y,z]=p(a+.26,.12);
      const jewel=mesh(cover,gemGeo,skyBlue,x,y+.04,z,.064,.11,.050);
      jewel.rotation.y=a+.26;
    }
    for(const y of [.018,.11,.19])hoop(parent,r+(y===.11?.018:0),y,gold,y===.11?.031:.012);
    profile(parent,[[.20,h+.075],[.23,h+.15],[.17,h+.20],[.095,h+.29],[.093,h+.38],[.025,h+.49]],gold);
    mesh(parent,moonGeo,gold,.02,h+.56,.013,.29);
  }

  function column(g,x,z,h){
    const base=group(g,x,0,z);
    profile(base,[[.29,-.06],[.30,.07],[.22,.13],[.171,.24],[.169,h-.34],[.215,h-.29],[.26,h-.22],[.31,h-.15],[.31,h]],stone);
    for(const y of [.10,.24,h-.21,h-.055])hoop(base,y>.4?.298:.229,y,gold,.014);
    for(let i=0;i<8;i++){
      const a=tau*i/8,x=Math.cos(a)*.168,z=Math.sin(a)*.168;
      tube(base,[[x,.28,z],[x,h-.37,z]],.008,warm);
    }
  }

  function curtain(parent,s,h=2.14){
    const positions=[],indices=[];
    for(let row=0;row<=16;row++)for(let col=0;col<=12;col++){
      const t=row/16,u=col/12;
      const tie=Math.sin(Math.PI*t)*.48;
      const x=s*(.22+.79*u+tie);
      const y=h-.10*u-t*(h-.10);
      const z=.026+Math.sin(u*6*Math.PI)*.065*(1-.38*Math.sin(t*Math.PI))+.16*Math.sin(t*Math.PI);
      positions.push(x,y,z);
      if(row&&col){const b=row*13+col;indices.push(b-14,b-1,b,b-14,b,b-13);}
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.computeVertexNormals();
    mesh(parent,geo,silk);
    const edge=Array.from({length:13},(_,i)=>{
      const t=i/12;return [s*(.22+.48*Math.sin(Math.PI*t)),h*(1-t),.045+.16*Math.sin(Math.PI*t)];
    });
    tube(parent,edge,.018,gold);
    tube(parent,[[s*.49,h*.46,.18],[s*.76,h*.42,.23],[s*1.10,h*.43,.16]],.021,gold);
  }

  function chandelier(g,y){
    tube(g,[[0,y+.61,0],[0,y,0]],.022,gold);
    hoop(g,.31,y,gold,.022);
    for(let i=0;i<6;i++){
      const a=i*tau/6,x=.29*Math.sin(a),z=.29*Math.cos(a);
      tube(g,[[x*.5,y+.28,z*.5],[x,y,z],[x*.69,y-.15,z*.69]],.014,gold);
      mesh(g,sphere,candle,x,y+.033,z,.043,.125,.043);
    }
    mesh(g,gemGeo,skyBlue,0,y-.20,0,.081,.13,.081);
  }

  function pavilion(g,{radius=1.60,plinth=.33,baseH=2.28,turn=.1,drapes=true}={}){
    profile(g,[[0,-.52],[radius*1.23,-.52],[radius*1.24,.07],[radius*1.18,plinth-.08],[radius*1.13,plinth],[0,plinth]],stone);
    hoop(g,radius*1.20,.085,gold,.018);
    hoop(g,radius*1.14,plinth-.01,gold,.016);
    for(let j=0;j<4;j++){
      const depth=.175,height=plinth*(j+1)/4;
      const front=radius*1.18+(3-j)*depth;
      mesh(g,box,j===1?white:stone,0,height*.5,front,1.72-.075*j,height,.29);
      mesh(g,box,gold,0,height-.007,front+.144,1.65-.075*j,.014,.017);
    }
    const room=group(g,0,plinth,0);room.rotation.y=turn;
    const points=Array.from({length:6},(_,j)=>{
      const a=(j+.5)*tau/6;return [radius*Math.sin(a),radius*Math.cos(a)];
    });
    points.forEach(([x,z])=>column(room,x,z,baseH));
    for(let j=0;j<points.length;j++){
      const [x,z]=points[j],[p,q]=points[(j+1)%points.length];
      const abut=group(room,(x+p)/2,1.25,(z+q)/2);
      abut.rotation.y=-Math.atan2(q-z,p-x);
      archBand(abut,radius*.365,radius*.51,.20,.01,stone);
      archBand(abut,radius*.38,radius*.413,.23,.012,gold);
      crest(abut,0,radius*.51+.006,.16,.34,m,true);
    }
    if(drapes){
      const curtains=group(room,0,.076,radius*.83,.74);
      curtain(curtains,-1,baseH*1.13);curtain(curtains,1,baseH*1.13);
    }
    profile(room,[[radius*.96,baseH-.16],[radius*1.09,baseH-.03],[radius*1.08,baseH+.08],[radius*1.02,baseH+.13]],stone);
    dome(group(room,0,baseH+.095,0),radius*1.052,radius*.82);
    chandelier(room,baseH-.61);
  }

  function waterSteps(g){
    profile(g,[[0,-.42],[1.68,-.42],[1.69,.06],[1.54,.18],[1.43,.21],[1.25,.04],[0,.04]],stone);
    hoop(g,1.65,.095,gold,.028);
    profile(g,[[0,.121],[1.48,.121]],basinWater);
    for(const [r,y] of [[.98,.49],[.51,.94]]){
      profile(g,[[0,y-.38],[r*.45,y-.36],[r*.67,y-.12],[r*.98,y],[r*.98,y+.078],[r*.87,y+.082],[r*.82,y+.027],[0,y+.027]],stone);
      hoop(g,r*.975,y+.043,gold,.019);
      profile(g,[[0,y+.061],[r*.89,y+.061]],basinWater);
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        const flowLine=[[r*.88,y+.06],[r*1.01,y+.055],[r*1.045,y-.045],[r*1.11,y-.20],[r*1.17,y-.38]];
        tube(g,flowLine.map(([r,y])=>[r*Math.sin(a),y,r*Math.cos(a)]),.024,basinWater);
      }
    }
    mesh(g,moonGeo,gold,0,1.09,.01,.58);
    mesh(g,gemGeo,skyBlue,0,1.04,.10,.079,.12,.064);
    for(let j=0;j<8;j++){
      const a=tau*j/8,x=1.40*Math.sin(a),z=1.40*Math.cos(a);
      mesh(g,gemGeo,m.amethyst,x,.23,z,.045,.086,.055);
    }
  }

  function roseWalls(g){
    profile(g,[[0,-.17],[.97,-.17],[.99,.012],[.89,.12],[.90,.34],[1.04,.55],[1.07,.72],[.99,.78]],warm);
    for(const [r,y] of [[.96,.07],[1.065,.68],[1.069,.736]])hoop(g,r,y,gold,.018);
    flowerBed(g,.96,.77,.57,132,64);
  }

  function gallery(g,terrace=false){
    const length=3.46;
    mesh(g,box,stone,0,-.17,0,length+.45,.46,1.48);
    mesh(g,box,warm,0,.062,0,length+.50,.09,1.52);
    mesh(g,box,gold,0,.102,.755,length+.47,.014,.019);
    for(const x of [-1.52,0,1.52])column(g,x,0,2.0);
    for(const x of [-.76,.76]){
      const row=group(g,x,0,.074);
      archBand(row,.59,.78,.28,1.27,stone);
      archBand(row,.605,.650,.31,1.27,gold);
      crest(row,0,2.075,.19,.38,m,true);
      if(!terrace)curtain(group(row,0,.18,-.07,.60),x>0?1:-1,2.02);
    }
    mesh(g,box,stone,0,2.10,0,length+.25,.19,.68);
    mesh(g,box,gold,0,2.12,.346,length+.19,.027,.02);
    if(terrace){
      for(const x of [-1.32,-.90,-.48,0,.48,.90,1.32]){
        profile(g,[[.073,0],[.082,.054],[.053,.11],[.041,.19],[.068,.26],[.082,.34]],stone,x,.13,.56);
      }
      mesh(g,box,stone,0,.49,.56,length-.22,.075,.22);
      mesh(g,box,gold,0,.537,.56,length-.22,.020,.20);
    }
    for(const sign of [-1,1]){
      const edge=group(g,sign*1.58,2.105,.015,.52);
      flowerBed(edge,.85,.11,.44,64,28);
    }
  }

  function terracePool(g){
    gallery(group(g,0,.27,-1.50,1.03),true);
    for(const [x,z,r] of [[-.67,-.16,.67],[.42,.84,.83]]){
      const bowl=group(g,x,0,z,r);
      profile(bowl,[[0,-.30],[1.04,-.30],[1.09,.10],[1.04,.26],[.96,.29],[.86,.19],[0,.16]],stone);
      hoop(bowl,1.035,.243,gold,.024);
      profile(bowl,[[0,.211],[.955,.211]],basinWater);
      for(let j=0;j<5;j++){
        const a=tau*j/5;
        const jet=[[.19,.65],[.40,.76],[.55,.61],[.64,.225]];
        tube(bowl,jet.map(([r,y])=>[r*Math.sin(a),y,r*Math.cos(a)]),.018,basinWater);
      }
      profile(bowl,[[.175,.17],[.20,.26],[.09,.43],[.06,.65]],gold);
    }
    // Split the descending water across two real supporting sills.
    const foam=new T.MeshStandardMaterial({color:0xc2f5ee,emissive:0x264f52,
      transparent:true,opacity:.72,roughness:.62,depthWrite:false});
    for(const [x,z,height,span] of [[-.67,-.63,.93,.69],[.40,.30,.53,.57]]){
      mesh(g,box,stone,x,height*.40,z-.20,span+.16,height*.82,.42);
      mesh(g,box,stone,x,height*.90,z-.02,span+.11,.12,.19);
      const sheet=new T.PlaneGeometry(span,height,12,8),p=sheet.getAttribute('position');
      for(let j=0;j<p.count;j++){
        const yy=p.getY(j)/height+.5,xx=p.getX(j)/span+.5;
        p.setZ(j,.14*(1-yy)**2+.019*Math.sin(xx*31.4));
      }
      sheet.computeVertexNormals();
      const drop=mesh(g,sheet,fall,x,.14+height*.48,z+.10);
      drop.renderOrder=7;
      for(let j=0;j<7;j++){
        const u=(j-3)/7;
        const splash=mesh(g,sphere,foam,x+u*span,.169,z+.272+.025*Math.cos(j),.073,.022,.046);
        splash.renderOrder=8;
      }
    }
    for(const side of [-1,1]){
      const p=group(g,side*1.58,0,.39,.62);
      roseWalls(p);platformLantern(g,side*1.35,.20,1.24,m);
    }
  }

  function belvedere(g){
    pavilion(group(g,0,0,-.64),{radius:1.75,plinth:.66,baseH:2.08,turn:0});
    for(const side of [-1,1]){
      const arm=group(g,side*1.98,-.015,.64,.65);
      arm.rotation.y=side*.82;
      gallery(arm,true);
      roseWalls(group(g,side*1.53,0,1.20,.67));
      platformLantern(g,side*1.12,-.008,1.6,m);
    }
  }

  function dressEntrance(){
    const first=stops[0],x=first.x,z=first.z;
    const original=kit.entrancePavilion;
    if(original){
      const royal=group(world,original.position.x,original.position.y,original.position.z,1.06);
      royal.name='Saffierpaviljoen · zichtpunt door de Tuinpoort';
      original.visible=false;
      pavilion(royal,{radius:1.67,plinth:.37,baseH:2.35,turn:.05});
      batchDetails(royal,true,true);
    }
    for(const side of [-1,1]){
      const px=x-.35+side*2.42,pz=z-2.88;
      const p=group(world,px,height(px,pz)-.02,pz);
      p.name='Tuinpoort · vergulde hoektoren';
      profile(p,[[.47,-.20],[.51,-.03],[.50,.10],[.35,.22],[.34,2.89],[.40,3.06],[.49,3.17],[0,3.17]],stone);
      for(const y of [.14,.27,2.93,3.05,3.17])hoop(p,.49,y,gold,.025);
      dome(group(p,0,3.17,0),.49,.62);
      mesh(p,moonGeo,gold,0,2.77,.442,.34);
      batchDetails(p,true,true);
    }
  }

  function clearRingEdges(){
    world.updateMatrixWorld(true);
    const matrix=new T.Matrix4(),localCenter=V(),worldCenter=V(),next=V(),scale=V();
    const rotation=new T.Quaternion(),box=new T.Box3();
    const pairs=[
      [0,'Buxus en bladeren langs de tuinpoort'],[0,'Bloesemtwijgen 2'],[15,'Beplante route 15'],
    ];
    for(const [index,name] of pairs){
      const pad=stops[index],object=world.getObjectByName(name);
      object?.traverse(bank=>{
        if(!bank.isInstancedMesh||bank.material.transparent)return;
        if(!bank.geometry.boundingBox)bank.geometry.computeBoundingBox();
        const inverse=bank.matrixWorld.clone().invert();
        for(let i=0;i<bank.count;i++){
          bank.getMatrixAt(i,matrix);
          matrix.decompose(localCenter,rotation,scale);
          worldCenter.copy(localCenter).applyMatrix4(bank.matrixWorld);
          const dx=worldCenter.x-pad.x,dz=worldCenter.z-pad.z,r=Math.hypot(dx,dz);
          if(r<1.46||r>2.42)continue;
          box.copy(bank.geometry.boundingBox).applyMatrix4(new T.Matrix4().multiplyMatrices(bank.matrixWorld,matrix));
          if(box.max.y<pad.y-.075||box.min.y>pad.y+.26)continue;
          const closeX=Math.max(0,box.min.x-pad.x,pad.x-box.max.x);
          const closeZ=Math.max(0,box.min.z-pad.z,pad.z-box.max.z);
          const gap=1.745-Math.hypot(closeX,closeZ);
          if(gap<=0||gap>.42)continue;
          next.set(worldCenter.x+dx/r*(gap+.06),worldCenter.y,worldCenter.z+dz/r*(gap+.06));
          localCenter.copy(next.applyMatrix4(inverse));
          bank.setMatrixAt(i,matrix.compose(localCenter,rotation,scale));
          bank.instanceMatrix.needsUpdate=true;
        }
        bank.computeBoundingSphere();
        bank.computeBoundingBox();
      });
    }
  }

  return {
    recipes:{
      sapphirePavilion:g=>pavilion(g),
      silkLoggia:g=>gallery(g),
      moonTerraces:g=>terracePool(g),
      crownBelvedere:g=>belvedere(g),
      moonWater:g=>waterSteps(g),
      blossomUrn:g=>roseWalls(g),
    },
    foreground:{
      1:[['silkLoggia',-4.21,-.78,.91,1.01],['blossomUrn',3.24,1.73,.85],['blossomUrn',-3.60,2.12,.84]],
      2:[['moonWater',-3.62,.12,1.06,-.4],['blossomUrn',3.3,1.30,1.03]],
      3:[['silkLoggia',3.98,-1.09,1.04,-1.04],['blossomUrn',-3.05,1.6,.89]],
      4:[['sapphirePavilion',-4.26,-1.86,.95,.93],['blossomUrn',3.26,-.96,.96]],
      5:[['silkLoggia',3.72,-.81,.98,-1.08],['moonWater',-3.45,-1.73,.69]],
      6:[['silkLoggia',-4.18,-.85,.98,.84],['blossomUrn',2.92,-1.01,.92]],
      7:[['sapphirePavilion',4.54,-2.09,.92,-.92],['blossomUrn',-3.26,1.36,.98]],
      8:[['moonWater',-3.21,-1.17,.77],['blossomUrn',3.08,.82,1.04]],
      9:[['silkLoggia',-4.13,-1.51,1.08,1.08],['blossomUrn',3.16,1.03,.82]],
      10:[['sapphirePavilion',4.62,-2.28,1,-1.05],['blossomUrn',-3.06,1.11,1.08]],
      11:[['moonTerraces',-4.47,-2.06,1.07,.91],['blossomUrn',3.28,-.85,.78]],
      12:[['moonWater',3.55,-1.42,.99],['silkLoggia',-4.08,.32,.80,.85]],
      13:[['silkLoggia',-4.17,-2.04,1.01,1.18],['blossomUrn',2.98,1.13,.91]],
      14:[['sapphirePavilion',3.83,-2.14,1.04,-1.14],['moonWater',-3.7,-1.17,.90]],
      15:[['moonTerraces',-4.2,-1.98,.97,1.1],['blossomUrn',3.11,.87,.94]],
      16:[['silkLoggia',4.02,-.88,1.06,-.93],['blossomUrn',-3.14,1.12,1.04]],
      17:[['moonTerraces',3.92,-1.48,1.16,-.92],['blossomUrn',-2.98,1.11,.9]],
      18:[['crownBelvedere',-4.83,-1.71,.96,.90],['moonWater',3.17,-1.43,.93],['blossomUrn',3.0,1.6,.92]],
    },
    vistas:{19:{crownBelvedere:[-17.85,-31.50]}},
    replace:{4:['pavilion'],5:['gemLoggia'],6:['roseBerceau'],10:['royalPavilion'],11:['cascade'],
      12:['lilySteps'],14:['rotunda'],15:['spring'],17:['quay'],18:['gemLoggia','silkGallery']},
    footprint:{sapphirePavilion:2.08,moonWater:1.72,blossomUrn:1.12,silkLoggia:1.93,
      moonTerraces:2.11,crownBelvedere:3.42},
    road:violet,dressEntrance,clearRingEdges,update(t){flow.value=t;},
  };
}
