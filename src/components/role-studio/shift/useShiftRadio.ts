import { useEffect, useRef } from 'react';

// These short, locally generated cues always accompany a visible signal.
export function useShiftRadio(moment: string, muted: boolean, urgent: boolean, quiet: boolean, closingMinute=false) {
  const context = useRef<AudioContext|null>(null);
  useEffect(()=>{
    if(muted||quiet) return;
    let bed: AudioBufferSourceNode | null=null;
    let pulseTimer: number | undefined;
    const nodes: AudioNode[]=[];
    function silence() {
      window.clearInterval(pulseTimer);
      pulseTimer=undefined;
      bed?.stop();bed=null;
      nodes.splice(0).forEach(n=>n.disconnect());
      if(context.current?.state==='running')void context.current.suspend().catch(()=>{});
    }
    function tone(audio:AudioContext, from:number, to:number, volume:number, delay=0) {
      const oscillator=audio.createOscillator(),gain=audio.createGain(),start=audio.currentTime+delay;
      oscillator.type='sine';oscillator.frequency.setValueAtTime(from,start);oscillator.frequency.exponentialRampToValueAtTime(to,start+.09);
      gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.012);gain.gain.exponentialRampToValueAtTime(.001,start+.16);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
      oscillator.connect(gain).connect(audio.destination);oscillator.start(start);oscillator.stop(start+.17);
    }
    function signal() {
      if(document.hidden||bed)return;
      if(!context.current){try{context.current=new AudioContext();}catch{return;}}
      const audio=context.current;
      if(audio.state==='suspended')void audio.resume().catch(()=>{});
      if(audio.state==='closed')return;
      const samples=audio.createBuffer(1,Math.ceil(audio.sampleRate*1.14),audio.sampleRate);
      const data=samples.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.66+.22*Math.sin(2*Math.PI*i/data.length));
      bed=audio.createBufferSource();bed.buffer=samples;bed.loop=true;
      const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=530;
      const volume=audio.createGain();volume.gain.value=.012;
      bed.connect(filter).connect(volume).connect(audio.destination);nodes.push(bed,filter,volume);bed.start();
      tone(audio,urgent?760:570,urgent?960:690,.027);
      if(closingMinute) {
        const beat=()=>{if(audio.state==='running'&&!document.hidden){tone(audio,114,80,.025);tone(audio,105,79,.018,.24);}};
        beat();pulseTimer=window.setInterval(beat,2400);
      }
      if((urgent||moment.startsWith('core.'))&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof navigator.vibrate==='function') navigator.vibrate(urgent?[25,35,25]:12);
    }
    const visibility=()=>{if(document.hidden)silence();else if(context.current)signal();};
    if(context.current || navigator.userActivation?.hasBeenActive)signal();
    document.addEventListener('pointerup',signal);
    document.addEventListener('keydown',signal);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      document.removeEventListener('pointerup',signal);document.removeEventListener('keydown',signal);document.removeEventListener('visibilitychange',visibility);silence();
    };
  },[moment,muted,urgent,quiet,closingMinute]);
  useEffect(()=>()=>{if(context.current){void context.current.close().catch(()=>{});context.current=null;}},[]);
}
