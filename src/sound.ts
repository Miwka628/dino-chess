import { type Settings } from './store.ts';
let context: AudioContext | undefined;
let timer: number | undefined;
let musicVolume = 0;
let noteIndex = 0;
const notes = [60,64,67,72,69,64,55,62,65,71,67,62,57,60,64,69,67,64,53,60,65,69,65,60];
function openAudio() {
  const Audio = window.AudioContext ?? (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if (!Audio) return;
  try {return context ??= new Audio();} catch {return undefined;}
}
function tone(midi:number, volume:number, duration:number, type:OscillatorType) {
  if (!volume) return;
  const ctx = openAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume().catch(()=>{});
  const t = ctx.currentTime;
  const oscillator = ctx.createOscillator(), gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = 440 * 2 ** ((midi-69)/12);
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume), t+.02);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start();
  oscillator.stop(t+duration+.02);
}
export function playSound(kind:'move'|'capture'|'success'|'error', volume:number) {
  const gain = volume/100*.19;
  if (kind === 'success') {
    [67,72,76,79].forEach((n,i) => window.setTimeout(() => tone(n,gain,.23,'triangle'),i*72));
  } else tone(kind === 'capture' ? 48 : kind === 'error' ? 45 : 65, gain, kind === 'capture' ? .15 : .11, 'triangle');
}
export function music(volume:number) {
  musicVolume = volume/100*.11;
  if (musicVolume && timer === undefined) {
    tone(notes[noteIndex],musicVolume,.55,'sine');
    timer = window.setInterval(() => {
      noteIndex = (noteIndex+1)%notes.length;
      tone(notes[noteIndex],musicVolume,.68,'sine');
      if (noteIndex%6 === 0) tone(notes[noteIndex]-12,musicVolume*.47,1.8,'sine');
    },420);
  }
  if (!musicVolume && timer !== undefined) {window.clearInterval(timer);timer=undefined;}
}
export function say(text:string, s:Settings) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
  const lang = s.lang === 'ru' ? 'ru-RU' : 'en-US';
  const voice = window.speechSynthesis.getVoices().find(v => v.lang.replace('_','-').startsWith(lang.slice(0,2)));
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const message = new SpeechSynthesisUtterance(text);
  message.voice = voice; message.lang = lang; message.rate = .86; message.volume = s.voice/100;
  window.speechSynthesis.speak(message);
  return true;
}
