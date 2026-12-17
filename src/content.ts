import { forcedMates } from './mates.ts';
import { Chess, type Square } from 'chess.js';
import { type Copy, uci } from './chess.ts';
export type Task = {fen:string; answer:string[]; prompt:Copy; replies?:Record<string,string>; continuations?:Record<string,Task>};
export type Lesson = {id:string; name:Copy; tip:Copy; tasks:Task[]};
const board = (pieces: Record<string,string>, turn = 'w', rights = '-', ep = '-') => {
  const ranks = Array.from({length:8}, (_,y) => Array.from('abcdefgh', x => pieces[x + (8-y)] ?? '1').join('').replace(/1+/g, m => String(m.length)));
  return ranks.join('/') + ` ${turn} ${rights} ${ep} 0 1`;
};
const task = (pieces: Record<string,string>, answer: string, ru: string, en: string, turn = 'w', rights = '-', ep = '-'):Task =>
  ({fen:board(pieces,turn,rights,ep), answer: answer.split(' '), prompt:[ru,en]});
const exercise = (piece: string, from: string, to: string, goal:Copy, target = '') => {
  const pieces = {...(piece==='K' ? {} : {h1:'K'}),[from]:piece,...(target ? {[to]:target} : {})};
  const king = ['h8','b8','a8','g8'].find(square => {
    const candidate = {...pieces,[square]:'k'};
    return !new Chess(board(candidate,'b')).inCheck();
  })!;
  return task({...pieces,[king]:'k'},from+to,goal[0],goal[1]);
};
const goal = (to:string):Copy => [`Поставь фигуру на ${to}.`,`Move the piece to ${to}.`];
const take = (to:string):Copy => [`Забери фигуру на ${to}.`,`Capture the piece on ${to}.`];
const lesson = (id:string, ru:string, en:string, tip:Copy, ...tasks:Task[]):Lesson => ({id,name:[ru,en],tip,tasks});
const standard = new Chess().fen();
const opening = (answer:string, ru:string, en:string, ...moves:string[]):Task => {
  const g = new Chess();
  moves.forEach(move => g.move(move));
  return {fen:g.fen(),answer:answer.split(' '),prompt:[ru,en]};
};
const mate1 = task({f6:'K',g6:'Q',h8:'k'},'g6g7','Поставь мат за один ход.','Deliver checkmate in one.');
const ep = task({a1:'K',h8:'k',e5:'P',d5:'p'},'e5d6','Чёрная пешка только что прошла с d7 на d5. Забери её, встав на d6.','Black just played d7–d5. Capture that pawn by landing on d6.','w','-','d6');
const castle = task({e1:'K',h1:'R',e8:'k'},'e1g1','Передвинь короля на две клетки вправо.','Move the king two squares to the right.','w','K');
const protect = task({e1:'K',a2:'R',e8:'r',h8:'k'},'a2e2','Ладья соперника даёт шах. Поставь свою ладью между ней и королём.','The enemy rook gives check. Place your rook between it and the king.');
const promotion = task({a1:'K',g7:'P',a8:'k'},'g7g8q g7g8r g7g8b g7g8n','Дойди до последнего ряда и выбери новую фигуру.','Reach the last rank and choose a new piece.');
const fork = task({b1:'K',d5:'N',e8:'k',a8:'r'},'d5c7','Прыгни так, чтобы одновременно напасть на короля e8 и ладью a8.','Jump to attack the king on e8 and rook on a8 at once.');
const queenSave = task({a1:'K',d3:'Q',h8:'k',d8:'r'},'d3e4','Ферзь под ударом ладьи. Уведи ферзя на e4.','The rook attacks your queen. Move the queen to e4.');
const pin = task({a1:'K',c4:'B',e8:'k',d7:'n'},'c4b5','Свяжи коня с королём. Найди диагональ, на которой стоят обе чёрные фигуры.','Pin the knight to its king. Find the diagonal with both black pieces.');
const discover = task({a1:'K',e1:'R',e4:'B',e8:'k',b7:'p'},'e4b7','Сделай шах ладьёй, забрав пешку своим слоном.','Give check with the rook by capturing the pawn with your bishop.');
const check = task({a1:'K',a2:'R',h8:'k'},'a2h2 a2a8','Сделай ход ладьёй, после которого король соперника под ударом.','Move your rook so that it attacks the opposing king.');

