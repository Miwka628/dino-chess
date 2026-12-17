import {makeGame} from './chess.ts';
import {allLessons,puzzles,worlds} from './content.ts';
import {defaults,initial,type Progress,type SavedGame,type Settings} from './store.ts';
type Dictionary = Record<string,unknown>;
export type Save = {format:'dino-chess';version:1;settings:Settings;progress:Progress};
const record=(x:unknown):x is Dictionary => !!x && typeof x==='object' && !Array.isArray(x);
const whole=(x:unknown,max=1e9):x is number => typeof x==='number' && Number.isInteger(x) && x>=0 && x<=max;
const inList=(x:unknown,values:unknown[])=>values.includes(x);
const datePattern=/^\d{4}-\d{1,2}-\d{1,2}$/;
const movePattern=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
const idPattern=/^[a-zA-Z0-9_-]{1,80}$/;
const results=['w','b','stalemate','repetition','material','fifty','seventy-five','fivefold','draw','time-w','time-b','draw-time','resign-w','resign-b'];
const lessons=allLessons.map(l=>l.id);
const puzzleIds=puzzles.map(l=>l.id);
const pair=(x:unknown)=>Array.isArray(x)&&x.length===2&&x.every(n=>whole(n,24*60*60*1000));
function validGame(x:unknown,finished:boolean):x is SavedGame {
  if(!record(x)||typeof x.id!=='string'||!idPattern.test(x.id)||!inList(x.mode,['bot','duo','training'])||
    typeof x.start!=='string'||x.start.length>150||!Array.isArray(x.moves)||x.moves.length>1200||
    !x.moves.every(m=>typeof m==='string'&&movePattern.test(m))||!inList(x.human,['w','b'])||!whole(x.level,8)||
    !inList(x.time,[0,3,5,10,15])||!pair(x.clock)||(x.boss!==undefined&&!whole(x.boss,worlds.length-1))||
    (x.startedAt!==undefined&&!whole(x.startedAt,9e15))||
    (x.clockMoves!==undefined&&(!Array.isArray(x.clockMoves)||x.clockMoves.length!==x.moves.length+1||!x.clockMoves.every(pair)))||
    (finished?(!inList(x.result,results)||!whole(x.date,9e15)):x.result!==undefined))return false;
  try {makeGame(x.start,x.moves);return true;} catch {return false;}
}
export function makeSave(settings:Settings,progress:Progress):Save {return {format:'dino-chess',version:1,settings,progress};}
export function parseSave(text:string):Save {
  const fail=():never=>{throw new Error('Invalid Dino Chess save');};
  if(text.length>6_000_000)return fail();
  const doc:unknown=JSON.parse(text);
  if(!record(doc)||doc.format!=='dino-chess'||doc.version!==1||!record(doc.settings)||!record(doc.progress))return fail();
  const s={...defaults,...doc.settings}, p={...initial,...doc.progress};
  if(!inList(s.lang,['ru','en'])||!inList(s.theme,['dark','light'])||!whole(s.music,100)||!whole(s.sound,100)||!whole(s.voice,100)||
    typeof s.speak!=='boolean'||!inList(s.speed,[0,.65,1,1.7])||!whole(s.board,2)||!whole(s.pieces,1)||!whole(s.level,8)||
    !whole(s.help,3)||!inList(s.time,[0,3,5,10,15])||!inList(s.color,['w','b','random'])||!inList(s.text,[1,1.14,1.25])||
    !whole(s.skin,2)||!inList(s.performance,['auto','standard','low']))return fail();
  const array=(x:unknown,predicate:(y:unknown)=>boolean)=>Array.isArray(x)&&x.length<=10000&&x.every(predicate)&&new Set(x).size===x.length;
  const counts=(x:unknown)=>record(x)&&Object.entries(x).every(([key,value])=>lessons.includes(key)&&whole(value));
  if(!whole(p.xp)||!whole(p.wins)||!whole(p.streak)||!whole(p.bestStreak)||!array(p.lessons,id=>typeof id==='string'&&lessons.includes(id))||
    !array(p.puzzles,id=>typeof id==='string'&&puzzleIds.includes(id))||!array(p.worlds,id=>whole(id,worlds.length-1))||!array(p.trials,id=>whole(id,worlds.length-1))||
    !array(p.daily,id=>typeof id==='string'&&datePattern.test(id))||!counts(p.lessonErrors)||!counts(p.themes)||
    !Array.isArray(p.games)||p.games.length>5000||!p.games.every(game=>validGame(game,true))||
    new Set(p.games.map(game=>game.id)).size!==p.games.length||(p.active!==undefined&&!validGame(p.active,false)))return fail();
  const settings=Object.fromEntries(Object.keys(defaults).map(key=>[key,s[key as keyof Settings]])) as Settings;
  const progress=Object.fromEntries([...Object.keys(initial),'active'].map(key=>[key,p[key as keyof Progress]])) as Progress;
  return makeSave(settings,progress);
}
