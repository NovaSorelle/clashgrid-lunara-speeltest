import * as T from 'three';

export async function prepareGardenView(renderer,world,view,target=renderer.getRenderTarget(),extras=[]){
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return false;
  const previous=renderer.getRenderTarget();
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
  const outside=[];
  world.updateMatrixWorld(true);
  world.traverseVisible(object=>{
    if((object.isMesh||object.isPoints)&&object.frustumCulled&&!frustum.intersectsObject(object)){
      object.visible=false;outside.push(object);
    }
  });
  // The Three.js compiler traverses invisible meshes too. Include just the first route's
  // two transient FX renderables in that same compilation without showing them in the game.
  for(const object of extras)world.add(object);
  renderer.setRenderTarget(target);
  try{await renderer.compileAsync(world,view);}
  finally{
    renderer.setRenderTarget(previous);
    for(const object of extras)world.remove(object);
    outside.forEach(object=>{object.visible=true;});
  }
  return true;
}

// The world is drawn once. Bright HDR fragments feed two optically different
// blur radii. Text and interactive HUD artwork stay at the browser's resolution.
export function gardenBloom(renderer,limitGlints=false){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
  const scene=new T.Scene(),camera=new T.Camera(),triangle=new T.BufferGeometry();
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const vertex='varying vec2 uv0;void main(){uv0=.5*position.xy+.5;gl_Position=vec4(position,1.);}';
  const pass=(fragment,uniforms,toneMapped=false)=>new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
    toneMapped,vertexShader:vertex,fragmentShader:fragment});
  const fullscreen=new T.Mesh(triangle);fullscreen.frustumCulled=false;scene.add(fullscreen);
  const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer,generateMipmaps:false});
  const hdr=target(true),narrow=target(),wide=target();
  const gl=renderer.getContext();
  const supported=document.body.hasAttribute('data-twintig')
    ? Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)).filter(n=>n<=2)
    : [Math.min(2,renderer.capabilities.maxSamples)];
  const normalSamples=Math.max(0,...supported);
  hdr.samples=normalSamples;
  const blur=pass(`uniform sampler2D source;uniform vec2 texel;uniform float extract;varying vec2 uv0;
    vec3 tap(vec2 p){vec3 c=texture2D(source,p).rgb;float v=max(max(c.r,c.g),c.b);
      // Bound the energy of an isolated mirror glint before downsampling it.
      // Keep the chroma and the full-resolution beauty pass intact.
      ${limitGlints?'c*=min(1.,5.5/max(.001,v));':''}
      return c*mix(1.,smoothstep(1.38,3.8,v),extract);}
    void main(){vec2 r=texel;
      vec3 s=tap(uv0)*.20;
      s+=(tap(uv0+r*vec2(1.,1.))+tap(uv0+r*vec2(1.,-1.))+tap(uv0+r*vec2(-1.,1.))+tap(uv0-r))*.14;
      s+=(tap(uv0+r*vec2(2.,0.))+tap(uv0-r*vec2(2.,0.))+tap(uv0+r*vec2(0.,2.))+tap(uv0-r*vec2(0.,2.)))*.06;
      gl_FragColor=vec4(s,1.);
    }`,{source:{value:null},texel:{value:new T.Vector2()},extract:{value:1}});
  const final=pass(`uniform sampler2D beauty,core,veil;uniform float amount;varying vec2 uv0;
    void main(){vec4 base=texture2D(beauty,uv0);vec3 c=texture2D(core,uv0).rgb*.18+texture2D(veil,uv0).rgb*.32;
      gl_FragColor=vec4(base.rgb+amount*c,base.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,{beauty:{value:hdr.texture},core:{value:narrow.texture},veil:{value:wide.texture},amount:{value:.70}},true);
  const size=new T.Vector2();
  return {
    release(){hdr.setSize(1,1);narrow.setSize(1,1);wide.setSize(1,1);},
    dispose(){hdr.dispose();narrow.dispose();wide.dispose();triangle.dispose();blur.dispose();final.dispose();},
    allocation(){return hdr.width*hdr.height*(12+12*hdr.samples)+(narrow.width*narrow.height+wide.width*wide.height)*8;},
    prepare(world,view,extras){return prepareGardenView(renderer,world,view,hdr,extras);},
    render(world,view,charge,reduced,efficient=false){
      renderer.getDrawingBufferSize(size);
      const samples=efficient?0:normalSamples;
      if(hdr.samples!==samples){hdr.samples=samples;hdr.dispose();}
      if(hdr.width!==size.x||hdr.height!==size.y){
        hdr.setSize(size.x,size.y);
        narrow.setSize(Math.max(1,size.x>>2),Math.max(1,size.y>>2));
        wide.setSize(Math.max(1,size.x>>3),Math.max(1,size.y>>3));
      }
      renderer.setRenderTarget(hdr);renderer.render(world,view);
      const info={...renderer.info.render};
      fullscreen.material=blur;
      blur.uniforms.source.value=hdr.texture;blur.uniforms.texel.value.set(1.4/size.x,1.4/size.y);blur.uniforms.extract.value=1;
      renderer.setRenderTarget(narrow);renderer.render(scene,camera);
      blur.uniforms.source.value=narrow.texture;blur.uniforms.texel.value.set(2.4/narrow.width,2.4/narrow.height);blur.uniforms.extract.value=0;
      renderer.setRenderTarget(wide);renderer.render(scene,camera);
      fullscreen.material=final;final.uniforms.amount.value=(.51+.23*charge)*(reduced?.64:1);
      renderer.setRenderTarget(null);renderer.render(scene,camera);
      return info;
    }
  };
}
