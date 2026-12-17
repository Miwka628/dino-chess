import {Mentor} from './Mentor.tsx';
import {bookMove,opponents} from './opponents.ts';
import {useEffect,useMemo,useRef,useState} from 'react';
import { ArrowLeft, ArrowRight, ChevronsLeft, ChevronsRight, Clock3, Flag, FlipVertical2, Lightbulb, RotateCcw, ScrollText, Sparkles, Volume2 } from 'lucide-react';
import {type Square} from 'chess.js';
import { Board, Piece } from './Board.tsx';
import { accuracy, claimMoves, claimReason, classify, elapsedClock, endReason, explain, exposed, levels, makeGame, opposite, pieceNames, resultColor, tr, type Copy } from './chess.ts';
import { evaluate } from './engine.ts';
import { playSound } from './sound.ts';
import { type SavedGame,type Settings } from './store.ts';
import { worlds } from './content.ts';

const results:Record<string,Copy> = {
  w:['Белые победили','White wins'],b:['Чёрные победили','Black wins'],stalemate:['Ничья · пат','Draw · stalemate'],
  repetition:['Ничья · повторение позиции','Draw · repetition'],material:['Ничья · недостаточно фигур','Draw · insufficient material'],
  fifty:['Ничья · правило 50 ходов','Draw · fifty-move rule'],'seventy-five':['Ничья · правило 75 ходов','Draw · seventy-five-move rule'],fivefold:['Ничья · пятикратное повторение','Draw · fivefold repetition'],draw:['Ничья по соглашению','Draw by agreement'],
  'time-w':['Время вышло у чёрных. Белые победили','Black ran out of time. White wins'],
  'time-b':['Время вышло у белых. Чёрные победили','White ran out of time. Black wins'],
  'draw-time':['Ничья · время и недостаточно фигур для мата','Draw · time and insufficient mating material'],
  'resign-w':['Чёрные сдались. Белые победили','Black resigns. White wins'],
  'resign-b':['Белые сдались. Чёрные победили','White resigns. Black wins'],
};

