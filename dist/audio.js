'use strict';

const caveAudio = (() => {
  let context, master, noise;
  let muted = false;
  try { muted = localStorage.getItem('deadfall-muted') === 'true'; } catch {}

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || muted) return;
    try {
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.gain.value = .55;
        master.connect(context.destination);
        noise = context.createBuffer(1,Math.ceil(context.sampleRate*.3),context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
      }
      if (context.state==='suspended') context.resume().catch(()=>{});
    } catch {}
  }

  function voice(source,start,duration,volume,pan) {
    const gain=context.createGain();
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),start+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(gain);
    if (context.createStereoPanner) {
      const stereo=context.createStereoPanner();
      stereo.pan.value=Math.max(-1,Math.min(1,pan));
      gain.connect(stereo);
      stereo.connect(master);
    } else gain.connect(master);
  }

  function tone(type,from,to,duration,volume,pan,delay=0) {
    const start=context.currentTime+delay;
    const oscillator=context.createOscillator();
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(from,start);
    oscillator.frequency.exponentialRampToValueAtTime(to,start+duration);
    voice(oscillator,start,duration,volume,pan);
    oscillator.start(start);
    oscillator.stop(start+duration);
  }

  function texture(from,to,duration,volume,pan,delay=0) {
    const start=context.currentTime+delay;
    const source=context.createBufferSource();
    source.buffer=noise;
    source.loop=true;
    const filter=context.createBiquadFilter();
    filter.type='bandpass';
    filter.Q.value=1.1;
    filter.frequency.setValueAtTime(from,start);
    filter.frequency.exponentialRampToValueAtTime(to,start+duration);
    source.connect(filter);
    voice(filter,start,duration,volume,pan);
    source.start(start);
    source.stop(start+duration);
  }

  function play(cue,pan=0,strength=1) {
    if (muted || !context || (context.state!=='running' && cue!=='start' && cue!=='menu')) return;
    const pitch=(type,from,to,length,volume,delay)=>tone(type,from,to,length,volume*strength,pan,delay);
    const grit=(from,to,length,volume,delay)=>texture(from,to,length,volume*strength,pan,delay);
    switch (cue) {
      case 'fire': grit(3900,370,.19,.36);pitch('sawtooth',410,125,.13,.12);break;
      case 'latch': grit(2300,600,.12,.30);pitch('triangle',1040,560,.12,.19);pitch('sine',610,260,.16,.14,.035);break;
      case 'release': pitch('triangle',660,210,.14,.18);grit(1600,510,.095,.12);break;
      case 'cancel': pitch('triangle',460,250,.11,.14);grit(2000,540,.08,.15);break;
      case 'reelIn': pitch('triangle',220,380,.067,.09);grit(1550,780,.045,.09);break;
      case 'reelOut': pitch('triangle',350,190,.069,.08);grit(1250,610,.055,.08);break;
      case 'pump': grit(310,1100,.19,.22);pitch('triangle',160,240,.11,.085);break;
      case 'readyPump': grit(540,870,.10,.12);break;
      case 'aim': pitch('triangle',380,470,.043,.065);break;
      case 'turn': grit(780,410,.076,.11);break;
      case 'walk': grit(890,320,.12,.19);pitch('sine',104,48,.09,.11);break;
      case 'jump': grit(710,380,.10,.14);pitch('triangle',100,210,.12,.105);break;
      case 'land': grit(1150,310,.18,.29);pitch('sine',125,43,.15,.20);break;
      case 'bat':
        pitch('sine',4200,1700,.064,.11);
        pitch('triangle',3100,1340,.070,.095,.083);
        pitch('sine',3900,1500,.052,.085,.155);
        break;
      case 'cut': grit(5600,950,.24,.36);pitch('triangle',1000,190,.17,.24);break;
      case 'drip': {
        const size=.78+Math.random()*.44;
        pitch('sine',950*size,1590*size,.11,.18);
        pitch('sine',870*size,1130*size,.19,.07,.13);
        grit(1350,500,.14,.058,.012);
        break;
      }
      case 'start': pitch('triangle',250,380,.15,.13);pitch('triangle',380,630,.19,.13,.11);break;
      case 'fall': grit(330,74,.46,.22);pitch('triangle',250,56,.58,.19);break;
      case 'menu': pitch('triangle',520,330,.09,.12);break;
      default: break;
    }
  }

  function toggle() {
    muted=!muted;
    try { localStorage.setItem('deadfall-muted',String(muted)); } catch {}
    if (master) master.gain.setTargetAtTime(muted?0:.55,context.currentTime,.025);
    if (!muted) unlock();
  }
  return {unlock,play,toggle,get muted(){return muted;}};
})();
