import {makeBed} from './ambient-samples.js';
export async function loadBed(audio,seconds,index){
    const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
    let samples;
    try {
      samples=await new Promise((resolve,reject)=>{
        const worker=new Worker(new URL('./ambient-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=event=>{worker.terminate();resolve(event.data);};
        worker.onerror=event=>{worker.terminate();reject(Error(event.message));};
        worker.postMessage({rate:audio.sampleRate,seconds,index});
      });
    } catch {
      samples=await makeBed(audio.sampleRate,seconds,index,yieldTask);
    }
    if(audio.state==='closed')return null;
    const buffer=audio.createBuffer(1,samples.length,audio.sampleRate);
    buffer.copyToChannel(samples,0);
    return buffer;
}
