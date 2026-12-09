// Sample the rendered frame synchronously, before the drawing buffer is cleared.
export function sampleFrame(renderer) {
  const gl=renderer.getContext(), samples=new Uint8Array(4), values=[];
  const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
  for(let y=1;y<=7;y++)for(let x=1;x<=7;x++){
    gl.readPixels(Math.floor(width*x/8),Math.floor(height*y/8),1,1,gl.RGBA,gl.UNSIGNED_BYTE,samples);
    values.push([...samples]);
  }
  return summarizePixels(values);
}

export function summarizePixels(values) {
  const drawn=values.filter(pixel=>pixel[3]>120);
  const bright=drawn.filter(pixel=>Math.max(...pixel.slice(0,3))>28);
  return {drawn:drawn.length,bright:bright.length,
    luminance:Math.round(bright.reduce((sum,[r,g,b])=>sum+.213*r+.715*g+.072*b,0)/Math.max(1,bright.length)),
    visible:bright.length>0};
}

// Queue one strip per sampled row immediately after the world render. Await the
// fence outside the input loop, without a second render or a per-pixel GPU sync.
export async function inspectPresentedFrame(renderer,{deadlineMs=10000}={}) {
  const gl=renderer.getContext();
  const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
  const row=width*4;
  const bytes=new Uint8Array(row*7);
  const buffer=gl.createBuffer();
  if(!buffer)throw Error('Geen pixelbuffer beschikbaar');
  const previous=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
  let fence;
  try{
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes.byteLength,gl.STREAM_READ);
    for(let i=0;i<7;i++)gl.readPixels(0,Math.floor(height*(i+1)/8),width,1,gl.RGBA,gl.UNSIGNED_BYTE,row*i);
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    if(!fence)throw Error('GPU-signaal ontbreekt');
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,previous);
    const deadline=performance.now()+deadlineMs;
    for(;;){
      const state=gl.clientWaitSync(fence,0,0);
      if(state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED)break;
      if(state===gl.WAIT_FAILED||gl.isContextLost()||performance.now()>=deadline)
        throw Error('Eerste 3D-beeld kon niet worden gecontroleerd');
      await new Promise(resolve=>setTimeout(resolve,16));
    }
    const last=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);
    try {gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,bytes);}
    finally {gl.bindBuffer(gl.PIXEL_PACK_BUFFER,last);}
    const pixels=[];
    for(let y=0;y<7;y++)for(let x=1;x<=7;x++){
      const offset=row*y+4*Math.floor(width*x/8);
      pixels.push(bytes.subarray(offset,offset+4));
    }
    return summarizePixels(pixels);
  }finally{
    if(gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)===buffer)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,previous);
    if(fence)gl.deleteSync(fence);
    gl.deleteBuffer(buffer);
  }
}

export function renderRecovery(renderer,{note,notice=()=>{}}) {
  const canvas=renderer.domElement, gl=renderer.getContext();
  let state='ready',current=null,serial=0,handlers,synthetic,settle,deadline,scheduled=0;
  const views=new Set();
  function finish(ok,message) {
    clearTimeout(deadline);
    state=ok?'ready':'failed';
    const result={...current,state,message};
    note(ok?'weergave hervat':'weergaveherstel geblokkeerd',message,result);
    if(ok)handlers?.ready?.();
    notice(state,message);
    for(const view of views)view(state,message);
    settle?.(result);
    settle=null;
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    clearTimeout(deadline);
    current={generation:++serial,origin:synthetic?.origin??'onverwacht',phase:synthetic?.phase??handlers?.phase?.()??'laden'};
    state='lost';
    note('contextverlies',event.statusMessage||'WebGL-context verloren',current);
    const message='De 3D-weergave wordt hersteld…';
    notice(state,message);for(const view of views)view(state,message);
    deadline=setTimeout(()=>finish(false,'Wachten op WebGL-herstel. Je spelstatus is nog actief.'),12000);
  });
  function verifyWhenReady(){
    const generation=serial;
    if(!handlers||scheduled===generation)return;
    scheduled=generation;
    requestAnimationFrame(async()=>{
      const active=()=>generation===serial&&!gl.isContextLost();
      try{
        for(const fallback of [false,true]){
          if(!active())return;
          handlers.reset(fallback);
          const sample=await handlers.verify();
          if(!active())return;
          note('herstelbeeld',sample.visible?'Beeldcontrole geslaagd':'Donkere of ontbrekende uitvoer',{...current,fallback,sample});
          if(sample.visible){finish(true,fallback?'Gecontroleerde reserveweergave actief.':'3D-weergave hersteld.');return;}
        }
        finish(false,'De 3D-uitvoer bleef onvolledig. Heropen de preview om verder te spelen.');
      }catch(error){if(active())finish(false,error.message);}
    });
  }
  canvas.addEventListener('webglcontextrestored',()=>{
    clearTimeout(deadline);
    state='restoring';
    note('context hersteld','WebGL-context beschikbaar. Spelweergave wordt gecontroleerd.',current);
    const message='De materialen worden gecontroleerd…';
    notice(state,message);for(const view of views)view(state,message);
    verifyWhenReady();
  });
  return {
    get state(){return state;},
    get blocked(){return state!=='ready'||gl.isContextLost();},
    configure(value){handlers=value;if(state==='restoring')verifyWhenReady();},
    onState(view){views.add(view);return ()=>views.delete(view);},
    async simulate(phase,measureBefore) {
      if(synthetic||state!=='ready')throw Error('Een contextproef is al actief of de renderer wacht op herstel.');
      const extension=gl.getExtension('WEBGL_lose_context');
      if(!extension)return {phase,skipped:'WEBGL_lose_context ontbreekt'};
      const before=measureBefore?.();
      synthetic={origin:'bewuste simulatie',phase};
      const waiter=new Promise(resolve=>{settle=resolve;});
      note('contextproef aangevraagd',phase,synthetic);
      let timeout,overall;
      try{
        extension.loseContext();
        const requestRestore=()=>{
          if(state==='lost')extension.restoreContext();
          else if(state==='ready')timeout=setTimeout(requestRestore,80);
        };
        timeout=setTimeout(requestRestore,240);
        const result=await Promise.race([waiter,new Promise(resolve=>{
          overall=setTimeout(()=>resolve({phase,state:'timeout'}),18000);
        })]);
        return {...result,before};
      }finally{clearTimeout(timeout);clearTimeout(overall);synthetic=null;settle=null;}
    },
  };
}
