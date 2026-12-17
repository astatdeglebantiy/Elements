import { AnthemStyleId, CityConfig } from '../types/city';
import { getElemental } from '../data/elementals';
import { ERAS, IDEOLOGIES, RACES, RELIGIONS } from '../data/doctrines';
import { mulberry32 } from './nameGenerator';

export interface AnthemLayerMask {
  lead: boolean;
  pad: boolean;
  bass: boolean;
  percussion: boolean;
}

export interface AnthemStyleMeta {
  id: AnthemStyleId;
  name: string;
  desc: string;
}

export const ANTHEM_STYLES: AnthemStyleMeta[] = [
  { id: 'brass_march', name: 'Имперские фанфары', desc: 'Медные валторны, тромбоны и торжественные литавры' },
  { id: 'celestial_choir', name: 'Соборный хор и орган', desc: 'Тёплый многоголосый хор, органные трубы и колокола' },
  { id: 'clockwork_orchestra', name: 'Часовой оркестр', desc: 'Шестерёнчатая перкуссия, арпеджио клавиш и духовые' },
  { id: 'arcane_harp', name: 'Арканная арфа и струнные', desc: 'Переборы арфы, мистические струнные и хрустальный звон' },
  { id: 'tribal_drums', name: 'Тотемный зов и дудук', desc: 'Глубокие барабаны, деревянная флейта и поющие голоса' },
];

export interface AnthemChordStep {
  rootMidi: number;
  notesMidi: number[];
}

export interface AnthemData {
  title: string;
  styleId: AnthemStyleId;
  styleName: string;
  modeName: string;
  bpm: number;
  instrumentLabel: string;
  melodyMidi: number[]; // eighth-note steps
  harmonyMidi: number[];
  bassMidi: number[];
  counterMidi: number[];
  accentMidi: number[];
  rhythm: number[];
  chords: AnthemChordStep[]; // half-bar chords
  stanzas: string[];
}

const MODES: { name: string; intervals: number[] }[] = [
  { name: 'Лидийский величавый (Светлый мажор)', intervals: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16] },
  { name: 'Ионийский триумфальный (Героический)', intervals: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16] },
  { name: 'Дорийский былинный (Рыцарский)', intervals: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15] },
  { name: 'Фригийский мистический', intervals: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15] },
  { name: 'Пентатоника Первых Племён', intervals: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21] },
  { name: 'Гармонический минор Бездны', intervals: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15] },
];

export function resolveAnthemStyle(config: CityConfig): AnthemStyleId {
  if (config.anthemStyleOverride) return config.anthemStyleOverride;
  if (
    config.polityType === 'tribe' ||
    config.religion === 'animist' ||
    config.ideology === 'nomadic_horde'
  ) {
    return 'tribal_drums';
  }
  if (
    config.eraId === 'steam_clockwork' ||
    config.ideology === 'technocratic' ||
    config.ideology === 'chronocracy' ||
    config.ideology === 'hive_collectivism' ||
    config.religion === 'mechanist_faith'
  ) {
    return 'clockwork_orchestra';
  }
  if (
    config.religion === 'solar' ||
    config.religion === 'celestial' ||
    config.religion === 'star_ancestors' ||
    config.religion === 'harmony_dualism' ||
    config.religion === 'ascetic' ||
    config.ideology === 'theocracy'
  ) {
    return 'celestial_choir';
  }
  if (
    config.ideology === 'magocracy' ||
    config.ideology === 'hermetic' ||
    config.ideology === 'shadow_syndicate' ||
    config.ideology === 'ecocracy' ||
    config.religion === 'mystic' ||
    config.religion === 'void_heresy' ||
    config.religion === 'dream_cult' ||
    config.religion === 'sea_depths' ||
    config.religion === 'bio_bloom'
  ) {
    return 'arcane_harp';
  }
  return 'brass_march';
}

