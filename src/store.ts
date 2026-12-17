import { type Color } from 'chess.js';
import { type Lang } from './chess.ts';
export type Mode = 'bot'|'duo'|'training';
export type Settings = {lang:Lang;theme:'dark'|'light';music:number;sound:number;voice:number;speak:boolean;speed:number;board:number;pieces:number;level:number;help:number;time:number;color:'w'|'b'|'random';text:number;skin:number;performance:'auto'|'standard'|'low'};
export const defaults:Settings = {lang:'ru',theme:'dark',music:0,sound:55,voice:80,speak:false,speed:1,board:0,pieces:0,level:0,help:2,time:0,color:'w',text:1,skin:0,performance:'auto'};
export type SavedGame = {id:string;mode:Mode;start:string;moves:string[];human:Color;level:number;time:number;startedAt?:number;clock:[number,number];clockMoves?:[number,number][];result?:string;boss?:number};
export type RecordGame = SavedGame & {result:string;date:number};
export type Progress = {xp:number;lessons:string[];puzzles:string[];worlds:number[];trials:number[];daily:string[];lessonErrors:Record<string,number>;themes:Record<string,number>;games:RecordGame[];wins:number;streak:number;bestStreak:number;active?:SavedGame};
export const initial: Progress = {xp:0,lessons:[],puzzles:[],worlds:[],trials:[],daily:[],lessonErrors:{},themes:{},games:[],wins:0,streak:0,bestStreak:0};
export const levelOf = (xp:number) => Math.floor(xp/100) + 1;
export function dayKey(d = new Date()) {
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
}
export function rewardGame(p:Progress, game:SavedGame, result:string, themeCounts:Record<string,number>):Progress {
  if (p.games.some(record => record.id === game.id)) return p;
  const isWin = game.mode === 'bot' && game.human === result;
  const boss = isWin ? game.boss : undefined;
  const newWorld = boss !== undefined && !p.worlds.includes(boss);
  const streak = game.mode !== 'bot' ? p.streak : isWin ? p.streak+1 : 0;
  const themes = {...p.themes};
  for (const [key,count] of Object.entries(themeCounts)) themes[key] = (themes[key] ?? 0) + count;
  return {...p,active:undefined,xp:p.xp + (newWorld ? 90 : isWin ? 45 : 15),wins:p.wins + Number(isWin),streak,bestStreak:Math.max(p.bestStreak,streak),themes,
    worlds:newWorld ? [...p.worlds,boss!] : p.worlds,games:[{...game,result,date:Date.now()},...p.games]};
}
