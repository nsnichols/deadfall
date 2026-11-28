'use strict';

const caveAudio = (() => {
  const level=.782;
  let context, master, noise, waterfall, caveEcho;

  function noiseBuffer(seconds) {
    const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*seconds),context.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    return buffer;
  }
  let muted = false;
  try { muted = localStorage.getItem('deadfall-muted') === 'true'; } catch {}

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || muted) return;
    try {
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.gain.value = level;
        master.connect(context.destination);
        noise = noiseBuffer(.3);
      }
      if (context.state==='suspended') context.resume().catch(()=>{});
    } catch {}
  }

  function echoBus() {
    if(caveEcho) return caveEcho;
    caveEcho=context.createGain();
    for(const [seconds,level,cutoff] of [[.14,.32,680],[.29,.22,410],[.48,.13,260],[.69,.075,190]]) {
      const delay=context.createDelay();
      delay.delayTime.value=seconds;
      const filter=context.createBiquadFilter();
      filter.type='lowpass';
      filter.Q.value=.4;
      filter.frequency.value=cutoff;
      const gain=context.createGain();
      gain.gain.value=level;
      caveEcho.connect(delay);
      delay.connect(filter);
      filter.connect(gain);
      gain.connect(master);
    }
    return caveEcho;
  }

  function voice(source,start,duration,volume,pan,echo=false) {
    const gain=context.createGain();
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),start+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(gain);
    if(echo) gain.connect(echoBus());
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

  function texture(from,to,duration,volume,pan,delay=0,echo=false) {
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
    voice(filter,start,duration,volume,pan,echo);
    source.start(start);
    source.stop(start+duration);
  }

  function rumble(start,strength) {
    const warning=TUNING.tremorWarning;
    const tail=TUNING.tremorTail;
    const duration=warning+tail;
    const rate=context.sampleRate;
    const buffer=context.createBuffer(1,Math.ceil(duration*rate),rate);
    const samples=buffer.getChannelData(0);

    // Irregular stone slips ring in the bass, with shorter, rougher overtones.
    function slip(at,weight) {
      const first=Math.floor(at*rate);
      const end=Math.min(samples.length,first+Math.ceil(.28*rate));
      const pitch=.8+Math.random()*.4;
      const polarity=Math.random()<.5 ? -1 : 1;
      const phase=2*Math.PI*pitch;
      for(let i=first;i<end;i++) {
        const t=(i-first)/rate;
        const bass=.68*Math.sin(phase*37*t)*Math.exp(-15*t);
        const grind=(.21*Math.sin(phase*83*t)+.15*Math.sin(phase*147*t)
          +.08*Math.sin(phase*229*t))*Math.exp(-42*t);
        samples[i]+=polarity*weight*Math.min(t/.005,1)*(bass+grind);
      }
    }

    for(let at=.03;at<duration-.18;at+=.019+Math.random()*.051) {
      const pressure=at<warning ? (at/warning)**1.5 : (1-(at-warning)/tail)**2;
      slip(at,(.025+.17*pressure)*(.35+Math.random()*.65));
    }
    slip(warning*.58,.18);
    slip(warning,.40);
    slip(warning+tail*.13,.25);
    slip(warning+tail*.31,.17);

    const source=context.createBufferSource();
    source.buffer=buffer;
    const gain=context.createGain();
    gain.gain.setValueAtTime(strength,start);
    gain.gain.setValueAtTime(strength,start+duration*.86);
    gain.gain.linearRampToValueAtTime(0,start+duration);
    source.connect(gain);
    gain.connect(master);
    gain.connect(echoBus());
    source.start(start);
  }

  function play(cue,pan=0,strength=1,offset=0) {
    if (muted || !context || (context.state!=='running' && cue!=='start' && cue!=='menu')) return;
    const pitch=(type,from,to,length,volume,delay=0)=>tone(type,from,to,length,volume*strength,pan,offset+delay);
    const grit=(from,to,length,volume,delay=0,echo=false)=>texture(from,to,length,volume*strength,pan,offset+delay,echo);
    switch (cue) {
      case 'jam': grit(820,110,.35,.45);pitch('sawtooth',145,65,.3,.30);break;
      case 'heat': pitch('triangle',490,720,.12,.14);break;
      case 'fire': grit(3900,370,.19,.36);pitch('sawtooth',410,125,.13,.12);break;
      case 'latch': grit(2300,600,.12,.30);pitch('triangle',1040,560,.12,.19);pitch('sine',610,260,.16,.14,.035);break;
      case 'release': pitch('triangle',660,210,.14,.18);grit(1600,510,.095,.12);break;
      case 'cancel': pitch('triangle',460,250,.11,.14);grit(2000,540,.08,.15);break;
      case 'reelIn': pitch('triangle',220,380,.067,.09);grit(1550,780,.045,.09);break;
      case 'reelOut': pitch('triangle',350,190,.069,.08);grit(1250,610,.055,.08);break;
      case 'pump': grit(310,1100,.19,.22);pitch('triangle',160,240,.11,.085);break;
      case 'readyPump': grit(540,870,.10,.12);break;
      case 'hallucination':
        pitch('sine',168,315,.36,.16);
        pitch('triangle',437,255,.45,.12,.035);
        pitch('triangle',678,849,.44,.10,.14);
        grit(520,1550,.3,.085);
        break;
      case 'aim': pitch('triangle',380,470,.043,.065);break;
      case 'turn': grit(780,410,.076,.11);break;
      case 'slip': grit(1770,280,.35,.21);pitch('triangle',172,102,.18,.08);break;
      case 'walk': grit(890,320,.12,.19);pitch('sine',104,48,.09,.11);break;
      case 'jump': grit(710,380,.10,.14);pitch('triangle',100,210,.12,.105);break;
      case 'land': grit(1150,310,.18,.29);pitch('sine',125,43,.15,.20);break;
      case 'bat': {
        const note=.89+Math.random()*.22;
        grit(680,260,.115,.17);
        grit(360,720,.095,.14,.128);
        pitch('sawtooth',960*note,440*note,.15,.052,.022);
        pitch('triangle',2750*note,1130*note,.17,.125,.035);
        pitch('sine',1820*note,3120*note,.072,.064,.11);
        pitch('triangle',2150*note,685*note,.19,.10,.178);
        grit(2150,910,.24,.105,.135);
        break;
      }
      case 'cut': grit(5600,950,.24,.36);pitch('triangle',1000,190,.17,.24);break;
      case 'tremor': rumble(context.currentTime+offset,strength);break;
      case 'stoneCrash':
        grit(1850,660,.16,.48,0,true);
        grit(540,160,.28,.40,.012,true);
        for(const delay of [.038,.071,.116,.18,.27,.39]) {
          const chip=850+Math.random()*2200;
          grit(chip,chip*.38,.11,.24*(1-delay*1.8),delay,true);
        }
        break;
      case 'stoneHit':
        grit(1880,226,.17,.25);
        pitch('triangle',152,68,.21,.16);
        break;
      case 'rockfall':
        grit(240,65,.48,.29);
        pitch('sine',102,37,.55,.095,.08);
        for(const delay of [.06,.15,.29,.46,.68]) {
          const stone=420+Math.random()*760;
          grit(stone,stone*.34,.145,.16-delay*.10,delay);
        }
        break;
      case 'drip': {
        const size=.78+Math.random()*.44;
        pitch('sine',950*size,1590*size,.11,.18);
        pitch('sine',870*size,1130*size,.19,.07,.13);
        grit(1350,500,.14,.058,.012);
        break;
      }
      case 'splashTheme':
        pitch('sine',84,74,.92,.12);
        pitch('triangle',196,196,.62,.065,.12);
        pitch('sine',233,220,.69,.073,.46);
        pitch('triangle',294,262,.68,.043,.85);
        grit(375,205,.72,.08,.10);
        break;
      case 'start': pitch('triangle',250,380,.15,.13);pitch('triangle',380,630,.19,.13,.11);break;
      case 'terror':
        pitch('triangle',310,475,.16,.22);
        pitch('sawtooth',475,335,.23,.12,.10);
        pitch('triangle',350,176,.31,.19,.22);
        pitch('sine',920,515,.31,.075,.14);
        grit(1400,380,.33,.11,.13);
        break;
      case 'splash':
        grit(3100,570,.22,.42);
        grit(740,140,.43,.29,.018);
        pitch('sine',148,52,.27,.18,.022);
        grit(1900,660,.16,.13,.18);
        pitch('sine',500,710,.09,.065,.24);
        pitch('sine',290,500,.11,.055,.34);
        break;
      case 'menu': pitch('triangle',520,330,.09,.12);break;
      default: break;
    }
  }

  function setWaterfall(strength,pan=0,kind='cascade') {
    if (!context || !master || (muted && strength>0)) return;
    if (!waterfall) {
      if (strength<=0) return;
      const source=context.createBufferSource();
      const filter=context.createBiquadFilter();
      const gain=context.createGain();
      const stereo=context.createStereoPanner?.();
      source.buffer=noiseBuffer(2.4);
      source.loop=true;
      filter.type='lowpass';
      filter.Q.value=.4;
      gain.gain.value=0;
      source.connect(filter);
      filter.connect(gain);
      if(stereo) {
        gain.connect(stereo);
        stereo.connect(master);
      } else gain.connect(master);
      source.start();
      waterfall={filter,gain,stereo,strength:0,pan:0,kind};
    }
    if(kind===waterfall.kind) {
      if(strength===waterfall.strength && pan===waterfall.pan) return;
      if(strength!==0 && Math.abs(strength-waterfall.strength)<.012 && Math.abs(pan-waterfall.pan)<.025) return;
    }
    waterfall.kind=kind;
    waterfall.strength=strength;
    waterfall.pan=pan;
    const now=context.currentTime;
    const wide=kind==='cascade';
    waterfall.gain.gain.setTargetAtTime(strength*(wide?.14:.078),now,.18);
    waterfall.filter.frequency.setTargetAtTime((wide?420:950)+strength*(wide?750:1320),now,.22);
    waterfall.stereo?.pan.setTargetAtTime(pan,now,.18);
  }

  function toggle() {
    muted=!muted;
    try { localStorage.setItem('deadfall-muted',String(muted)); } catch {}
    if (master) master.gain.setTargetAtTime(muted?0:level,context.currentTime,.025);
    if (!muted) unlock();
  }
  return {
    unlock,play,setWaterfall,toggle,
    get ready(){return context?.state==='running';},
    get muted(){return muted;}
  };
})();