export function buildAnthem(config: CityConfig): AnthemData {
  const styleId = resolveAnthemStyle(config);
  const styleMeta = ANTHEM_STYLES.find((s) => s.id === styleId) || ANTHEM_STYLES[0];
  const rng = mulberry32(
    config.seed +
      config.ideology.length * 73 +
      config.religion.length * 139 +
      config.elementalId.length * 29 +
      styleId.length * 19
  );
  const elem = getElemental(config.elementalId);
  const race = RACES.find((r) => r.id === config.raceId) || RACES[0];
  const ideology = IDEOLOGIES.find((i) => i.id === config.ideology) || IDEOLOGIES[0];
  const religion = RELIGIONS.find((r) => r.id === config.religion) || RELIGIONS[0];
  const era = ERAS.find((e) => e.id === config.eraId) || ERAS[2];

  let modeIdx = 1;
  if (
    religion.id === 'solar' ||
    religion.id === 'celestial' ||
    religion.id === 'star_ancestors' ||
    religion.id === 'harmony_dualism'
  ) {
    modeIdx = 0;
  } else if (
    religion.id === 'void_heresy' ||
    religion.id === 'blood_covenant' ||
    religion.id === 'dream_cult' ||
    religion.id === 'sea_depths' ||
    elem.visualStyle === 'void'
  ) {
    modeIdx = 3;
  } else if (styleId === 'tribal_drums' || religion.id === 'animist' || religion.id === 'bio_bloom') {
    modeIdx = 4;
  } else if (ideology.id === 'necrocracy' || ideology.id === 'shadow_syndicate' || elem.visualStyle === 'flame') {
    modeIdx = 5;
  } else if (ideology.id === 'feudal' || ideology.id === 'stratocracy' || ideology.id === 'guild_republic') {
    modeIdx = 2;
  }

  const mode = MODES[modeIdx];
  const rootMidi = 55 + Math.floor(rng() * 7); // G3..C#4 warm orchestral center

  let bpm = 94 + Math.floor(rng() * 14);
  if (styleId === 'brass_march') bpm = 104 + Math.floor(rng() * 12);
  else if (styleId === 'celestial_choir') bpm = 76 + Math.floor(rng() * 12);
  else if (styleId === 'clockwork_orchestra') bpm = 114 + Math.floor(rng() * 14);
  else if (styleId === 'arcane_harp') bpm = 86 + Math.floor(rng() * 14);
  else if (styleId === 'tribal_drums') bpm = 102 + Math.floor(rng() * 16);

  // Original, seeded eight- or twelve-bar compositions: a motif, answer,
  // contrasting development, then a varied return and cadence.
  const scale=mode.intervals.slice(0,modeIdx===4?5:7);
  const n=scale.length;
  const note=(degree:number)=>rootMidi+scale[((degree%n)+n)%n]+12*Math.floor(degree/n);
  const choose=<T,>(arr:T[])=>arr[Math.floor(rng()*arr.length)];
  const progressions=n===5?[[0,2,3,1],[0,1,4,2],[0,3,2,4]]:[[0,4,5,3],[0,3,1,4],[0,5,2,4],[0,2,3,4],[0,3,6,0],[0,4,1,5]];
  const a=[...choose(progressions)],b=[...choose(progressions)];
  const long=rng()<.45;
  const chordProgDegs=[...a,...a.slice(0,3),n-1,...b,...(long?[...b,...a]:[]),...a.slice(0,2),n===5?3:4,0];
  const chords:AnthemChordStep[]=chordProgDegs.map((deg,i)=>{
    const chord=[note(deg)-12,note(deg+2)-12,note(deg+4)-12,note(deg)];
    if(i%4===2)chord[1]+=12;
    return {rootMidi:chord[0],notesMidi:chord};
  });
  const length=chords.length*4;
  const melodyMidi:number[]=[],harmonyMidi:number[]=[],bassMidi:number[]=[],counterMidi:number[]=[],accentMidi:number[]=[],rhythm:number[]=[];
  const motif=choose([[0,-2,2,1,4,-2,2,-1],[2,1,0,-2,1,2,4,-2],[0,1,2,-2,4,3,2,-1],[0,-2,-2,1,2,-2,4,2],[4,2,0,1,2,-2,1,-1]]);
  const rhythms=choose([[1,0,0,0,2,0,0,0],[1,0,2,0,1,0,2,2],[1,0,0,2,2,0,1,0],[1,0,0,0,0,0,2,0]]);
  for(let i=0;i<length;i++){
    const deg=chordProgDegs[Math.floor(i/4)],bar=i%8,section=Math.floor(i/16),chord=chords[Math.floor(i/4)];
    const contrast=section>=2&&i<length-16;
    const raw=motif[bar];
    const direction=contrast?-1:1;
    const tone=deg+(bar%4===0?choose([0,2,4]):direction*Math.max(0,raw));
    const ending=i>=length-4;
    const melody=ending?(i===length-4?note(0)+12:-2):raw===-1?-1:raw===-2&&i>0&&melodyMidi[i-1]!==-1?-2:note(tone+(contrast?n:0));
    melodyMidi.push(melody);
    // Harmony sustained independently, counterpoint answers the lead off the beat.
    harmonyMidi.push(bar%4===0?note(deg+2):bar%4===1||bar%4===2?-2:-1);
    const bassPattern=styleId==='clockwork_orchestra'||styleId==='tribal_drums'?[0,2,4,6]:[0,4];
    bassMidi.push(bassPattern.includes(bar)?(bar%4===0?chord.rootMidi-12:note(deg+4)-24):-1);
    counterMidi.push(contrast||section%2===1 ? (bar===2||bar===5||bar===7?note(deg+(bar===5?2:4)):-1):bar===6?note(deg+4):-1);
    accentMidi.push((bar===0&&section%2===1)||(bar===7&&i>=length-16)?note(deg)+24:-1);
    rhythm.push(ending?0:rhythms[(bar+(contrast?2:0))%8]);
  }
  const stanzas = [
    `Воспрянь, ${config.name}, под стягом «${elem.nameRu}»!`,
    `${race.pluralName} хранят завет: ${ideology.shortName} и ${religion.shortName} в веках.`,
    `Сквозь эпоху «${era.shortName}» звучит симфония наших стен и сердец!`,
  ];

  return {
    title: `Симфонический гимн: ${config.name}`,
    styleId,
    styleName: styleMeta.name,
    modeName: mode.name,
    bpm,
    instrumentLabel: styleMeta.desc,
    melodyMidi,
    harmonyMidi,
    bassMidi,
    counterMidi,
    accentMidi,
    rhythm,
    chords,
    stanzas,
  };
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Create warm algorithmic concert hall impulse response for lush Spore-like depth
function createHallImpulse(ctx: AudioContext, seconds = 1.9, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const n = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - n, decay) * 0.55;
    }
  }
  return impulse;
}

