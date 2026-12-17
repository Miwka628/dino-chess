import { opponents } from './opponents.ts';
import {lazy,Suspense,useEffect,useState} from 'react';
import {useProfile} from './profile.ts';
import {InstallControls} from './pwa.tsx';
import {SaveTransfer} from './SaveTransfer.tsx';
import {Mentor} from './Mentor.tsx';
import {ArrowLeft,ArrowRight,BarChart3,BookOpen,Check,ChevronDown,ChevronRight,Compass,Crown,Flame,Gamepad2,Gem,House,LockKeyhole,Maximize,Menu,Settings as Gear,Shield,Sparkles,Star,Swords,Target,Trophy,Users,Volume2,VolumeX,X,Zap} from 'lucide-react';
import {createRoot} from 'react-dom/client';
import {allLessons,chapters,puzzles,worlds,type Lesson} from './content.ts';
import {type Copy,levels,tr} from './chess.ts';
import {resultColor} from './chess.ts';
const Game = lazy(()=>import('./Game.tsx').then(module=>({default:module.Game})));
const Exercise = lazy(()=>import('./Exercise.tsx').then(module=>({default:module.Exercise})));
import {helpNames,SettingsScreen,timeNames,timeValues} from './Settings.tsx';
import {music,playSound} from './sound.ts';
import {dayKey,initial,levelOf,rewardGame,type Mode,type SavedGame,type Settings} from './store.ts';
import './style.css';