const labels:Copy[] = [['Сильный ход','Strong move'],['Неточность','Inaccuracy'],['Ошибка','Mistake'],['Грубая ошибка','Blunder']];
interface GameProps {
  data:SavedGame; settings:Settings; onUpdate:(g:SavedGame)=>void;
  onFinish:(g:SavedGame,result:string,themes:Record<string,number>)=>void; onBack:()=>void; onRematch:()=>void;
}
export function Game({data,settings,onUpdate,onFinish,onBack,onRematch}:GameProps) {
  const t = (ru:string,en:string) => tr([ru,en],settings.lang);
  const chess = useMemo(() => makeGame(data.start,data.moves),[data.start,data.moves]);
  const live = useRef(data);
  live.current = data;
  const currentFen = chess.fen();
  const botTurn = data.mode==='bot' && chess.turn()!==data.human;
  const opponent = data.mode==='bot' ? opponents[data.boss ?? Math.min(6,data.level)] : undefined;
  const [flip,setFlip] = useState(data.human==='b');
  const [hint,setHint] = useState<{fen:string;code:string}>();
  const [advice,setAdvice] = useState('');
  const [busy,setBusy] = useState(false);
  const [ask,setAsk] = useState<'resign'|'draw'|'claim'>();
  const [now,setNow] = useState(Date.now());
  const [view,setView] = useState<number>();
  const [analysis,setAnalysis] = useState(false);
  const [engineStatus,setEngineStatus] = useState('');
  const startTick = useRef(data.startedAt ?? Date.now());
  const threats = settings.help >= 3 ? exposed(chess, chess.turn()) : [];
  const result = data.result || endReason(chess);
  const history = chess.history({verbose:true});
  const claim = useMemo(()=>!result&&!botTurn ? claimReason(chess) : '',[chess,result,botTurn]);
  const byMove = useMemo(()=>!claim&&!result&&!botTurn ? claimMoves(chess) : [],[chess,claim,result,botTurn]);
  const displayed = view === undefined ? chess : makeGame(data.start,data.moves.slice(0,view));
  const shownLast = view===undefined ? history.at(-1) : history[view-1];
  const isLive = !result && view===undefined;
  const hintActive = hint?.fen===currentFen ? hint.code : undefined;
  function finish(updated:SavedGame, result:string) {
    const g = makeGame(updated.start,updated.moves);
    const themes:Record<string,number> = {};
    for (const move of g.history({verbose:true})) {
      if (updated.mode === 'bot' && move.color !== updated.human && move.captured === 'q') themes.defend = (themes.defend ?? 0)+1;
      if (updated.mode === 'bot' && move.color !== updated.human && move.san.includes('#')) themes.safety = (themes.safety ?? 0)+1;
    }
    onFinish({...updated,result},result,themes);
  }
  const tick = chess.turn()==='w' ? 0 : 1;
  const used = Math.max(0,now-startTick.current);
  const clocks: [number,number] = [...data.clock];
  if (data.time && !result) clocks[tick] = Math.max(0,clocks[tick]-used);
  useEffect(() => {
    if (!data.time || result) return;
    const timer = window.setInterval(() => setNow(Date.now()),200);
    return () => clearInterval(timer);
  },[data.time,result]);
  useEffect(() => {
    if (data.time && !result && clocks[tick]<=0) {
      const winner = opposite(chess.turn());
      const winnerMaterial = chess.board().flat().filter(piece => piece?.color === winner && piece.type !== 'k');
      const loserMaterial = chess.board().flat().some(piece => piece?.color === chess.turn() && piece.type !== 'k');
      const cannotMate = winnerMaterial.length === 0 || (!loserMaterial && winnerMaterial.length === 1 && ['b','n'].includes(winnerMaterial[0]!.type));
      finish({...data,clock:clocks},cannotMate ? 'draw-time' : 'time-' + winner);
    }
  },[clocks[tick],result]);
  function move(code:string,isBot=false) {
    if (result || (!isBot && botTurn) || live.current.id !== data.id) return;
    const g = makeGame(data.start,data.moves);
    let m;
    try {m = g.move(code);} catch {return;}
    const stamp = Date.now();
    const clock:[number,number] = [...data.clock];
    if (data.time) {
      clock[tick] = Math.max(0,clock[tick]-(stamp-startTick.current));
      if (!clock[tick]) return;
    }
    startTick.current=stamp;
    setNow(stamp);
    setHint(undefined);
    setAdvice(!isBot && settings.help===3 ? explain(currentFen,code,settings.lang) : '');
    playSound(m.captured ? 'capture':'move',settings.sound);
    const updated = {...data,moves:[...data.moves,code],clock,startedAt:stamp,clockMoves:[...(data.clockMoves ?? [data.clock]),clock]};
    const reason = endReason(g);
    if (reason) {playSound('success',settings.sound);finish(updated,reason);}
    else onUpdate(updated);
  }
  useEffect(() => {
    if (!botTurn || result) return;
    if (claimReason(chess)) {finish(data,claimReason(chess));return;}
    let valid = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const book = data.boss!==undefined ? bookMove(data.start,data.moves,data.boss) : undefined;
      if (book) {move(book,true);return;}
      evaluate(currentFen,data.level,false,data.boss!==undefined ? opponent?.preference : undefined,{mode:settings.performance,signal:controller.signal}).then(best => {
        if (!valid) return;
        if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(best.move)) move(best.move,true);
        else {const legal=chess.moves({verbose:true})[0];if(legal)move(legal.lan,true);}
        if (best.source==='local' && data.level>=4) setEngineStatus(t('Локальный резервный движок','Local fallback engine'));
      });
    },440);
    return () => {valid=false;controller.abort();clearTimeout(timer);};
  },[currentFen,botTurn,result,data.level]);
  async function requestHint() {
    setBusy(true);
    const best = await evaluate(currentFen,8,true,undefined,{mode:settings.performance});
    const stillCurrent = live.current.id === data.id && live.current.moves.join(' ')===data.moves.join(' ') && !live.current.result;
    if (stillCurrent && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(best.move)) {
      setHint({fen:currentFen,code:best.move});
      setAdvice(explain(currentFen,best.move,settings.lang));
    }
    setBusy(false);
  }
  function undo() {
    const count = data.mode==='bot' && !botTurn ? 2 : 1;
    const length = Math.max(0,data.moves.length-count);
    const stamp = Date.now();
    const clockMoves = data.clockMoves?.slice(0,length+1);
    startTick.current=stamp;
    setNow(stamp);
    setAdvice('');setHint(undefined);setView(undefined);setAsk(undefined);
    onUpdate({...data,moves:data.moves.slice(0,length),startedAt:stamp,clock:clockMoves?.at(-1) ?? [data.time*60000,data.time*60000],clockMoves});
  }
  const firstThreat = threats[0];
  const availableCapture = chess.moves({verbose:true}).find(m => m.captured);
  const lastMove = history.at(-1);
  const resultName = result && results[result] ? tr(results[result],settings.lang) : '';
  const message = result ? (resultColor(result)===data.human && data.mode==='bot'
    ? t('Ура! Ты победил. Давай посмотрим, какой ход помог больше всего.','You won! Let’s see which move helped you the most.')
    : t('Партия закончилась. Посмотрим её вместе и найдём, что можно попробовать в следующий раз.','The game is over. Let’s look at it together and find something to try next time.'))
    : advice || (botTurn
      ? t('Соперник обдумывает ход…','Your opponent is thinking…')
      : chess.inCheck() && settings.help>=1
      ? t('Твой король под ударом. Уведи его, закрой другой фигурой или забери нападающую фигуру.','Your king is in check. Move it away, block with another piece, or take the attacker.')
      : firstThreat
      ? t(`Посмотри на ${firstThreat.square}: под ударом твоя фигура (${tr(pieceNames[firstThreat.type],settings.lang)}). Есть ли у неё защита?`,`Look at ${firstThreat.square}: your ${tr(pieceNames[firstThreat.type],settings.lang)} is under attack. Is it defended?`)
      : settings.help>=2 && availableCapture
      ? t(`Можно забрать фигуру на ${availableCapture.to}. Проверь, сможет ли соперник взять твою в ответ.`,`You can take a piece on ${availableCapture.to}. Check if the opponent can take yours back.`)
      : t('Твой ход! Нажми на фигуру, затем на клетку назначения.','Your turn! Select a piece and then its destination.'));
  const title = data.boss!==undefined ? tr(worlds[data.boss].boss,settings.lang)
    : data.mode==='bot' ? tr(levels[data.level].name,settings.lang) : data.mode==='duo' ? t('Игра вдвоём','Play together') : t('Свободная тренировка','Free practice');
  return <section className="screen game-screen">
    <header className="page-head"><div><button className="text-button back" onClick={onBack}><ArrowLeft size={17}/>{t('Главное меню','Main menu')}</button><h1>{title}</h1></div><button className="soft" onClick={() => setFlip(!flip)}><FlipVertical2 size={16}/>{t('Повернуть доску','Flip board')}</button></header>
    <div className="play-layout">
      <div className="board-area">
        <div className="board-player"><Piece color={flip?'w':'b'} type="k" styleId={settings.pieces}/><strong>{flip ? t('Белые','White') : t('Чёрные','Black')}</strong>{!!data.time&&<span className="time"><Clock3 size={14}/>{elapsedClock(clocks[flip?0:1])}</span>}</div>
        <Board g={displayed} settings={settings} flip={flip} last={shownLast} onMove={move} disabled={!isLive||botTurn} arrow={isLive?hintActive:undefined}
          attack={isLive&&!botTurn ? threats.map(p=>p!.square as Square) : []}
          onInvalid={() => {playSound('error',settings.sound);if(settings.help>=2)setAdvice(t('Сюда эта фигурка сейчас пойти не может. Выбери одну из подсвеченных клеток.','This piece cannot move there right now. Try one of the highlighted squares.'));}}/>
        <div className="board-player"><Piece color={flip?'b':'w'} type="k" styleId={settings.pieces}/><strong>{flip ? t('Чёрные','Black') : t('Белые','White')}</strong>{!!data.time&&<span className="time"><Clock3 size={14}/>{elapsedClock(clocks[flip?1:0])}</span>}</div>
      </div>
      <div className="side-stack">
        {opponent && <article className="panel opponent"><img src={`./art/opponent-${opponent.art}.webp`} alt=""/><div><strong>{tr(opponent.name,settings.lang)}</strong><p>{tr(opponent.style,settings.lang)}</p></div></article>}
        {result && <div className="panel finish"><Sparkles/><h2>{resultName}</h2><button className="primary" onClick={() => setAnalysis(!analysis)}>{analysis?t('Свернуть анализ','Hide review'):t('Разбор партии','Review game')}</button><button className="text-button" onClick={onRematch}>{t('Новая партия','New game')}</button></div>}
        {(settings.help>0 || result) && <Mentor message={message} settings={settings} emotion={result?'excited':chess.inCheck()?'concerned':'happy'}/>}
        {analysis&&result ? <Review key={data.id} data={data} settings={settings} view={view ?? data.moves.length} setView={setView}/> : null}
        <div className="panel moves"><h3><ScrollText size={18}/>{t('Ходы','Moves')}</h3>
          {engineStatus && <p className="muted">{engineStatus}</p>}
          <div className="move-list">{history.length ? history.map((m,i)=><button className={(view??data.moves.length)===i+1?'active':''} key={i} onClick={()=>setView(i+1)}>{i%2===0 ? <small>{Math.floor(i/2)+1}.</small> : null}{m.san}</button>) : <p className="muted">{t('Здесь появятся ходы партии.','Moves will appear here.')}</p>}</div>
          <div className="actions replay"><button aria-label={t('Начальная позиция','Starting position')} className="icon-button" onClick={()=>setView(0)}><ChevronsLeft size={18}/></button>
            <button aria-label={t('Предыдущий ход','Previous move')} className="icon-button" onClick={()=>setView(Math.max(0,(view??data.moves.length)-1))}><ArrowLeft size={18}/></button>
            <button aria-label={t('Следующий ход','Next move')} className="icon-button" onClick={()=>setView(Math.min(data.moves.length,(view??data.moves.length)+1))}><ArrowRight size={18}/></button>
            <button aria-label={t('Последний ход','Latest move')} className="icon-button" onClick={()=>setView(undefined)}><ChevronsRight size={18}/></button>
          </div>
        </div>
        {!result && <div className="panel"><div className="actions">
          {view!==undefined && <button className="primary" onClick={()=>setView(undefined)}>{t('Вернуться к партии','Return to game')}</button>}
          {settings.help>0 && <button className="soft" disabled={busy||!isLive||botTurn} onClick={requestHint}><Lightbulb size={18}/>{busy?t('Думаю…','Thinking…'):t('Подсказка','Hint')}</button>}
          <button className="soft" disabled={!data.moves.length} onClick={undo}><RotateCcw size={16}/>{t('Отменить ход','Undo')}</button>
          <button className="text-button" onClick={()=>setAsk('resign')}><Flag size={16}/>{t('Сдаться','Resign')}</button>
          {(claim || byMove.length>0) && <button className="text-button" onClick={()=>setAsk('claim')}>{t('Заявить ничью по правилу','Claim a draw')}</button>}
          {data.mode!=='bot' && <button className="text-button" onClick={()=>setAsk('draw')}>{t('Объявить ничью','Declare draw')}</button>}
        </div>{ask==='claim' ? <div className="confirm">
          <p>{claim ? t('Подтверди ничью по правилу.','Confirm the draw claim.') : t('Выбери ход, после которого можно заявить ничью.','Choose the move that supports your draw claim.')}</p>
          <div className="actions">{claim ? <button className="primary" onClick={()=>finish(data,claim)}>{t('Подтвердить','Confirm')}</button> :
            byMove.map(({move,reason})=><button key={move.lan} className="soft" onClick={()=>finish(data,reason)}>{move.san}</button>)}
            <button className="text-button" onClick={()=>setAsk(undefined)}>{t('Отмена','Cancel')}</button></div>
        </div> : ask && <div className="confirm"><p>{ask==='draw'?t('Оба игрока согласны на ничью?','Do both players agree to a draw?'):t('Завершить партию сдачей?','Resign from this game?')}</p><div className="actions"><button className="primary" onClick={()=>finish(data,ask==='draw'?'draw':'resign-'+opposite(data.mode==='bot'?data.human:chess.turn()))}>{t('Да','Yes')}</button><button className="soft" onClick={()=>setAsk(undefined)}>{t('Отмена','Cancel')}</button></div></div>}</div>}
        {lastMove?.captured && !result && <p className="small muted">{t('Последнее взятие','Last capture')}: {tr(pieceNames[lastMove.captured],settings.lang)}</p>}
      </div>
    </div>
  </section>;
}
function Review({data,settings,view,setView}:{data:SavedGame;settings:Settings;view:number;setView:(n:number)=>void}) {
  const t = (ru:string,en:string) => tr([ru,en],settings.lang);
  const [points,setPoints] = useState<{cp:number;best:string;fallback:boolean}[]>([]);
  const records = useMemo(()=>makeGame(data.start,data.moves).history({verbose:true}),[data.start,data.moves]);
  useEffect(() => {
    let keep = true;
    const controller = new AbortController();
    async function run() {
      const positions = records.length ? [records[0].before,...records.map(m=>m.after)] : [];
      for (const [i,fen] of positions.entries()) {
        if (!keep) return;
        const e = await evaluate(fen,8,true,undefined,{mode:settings.performance,signal:controller.signal});
        if (keep) setPoints(old=>[...old,{cp:e.cp*(fen.includes(' w ')?1:-1),best:e.move,fallback:e.source==='local'}]);
      }
    }
    void run();
    return ()=>{keep=false;controller.abort();};
  },[records]);
  const losses = points.slice(1).map((p,i)=>Math.max(0,(points[i].cp-p.cp)*(records[i].color==='w'?1:-1)));
  const index = Math.min(Math.max(0,view-1),records.length-1);
  const current = records[index], loss = losses[index], best = points[index]?.best;
  const acc = (color:string) => accuracy(losses.filter((_,i)=>records[i].color===color));
  const missed = losses.flatMap((loss,i)=>loss>=85 && points[i].best && points[i].best!==records[i].lan ? [i] : []);
  const graphX = (i:number) => i/(Math.max(records.length,1))*320;
  const graphY = (cp:number) => 50-46*Math.tanh(cp/450);
  return <div className="panel review"><h3>{t('Анализ позиции','Position review')}</h3>
    {records.length ? <><p className="muted" role="status">{points.length<records.length+1 ? t(`Считаю оценки: ${points.length} из ${records.length+1}`,`Evaluating: ${points.length} of ${records.length+1}`) : t('Анализ готов','Review complete')}</p>
    <svg className="eval" viewBox="0 0 320 100" role="img" aria-label={t('График оценки позиции','Position evaluation chart')} onClick={e=>{const box=e.currentTarget.getBoundingClientRect();setView(Math.max(0,Math.min(records.length,Math.round((e.clientX-box.left)/box.width*records.length))));}}>
      <path d="M0 50h320" stroke="currentColor" opacity=".3"/><polyline points={points.map((p,i)=>`${graphX(i)},${graphY(p.cp)}`).join(' ')} fill="none" stroke="var(--mint)" strokeWidth="3"/>
      <path d={`M${graphX(view)} 0v100`} stroke="var(--amber)" strokeDasharray="4 4"/>
    </svg>
    <div className="review-score"><span>{t('Белые','White')} <b>{acc('w') ?? '—'}%</b></span><span>{t('Чёрные','Black')} <b>{acc('b') ?? '—'}%</b></span></div>
    {points.some(p=>p.fallback) && <p className="small">{t('Часть оценок рассчитана по материалу из-за недоступности Stockfish.','Some evaluations use material because Stockfish was unavailable.')}</p>}
    {current && view>0 && loss!==undefined && <><h4>{current.san} · {tr(labels[classify(loss)],settings.lang)}</h4><p>{explain(current.before,current.lan,settings.lang)}</p>{best && best!==current.lan && <p><strong>{t('Дино предлагает следующий вариант.','Dino suggests this alternative.')}</strong> {explain(current.before,best,settings.lang)}</p>}
    <p className="muted">{classify(loss)>=2 ? t('Попробуй уроки «Защищай фигуры» и «Спаси короля».','Try the Defend Pieces and King Safety lessons.') : t('Попробуй задачи на шах и взятие, чтобы быстрее находить угрозы.','Try check and capture puzzles to practice spotting threats.')}</p></>}
    <div className="review-tags">{labels.map((label,i)=><span key={i}>{tr(label,settings.lang)} <b>{losses.filter(loss=>classify(loss)===i).length}</b></span>)}</div>
    {!!missed.length && <div className="missed"><h4>{t('Упущенные возможности','Missed opportunities')}</h4><div className="actions">{missed.map(i=><button className="soft" key={i} onClick={()=>setView(i+1)}>{Math.floor(i/2)+1}{i%2 ? '…' : '.'} {records[i].san}</button>)}</div></div>}
    <details><summary>{t('Как считается точность','How accuracy is calculated')}</summary><p>{t('Потеря оценки — разница оценок до и после хода для ходившей стороны, минимум 0. Точность — среднее 100 × exp(−потеря / 260), в процентах. Оценки измеряются в сотых пешки. Мат приравнивается к числу около 10 000.','Evaluation loss is the difference before and after the move from the mover’s perspective, clamped at zero. Accuracy is the average of 100 × exp(−loss / 260). Scores use centipawns, with mate represented by a value near 10,000.')}</p></details></>
    : <p className="muted">{t('В партии не было ходов для разбора.','There were no moves to review.')}</p>}
  </div>;
}