// Custom warm PeriodicWave harmonics so notes sound orchestral, never raw square/8-bit
function buildBrassWave(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array([0, 0.9, 0.65, 0.45, 0.28, 0.16, 0.08, 0.04, 0.02]);
  const imag = new Float32Array(real.length);
  return ctx.createPeriodicWave(real, imag);
}

function buildChoirOrganWave(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array([0, 1.0, 0.45, 0.22, 0.18, 0.06, 0.09, 0.02, 0.03]);
  const imag = new Float32Array(real.length);
  return ctx.createPeriodicWave(real, imag);
}

export class AnthemPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private brassWave: PeriodicWave | null = null;
  private choirWave: PeriodicWave | null = null;

  private timer: number | null = null;
  private step = 0;
  private anthem: AnthemData | null = null;
  private onStepCb: ((step: number) => void) | null = null;
  private layerMask: AnthemLayerMask = {
    lead: true,
    pad: true,
    bass: true,
    percussion: true,
  };

  public setLayers(mask: AnthemLayerMask) {
    this.layerMask = mask;
  }

  public start(anthem: AnthemData, onStep: (step: number) => void, layers?: AnthemLayerMask) {
    this.stop();
    if (layers) this.layerMask = layers;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master bus: Compressor -> Destination
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.22;

    const master = ctx.createGain();
    master.gain.value = 0.72;
    master.connect(comp);
    comp.connect(ctx.destination);
    this.masterGain = master;

    // Dry/Wet Concert Hall Convolver
    const dry = ctx.createGain();
    dry.gain.value = 0.74;
    dry.connect(master);
    this.dryBus = dry;

    const wet = ctx.createGain();
    wet.gain.value = 0.36;
    const reverb = ctx.createConvolver();
    reverb.buffer = createHallImpulse(ctx);
    reverb.connect(wet);
    wet.connect(master);
    this.reverbNode = reverb;
    this.wetBus = wet;

    this.brassWave = buildBrassWave(ctx);
    this.choirWave = buildChoirOrganWave(ctx);

    this.anthem = anthem;
    this.onStepCb = onStep;
    this.step = 0;

    const stepSec = 60 / anthem.bpm / 2; // eighth-note duration
    const stepMs = stepSec * 1000;

    const tick = () => {
      if (!this.ctx || !this.anthem) return;
      const now = this.ctx.currentTime + 0.02;
      const length=this.anthem.melodyMidi.length;
      const idx=this.step%length;
      const alternate=Math.floor(this.step/length)%2===1;
      this.onStepCb?.(idx);

      // 1. Lush Choir/String Chord Pad every half-bar (every 4 steps)
      if (this.layerMask.pad && idx % 4 === 0) {
        const chord = this.anthem.chords[Math.floor(idx / 4)];
        this.playChordPad(chord.notesMidi, now, stepSec * 4.15, this.anthem.styleId);
      }

      // 2. Orchestral Bass
      const bassNote = this.anthem.bassMidi[idx];
      if (this.layerMask.bass && bassNote > 0) {
        this.playBassVoice(midiToFreq(bassNote), now, stepSec * 1.9, this.anthem.styleId);
      }

      // 3. Lead & Harmony (count sustained steps for lyrical legato!)
      if (this.layerMask.lead) {
        const leadNote = this.anthem.melodyMidi[idx];
        const harmNote = this.anthem.harmonyMidi[idx];
        if (leadNote > 0) {
          let holdSteps = 1;
          for (let k = idx + 1; k < length && this.anthem.melodyMidi[k] === -2; k++) {
            holdSteps++;
          }
          const leadDur = stepSec * (holdSteps + 0.18);
          this.playLeadVoice(midiToFreq(leadNote), now, leadDur, this.anthem.styleId);
        }
        if(harmNote>0){
          let hold=1;for(let k=idx+1;k<length&&this.anthem.harmonyMidi[k]===-2;k++)hold++;
          this.playHarmonyVoice(midiToFreq(harmNote),now,stepSec*hold,this.anthem.styleId);
        }
        const counter=this.anthem.counterMidi[idx];
        if(counter>0&&(alternate||idx>=length/2))this.playHarmonyVoice(midiToFreq(counter+12),now,stepSec*.82,this.anthem.styleId);
        const accent=this.anthem.accentMidi[idx];
        if(alternate&&accent>0)this.playChime(midiToFreq(accent),now,stepSec*3);
      }

      // 4. Concert Timpani, Snare & Tubular Chimes
      if (this.layerMask.percussion) {
        const rhythm=this.anthem.rhythm[idx],root=this.anthem.chords[Math.floor(idx/4)].rootMidi;
        if(rhythm===1)this.playTimpani(now,root-12,.20);
        if(rhythm===2){
          if(this.anthem.styleId==='tribal_drums')this.playTimpani(now,root-5,.13);
          else this.playSnare(now,.065);
        }
        if(idx%16===0&&alternate)this.playChime(midiToFreq(root+24),now,stepSec*3.5);
      }
      this.step=(this.step+1)%(length*2);
    };

    tick();
    this.timer = window.setInterval(tick, stepMs);
  }

  private routeToMix(node: AudioNode, wetSend = 0.45) {
    if (!this.ctx || !this.dryBus || !this.reverbNode) return;
    node.connect(this.dryBus);
    const send = this.ctx.createGain();
    send.gain.value = wetSend;
    node.connect(send);
    send.connect(this.reverbNode);
  }

  private playChordPad(notesMidi: number[], start: number, dur: number, style: AnthemStyleId) {
    if (!this.ctx || !this.choirWave) return;
    notesMidi.forEach((m, i) => {
      if (!this.ctx || !this.choirWave) return;
      const freq = midiToFreq(m);
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      oscA.setPeriodicWave(this.choirWave);
      oscB.setPeriodicWave(this.choirWave);
      oscA.frequency.setValueAtTime(freq, start);
      oscB.frequency.setValueAtTime(freq, start);
      // Warm chorus detune (±7 cents)
      oscA.detune.setValueAtTime(-7, start);
      oscB.detune.setValueAtTime(7, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'celestial_choir' ? 1150 : 920, start);

      const peak = (style === 'celestial_choir' ? 0.075 : 0.052) * (i === 0 ? 1.15 : 0.85);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(peak, start + Math.min(0.28, dur * 0.25));
      gain.gain.setValueAtTime(peak * 0.82, start + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      this.routeToMix(gain, 0.75);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + dur + 0.04);
      oscB.stop(start + dur + 0.04);
    });
  }

  private playLeadVoice(freq: number, start: number, dur: number, style: AnthemStyleId) {
    if (!this.ctx || !this.brassWave || !this.choirWave) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (style === 'arcane_harp') {
      osc1.type = 'triangle';
      osc2.type = 'sine';
    } else if (style === 'celestial_choir' || style === 'tribal_drums') {
      osc1.setPeriodicWave(this.choirWave);
      osc2.setPeriodicWave(this.choirWave);
    } else {
      osc1.setPeriodicWave(this.brassWave);
      osc2.setPeriodicWave(this.brassWave);
    }

    osc1.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq, start);
    osc2.detune.setValueAtTime(5, start);

    // Subtle expressive vibrato after attack
    lfo.frequency.setValueAtTime(5.1, start);
    lfoGain.gain.setValueAtTime(0, start);
    lfoGain.gain.linearRampToValueAtTime(style === 'arcane_harp' ? 1.5 : 3.5, start + 0.18);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    // Brass swell filter envelope
    filter.type = 'lowpass';
    if (style === 'arcane_harp') {
      filter.frequency.setValueAtTime(2600, start);
      filter.frequency.exponentialRampToValueAtTime(620, start + dur);
    } else {
      filter.frequency.setValueAtTime(520, start);
      filter.frequency.linearRampToValueAtTime(2200, start + Math.min(0.14, dur * 0.3));
      filter.frequency.exponentialRampToValueAtTime(1100, start + dur);
    }

    const attack = style === 'arcane_harp' ? 0.012 : 0.075;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.17, start + attack);
    gain.gain.setValueAtTime(0.14, start + Math.max(attack + 0.02, dur * 0.65));
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, 0.52);

    lfo.start(start);
    osc1.start(start);
    osc2.start(start);
    lfo.stop(start + dur + 0.04);
    osc1.stop(start + dur + 0.04);
    osc2.stop(start + dur + 0.04);
  }

  private playHarmonyVoice(freq: number, start: number, dur: number, style: AnthemStyleId) {
    if (!this.ctx || !this.choirWave) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.setPeriodicWave(this.choirWave);
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'brass_march' ? 1400 : 1100, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.065, start + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, 0.65);

    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  private playBassVoice(freq: number, start: number, dur: number, style: AnthemStyleId) {
    if (!this.ctx || !this.brassWave) return;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.setPeriodicWave(this.brassWave);
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    sub.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(style === 'brass_march' ? 420 : 320, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.22, start + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, 0.18);

    osc.start(start);
    sub.start(start);
    osc.stop(start + dur + 0.04);
    sub.stop(start + dur + 0.04);
  }

  private playTimpani(start: number, rootMidi: number, peak: number) {
    if (!this.ctx) return;
    const baseFreq = Math.max(48, Math.min(110, midiToFreq(rootMidi)));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.45, start);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, start + 0.08);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, start + 0.36);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);

    osc.connect(gain);
    this.routeToMix(gain, 0.4);
    osc.start(start);
    osc.stop(start + 0.4);
  }

  private playSnare(start: number, peak: number) {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, start);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peak, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);

    src.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, 0.35);
    src.start(start);
  }

  private playChime(freq: number, start: number, dur: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 2.002, start); // subtle bell overtone

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

    osc.connect(gain);
    osc2.connect(gain);
    this.routeToMix(gain, 0.8);

    osc.start(start);
    osc2.start(start);
    osc.stop(start + dur + 0.05);
    osc2.stop(start + dur + 0.05);
  }

  public stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.reverbNode = null;
    this.dryBus = null;
    this.wetBus = null;
    this.onStepCb?.(-1);
  }
}
