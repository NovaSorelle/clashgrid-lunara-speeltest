export function environmentalAudio(feedback,transition){
  let active=0,activeMusic=0,graph,layers=[],worldVisible=true,chords,waterDistance=10;
  const tune=[[48,55,60,63,67,70,72,75],[50,57,62,65,69,72,74,77]];
  const gain=(audio,value,bus)=>{const node=audio.createGain();node.gain.value=value;node.connect(bus);return node};
  function ambient(audio,index,bus){
    const seconds=transition?29:18;
    if (document.body.hasAttribute('data-iphone-eindproef')) {
      void import('./ambient-delivery.js').then(module=>module.loadBed(audio,seconds,index)).then(buffer=>{
        if(audio.state!=='closed')startBed(audio,index,bus,buffer,seconds);
      }).catch(error=>console.warn('Omgevingsgeluid',error));
      return;
    }
    const len=seconds*audio.sampleRate,buffer=audio.createBuffer(1,len,audio.sampleRate),line=buffer.getChannelData(0);
    let warm=0,water=0,seed=1541+index;
    for(let i=0;i<len;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const x=seed/2147483648-1,t=i/audio.sampleRate,edge=Math.min(1,t*3,(seconds-t)*3);
      warm=.995*warm+.005*x;water=.86*water+.14*x;
      line[i]=edge*(index ? water*(.29+.12*Math.sin(t*5.2))+warm*.37 : warm*2.35*(.81+.16*Math.sin(t*.61))+water*.064);
    }
    startBed(audio,index,bus,buffer,seconds);
  }
  function startBed(audio,index,bus,buffer,seconds){
    const bed=audio.createBufferSource(),filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=index?1900:870;
    bed.buffer=buffer;bed.loop=true;bed.connect(filter).connect(bus);bed.start();
    if(transition&&index){
      const cascade=audio.createBufferSource(),body=audio.createBiquadFilter(),support=gain(audio,.61,bus);
      body.type='bandpass';body.frequency.value=310;body.Q.value=.54;
      cascade.buffer=buffer;cascade.loop=true;cascade.playbackRate.value=.893;
      cascade.connect(body).connect(support);cascade.start(0,seconds*.31);
    }
  }
  function key(audio,bus,midi,start,level,length=2.2,type='sine',fall=0){
    const env=gain(audio,0,bus),osc=audio.createOscillator();
    osc.type=type;
    const frequency=440*2**((midi-69)/12);
    osc.frequency.setValueAtTime(frequency,start);
    if(fall)osc.frequency.exponentialRampToValueAtTime(frequency*fall,start+length*.73);
    env.gain.setValueAtTime(.0001,start);
    env.gain.exponentialRampToValueAtTime(level,start+.035);
    env.gain.exponentialRampToValueAtTime(.0001,start+length);
    osc.connect(env);osc.start(start);osc.stop(start+length+.02);
    osc.onended=()=>{osc.disconnect();env.disconnect()};
  }
  function crossfade(seconds=2){
    if(!graph)return;
    for(const [i,layer] of layers.entries()){
      const now=graph.audio.currentTime;
      for(const node of [layer.environment,layer.music]){
        const target=worldVisible&&i===(node===layer.music?activeMusic:active)?1:0;
        node.gain.cancelScheduledValues(now);
        node.gain.setTargetAtTime(target,now,seconds/4);
      }
    }
  }
  function unlock(){
    feedback.unlock();
    if(graph)return;
    graph=feedback.audioGraph();
    if(!graph)return;
    const {audio,effectsBus,musicBus}=graph;
    layers=tune.map((notes,i)=>{
      const environment=gain(audio,i===active?1:0,effectsBus),music=gain(audio,i===activeMusic?1:0,musicBus);
      const volume=gain(audio,i?.24:.19,environment);
      ambient(audio,i,volume);
      return {environment,music,volume,notes};
    });
    let cursor=0;
    chords=setInterval(()=>{
      if(document.hidden||audio.state!=='running'||!worldVisible)return;
      if(transition&&active===1&&cursor%7===2){
        const water=layers[1],at=audio.currentTime+.17,soft=.031/(1+waterDistance*.15);
        key(audio,water.environment,86,at,soft,.22,'sine',.64);
        key(audio,water.environment,92,at+.13,soft*.58,.17,'sine',.72);
        if(cursor%21===2)key(audio,water.environment,91,at+.51,soft*.62,.85);
      }
      if(feedback.options.musicVolume)for(const layer of layers){
        const note=layer.notes[[0,4,2,6,3,5,1,7][cursor%8]];
        key(audio,layer.music,note,audio.currentTime+.06,.072);
        if(cursor%4===0)key(audio,layer.music,note-12,audio.currentTime+.06,.05,4);
        if(transition&&active===1&&layer===layers[1]&&cursor%4===0)
          key(audio,layer.music,layer.notes[(cursor/4)%4+3]+7,audio.currentTime+.43,.038,2.4);
      }
      cursor++;
    },830);
    window.addEventListener('pagehide',event=>{if(!event.persisted){clearInterval(chords);void audio.close();}});
  }
  return {
    unlock,
    setArea(id,music=id){active=id==='water'?1:0;activeMusic=music==='water'?1:0;crossfade(transition?.crossfadeSeconds??2.15)},
    visible(show){worldVisible=show;crossfade(.52)},
    distance(d){
      waterDistance=d;
      if(!graph||active!==1)return;
      const node=layers[1].volume;
      node.gain.setTargetAtTime(transition?.12+.35/(1+(d*.20)**2):.15+.18/(1+d*.17),graph.audio.currentTime,.25);
    },
    celebrate(){
      if(!graph)return;
      const {audio,effectsBus}=graph;
      const now=audio.currentTime;
      [60,67,72,75,79,84].forEach((note,i)=>key(audio,effectsBus,note,now+i*.107,.098,2.1));
      if(transition){
        key(audio,effectsBus,39,now,.082,1.42,'triangle',.69);
        [67,72,79,84,87].forEach((note,i)=>key(audio,effectsBus,note,now+.72+i*.075,.055,2.5));
      }
    },
    announce(kind){
      if(!graph||!transition)return;
      const {audio,effectsBus}=graph,now=audio.currentTime;
      if(kind==='lock'){
        key(audio,effectsBus,51,now,.12,.19,'triangle',.77);
        [76,83,88].forEach((note,i)=>key(audio,effectsBus,note,now+.09+i*.075,.061,1.04));
        return;
      }
      [50,57,62,69].forEach((note,i)=>key(audio,effectsBus,note,now+i*.09,.065,1.62));
      [74,77,81,86].forEach((note,i)=>key(audio,effectsBus,note,now+.37+i*.085,.054,1.79));
    },
    step(){
      if(!graph)return;
      const {audio,effectsBus}=graph;
      key(audio,effectsBus,36,audio.currentTime,.033,.112,'triangle');
    },
  };
}