export const chapters: {title:Copy; lessons:Lesson[]}[] = [
  {title:['Знакомство с шахматами','Meet the chessboard'], lessons:[
    lesson('board','Первая встреча','First steps',['Доска похожа на плитку: светлые и тёмные клетки идут по очереди. У каждой клетки есть имя, как у домика. Назови домик e4 и отправь туда пешку. Белые ходят первыми.','Light and dark squares alternate. Each square has an address like a little house. Send the pawn to e4. White always moves first.'], {...opening('e2e4','Поставь белую пешку на e4.','Move the white pawn to e4.'),fen:standard}),
    lesson('goal','Кто такой король?','Meet the king',['У каждого игрока есть король. Цель игры — поставить королю соперника мат: напасть так, чтобы он не смог спастись.','Each player has a king. To win, attack the other king so it has no escape. That’s checkmate.'],exercise('K','g2','f2',goal('f2'))),
  ]},
  {title:['Изучение фигур','Meet the pieces'], lessons:[
    lesson('pawn','Пешка','Pawn',['Пешка идёт прямо на клетку. Из своего начального ряда она может сделать два шага. Забирает фигурку наискосок.','A pawn walks straight one square. From its starting row it may walk two. It captures diagonally.'],
      exercise('P','e2','e3',goal('e3')),exercise('P','d2','d4',goal('d4')),exercise('P','e4','d5',take('d5'),'p')),
    lesson('rook','Ладья','Rook',['Ладья бегает прямо, как машинка. По ряду или по столбику, пока путь свободен.','The rook drives in a straight line. Along a row or a column, as far as the road is clear.'],
      exercise('R','d4','d7',goal('d7')),exercise('R','b3','f3',goal('f3')),exercise('R','b4','b7',take('b7'),'n')),
    lesson('bishop','Слон','Bishop',['Слон ходит наискосок и всегда остаётся на клетках одного цвета.','A bishop walks diagonally and always stays on squares of one color.'],
      exercise('B','c3','f6',goal('f6')),exercise('B','f4','c7',goal('c7')),exercise('B','e3','b6',take('b6'),'p')),
    lesson('knight','Конь','Knight',['Два шага в одну сторону и один поперёк. Конь умеет прыгать через другие фигуры!','Two steps one way and one step sideways. A knight jumps over other pieces!'],
      exercise('N','d4','f5',goal('f5')),task({h1:'K',h8:'k',b1:'N',b2:'P',c2:'P'},'b1c3','Перепрыгни через пешки на c3.','Jump over the pawns to c3.'),exercise('N','e4','d6',take('d6'),'r')),
    lesson('queen','Ферзь','Queen',['Ферзь умеет и прямо, как ладья, и наискосок, как слон.','A queen moves straight like a rook and diagonally like a bishop.'],
      exercise('Q','d4','d7',goal('d7')),exercise('Q','d4','g7',goal('g7')),exercise('Q','c3','f3',take('f3'),'n')),
    lesson('king','Король','King',['Король делает один маленький шаг в любую сторону. На клетку под ударом идти нельзя.','A king takes one little step in any direction. It cannot step onto an attacked square.'],
      exercise('K','e2','e3',goal('e3')),task({e3:'K',h8:'k',f8:'r'},'e3d4','Уйди по диагонали на безопасную клетку d4.','Take a diagonal step to the safe square d4.'),task({e4:'K',h8:'k',f5:'p'},'e4f5','Забери пешку рядом с королём.','Capture the pawn next to the king.')),
  ]},
  {title:['Основные правила','The rules'], lessons:[
    lesson('capture','Взятие фигур','Captures',['Чтобы забрать чужую фигурку, встань на её место. Она уйдёт с доски.','To capture a piece, move onto its square. It comes off the board.'],exercise('R','a2','a6',take('a6'),'p')),
    lesson('check','Шах','Check',['Шах значит, что король под ударом. Нужно сразу его спасти.','Check means the king is under attack. It has to get to safety immediately.'],check,protect),
    lesson('mate','Мат','Checkmate',['Если король под ударом и спастись невозможно, это мат. Партия закончилась!','When the king is under attack and cannot escape, it is checkmate. The game is over!'],mate1),
    lesson('stalemate','Пат','Stalemate',['Если у игрока нет разрешённых ходов и его король в безопасности, это пат. Партия заканчивается вничью.','If a player has no legal move and their king is safe, it is stalemate. The game is a draw.'],task({f6:'K',g5:'Q',h8:'k'},'g5g6','Попробуй создать пат ходом ферзя на g6.','Try creating stalemate by moving the queen to g6.')),
    lesson('safety','Спаси короля','King safety',['От шаха можно уйти, закрыться фигурой или забрать нападающую фигуру.','To escape check, move away, block the attack or capture the attacker.'],protect),
    lesson('castle','Рокировка','Castling',['Король шагает на две клетки к ладье, а ладья встаёт рядом с другой стороны. Король и ладья должны стоять на своих местах с начала игры, путь между ними свободен. Король не может начать, пересечь или закончить рокировку под ударом.','The king takes two steps toward a rook, which hops over it. Neither piece can have moved, the way must be clear, and the king cannot start, cross or finish under attack.'],castle),
    lesson('promote','Превращение','Promotion',['На последней линии пешка становится ферзём, ладьёй, слоном или конём.','On the last rank a pawn becomes a queen, rook, bishop or knight.'],promotion),
    lesson('passing','Взятие на проходе','En passant',['Если пешка соперника прошла сразу две клетки и встала рядом с твоей, её можно забрать, как если бы она прошла одну. Только следующим ходом.','If an enemy pawn advances two squares to land beside yours, capture it as if it had moved one square. This works only on the next turn.'],ep),
    lesson('draw','Ничья','Draws',['При ничьей никто не побеждает. Три повтора или 50 ходов без взятий и ходов пешками дают право попросить ничью. После пяти повторов или 75 таких ходов игра заканчивается сама. Пат и положение без возможности мата тоже дают ничью.','A draw has no winner. Three repetitions or 50 moves by each side without a capture or pawn move let you claim a draw. Five repetitions or 75 such moves draw automatically. Stalemate and positions where no mate is possible also end in a draw.'],task({b1:'K',c3:'B',h8:'k',d4:'n'},'c3d4','Забери последнего чёрного коня. Останутся короли и один слон: мата не будет.','Take the last black knight. Two kings and one bishop cannot give checkmate.')),
  ]},
  {title:['Первые стратегии','First strategies'], lessons:[
    lesson('value','Ценность фигур','Piece value',['Пешка стоит примерно 1, конь и слон — 3, ладья — 5, ферзь — 9. Короля терять нельзя.','Pawn ≈ 1, knight and bishop ≈ 3, rook ≈ 5, queen ≈ 9. The king is priceless.'],task({a1:'K',d4:'Q',b8:'k',d6:'p',f4:'r'},'d4f4','Выбери более ценную из фигур, которые можно забрать.','Capture the more valuable of the available pieces.')),
    lesson('defend','Защищай фигуры','Defend pieces',['Защищённую фигуру проще спасти: если её заберут, ты сможешь взять в ответ.','When a piece is defended, if it is taken you can take back.'],task({h1:'K',h8:'k',d4:'N',a2:'R',d8:'r'},'a2d2','Поставь ладью на линию коня так, чтобы она его защищала.','Put your rook on the knight’s file to defend it.')),
    lesson('attack','Нападай на фигуры','Attack pieces',['Иногда стоит сначала напасть на фигуру, чтобы сопернику пришлось её спасать.','Sometimes an attack makes your opponent spend a turn saving a piece.'],task({a1:'K',a2:'R',h8:'k',d7:'n'},'a2d2','Напади ладьёй на коня, переставив её на ту же вертикаль.','Attack the knight by moving the rook onto the same file.')),
    lesson('center','Контроль центра','Control the center',['Четыре клетки в середине — d4, e4, d5 и e5. Из центра фигуркам легче попасть в разные части доски.','The center squares are d4, e4, d5 and e5. Pieces can reach more places from the middle.'],opening('e2e4 d2d4','Займи пешкой одну из клеток в центре.','Occupy a center square with a pawn.')),
    lesson('develop','Развивай фигуры','Develop pieces',['В начале выведи коней и слонов с первой линии. Хорошо, если они будут смотреть в центр.','Bring knights and bishops off the back rank early. It helps if they look toward the center.'],opening('g1f3 b1c3','Выведи коня, чтобы он контролировал центр.','Develop a knight so it controls the center.','e2e4','e7e5')),
    lesson('safe-king','Укрой короля','Shelter the king',['Королю часто уютнее у края за пешками. Сделай рокировку, если путь свободен.','The king is often safer near the edge behind pawns. Castle when the way is clear.'],castle),
    lesson('profit','Ищи выгодный ход','Look for profitable moves',['Перед взятием проверь, сможет ли соперник взять твою сильную фигуру в ответ.','Before capturing, check if the opponent can take your valuable piece back.'],queenSave),
  ]},
  {title:['Шахматные комбинации','Chess tactics'], lessons:[
    lesson('mate1','Мат в один ход','Mate in one',['Найди шах, от которого нельзя убежать. Проверь все соседние клетки короля.','Find a check the king cannot escape. Check its neighboring squares.'],mate1),
    lesson('mate2','Мат в два хода','Mate in two',['Сначала оставь королю мало места, затем проверь его ответ.','Restrict the king, then work out its reply.'],forcedMates[0]),
    lesson('mate3','Мат в три хода','Mate in three',['Проверь, куда может уйти король после каждого шаха.','Check where the king can run after every check.'],forcedMates[1]),
    lesson('fork','Вилка','Fork',['Вилка — один ход, который нападает сразу на две фигуры. Конь особенно ловкий.','A fork attacks two pieces at once. Knights are especially good at it.'],fork),
    lesson('pin','Связка','Pin',['Если конь стоит между слоном и своим королём, он не может уйти: нельзя открывать шах собственному королю.','If a knight stands between a bishop and its own king, it cannot move and expose its own king to check.'],pin),
    lesson('double','Двойное нападение','Double attack',['Когда под ударом сразу две фигуры, сопернику бывает трудно спасти обе.','When two pieces are attacked, it can be hard to save both.'],fork),
    lesson('discovered-attack','Открытое нападение','Discovered attack',['Передвинь одну фигуру, чтобы другая стала нападать из-за неё.','Move one piece out of the way to uncover an attack by another.'],task({a1:'K',e1:'R',e4:'B',e8:'q',h8:'k'},'e4b7','Убери слона с вертикали e на b7. На кого теперь нападает ладья?','Move the bishop to b7. What does the rook attack now?')),
    lesson('discovered-check','Открытый шах','Discovered check',['Иногда фигура уходит с дороги и другая сразу даёт шах.','Sometimes a piece steps aside and another piece gives check.'],discover),
    lesson('deflection','Отвлечение','Deflection',['Попробуй выманить фигуру, которая защищает важную клетку.','Try luring a piece away from an important square.'],task({a1:'K',e1:'R',c4:'B',h8:'k',e8:'r',e7:'q'},'e1e7','Ладья e8 защищает ферзя. Забери ферзя, вынуждая ладью покинуть e8 при ответном взятии.','The rook on e8 guards the queen. Take the queen so a recapture pulls the rook off e8.')),
    lesson('combination','Свяжи приёмы','Put tactics together',['Сначала посмотри на шахи, затем на взятия и угрозы.','Look for checks first, then captures and threats.'],discover,fork),
  ]},
  {title:['Продвинутое обучение','Advanced training'], lessons:[
    lesson('opening','Основы дебютов','Opening principles',['Дебют — начало партии. Борись за центр, выводи лёгкие фигуры и укрой короля.','The opening is the beginning. Fight for the center, develop minor pieces and tuck your king away.'],opening('f1c4','Выведи слона на c4, где он смотрит на слабую пешку f7.','Develop the bishop to c4, where it eyes the weak pawn on f7.','e2e4','e7e5','g1f3','b8c6')),
    lesson('middlegame','Миттельшпиль','Middlegame',['В середине игры ищи ход, который создаёт угрозу и улучшает фигуру.','In the middle game, look for moves that improve a piece while creating a threat.'],pin),
    lesson('endgame','Эндшпиль','Endgame',['Когда фигур мало, король становится активным. Он может помочь пешке пройти до последнего ряда.','With fewer pieces, the king becomes active. It can escort a pawn to promotion.'],task({e5:'K',e6:'P',a8:'k'},'e5d6 e5f6','Поставь короля рядом с пешкой, чтобы он защищал клетку e7.','Step alongside the pawn so the king guards e7.')),
    lesson('planning','Думай наперёд','Think ahead',['Вообрази ответ соперника. Что ты сделаешь после него?','Imagine your opponent’s reply. What will you do next?'],fork,protect),
    lesson('position','Анализ позиции','Read the position',['Посмотри, чей король в безопасности, сколько у каждого фигур и что находится под ударом.','Look at king safety, material and which pieces are under attack.'],queenSave,check),
    lesson('mistakes','Типичные ошибки','Common mistakes',['Проверь, не оставляешь ли ты фигуру под ударом. Особенно если двигаешь ферзя.','Check whether you are leaving a piece hanging, especially when moving your queen.'],queenSave),
    lesson('structure','Позиционная игра','Positional play',['Ладьи любят открытые вертикали — столбики, где нет пешек. Оттуда они могут давить на дальние клетки.','Rooks like open files, columns with no pawns. From there they can reach deep into the board.'],task({a1:'K',b2:'P',d2:'P',b1:'R',h8:'k'},'b1c1','Поставь ладью на открытую вертикаль c.','Move the rook onto the open c-file.')),
  ]},
];
export const allLessons = chapters.flatMap(chapter => chapter.lessons);
export const puzzles = [
  {id:'good', name:['Найди правильный ход','Find the right move'] as Copy, task:chapters[3].lessons[3].tasks[0],level:1,icon:'🎯'},
  {id:'rescue', name:['Спаси фигуру','Save a piece'] as Copy,task:queenSave,level:1,icon:'🛟'},
  {id:'guard', name:['Защити короля','Protect the king'] as Copy,task:protect,level:2,icon:'🛡️'},
  {id:'one', name:['Поставь мат','Give checkmate'] as Copy,task:mate1,level:2,icon:'👑'},
  {id:'passing', name:['Пешечный сюрприз','Pawn surprise'] as Copy,task:ep,level:2,icon:'🌿'},
  {id:'comb', name:['Найди комбинацию','Find the tactic'] as Copy,task:discover,level:3,icon:'💎'},
  {id:'gain', name:['Выиграй фигуру','Win material'] as Copy,task:fork,level:3,icon:'⚔️'},
  {id:'clock', name:['Гонка на время','Beat the clock'] as Copy,task:pin,level:3,icon:'⏱️',time:45},
];
export const worlds: {name:Copy; story:Copy; boss:Copy; relic:Copy; icon:string;lesson:string;trial:Task;level:number;start?:string}[] = [
  {name:['Долина пешек','Pawn Valley'],story:['У реки пропал янтарный ключ. Пешки оставили следы на другом берегу. Помоги Дино пройти по следу и найди смотрителя долины.','An amber key vanished by the river. The pawns left tracks across the water. Follow them to the valley keeper.'],boss:['Топот','Stomper'],relic:['Янтарный ключ','Amber key'],icon:'🌿',lesson:'pawn',trial:ep,level:0,start:board({f7:'K',g6:'P',h8:'k'})},
  {name:['Крепость ладей','Rook Fortress'],story:['Мост поднимается только по прямой. Покажи, чему тебя научила ладья, чтобы попасть внутрь.','The drawbridge only moves in straight lines. Show what the rook taught you to get inside.'],boss:['Кремень','Flint'],relic:['Каменная башня','Stone tower'],icon:'🏰',lesson:'rook',trial:protect,level:1,start:board({a1:'R',h1:'R',e2:'K',e8:'k',e6:'p'})},
  {name:['Лес слонов','Bishop Woods'],story:['Светлячки ведут нас по диагональной тропе. В чаще ждёт хранитель леса.','Fireflies lead us down a diagonal path. The forest guardian waits in the thicket.'],boss:['Веточка','Twig'],relic:['Крыло светлячка','Firefly wing'],icon:'🌲',lesson:'bishop',trial:pin,level:2,start:board({f6:'K',g3:'Q',c2:'B',h8:'k',h7:'p'})},
  {name:['Горы коней','Knight Mountains'],story:['Обычные фигурки не перепрыгнут этот ручей. Зато горным коням он нипочём.','Most pieces cannot leap the stream. The mountain knights can!'],boss:['Искра','Spark'],relic:['Горная подкова','Mountain horseshoe'],icon:'⛰️',lesson:'knight',trial:fork,level:3},
  {name:['Королевство ферзя','Queen’s Realm'],story:['Площадь полна пышных ковров и шахматных загадок. Королева ждёт смелого гостя.','The plaza is full of colorful rugs and chess riddles. The queen awaits a brave guest.'],boss:['Кора','Cora'],relic:['Лиловый кристалл','Lilac crystal'],icon:'💎',lesson:'queen',trial:queenSave,level:4},
  {name:['Замок короля','King’s Castle'],story:['Вулкан пыхтит за стенами замка. Найди безопасное место для короля.','A volcano huffs behind the castle. Find a safe spot for the king.'],boss:['Базальт','Basalt'],relic:['Защитный щит','Guardian shield'],icon:'🌋',lesson:'king',trial:castle,level:5},
  {name:['Остров шахматных мастеров','Island of Chess Masters'],story:['Ветер наполнил паруса. На острове нас ждёт последняя партия и сундук воспоминаний.','The wind has filled our sails. The island holds one final match and a chest of memories.'],boss:['Профессор Рекс','Professor Rex'],relic:['Корона мастера','Master’s crown'],icon:'🏝️',lesson:'combination',trial:discover,level:6},
];
export function isAnswer(task:Task, code:string) {
  try { const move = new Chess(task.fen).move(code); return task.answer.includes(uci(move)); } catch { return false; }
}
export const square = (s:string) => s as Square;



