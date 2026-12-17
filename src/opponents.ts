import { Chess } from 'chess.js';
import {type Copy,uci} from './chess.ts';

export const opponents: {name:Copy;style:Copy;art:number;replies:Record<string,string>;preference:string}[] = [
  {name:['Топот','Stomper'],style:['Легко отвлекается и любит пешки.','Gets distracted easily and loves pawns.'],art:0,replies:{e4:'e7e5',d4:'d7d5'},preference:'p'},
  {name:['Кремень','Flint'],style:['Занимает центр и строит крепкую оборону.','Takes the center and builds a solid defense.'],art:1,replies:{e4:'c7c6',d4:'d7d5',d3:'d7d5'},preference:'castle'},
  {name:['Веточка','Twig'],style:['Развивает слонов и ищет длинные диагонали.','Develops bishops and looks for long diagonals.'],art:2,replies:{e4:'g7g6',d4:'g7g6'},preference:'b'},
  {name:['Искра','Spark'],style:['Быстро выводит коней и любит шахи.','Develops knights quickly and loves checks.'],art:3,replies:{e4:'g8f6',d4:'g8f6',c4:'g8f6'},preference:'n'},
  {name:['Кора','Cora'],style:['Ищет активную игру и тактические взятия.','Looks for active play and tactical captures.'],art:4,replies:{e4:'c7c5',d4:'e7e6'},preference:'capture'},
  {name:['Базальт','Basalt'],style:['Укрывает короля и подключает ладьи.','Shelters the king and brings rooks into play.'],art:5,replies:{e4:'e7e6',d4:'g8f6',c4:'e7e6'},preference:'r'},
  {name:['Профессор Рекс','Professor Rex'],style:['Гибко меняет план и хорошо играет окончания.','Changes plans easily and plays endgames well.'],art:5,replies:{e4:'e7e5',d4:'d7d5',c4:'e7e5'},preference:'center'},
];
export function bookMove(start:string,moves:string[],index:number):string|undefined {
  if (start || moves.length!==1) return;
  const game = new Chess();
  const first = game.move(moves[0]);
  return opponents[index].replies[first.san];
}
export function preferMove(fen:string,options:{move:string;cp:number}[],preference:string):string|undefined {
  const best = options[0];
  if (!best?.move || Math.abs(best.cp)>5000) return best?.move;
  const g = new Chess(fen);
  const legal = new Map(g.moves({verbose:true}).map(m=>[uci(m),m]));
  const positional = options.find(option => {
    if (option.cp < best.cp - 30) return false;
    const move = legal.get(option.move);
    if (!move) return false;
    if (preference==='capture') return Boolean(move.captured);
    if (preference==='castle') return move.flags.includes('k') || move.flags.includes('q');
    if (preference==='center') return 'de'.includes(move.to[0]) && '45'.includes(move.to[1]);
    return move.piece===preference;
  });
  return positional?.move ?? best.move;
}
