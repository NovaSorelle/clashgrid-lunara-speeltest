// Preserve the original sample sequence at the actual AudioContext rate.
export async function makeBed(rate,seconds,index,yieldTask) {
    const len=rate*seconds,line=new Float32Array(len);
    let warm=0,water=0,seed=1541+index;
    for(let i=0;i<len;i++){
      if (yieldTask && i && i % 16384 === 0) await yieldTask();
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const x=seed/2147483648-1,t=i/rate,edge=Math.min(1,t*3,(seconds-t)*3);
      warm=.995*warm+.005*x;water=.86*water+.14*x;
      line[i]=edge*(index ? water*(.29+.12*Math.sin(t*5.2))+warm*.37 : warm*2.35*(.81+.16*Math.sin(t*.61))+water*.064);
    }
    return line;
}
