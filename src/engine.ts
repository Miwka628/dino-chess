import { preferMove } from './opponents.ts';
import { Chess } from 'chess.js';
import { beginner, fallback, levels, uci, value } from './chess.ts';
type Evaluation = {move: string; cp: number; source: 'stockfish' | 'local'};
type EngineOptions = {mode?:'auto'|'standard'|'low';signal?:AbortSignal};
type Job = {fen:string;level:number;quick:boolean;preference?:string;low:boolean;done:(result:Evaluation)=>void;fail:()=>void;timer?:number};
type DeviceNavigator = Navigator & {deviceMemory?:number; connection?:{saveData?:boolean}};
function economy(mode:EngineOptions['mode']) {
  if(mode==='standard')return false;
  const device=navigator as DeviceNavigator;
  return mode==='low' || !!device.connection?.saveData || (device.hardwareConcurrency>0&&device.hardwareConcurrency<=4) ||
    (device.deviceMemory!==undefined&&device.deviceMemory<=4);
}
const cancelled:Evaluation={move:'',cp:0,source:'local'};
let worker: Worker | null = null;
let ready = false;
let score = 0;
let options: {move:string;cp:number}[] = [];
let job: Job | undefined;
let queue: Job[] = [];
let idleTimer=0;
let hashSize=0;
function pump() {
  if(!worker||!ready||job)return;
  window.clearTimeout(idleTimer);
  if(!queue.length){
    idleTimer=window.setTimeout(reset,document.hidden?3000:45000);
    return;
  }
  job = queue.shift()!;
  const {fen, level, quick, preference, low} = job, config = levels[level];
  score = 0;
  options = [];
  const nextHash=low?8:16;
  if(hashSize!==nextHash){worker.postMessage('setoption name Hash value '+nextHash);hashSize=nextHash;}
  worker.postMessage('setoption name MultiPV value ' + (preference ? 3 : 1));
  worker.postMessage('setoption name Skill Level value ' + config.skill);
  worker.postMessage('position fen ' + fen);
  const depth=quick?(low?10:12):low?Math.min(config.depth,18):config.depth;
  const time=quick?(low?110:160):level===8?(low?950:2500):(low?90+level*65:150+level*90);
  worker.postMessage('go depth '+depth+' movetime '+time);
  job.timer=window.setTimeout(reset,time+5000);
}
function reset() {
  window.clearTimeout(idleTimer);
  worker?.terminate();
  hashSize=0;
  worker = null;
  ready = false;
  const pending = job ? [job,...queue] : queue;
  job = undefined;
  queue = [];
  pending.forEach(item => item.fail());
}
function spawn() {
  worker = new Worker(new URL('./engine/stockfish-19-lite-single.js', document.baseURI));
  worker.onerror = reset;
  worker.onmessage = ({data}) => {
    for (const line of String(data).split('\n')) {
      if (line === 'uciok') worker?.postMessage('isready');
      if (line === 'readyok') { ready = true; pump(); }
      if (!job) continue;
      const match = line.match(/\bscore (cp|mate) (-?\d+)/);
      if (match) {
        const cp = match[1] === 'cp' ? Number(match[2]) : Math.sign(Number(match[2]))*(10000-Math.abs(Number(match[2]))*50);
        const pv = line.match(/\bmultipv (\d+)\b.*\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);
        if (!pv || pv[1]==='1') score=cp;
        if (pv) options[Number(pv[1])-1] = {move:pv[2],cp};
      }
      if (line.startsWith('bestmove ')) {
        const finished = job;
        job = undefined;
        finished.done({move:(finished.preference && options[0] ? preferMove(finished.fen,options.filter(Boolean),finished.preference) : undefined) ?? line.split(' ')[1],cp:score,source:'stockfish'});
        pump();
      }
    }
  };
  worker.postMessage('uci');
}
export async function evaluate(fen: string, level = 8, quick = true, preference?:string,options:EngineOptions={}): Promise<Evaluation> {
  if(options.signal?.aborted)return cancelled;
  const g = new Chess(fen);
  if (g.isCheckmate()) return {move:'',cp:-10000,source:'stockfish'};
  if (g.isStalemate() || g.isInsufficientMaterial() || Number(fen.split(' ')[4])>=150) return {move:'',cp:0,source:'stockfish'};
  if (!quick) {
    const weak = beginner(g, level);
    if (weak) return {move:weak,cp:0,source:'local'};
  }
  return new Promise(resolve => {
    function clean() {
      window.clearTimeout(item.timer);
      options.signal?.removeEventListener('abort',abort);
    }
    function abort() {
      clean();
      if(job===item) {
        worker?.postMessage('stop');
        item.timer=window.setTimeout(reset,3000);
      } else queue=queue.filter(pending=>pending!==item);
      resolve(cancelled);
    }
    const item: Job = {
      fen,level,quick,preference,low:economy(options.mode),
      done: result => {clean();resolve(result);},
      fail: () => {
        clean();
        if(options.signal?.aborted)return;
        const material = g.board().flat().reduce((s,p) => s + (p ? (p.color === g.turn() ? 1 : -1) * value[p.type] : 0),0);
        const move = fallback(g);
        resolve({move:move ? uci(move) : '',cp:material,source:'local'});
      },
    };
    try {
      options.signal?.addEventListener('abort',abort,{once:true});
      queue.push(item);
      if (!worker) {
        spawn();
        idleTimer=window.setTimeout(reset,9000);
      }
      pump();
    } catch { reset(); }
  });
}


