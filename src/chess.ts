import { Chess, type Color, type Move, type Square } from 'chess.js';

export type Lang = 'ru' | 'en';
export type Copy = [string, string];
export const tr = (pair: Copy, lang: Lang) => pair[lang === 'ru' ? 0 : 1];
export const opposite = (color: Color): Color => color === 'w' ? 'b' : 'w';
export const uci = (move: Move) => move.from + move.to + (move.promotion ?? '');
export const pieceNames: Record<string, Copy> = {
  p:['пешка','pawn'], n:['конь','knight'], b:['слон','bishop'], r:['ладья','rook'], q:['ферзь','queen'], k:['король','king'],
};
export const value: Record<string, number> = {p:100,n:320,b:330,r:500,q:900,k:0};
export const levels = [
  {name:['Малыш Дино','Baby Dino'], elo:'100–300', skill:0, depth:2, miss:0.72},
  {name:['Новичок','Beginner'], elo:'300–600', skill:0, depth:3, miss:0.52},
  {name:['Ученик','Apprentice'], elo:'600–900', skill:1, depth:4, miss:0.32},
  {name:['Любитель','Casual'], elo:'900–1200', skill:3, depth:6, miss:0.14},
  {name:['Опытный','Experienced'], elo:'1200–1500', skill:6, depth:8, miss:0},
  {name:['Профессионал','Professional'], elo:'1500–2000', skill:10, depth:11, miss:0},
  {name:['Мастер','Master'], elo:'2000–2500', skill:15, depth:14, miss:0},
  {name:['Гроссмейстер','Grandmaster'], elo:'2500+', skill:19, depth:17, miss:0},
  {name:['Максимальный','Maximum'], elo:'MAX', skill:20, depth:30, miss:0},
] as {name:Copy;elo:string;skill:number;depth:number;miss:number}[];
export function makeGame(start: string, moves: string[]) {
  const game = start ? new Chess(start) : new Chess();
  for (const move of moves) game.move(move);
  return game;
}
const halfmoves = (g: Chess) => Number(g.fen().split(' ')[4]);
const positionKey = (fen:string) => fen.split(' ').slice(0,4).join(' ');
export function claimReason(g: Chess) {
  if (g.isThreefoldRepetition()) return 'repetition';
  if (g.isDrawByFiftyMoves()) return 'fifty';
  return '';
}
export function claimMoves(g: Chess) {
  const counts = new Map<string,number>();
  for (const {before} of g.history({verbose:true})) {
    const key = positionKey(before);
    counts.set(key,(counts.get(key) ?? 0)+1);
  }
  const key = positionKey(g.fen());
  counts.set(key,(counts.get(key) ?? 0)+1);
  if (halfmoves(g)<99 && !Array.from(counts.values()).some(count=>count>=2)) return [];
  return g.moves({verbose:true}).flatMap(move => {
    const next = new Chess(move.after);
    const reason = next.isCheckmate() ? '' : halfmoves(next)>=100 ? 'fifty' : (counts.get(positionKey(move.after)) ?? 0)>=2 ? 'repetition' : '';
    return reason ? [{move,reason}] : [];
  });
}
export function endReason(g: Chess): string {
  if (g.isCheckmate()) return opposite(g.turn());
  if (g.isStalemate()) return 'stalemate';
  if (g.isInsufficientMaterial()) return 'material';
  if (halfmoves(g)>=150) return 'seventy-five';
  if (g.isThreefoldRepetition()) {
    const key = positionKey(g.fen());
    if (g.history({verbose:true}).filter(move => positionKey(move.before)===key).length>=4) return 'fivefold';
  }
  return '';
}
export function exposed(g: Chess, color: Color) {
  return g.board().flat().filter(p => p && p.color === color && p.type !== 'k' && g.isAttacked(p.square, opposite(color)))
    .sort((a,b) => value[b!.type] - value[a!.type]);
}
export function explain(fen: string, code: string, lang: Lang): string {
  const position = new Chess(fen);
  const inCheck = position.inCheck();
  const move = position.move(code);
  const name = tr(pieceNames[move.piece], lang);
  const replies = position.moves({verbose:true});
  const victim = move.captured && tr(pieceNames[move.captured], lang);
  const threat = replies.find(reply => reply.captured && (reply.to === move.to ||
    (reply.flags.includes('e') && reply.to[0] === move.to[0] && reply.from[1] === move.to[1])));
  const givesCheck = position.inCheck();
  if (position.isCheckmate()) return tr(['Мат! Королю некуда уйти, и ему уже никто не может помочь.','Checkmate! The king has no escape and no piece can help.'],lang);
  if (inCheck) return tr([`Ход ${move.san} спасает короля от шаха. Теперь его нельзя взять.`,`${move.san} gets your king out of check and back to safety.`],lang);
  if (threat) {
    const attacker = tr(pieceNames[threat.piece],lang);
    return tr([`После ${move.san} соперник может взять твою фигуру на ${move.to}. Смотри: ${attacker} может сыграть ${threat.san}.`,`After ${move.san}, the opponent can take your piece on ${move.to}: the ${attacker} can play ${threat.san}.`],lang);
  }
  if (victim) return tr([`Ход ${move.san} забирает фигуру (${victim}). На этой клетке соперник не может взять твою фигуру следующим ходом.`,`${move.san} takes a ${victim}. Your opponent cannot take your piece on that square next turn.`],lang);
  if (givesCheck) return tr([`${move.san} объявляет шах. Соперник должен сразу спасать короля.`,`${move.san} gives check. Your opponent must get their king to safety immediately.`],lang);
  if (move.flags.includes('k') || move.flags.includes('q')) return tr(['Рокировка уводит короля с центра и выводит ладью ближе к игре.','Castling moves the king away from the center and brings the rook into play.'],lang);
  return tr([`Ход ${move.san} перемещает твою фигуру (${name}) на ${move.to}. Соперник не может сразу взять её на этой клетке.`,`${move.san} moves your ${name} to ${move.to}. Your opponent cannot immediately capture it there.`],lang);
}
export function fallback(g: Chess, random = Math.random, style = 0): Move | undefined {
  const options = g.moves({verbose:true});
  const score = (move: Move) => {
    g.move(move);
    const responses = g.moves({verbose:true});
    const maxReply = Math.max(0, ...responses.map(reply => reply.captured ? value[reply.captured] * (reply.to === move.to ? 1 : 0.67) : 0));
    const total = (g.isCheckmate() ? 100000 : 0) + (move.captured ? value[move.captured] : 0) +
      (move.promotion ? value[move.promotion] - 100 : 0) - maxReply + (g.inCheck() ? 25 + style * 14 : 0) +
      ('de'.includes(move.to[0]) && '45'.includes(move.to[1]) ? 32 : 0) + random() * 30;
    g.undo();
    return total;
  };
  return options.map(move => ({move, score:score(move)})).sort((a,b) => b.score-a.score)[0]?.move;
}
export function beginner(g: Chess, level: number, random = Math.random): string | undefined {
  const options = g.moves({verbose:true});
  if (options.length && random() < levels[level].miss) {
    return uci(options[Math.floor(random()*options.length)]);
  }
}
export function elapsedClock(ms: number) {
  const sec = Math.ceil(Math.max(0,ms)/1000);
  return Math.floor(sec/60) + ':' + String(sec%60).padStart(2,'0');
}
export const classify = (loss: number) => loss <= 20 ? 0 : loss <= 85 ? 1 : loss <= 200 ? 2 : 3;
export const accuracy = (losses: number[]) => losses.length
  ? Math.round(losses.reduce((sum, loss) => sum + 100 * Math.exp(-loss / 260), 0) / losses.length)
  : null;
export function arrowPoints(from: Square, to: Square, flip: boolean) {
  const xy = (sq: Square) => {
    const x = sq.charCodeAt(0) - 97, y = 8 - Number(sq[1]);
    return [(flip ? 7 - x : x) + .5, (flip ? 7 - y : y) + .5];
  };
  return [...xy(from), ...xy(to)];
}


export const resultColor = (result:string) => result.startsWith('time-') || result.startsWith('resign-') ? result.at(-1)! : result;
