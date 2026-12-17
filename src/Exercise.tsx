import {useEffect,useState} from 'react';
import { ArrowLeft, ArrowRight, Check, Clock3, Eye, Lightbulb, RotateCcw, Star } from 'lucide-react';
import { Chess, type Move, type Square } from 'chess.js';
import { Board } from './Board.tsx';
import { Mentor } from './Mentor.tsx';
import { isAnswer, type Lesson, type Task } from './content.ts';
import { tr } from './chess.ts';
import { playSound } from './sound.ts';
import { type Settings } from './store.ts';
export function Exercise({lesson,settings,time,onDone,onError,onBack}:{lesson:Lesson;settings:Settings;time?:number;onDone:()=>void;onError:()=>void;onBack:()=>void}) {
  const [step,setStep] = useState(0);
  const [branch,setBranch] = useState<Task>();
  const [preview,setPreview] = useState(false);
  const [showHint,setShowHint] = useState(false);
  const [moved,setMoved] = useState<Move>();
  const [log,setLog] = useState('');
  const [completed,setCompleted] = useState(false);
  const [clock,setClock] = useState(time ?? 0);
  const task = branch ?? lesson.tasks[step];
  const chess = new Chess(moved?.after ?? task.fen);
  const expired = time!==undefined && clock===0;
  const t = (ru:string,en:string) => tr([ru,en],settings.lang);
  useEffect(()=>{
    if (!time || completed || moved || expired) return;
    const tick = window.setInterval(()=>setClock(c=>Math.max(0,c-1)),1000);
    return ()=>clearInterval(tick);
  },[time,completed,!!moved,expired]);
  useEffect(()=>{
    if (!preview) return;
    const timer = window.setTimeout(()=>{setMoved(undefined);setPreview(false);},1400);
    return ()=>clearTimeout(timer);
  },[preview]);
  const isCheck = step===lesson.tasks.length-1 && lesson.tasks.length>2;
  const assistantMove = task.answer[0];
  function tryMove(code:string) {
    if (!isAnswer(task,code)) {
      playSound('error',settings.sound);
      onError();
      setLog(t('Почти! Ход разрешён, но у задания другая цель. Прочитай её ещё раз или загляни в подсказку.','Close! That move is legal, but this task has another goal. Read it again or try a hint.'));
      return;
    }
    const g = new Chess(task.fen), move = g.move(code);
    if (task.replies?.[code]) {
      g.move(task.replies[code]);
      const fen = g.fen();
      const next = task.continuations?.[fen];
      if (next) {
        setBranch(next);
        setShowHint(false);
        playSound('move',settings.sound);
        setLog(t('Соперник ответил. Продолжай комбинацию!','Your opponent replied. Keep the combination going!'));
        return;
      }
    }
    setMoved(move);
    setShowHint(false);
    playSound('success',settings.sound);
    setLog(t('Ура! Получилось. Отличная работа!','You did it! Great job!'));
    if (step===lesson.tasks.length-1) {setCompleted(true);onDone();}
  }
  function demonstrate() {
    const g = new Chess(task.fen);
    setMoved(g.move(assistantMove));
    setPreview(true);
  }
  function next() {
    setStep(step+1);
    setBranch(undefined);
    setMoved(undefined);
    setShowHint(false);
    setLog('');
  }
  return <section className="screen">
    <header className="page-head"><div><button className="text-button back" onClick={onBack}><ArrowLeft size={17}/>{t('Назад','Back')}</button><h1>{tr(lesson.name,settings.lang)}</h1></div>
      <span className="status-pill">{time!==undefined ? <><Clock3 size={17}/>{clock} {t('сек.','sec')}</> : <><Star size={17}/>{step+1} / {lesson.tasks.length}</>}</span></header>
    <div className="play-layout">
      <div className="board-area"><Board g={chess} settings={{...settings,help:isCheck && !showHint ? 0 : 2}} last={moved} disabled={!!moved||expired} onMove={tryMove} arrow={showHint?assistantMove:undefined}
      target={showHint?assistantMove.slice(2,4) as Square:undefined}
      onInvalid={()=>{onError();playSound('error',settings.sound);setLog(t('Эта фигурка так ходить не может. Посмотри, куда ей разрешено идти.','This piece cannot move like that. Look for the squares it can reach.'));}}/></div>
      <div className="side-stack">
        <Mentor settings={settings} emotion={completed?'excited':log&&!moved?'concerned':'happy'} message={expired ? t('Время вышло. Сделай вдох и попробуй снова!','Time is up. Take a breath and try again!') : log || tr(lesson.tip,settings.lang)}/>
        <div className="panel task"><div className="kicker">{isCheck?t('Проверка знаний','Knowledge check'):t('Твоё задание','Your task')}</div><h2>{tr(task.prompt,settings.lang)}</h2>
          <div className="actions">
            {completed ? <button className="primary" onClick={onBack}><Check size={18}/>{t('Забрать награду','Collect reward')}</button>
              : expired ? <button className="primary" onClick={()=>{setClock(time!);setBranch(undefined);setMoved(undefined);setLog('');}}><RotateCcw size={17}/>{t('Попробовать снова','Try again')}</button>
              : moved&&!preview ? <button className="primary" onClick={next}>{t('Дальше','Next')}<ArrowRight size={18}/></button>
              : <><button className="soft" onClick={()=>setShowHint(!showHint)} disabled={preview}><Lightbulb size={18}/>{t('Подсказка','Hint')}</button>
                {time===undefined && !isCheck && <button className="soft" onClick={demonstrate} disabled={preview}><Eye size={18}/>{t('Показать ход','Show the move')}</button>}</>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
