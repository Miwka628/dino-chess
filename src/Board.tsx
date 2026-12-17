import {useId, useRef, useState, type CSSProperties, type PointerEvent} from 'react';
import { type Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { arrowPoints, pieceNames, tr, type Lang } from './chess.ts';
import { type Settings } from './store.ts';
const glyph = {p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'};
const shape: Record<PieceSymbol,string> = {
  p:'M20 22a7 7 0 1 1 8 0c0 6 2 11 6 15H14c4-4 6-9 6-15Z',
  r:'M13 12h6v6h4v-6h4v6h4v-6h5v11l-5 5 2 9H15l2-9-4-5z',
  b:'M24 8c5 4 11 9 11 15 0 4-3 7-6 8l4 6H15l4-6c-4-1-6-4-6-8 0-5 5-11 11-15Z',
  n:'M15 37c1-9 7-13 11-19l-7 5-7-2 2-4 7-7 1-4 6 4c10 3 13 12 11 27Z',
  q:'M9 16l9 7 1-12 5 10 6-10 1 12 8-7-6 19H15Z',
  k:'M24 20c-4-6-13-5-13 1 0 4 3 6 5 9l-1 7h18l-1-7c2-3 5-5 5-9 0-6-9-7-13-1Z',
};
export function Piece({type,color,styleId=0}:{type:PieceSymbol;color:Color;styleId?:number}) {
  const palette = color === 'w' ? ['#fff7db','#e0ac67','#785632','#fffdf0'] : ['#50736e','#203936','#122724','#9cb3a5'];
  const id = useId();
  if (styleId === 1) return <span className={'glyph '+color} aria-hidden>{glyph[type]}</span>;
  return <svg aria-hidden viewBox="0 0 48 48" className="piece-svg">
    <defs><linearGradient id={id} x2=".8" y2="1"><stop stopColor={palette[0]}/><stop offset="1" stopColor={palette[1]}/></linearGradient></defs>
    <ellipse cx="24" cy="44" rx="17" ry="2" fill="#13272445"/>
    <g stroke={palette[2]} strokeWidth="1.75" strokeLinejoin="round" fill={'url(#'+id+')'}>
      <path d={shape[type]}/><path d="M13 35h22l3 6c0 1-1 2-2 2H12c-1 0-2-1-2-2Z"/>
      {type==='q' && <><circle cx="9" cy="15" r="2.4"/><circle cx="19" cy="10.5" r="2.4"/><circle cx="30" cy="10.5" r="2.4"/><circle cx="39" cy="15" r="2.4"/></>}
      {type==='k' && <path d="M22 18v-5h-5V9h5V5h4v4h5v4h-5v5Z"/>}
    </g>
    <path d="M15 39h18" stroke={palette[3]} strokeWidth="1.5" strokeLinecap="round" opacity=".7"/>
    {type==='b' && <path d="m29 14-6 9" stroke={palette[2]} strokeWidth="2" strokeLinecap="round"/>}
    {type==='n' && <circle cx="22" cy="15" r="1.7" fill={palette[2]}/>}
  </svg>;
}
export function Board({g, settings, onMove, onInvalid, flip=false, disabled=false, last, arrow, target, attack=[]}:{
 g:Chess;settings:Settings;onMove?:(move:string)=>void;onInvalid?:()=>void;flip?:boolean;disabled?:boolean;last?:Move;arrow?:string;target?:Square;attack?:Square[];
}) {
  const [selected,setSelected] = useState<{square:Square;fen:string}>();
  const [promotion,setPromotion] = useState<{moves:Move[];fen:string}>();
  const id = useId();
  const fen = g.fen();
  const from = selected?.fen === fen ? selected.square : undefined;
  const options = from ? g.moves({square:from,verbose:true}) : [];
  const select = (sq:Square) => setSelected({square:sq,fen});
  const action = (start:Square, end:Square) => {
    if (disabled || !onMove) return;
    const matches = g.moves({square:start,verbose:true}).filter(m => m.to === end);
    if (!matches.length) { onInvalid?.(); return; }
    if (matches.length > 1) { setPromotion({moves:matches,fen}); return; }
    onMove(matches[0].from+matches[0].to+(matches[0].promotion ?? ''));
    setSelected(undefined);
  };
  const click = (sq:Square) => {
    if (disabled || !onMove) return;
    if (g.get(sq)?.color === g.turn()) { if (from===sq) setSelected(undefined); else select(sq); }
    else if (from) action(from,sq);
  };
  const activeTouch = useRef<{pointer:number;square:Square;fen:string;x:number;y:number;moved:boolean;canDrag:boolean}|undefined>(undefined);
  const [ghost,setGhost] = useState<{square:Square;x:number;y:number}>();
  const ignoreClick = useRef(0);
  const board = useRef<HTMLDivElement>(null);
  const touchStart = (event:PointerEvent<HTMLButtonElement>,sq:Square) => {
    if(activeTouch.current)return;
    ignoreClick.current=0;
    if(event.pointerType==='mouse'||disabled||!onMove||promotion?.fen===fen)return;
    const canDrag=g.get(sq)?.color===g.turn();
    activeTouch.current={pointer:event.pointerId,square:sq,fen,x:event.clientX,y:event.clientY,moved:false,canDrag};
    if(canDrag)event.currentTarget.setPointerCapture(event.pointerId);
  };
  const touchMove = (event:PointerEvent<HTMLButtonElement>) => {
    const touch=activeTouch.current,rect=board.current?.getBoundingClientRect();
    if(!touch||touch.pointer!==event.pointerId||!rect||touch.fen!==fen)return;
    if(!touch.moved&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)<Math.max(10,rect.width/42))return;
    if(!touch.moved){touch.moved=true;if(touch.canDrag)select(touch.square);}
    if(!touch.canDrag)return;
    setGhost({square:touch.square,x:event.clientX-rect.left,y:event.clientY-rect.top});
  };
  const touchEnd = (event:PointerEvent<HTMLButtonElement>,cancelled=false) => {
    const touch=activeTouch.current;
    if(!touch||touch.pointer!==event.pointerId)return;
    activeTouch.current=undefined;
    setGhost(undefined);
    ignoreClick.current=performance.now()+450;
    if(cancelled||touch.fen!==fen||disabled){if(touch.moved&&touch.canDrag)setSelected(undefined);return;}
    const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLButtonElement>('button[data-square]');
    const destination=target&&board.current?.contains(target)?target.dataset.square as Square:undefined;
    if(!touch.moved){if(destination===touch.square)click(destination);return;}
    if(!touch.canDrag)return;
    if(destination&&destination!==touch.square)action(touch.square,destination);
    else setSelected(undefined);
  };
  const ranks = flip ? [1,2,3,4,5,6,7,8] : [8,7,6,5,4,3,2,1];
  const files = flip ? 'hgfedcba' : 'abcdefgh';
  const t = (ru:string,en:string) => tr([ru,en],settings.lang as Lang);
  const ghostPiece = ghost && g.get(ghost.square);
  const points = arrow ? arrowPoints(arrow.slice(0,2) as Square,arrow.slice(2,4) as Square,flip) : null;
  return <div className={'board-shell board-theme-'+settings.board}>
    <div ref={board} className="board" aria-label={t('Шахматная доска','Chessboard')}>
      {ranks.flatMap((rank,y) => Array.from(files,(file,x) => {
        const sq = (file + rank) as Square, p = g.get(sq);
        const highlight = options.some(m => m.to===sq) && settings.help!==0;
        const check = p?.type==='k' && p?.color===g.turn() && g.inCheck();
        const animation = last?.to === sq && p ? arrowPoints(last.from,last.to,flip) : null;
        const usage = animation ? {'--dx':(animation[0]-animation[2])*100+'%','--dy':(animation[1]-animation[3])*100+'%'} as CSSProperties : undefined;
        return <button key={sq} data-square={sq} className={['square',(x+y)%2?'mid':'cream',last?.from===sq||last?.to===sq?'last':'',from===sq?'selected':'',highlight?'legal':'',p?'occupied':'',!disabled && !!onMove && p?.color===g.turn()?'draggable-square':'',ghost?.square===sq?'drag-source':'',check?'in-check':'',target===sq?'target':'',attack.includes(sq)?'threat':''].join(' ')}
          aria-label={sq+(p ? ' · '+ tr(pieceNames[p.type],settings.lang) + ' · ' + (p.color==='w' ? t('белая сторона','white') : t('чёрная сторона','black')) : '')}
          aria-pressed={from===sq} onClick={event => {if(event.detail===0||performance.now()>=ignoreClick.current)click(sq);}}
          onPointerDown={event=>touchStart(event,sq)}
          onPointerMove={touchMove} onPointerUp={event=>touchEnd(event)}
          onPointerCancel={event=>touchEnd(event,true)} onLostPointerCapture={event=>touchEnd(event,true)}
          onKeyDown={event=>{
            const offsets:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
            const offset=offsets[event.key];
            if(!offset)return;
            event.preventDefault();
            const destination=(files[x+offset[0]]??file)+(ranks[y+offset[1]]??rank);
            board.current?.querySelector<HTMLButtonElement>('[data-square="'+destination+'"]')?.focus();
          }}
          onDragOver={e => {if (!disabled && onMove) e.preventDefault();}}
          onDrop={e => {e.preventDefault();const from = e.dataTransfer.getData('text/plain');if (/^[a-h][1-8]$/.test(from)) action(from as Square,sq);}}>
          {x===0 && <small className="rank">{rank}</small>}{y===7 && <small className="file">{file}</small>}
          {p && <span key={sq+':'+(animation ? fen : p.type)} style={usage} className={'lift '+(animation?'slide':'')} draggable={!disabled && !!onMove && p.color===g.turn()}
            onDragStart={e => {e.dataTransfer.setData('text/plain',sq);e.dataTransfer.effectAllowed='move';select(sq);}}>
            <Piece type={p.type} color={p.color} styleId={settings.pieces}/>
          </span>}
          {last?.captured && last.to===sq && <i key={'burst'+fen} className="burst"/>}
        </button>;
      }))}
      {ghost && ghostPiece && <div aria-hidden className="touch-piece" style={{left:ghost.x,top:ghost.y}}><Piece type={ghostPiece.type} color={ghostPiece.color} styleId={settings.pieces}/></div>}
      {points && <svg className="board-arrow" viewBox="0 0 8 8" aria-hidden="true"><defs><marker id={id} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0l10 5L0 10z" fill="currentColor"/></marker></defs><line x1={points[0]} y1={points[1]} x2={points[2]} y2={points[3]} stroke="currentColor" strokeWidth=".19" strokeLinecap="round" markerEnd={'url(#'+id+')'}/></svg>}
    </div>
    {promotion?.fen === fen && <div className="promotion" role="dialog" aria-label={t('Превращение','Promotion')}>
      <strong>{t('Выбери новую фигуру','Choose your new piece')}</strong>
      <div>{promotion.moves.map(move => <button key={move.promotion} className="soft" aria-label={tr(pieceNames[move.promotion!],settings.lang)}
        onClick={() => {onMove?.(move.from+move.to+move.promotion);setPromotion(undefined);setSelected(undefined);}}><Piece type={move.promotion!} color={move.color}/></button>)}</div>
      <button className="text-button" onClick={() => setPromotion(undefined)}>{t('Отмена','Cancel')}</button>
    </div>}
  </div>;
}