const shortcuts = [
  {id:'bot',icon:Swords,name:['Играть против бота','Play the computer'],desc:['Найди соперника по силам','Find an opponent at your level'],color:'jade'},
  {id:'learn',icon:BookOpen,name:['Научиться играть','Learn to play'],desc:['От первого хода до мата','From first move to checkmate'],color:'gold'},
  {id:'puzzles',icon:Gem,name:['Шахматные задачки','Chess puzzles'],desc:['Разгадывай шахматные загадки','Solve chess riddles'],color:'purple'},
  {id:'adventure',icon:Compass,name:['Приключения с Дино','Dino adventures'],desc:['В путь по семи мирам','Journey through seven worlds'],color:'leaf'},
  {id:'training',icon:Target,name:['Свободная тренировка','Free practice'],desc:['Пробуй ходы в своём темпе','Explore moves at your pace'],color:'blue'},
  {id:'duo',icon:Users,name:['Игра вдвоём','Play together'],desc:['Пригласи друга к доске','Invite a friend to the board'],color:'rust'},
] as const;
type Shortcut = typeof shortcuts[number]['id'];
type Page = 'home'|Shortcut|'awards'|'stats'|'settings'|'game'|'exercise'|'world';
type ExerciseData = {lesson:Lesson; back:Page; kind:'lesson'|'puzzle'|'trial'; id:string; time?:number; daily?:string};
const navGame = [{id:'home',icon:House,name:['Главная','Home']},...shortcuts] as const;
const navProfile = [{id:'awards',icon:Trophy,name:['Достижения','Achievements']},{id:'stats',icon:BarChart3,name:['Статистика','Statistics']},{id:'settings',icon:Gear,name:['Настройки','Settings']}] as const;
const badgeData = [
  {icon:'🌱',name:['Первый шаг','First step'],tip:['Пройти первый урок','Complete a lesson'],count:(p:typeof initial)=>p.lessons.length,goal:1},
  {icon:'🪵',name:['Доска из песчаника','Sandstone board'],tip:['Пройти три урока','Complete three lessons'],count:(p:typeof initial)=>p.lessons.length,goal:3},
  {icon:'♞',name:['Классический набор','Classic set'],tip:['Решить две задачи','Solve two puzzles'],count:(p:typeof initial)=>p.puzzles.length,goal:2},
  {icon:'🏆',name:['Первая победа','First victory'],tip:['Победить бота','Defeat a bot'],count:(p:typeof initial)=>p.wins,goal:1},
  {icon:'🔥',name:['Горячая серия','On a roll'],tip:['Три победы подряд','Win three games in a row'],count:(p:typeof initial)=>p.bestStreak,goal:3},
  {icon:'🦕',name:['Янтарный Дино','Amber Dino'],tip:['Пройти Долину пешек','Complete Pawn Valley'],count:(p:typeof initial)=>p.worlds.length,goal:1},
  {icon:'🧊',name:['Ледяной Дино','Frost Dino'],tip:['Пройти три мира','Complete three worlds'],count:(p:typeof initial)=>p.worlds.length,goal:3},
  {icon:'🌅',name:['Верный ритм','Daily rhythm'],tip:['Решить три ежедневные задачи','Solve three daily puzzles'],count:(p:typeof initial)=>p.daily.length,goal:3},
];
function App() {
  const {settings:s,progress:p,ready,error,setSettings,setProgress,restore}=useProfile();
  const [page,setPage] = useState<Page>('home');
  const [mobile,setMobile] = useState(false);
  const [full,setFull] = useState(false);
  const [notice,setNotice] = useState('');
  const [game,setGame] = useState<SavedGame>();
  const [exercise,setExercise] = useState<ExerciseData>();
  const [world,setWorld] = useState(0);
  const [practice,setPractice] = useState('');
  const [chapter,setChapter] = useState(0);
  const [openProfile,setOpenProfile] = useState(false);
  const level = levelOf(p.xp);
  const t = (ru:string,en:string) => tr([ru,en],s.lang);
  const display = (label:readonly string[]) => label[s.lang==='ru'?0:1];
  const dailyKey = dayKey();
  const dailyPuzzle = puzzles[Math.abs(dailyKey.split('-').reduce((sum,part)=>sum*37+Number(part),0)) % puzzles.length];
  const doneDaily = p.daily.includes(dailyKey);
  const next = allLessons.find(l=>!p.lessons.includes(l.id)) ?? allLessons[0];
  const weak = Object.entries({...p.lessonErrors,...Object.fromEntries(Object.entries(p.themes).map(([id,n])=>[id,n+(p.lessonErrors[id]??0)]))}).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1])[0];
  const recommended = (weak && allLessons.find(l=>l.id===weak[0])) || next;
  const unlockedWorld = Math.min(p.worlds.length,worlds.length-1);
  const stars = p.worlds.reduce((n,i)=>n+Number(p.lessons.includes(worlds[i].lesson))+Number(p.trials.includes(i))+1,0);
  const currentMode = page==='bot'||page==='training'||page==='duo' ? page : 'bot';
  const currentWorld = worlds[world];
  const wLesson = allLessons.find(l=>l.id===currentWorld.lesson)!;
  const badgeCount = badgeData.filter(b=>b.count(p)>=b.goal).length;
  useEffect(()=>{
    window.speechSynthesis?.getVoices();
    document.documentElement.lang=s.lang;
    document.documentElement.dataset.theme=s.theme;
    document.documentElement.style.setProperty('--text-scale',String(s.text));
    document.documentElement.style.setProperty('--motion',String(s.speed));
    document.documentElement.dataset.economy=String(s.performance==='low' || (s.performance==='auto'&&navigator.hardwareConcurrency>0&&navigator.hardwareConcurrency<=4));
  },[s.lang,s.theme,s.text,s.speed,s.performance]);
  useEffect(()=>{
    const changed=()=>setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange',changed);
    return()=>document.removeEventListener('fullscreenchange',changed);
  },[]);
  useEffect(()=>{
    const activate=()=>music(s.music);
    window.addEventListener('pointerdown',activate,{once:true});
    return()=>window.removeEventListener('pointerdown',activate);
  },[s.music]);
  useEffect(()=>{
    if(!notice)return;
    const timer=window.setTimeout(()=>setNotice(''),3000);
    return()=>clearTimeout(timer);
  },[notice]);
  const update = (delta:Partial<Settings>) => {
    setSettings(current=>({...current,...delta}));
    if (delta.music!==undefined) music(delta.music);
  };
  function link(to:Page) {setPage(to);setMobile(false);setOpenProfile(false);window.scrollTo({top:0});}
  function toggleFull() {
    const promise = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    if (promise) void promise.catch(()=>setNotice(t('Полноэкранный режим недоступен.','Full screen is unavailable.')));
    else setNotice(t('Полноэкранный режим недоступен.','Full screen is unavailable.'));
  }
  function openLesson(lesson:Lesson,back:Page='learn') {
    setExercise({lesson,back,kind:'lesson',id:lesson.id});link('exercise');
  }
  function openPuzzle(puzzle:typeof puzzles[number],daily=false) {
    const lesson = {id:puzzle.id,name:puzzle.name,tip:['Посмотри на доску, найди фигурку для хода и попробуй решить задачу.','Look at the board, find the piece to move, and try the puzzle.'] as Copy,tasks:[puzzle.task]};
    setExercise({lesson,back:daily?'home':'puzzles',kind:'puzzle',id:puzzle.id,time:puzzle.time,daily:daily?dailyKey:undefined});link('exercise');
  }
  function openTrial() {
    setExercise({lesson:{id:'trial-'+world,name:[`Испытание · ${currentWorld.name[0]}`,`Trial · ${currentWorld.name[1]}`],tip:currentWorld.story,tasks:[currentWorld.trial]},back:'world',kind:'trial',id:String(world)});
    link('exercise');
  }
  function complete() {
    if (!exercise) return;
    const {kind,id,daily} = exercise;
    setProgress(old=>{
      if (kind==='lesson'&&!old.lessons.includes(id)) return {...old,lessons:[...old.lessons,id],xp:old.xp+30,lessonErrors:{...old.lessonErrors,[id]:Math.max(0,(old.lessonErrors[id]??0)-2)},themes:{...old.themes,[id]:Math.max(0,(old.themes[id]??0)-2)}};
      if (kind==='lesson') return {...old,lessonErrors:{...old.lessonErrors,[id]:0},themes:{...old.themes,[id]:0}};
      if (kind==='trial'&&!old.trials.includes(+id)) return {...old,trials:[...old.trials,+id],xp:old.xp+25};
      if (kind==='puzzle') {
        const first = !old.puzzles.includes(id), newDaily = daily && !old.daily.includes(daily);
        return {...old,puzzles:first?[...old.puzzles,id]:old.puzzles,daily:newDaily?[...old.daily,daily]:old.daily,xp:old.xp+(first?20:0)+(newDaily?25:0)};
      }
      return old;
    });
  }
  function start(mode:Mode,boss?:number) {
    const color = boss!==undefined||mode!=='bot' ? 'w' : s.color==='random' ? (Math.random()<.5?'w':'b') : s.color;
    const time = boss!==undefined ? 0 : s.time;
    const clock:[number,number] = [time*60000,time*60000];
    const data:SavedGame = {id:crypto.randomUUID(),mode,start:boss!==undefined ? worlds[boss].start??'' : mode==='training' ? practice : '',moves:[],startedAt:Date.now(),human:color,level:boss===undefined?s.level:worlds[boss].level,time,clock,clockMoves:[clock],boss};
    saveGame(data);link('game');
  }
  function saveGame(data:SavedGame) {setGame(data);setProgress(old=>({...old,active:data}));}
  function resume() {if(p.active){setGame(p.active);link('game');}}
  function finishGame(data:SavedGame,result:string,themes:Record<string,number>) {
    setGame(data);
    setProgress(old=>rewardGame(old,data,resultColor(result),themes));
    setProgress(old=>({...old,games:old.games.map(item=>item.id===data.id?{...item,result}:item)}));
  }
  const setupInfo = shortcuts.find(item=>item.id===page);
  const card = shortcuts.find(item=>item.id===currentMode)!;
  const back = (to:Page) => <button className="text-button back" onClick={()=>link(to)}><ArrowLeft size={17}/>{to==='home'?t('Главное меню','Main menu'):t('Назад','Back')}</button>;
  const nav = (items:typeof navGame|typeof navProfile) => items.map(({id,icon:Icon,name})=>{
    const navigated = page==='game' ? game?.boss!==undefined?'adventure':game?.mode : page==='world'?'adventure':page==='exercise'?exercise?.back:page;
    return <button key={id} className={'nav-item '+(navigated===id?'current':'')} onClick={()=>link(id)} aria-current={navigated===id?'page':undefined}><Icon size={19}/><span>{display(name)}</span>{navigated===id&&<span className="nav-indicator"/>}</button>;
  });
  const chapterData = chapters[chapter];
  if(!ready)return <div className="startup" role="status"><img src="./icons/dino-192.png" width={92} height={92} alt=""/><span>Dino Chess</span></div>;
  return <div className="app">
    {mobile && <button className="scrim" aria-label={t('Закрыть меню','Close menu')} onClick={()=>setMobile(false)}/>}
    <aside className={'sidebar '+(mobile?'open':'')}>
      <button className="brand" onClick={()=>link('home')}><span className="brand-icon"><img src="./art/dino.webp" alt=""/></span><span>Dino<span className="brand-accent">Chess</span><small>{t('ШАХМАТЫ С ДИНО','CHESS WITH DINO')}</small></span></button>
      <nav aria-label={t('Разделы игры','Game sections')}>
        <div className="nav-heading">{t('ИГРА','PLAY')}</div>{nav(navGame)}
        <div className="nav-heading second">{t('ТВОЙ ПРОФИЛЬ','YOUR PROFILE')}</div>{nav(navProfile)}
      </nav>
      <button className="sidebar-progress" onClick={()=>link('stats')}>
        <div className="side-progress-head"><span className="rank-badge"><Shield size={19}/></span><span><strong>{t('Путешественник','Explorer')}</strong><small>{t('Уровень','Level')} {level}</small></span></div>
        <div className="meter"><i style={{width:(p.xp%100)+'%'}}/></div><span className="xp-text">{p.xp%100} / 100 XP</span>
      </button>
    </aside>
    <main className="main">
      <header className="topbar">
        <div className="top-left"><button className="icon-button mobile-menu" onClick={()=>setMobile(!mobile)} aria-label={t('Меню','Menu')}><Menu size={22}/></button>
        <span className="breadcrumb"><Compass size={17}/>{t('НАЧНИ ПРИКЛЮЧЕНИЕ','START YOUR ADVENTURE')}</span></div>
        <div className="top-actions">
          <button className="xp-pill" onClick={()=>link('stats')} title={t('Опыт','Experience')}><Zap size={16}/>{p.xp} XP</button>
          <button className="icon-button top-icon" onClick={()=>update({music:s.music?0:35})} aria-label={s.music?t('Выключить музыку','Mute music'):t('Включить музыку','Play music')}>{s.music?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
          <button className="icon-button top-icon full-icon" onClick={toggleFull} aria-label={t('Полноэкранный режим','Full screen')}><Maximize size={17}/></button>
          <div className="profile-wrap"><button className="profile-button" onClick={()=>setOpenProfile(!openProfile)} aria-expanded={openProfile}><span className={'profile-avatar skin-'+s.skin}><img src="./art/dino.webp" alt=""/></span><span className="profile-label">{t('Игрок','Player')}<small>{t('Уровень','Level')} {level}</small></span><ChevronDown size={15}/></button>
            {openProfile && <div className="profile-menu">{nav(navProfile)}<button className="text-button lang-choice" onClick={()=>update({lang:s.lang==='ru'?'en':'ru'})}>{t('English','Русский')}</button></div>}</div>
        </div>
      </header>
      <div className="content">
      <InstallControls lang={s.lang} settings={page==='settings'} updateAllowed={page!=='game'&&page!=='exercise'}/>
      {error&&<p className="pwa-strip" role="alert">{t('Хранилище заполнено или недоступно. Экспортируй копию в настройках.','Storage is full or unavailable. Export a copy in Settings.')}</p>}
      <Suspense fallback={<div className="startup route-startup" role="status">{t('Загружаю доску…','Loading the board…')}</div>}>
      {page==='home' && <section className="screen home">
        <div className="hero">
          <div className="hero-art"/><div className="hero-shadow"/>
          <div className="hero-copy"><div className="hero-badge"><Sparkles size={15}/>{t('ШАХМАТНОЕ ПРИКЛЮЧЕНИЕ','A CHESS ADVENTURE')}</div>
          <h1>{t('Привет, я Дино!','Hi, I’m Dino!')}<br/><em>{t('Сыграем?','Let’s play!')}</em></h1>
          <p>{t('Загляни в джунгли, познакомься с шахматами и сделай свой первый ход вместе со мной!','Step into the jungle, meet the chess pieces, and make your first move with me!')}</p>
          <div className="hero-actions"><button className="primary hero-primary" onClick={()=>p.lessons.length?openLesson(next):openLesson(allLessons[0])}><BookOpen size={19}/>{p.lessons.length?t('Продолжить обучение','Continue learning'):t('Начать обучение','Start learning')}<ArrowRight size={18}/></button><button className="soft hero-alt" onClick={()=>p.active?resume():link('bot')}><Swords size={17}/>{p.active?t('Продолжить партию','Resume game'):t('Играть','Play')}</button></div></div>
          <span className="hero-caption"><i/> {t('ДОЛИНА ДИНО','DINO VALLEY')}</span>
        </div>
        <div className="dashboard">
          <div className="modes"><div className="section-head"><div><h2>{t('Выбери, чем займёмся','Pick an activity')}</h2><p>{t('Каждая большая победа начинается с одного хода','Every great victory starts with one move')}</p></div><Gamepad2 size={23}/></div>
          <div className="mode-grid">{shortcuts.map(({id,icon:Icon,name,desc,color})=><button className={'mode-card '+color} key={id} onClick={()=>link(id)}>
            <div className="mode-image" style={{backgroundImage:`url("./art/${id}.webp")`}}><span className="mode-icon"><Icon size={17}/></span></div>
            <div className="mode-copy"><strong>{display(name)}</strong><small>{display(desc)}</small><ChevronRight size={19}/></div></button>)}</div></div>
          <aside className="right-rail">
            <div className="section-head rail-head"><div><h2>{t('Твой путь','Your journey')}</h2><p>{t('Маленькие шаги каждый день','Small steps every day')}</p></div></div>
            <div className="rail-card daily">
              <div className="rail-icon"><Flame size={23}/></div><div className="kicker">{t('КАЖДЫЙ ДЕНЬ','DAILY')}</div>
              <h3>{t('Задача дня','Daily puzzle')}</h3><p>{doneDaily?t('Готово! Отличная работа.','Done! Great work.') : tr(dailyPuzzle.name,s.lang)}</p>
              <button className="soft" onClick={()=>openPuzzle(dailyPuzzle,true)}>{doneDaily?<Check size={16}/>:<Zap size={15}/>} {doneDaily?t('Решить снова','Play again'):t('Решить задачу','Solve puzzle')}<ArrowRight size={15}/></button>
            </div>
            <div className="rail-card journey">
              <div className="rail-icon"><Compass size={21}/></div><div className="kicker">{t('КАРТА ПРИКЛЮЧЕНИЙ','ADVENTURE MAP')}</div>
              <h3>{tr(worlds[unlockedWorld].name,s.lang)}</h3><p><Star size={14}/> {stars} / 21 {t('звёзд','stars')}</p>
              <button className="text-button" onClick={()=>link('adventure')}>{t('Открыть карту','Open map')} <ArrowRight size={15}/></button>
            </div>
          </aside>
        </div>
      </section>}
      {(page==='bot'||page==='duo'||page==='training') && <section className="screen">
        <header className="page-head"><div>{back('home')}<h1>{display(card.name)}</h1><p>{display(card.desc)}</p></div></header>
        <div className="setup-grid"><div className={'setup-illustration '+card.color} style={{backgroundImage:`url("./art/${card.id}.webp")`}}/>
        <div className="panel setup"><h2>{t('Настройка партии','Game setup')}</h2>
          {p.active?.mode===currentMode&&<button className="soft continue" onClick={resume}>{t('Продолжить сохранённую партию','Continue saved game')} <ArrowRight size={17}/></button>}
          {page==='bot'&&<><article className="opponent setup-opponent"><img src={"./art/opponent-" + opponents[Math.min(6,s.level)].art + ".webp"} alt=""/><div><strong>{tr(opponents[Math.min(6,s.level)].name,s.lang)}</strong><p>{tr(opponents[Math.min(6,s.level)].style,s.lang)}</p></div></article><label className="setting"><span>{t('Соперник','Opponent')}</span><select value={s.level} onChange={e=>update({level:+e.target.value})}>{levels.map((item,i)=><option value={i} key={i}>{tr(item.name,s.lang)} · {item.elo}</option>)}</select></label>
          <label className="setting"><span>{t('Твои фигуры','Your pieces')}</span><select value={s.color} onChange={e=>update({color:e.target.value as Settings['color']})}><option value="w">{t('Белые','White')}</option><option value="b">{t('Чёрные','Black')}</option><option value="random">{t('Случайно','Random')}</option></select></label></>}
          {page==='training' && <label className="setting"><span>{t('Стартовая позиция','Starting position')}</span><select value={practice} onChange={e=>setPractice(e.target.value)}><option value="">{t('Обычная расстановка','Starting position')}</option>{['passing','castle','promote','mate3','endgame','fork'].map(id=>{const lesson=allLessons.find(l=>l.id===id)!;return <option key={id} value={lesson.tasks[0].fen}>{tr(lesson.name,s.lang)}</option>;})}</select></label>}
          <label className="setting"><span>{t('Помощь Дино','Dino’s help')}</span><select value={s.help} onChange={e=>update({help:+e.target.value})}>{helpNames.map((name,i)=><option key={i} value={i}>{tr(name,s.lang)}</option>)}</select></label>
          <label className="setting"><span>{t('Контроль времени','Time control')}</span><select value={s.time} onChange={e=>update({time:+e.target.value})}>{timeValues.map((value,i)=><option key={value} value={value}>{tr(timeNames[i],s.lang)}</option>)}</select></label>
          <button className="primary" onClick={()=>start(currentMode)}><Swords size={18}/>{p.active?t('Начать новую партию','Start a new game'):t('Начать партию','Start game')}<ArrowRight size={16}/></button></div></div>
      </section>}
      {page==='learn' && <section className="screen">
        <header className="page-head"><div>{back('home')}<h1>{t('Научиться играть','Learn to play')}</h1><p>{t('Шесть глав от знакомства с доской до своих комбинаций.','Six chapters from meeting the board to playing your own combinations.')}</p></div><span className="status-pill"><Star size={17}/>{p.lessons.length} / {allLessons.length}</span></header>
        <div className="learning-layout">
          <div className="panel chapter-list">{chapters.map((item,i)=><button key={i} className={'chapter '+(i===chapter?'active':'')} onClick={()=>setChapter(i)}><span>{i+1}</span><strong>{tr(item.title,s.lang)}</strong><ChevronRight size={16}/></button>)}</div>
          <div className="side-stack">
            <div className="panel recommendation"><Sparkles size={23}/><div><div className="kicker">{t('ЛИЧНЫЙ ПЛАН','PERSONAL PLAN')}</div><h3>{tr(recommended.name,s.lang)}</h3><p>{weak?t('Дино предлагает повторить этот урок.','Dino suggests reviewing this lesson.'):t('Следующий урок по твоему прогрессу.','The next lesson for your progress.')}</p></div><button className="primary" onClick={()=>openLesson(recommended)}>{t('Начать','Start')}<ArrowRight size={16}/></button></div>
            <div className="panel lesson-list"><h2>{tr(chapterData.title,s.lang)}</h2>{chapterData.lessons.map((l,i)=><button className="list-item" key={l.id} onClick={()=>openLesson(l)}><span className={'list-icon '+(p.lessons.includes(l.id)?'done':'')}>{p.lessons.includes(l.id)?<Check size={17}/>:i+1}</span><strong>{tr(l.name,s.lang)}</strong><small>{l.tasks.length} {t('упр.','ex.')}</small><ChevronRight size={16}/></button>)}</div>
          </div>
        </div>
      </section>}
      {page==='puzzles' && <section className="screen"><header className="page-head"><div>{back('home')}<h1>{t('Шахматные задачки','Chess puzzles')}</h1><p>{t('Учись замечать угрозы, защищать фигуры и ловить мат.','Learn to spot threats, defend pieces, and find checkmate.')}</p></div><button className="primary" onClick={()=>openPuzzle(dailyPuzzle,true)}><Flame size={19}/>{t('Задача дня','Daily puzzle')}</button></header>
        <div className="collection-grid">{puzzles.map(puzzle=><button className="panel collection-card" key={puzzle.id} onClick={()=>openPuzzle(puzzle)}><span className="tile-icon">{puzzle.icon}</span><div><h3>{tr(puzzle.name,s.lang)}</h3><p>{'★'.repeat(puzzle.level)}{'☆'.repeat(3-puzzle.level)}</p></div>{p.puzzles.includes(puzzle.id)?<Check size={20}/>:<ChevronRight size={20}/>}</button>)}</div>
      </section>}
      {page==='adventure' && <section className="screen"><header className="page-head"><div>{back('home')}<h1>{t('Приключения с Дино','Dino adventures')}</h1><p>{t('Пройди урок и испытание, победи хранителя и открой следующую локацию.','Complete a lesson and trial, defeat the guardian, and unlock the next island.')}</p></div><span className="status-pill"><Star size={17}/>{stars} / 21</span></header>
        <div className="world-map"><div className="map-art"/><div className="map-route">{worlds.map((w,i)=>{
          const locked=i>unlockedWorld&&!p.worlds.includes(i);
          return <button key={i} className={'map-stop '+(locked?'locked':'')} disabled={locked} onClick={()=>{setWorld(i);link('world');}}>
            <span className="map-icon">{locked?<LockKeyhole size={24}/>:w.icon}</span><strong>{tr(w.name,s.lang)}</strong><small>{p.worlds.includes(i)?'★★★':p.lessons.includes(w.lesson)?(p.trials.includes(i)?'★★☆':'★☆☆'):'☆☆☆'}</small></button>;
        })}</div></div></section>}
      {page==='world' && <section className="screen"><header className="page-head"><div>{back('adventure')}<h1>{tr(currentWorld.name,s.lang)}</h1></div><span className="status-pill">{currentWorld.icon}</span></header>
        <div className="world-detail"><div className="world-illustration" style={{backgroundImage:"url(./art/world-" + world + ".webp)"}}/><Mentor message={tr(currentWorld.story,s.lang)} settings={s}/>
          <div className="panel"><h2>{t('Тропа приключений','Adventure trail')}</h2>
            <button className="list-item" onClick={()=>openLesson(wLesson,'world')}><span className="list-icon">{p.lessons.includes(wLesson.id)?<Check size={17}/>:<BookOpen size={17}/>}</span><strong>{tr(wLesson.name,s.lang)}</strong><span>{t('Урок','Lesson')}</span><ChevronRight size={17}/></button>
            <button className="list-item" disabled={!p.lessons.includes(wLesson.id)} onClick={openTrial}><span className="list-icon">{p.trials.includes(world)?<Check size={17}/>:<Target size={17}/>}</span><strong>{t('Испытание','Trial')}</strong><ChevronRight size={17}/></button>
            <button className="list-item" disabled={!p.trials.includes(world)} onClick={()=>start('bot',world)}><span className="list-icon"><Crown size={17}/></span><strong>{tr(currentWorld.boss,s.lang)}</strong><span>{t('Хранитель','Guardian')}</span><Swords size={17}/></button>
            <p className="muted"><Gem size={16}/> {t('Награда','Reward')} · {tr(currentWorld.relic,s.lang)}</p>
            {p.active?.boss===world && <button className="soft" onClick={resume}>{t('Продолжить партию','Resume match')}<ArrowRight size={16}/></button>}
          </div>
        </div>
      </section>}
      {page==='awards' && <section className="screen"><header className="page-head"><div>{back('home')}<h1>{t('Мои достижения','My achievements')}</h1><p>{t('Награды за уроки, победы и путешествия.','Rewards for lessons, victories and adventures.')}</p></div><span className="status-pill"><Trophy size={18}/>{badgeCount} / {badgeData.length}</span></header>
        <div className="collection-grid">{badgeData.map(b=><article key={b.name[0]} className={'panel collection-card '+(b.count(p)<b.goal?'inactive':'')}><span className="tile-icon">{b.icon}</span><div><h3>{display(b.name)}</h3><p>{display(b.tip)}</p><small>{Math.min(b.count(p),b.goal)} / {b.goal}</small></div>{b.count(p)>=b.goal?<Check size={20}/>:<LockKeyhole size={17}/>}</article>)}</div>
        <div className="panel relics"><h2>{t('Сокровища Дино','Dino’s treasures')}</h2>{p.worlds.length?<div className="actions">{p.worlds.map(i=><span className="status-pill" key={i}>{worlds[i].icon} {tr(worlds[i].relic,s.lang)}</span>)}</div>:<p className="muted">{t('Сокровища появятся после побед над хранителями миров.','Treasures appear after you defeat world guardians.')}</p>}</div>
      </section>}
      {page==='stats' && <section className="screen"><header className="page-head"><div>{back('home')}<h1>{t('Статистика','Statistics')}</h1><p>{t('Посмотри, сколько ты уже сделал.','See how far you have come.')}</p></div></header>
        <div className="stat-grid">{[[t('Опыт','Experience'),p.xp,Zap],[t('Уроков','Lessons'),p.lessons.length,BookOpen],[t('Задач','Puzzles'),p.puzzles.length,Gem],[t('Побед над ботами','Bot wins'),p.wins,Trophy],[t('Лучшая серия','Best streak'),p.bestStreak,Flame],[t('Завершённых партий','Finished games'),p.games.length,Swords]].map(([name,n,Icon])=>{const I=Icon as typeof Zap;return <article className="panel stat" key={String(name)}><I size={21}/><b>{String(n)}</b><span>{String(name)}</span></article>;})}</div>
        <div className="panel relics"><h2>{t('История партий','Game history')}</h2>{p.games.length?p.games.map(g=><button className="list-item" key={g.id} onClick={()=>{setGame(g);link('game');}}><span className="list-icon"><Swords size={16}/></span><strong>{g.boss!==undefined?tr(worlds[g.boss].boss,s.lang):g.mode==='bot'?tr(levels[g.level].name,s.lang):display(shortcuts.find(item=>item.id===g.mode)!.name)}</strong><small>{new Date(g.date).toLocaleDateString(s.lang)} · {g.moves.length} {t('полуходов','plies')}</small><ChevronRight size={16}/></button>):<p className="muted">{t('Здесь будут твои завершённые партии.','Your completed games will appear here.')}</p>}</div>
        <div className="panel relics"><h2>{t('Личный план','Personal plan')}</h2><p>{t('Следующий урок','Next lesson')} · {tr(recommended.name,s.lang)}</p><button className="primary" onClick={()=>openLesson(recommended,'stats')}>{t('К уроку','Open lesson')} <ArrowRight size={17}/></button></div>
      </section>}
      {page==='settings'&&<><SettingsScreen s={s} set={update} full={full} toggleFull={toggleFull} p={p}/><SaveTransfer settings={s} progress={p} restore={restore}/></>}
      {page==='exercise'&&exercise&&<Exercise key={exercise.kind+exercise.id} lesson={exercise.lesson} time={exercise.time} settings={s} onBack={()=>link(exercise.back)} onDone={complete} onError={()=>{if(exercise.kind==='lesson')setProgress(old=>({...old,lessonErrors:{...old.lessonErrors,[exercise.id]:(old.lessonErrors[exercise.id]??0)+1}}));}}/>}
      {page==='game'&&game&&<Game key={game.id} data={game} settings={s} onUpdate={saveGame} onBack={()=>link('home')} onRematch={()=>start(game.mode,game.boss)} onFinish={finishGame}/>}
      </Suspense>
      </div>
      <footer><span>Dino Chess</span><span>{t('Сделано для любопытных игроков','Made for curious players')}</span></footer>
    </main>
    {notice&&<div className="notice" role="status">{notice}<button className="icon-button" onClick={()=>setNotice('')} aria-label={t('Закрыть','Close')}><X size={17}/></button></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);





