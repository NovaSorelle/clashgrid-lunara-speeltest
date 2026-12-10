import * as T from 'three';
import {renderRecovery} from './render-recovery.js';

const sessions = new WeakMap();
const profiles = Object.freeze({
  'desktop-high': { label: 'Desktop High', scale: 1.5, bloom: true, antialias: true, lod:[26,46], shadow:1024, motion:32 },
  'mobile-high': { label: 'Mobile High', scale: 1.16, bloom: true, antialias: true, lod:[12,23], shadow:1024, motion:28 },
  'mobile-balanced': { label: 'Mobile Balanced', scale: 1, bloom: false, antialias: true, lod:[7.5,15], shadow:768, motion:23 },
  'mobile-performance': { label: 'Mobile Performance', scale: .88, bloom: false, antialias: false, lod:[4.8,10.5], shadow:512, motion:16 },
  'compatibiliteit': { label: 'Compatibiliteitsmodus', scale: 1, bloom: false, antialias: false, lod:[6.5,13], shadow:768, motion:20 },
});

function pixelProbe(gl) {
  const live = { texture: [], framebuffer: [], shader: [], program: [] };
  const keep = (kind, thing) => (live[kind].push(thing), thing);
  function target(format, type, data, width = 2) {
    const texture = keep('texture', gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, width, width, 0, gl.RGBA, type, data);
    const framebuffer = keep('framebuffer', gl.createFramebuffer());
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, framebuffer, status: gl.checkFramebufferStatus(gl.FRAMEBUFFER) };
  }
  const shader = (type, text) => {
    const s = keep('shader', gl.createShader(type));
    gl.shaderSource(s, '#version 300 es\n' + text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const debug = { rgba8: false, halfSample: false, halfTarget: false, floatSample: false, floatTarget: false, messages: [] };
  const begin = gl.getParameter(gl.VIEWPORT);
  try {
    const out = target(gl.RGBA8, gl.UNSIGNED_BYTE, null, 1);
    if (out.status !== gl.FRAMEBUFFER_COMPLETE) throw Error('RGBA8-framebuffer onvolledig');
    const program = keep('program', gl.createProgram());
    gl.attachShader(program, shader(gl.VERTEX_SHADER, 'void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.); }'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision highp float; uniform sampler2D image; out vec4 paint; void main(){paint=texture(image,vec2(.5));}'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const read = new Uint8Array(4);
    function sample(source) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.framebuffer);
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.viewport(0, 0, 1, 1);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, read);
      return [...read];
    }
    const pattern = (dark, bright, alpha) => [dark,bright,dark,alpha, bright,dark,bright,alpha, dark,bright,dark,alpha, bright,dark,bright,alpha];
    const good = pixel => pixel.slice(0,3).every(n => n >= 119 && n <= 136) && pixel[3] >= 250;
    const canColorFloat = Boolean(gl.getExtension('EXT_color_buffer_float'));
    gl.getExtension('OES_texture_float_linear');
    debug.rgba8 = good(sample(target(gl.RGBA8, gl.UNSIGNED_BYTE, new Uint8Array(pattern(64,192,255)))));
    for (const [prefix, format, type, data] of [
      ['half', gl.RGBA16F, gl.HALF_FLOAT, new Uint16Array(pattern(0x3400,0x3a00,0x3c00))],
      ['float', gl.RGBA32F, gl.FLOAT, new Float32Array(pattern(.25,.75,1))],
    ]) {
      const source = target(format, type, data);
      debug[prefix+'Sample'] = good(sample(source));
      if (canColorFloat && source.status === gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, source.framebuffer);
        gl.clearColor(.39,.55,.72,1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const [r,g,b,a] = sample(source);
        debug[prefix+'Target'] = Math.abs(r-99)<4 && Math.abs(g-140)<4 && Math.abs(b-184)<4 && a>=250;
      }
    }
    for(let i=0;i<8;i++){
      const code=gl.getError();if(code===gl.NO_ERROR)break;
      debug.messages.push('WebGL-proefcode 0x'+code.toString(16));
    }
  } catch (error) {
    debug.messages.push(String(error.message??error));
  } finally {
    gl.useProgram(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(...begin);
    gl.clearColor(0, 0, 0, 0);
    for (const [kind, things] of Object.entries(live)) {
      const method='delete'+kind[0].toUpperCase()+kind.slice(1);
      for (const thing of things) gl[method](thing);
    }
  }
  return debug;
}

export function probeWebP() {
  return new Promise(resolve => {
    const image = new Image();
    const timer=setTimeout(()=>resolve(false),1800);
    image.onerror=()=>{clearTimeout(timer);resolve(false);};
    image.onload=()=>{
      clearTimeout(timer);
      try {
        const canvas=document.createElement('canvas');canvas.width=canvas.height=2;
        const context=canvas.getContext('2d');context.drawImage(image,0,0);
        const [r,g,b,a]=context.getImageData(0,0,1,1).data;
        resolve(r>112&&r<142&&g>34&&g<67&&b>174&&b<205&&a===255);
      } catch { resolve(false); }
    };
    image.src='data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQmf7Vt/+BiOh/AAA=';
  });
}

export function compatibleRenderer({developer=false, selectable=false, requested, mobile, probeRoot, live=false, journal=null, recover=false, mobileAssets=false}) {
  const requestedProfile=(developer||selectable)&&Object.hasOwn(profiles,requested)?requested:null;
  const initial=requestedProfile??(mobile?'mobile-balanced':'desktop-high');
  const canvas=document.createElement('canvas');
  const antialias=live?!mobile:profiles[initial].antialias;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias});
  if(!gl)throw Error('WebGL 2 is op dit toestel niet beschikbaar.');
  const pixels=pixelProbe(gl);
  const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
  const maxTextureSize=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const hdr=Boolean(pixels.halfSample&&pixels.halfTarget);
  const supported=hdr&&pixels.rgba8&&precision?.precision>0;
  let id=supported?initial:'compatibiliteit',bloomHeld=false;
  let profile=profiles[id];
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias});
  const extensions=(gl.getSupportedExtensions()??[]).sort();
  const report={requested:requestedProfile, profile:id, label:profile.label, gl:gl.getParameter(gl.VERSION),
    shadingLanguage:gl.getParameter(gl.SHADING_LANGUAGE_VERSION), precision:precision?.precision??0,
    maxTextureSize,maxRenderbuffer:gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), textureUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
    extensions,pixels,format:{hdrBloom:profile.bloom&&hdr, environment:'Gebakken lineair sRGB CubeUV · RGBA8, radiantie ×8',
      shadows:'PCF',toneMapping:'ACES Filmic',output:'sRGB',defaultFramebufferMSAA:antialias}, events:[], lost:false};
  const note=(kind,message,{phase:scenario,...details}={})=>{
    if(report.events.length>=80)report.events.shift();
    report.events.push({kind,message:String(message).slice(0,1400),ms:Math.round(performance.now()),...details,scenario});
    journal?.mark(kind,{message:String(message).slice(0,256),...details,scenario});
  };
  const shaderError=renderer.debug.onShaderError;
  renderer.debug.onShaderError=(ctx,program,vertex,fragment)=>{
    note('shader',[ctx.getProgramInfoLog(program),ctx.getShaderInfoLog(vertex),ctx.getShaderInfoLog(fragment)].filter(Boolean).join('\n'));
    if(shaderError)shaderError(ctx,program,vertex,fragment);
    else console.error('CLASHGRID shader',report.events.at(-1)?.message);
  };
  const recovery=recover?renderRecovery(renderer,{note,notice(state){
    report.lost=state==='lost';report.recoveryState=state;
  }}):null;
  if(!recovery)canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();report.lost=true;note('contextverlies',event.statusMessage||'WebGL-context verloren');
  });
  if(!recovery)canvas.addEventListener('webglcontextrestored',()=>{
    report.lost=false;note('context hersteld','WebGL-context hersteld');
  });
  window.addEventListener('error',event=>{
    if(event.target instanceof HTMLImageElement)note('textuur',event.target.currentSrc||event.target.src);
    else if(event.message)note('script',event.message);
  },true);
  window.addEventListener('unhandledrejection',event=>note('laden',event.reason?.message??event.reason));
  const priorLoadingError=T.DefaultLoadingManager.onError;
  T.DefaultLoadingManager.onError=url=>{
    note(/\.(png|webp|jpe?g|ktx2|hdr)(?:\?|$)|^blob:/i.test(url)?'textuur':'asset laden',url);
    priorLoadingError?.(url);
  };
  const probes=new Map(), patched=new WeakSet();
  const mapRoot=new URL(probeRoot,location.href);
  const generatedLights=new Set();
  function probe(name) {
    if(!probes.has(name))probes.set(name,new T.TextureLoader().loadAsync(new URL(name+'.png',mapRoot).href).then(map=>{
      map.colorSpace=T.SRGBColorSpace;
      map.mapping=T.CubeUVReflectionMapping;
      map.flipY=false;
      map.generateMipmaps=false;
      map.minFilter=map.magFilter=T.LinearFilter;
      map.needsUpdate=true;
      generatedLights.add(map);
      return map;
    }).catch(error=>{probes.delete(name);note('lichtprobe',name);throw error;}));
    return probes.get(name);
  }
  const environmentChunk=T.ShaderChunk.envmap_physical_pars_fragment.replaceAll('* envMapIntensity;', '* envMapIntensity * 8.;');
  function prepareScene(scene,environment=scene.environment) {
    scene.traverse(object=>{
      for(const material of [object.material].flat()){
        if(!material?.isMeshStandardMaterial||patched.has(material)||!generatedLights.has(material.envMap??environment))continue;
        const previous=material.onBeforeCompile, key=material.customProgramCacheKey();
        material.onBeforeCompile=function(shader,ctx){
          previous.call(this,shader,ctx);
          shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',environmentChunk);
        };
        material.customProgramCacheKey=()=>key+'|cubeuv-srgb-gain8';
        material.needsUpdate=true;
        patched.add(material);
      }
    });
  }
  async function inspectPbr(){
    const environment=await probe('studio');
    const scene=new T.Scene();scene.environment=environment;scene.environmentIntensity=.58;
    const camera=new T.OrthographicCamera(-1,1,.5,-.5,.1,8);
    camera.position.z=3;
    const shape=new T.SphereGeometry(.39,20,12);
    const wool=new T.MeshStandardMaterial({color:0xffffff,roughness:.72});
    const gold=new T.MeshStandardMaterial({color:0xffbe64,metalness:.90,roughness:.30});
    [[wool,-.5],[gold,.5]].forEach(([material,x])=>{
      const sphere=new T.Mesh(shape,material);sphere.position.x=x;scene.add(sphere);
    });
    prepareScene(scene);
    const target=new T.WebGLRenderTarget(32,16,{type:T.UnsignedByteType});
    const previous=renderer.getRenderTarget();
    const read=()=>{
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      return [8,24].map(x=>{
        const pixel=new Uint8Array(4);renderer.readRenderTargetPixels(target,x,8,1,1,pixel);return [...pixel];
      });
    };
    try{
      const [white,goldReflect]=read();
      scene.environment=null;
      const key=new T.DirectionalLight(0xffedcd,2.4);key.position.set(1,2,3);
      scene.add(key,new T.HemisphereLight(0xe4eeff,0xa189a0,.8));
      const [whiteDirect]=read();
      report.pbr={white,goldReflect,whiteDirect,visible:[white,goldReflect,whiteDirect].every(pixel=>Math.max(...pixel.slice(0,3))>28)};
      if(!report.pbr.visible)note('PBR-uitvoer','De testkleur uit directe belichting of de lichtprobe bleef donker.');
      return report.pbr;
    }finally{
      renderer.setRenderTarget(previous);target.dispose();shape.dispose();wool.dispose();gold.dispose();
    }
  }
  const limitRatio=()=>Math.min(devicePixelRatio,profile.scale,maxTextureSize/Math.max(1,innerWidth,innerHeight));
  let baseRatio=limitRatio();
  const supportsWebP=probeWebP().then(result=>(report.format.webp=result,result));
  const compressedTextures=extensions.some(name=>/^WEBGL_compressed_texture_(astc|etc|s3tc|pvrtc)$/.test(name));
  let ratio=baseRatio;
  const listeners=new Set();
  const pipeline={renderer,report,note,probe,prepareScene,inspectPbr,supportsWebP,profiles,compressedTextures,live,journal,recovery,mobileAssets,
    get id(){return id;},get profile(){return profile;},get baseRatio(){return baseRatio;},
    get bloom(){return report.format.hdrBloom;},
    holdBloom(){bloomHeld=true;report.format.hdrBloom=false;},
    onProfile(change){listeners.add(change);return ()=>listeners.delete(change);},
    switchProfile(request){
      if(!live||!developer||recovery?.blocked)return false;
      const selected=Object.hasOwn(profiles,request)?request:mobile?'mobile-balanced':'desktop-high';
      const next=supported?selected:'compatibiliteit';
      report.requested=request||null;
      if(id===next)return false;
      const before=id;
      id=next;profile=profiles[id];baseRatio=limitRatio();ratio=baseRatio;
      Object.assign(report,{profile:id,label:profile.label});
      report.format.hdrBloom=profile.bloom&&hdr&&!bloomHeld;
      journal?.mark('profielwissel',{before,after:id});
      for(const listener of listeners)listener(profile,before);
      pipeline.applyScale();return true;
    },
    applyScale(){if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);},
    tune(samples){
      if(id!=='mobile-performance'||samples<3)return;
      ratio=Math.max(.65,Math.min(baseRatio,ratio+(samples<29?-.06:samples>47?.04:0)));
    },
  };
  sessions.set(renderer,pipeline);
  return pipeline;
}

export function renderCompatibility(renderer){return sessions.get(renderer);}
