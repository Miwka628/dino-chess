import { Maximize, Minimize, Moon, Sun } from 'lucide-react';
import { levels,tr,type Copy } from './chess.ts';
import { type Progress,type Settings } from './store.ts';
export const helpNames:Copy[] = [['Без подсказок','No hints'],['Минимальная помощь','Minimal help'],['Полное сопровождение','Guided play'],['Обучающий режим','Learning mode']];
export const timeNames:Copy[] = [['Без времени','Untimed'],['3 минуты','3 minutes'],['5 минут','5 minutes'],['10 минут','10 minutes'],['15 минут','15 minutes']];
export const timeValues = [0,3,5,10,15];
export function SettingsScreen({s,set,full,toggleFull,p}:{s:Settings;set:(next:Partial<Settings>)=>void;full:boolean;toggleFull:()=>void;p:Progress}) {
  const t = (ru:string,en:string) => tr([ru,en],s.lang);
  const select = (name:string,value:string|number,options:[string|number,string][],change:(value:string)=>void) => <label className="setting"><span>{name}</span><select aria-label={name} value={value} onChange={e=>change(e.target.value)}>{options.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>;
  const range = (name:string,value:number,change:(n:number)=>void) => <label className="setting"><span>{name}</span><span className="setting-range"><input aria-label={name} type="range" min="0" max="100" value={value} onChange={e=>change(+e.target.value)}/><b>{value}%</b></span></label>;
  return <section className="screen"><header className="page-head"><div><h1>{t('Настройки','Settings')}</h1><p>{t('Сделай игру удобной для себя.','Make the game yours.')}</p></div></header>
    <div className="settings-grid">
      <div className="panel"><h2>{t('Интерфейс','Interface')}</h2>
        {select(t('Язык','Language'),s.lang,[['ru','Русский'],['en','English']],v=>set({lang:v as Settings['lang']}))}
        {select(t('Размер текста','Text size'),s.text,[[1,t('Обычный','Default')],[1.14,t('Крупный','Large')],[1.25,t('Очень крупный','Extra large')]],v=>set({text:+v}))}
        {select(t('Производительность','Performance'),s.performance,[['auto',t('Авто','Auto')],['standard',t('Обычная','Normal')],['low',t('Экономия энергии','Battery saver')]],v=>set({performance:v as Settings['performance']}))}
        {select(t('Анимации','Animation'),s.speed,[[0,t('Выключены','Off')],[0.65,t('Быстро','Fast')],[1,t('Обычно','Normal')],[1.7,t('Медленно','Slow')]],v=>set({speed:+v}))}
        <div className="setting"><span>{t('Тема','Theme')}</span><button className="soft" onClick={()=>set({theme:s.theme==='dark'?'light':'dark'})}>{s.theme==='dark'?<Moon size={16}/>:<Sun size={16}/>} {s.theme==='dark'?t('Тёмная','Dark'):t('Светлая','Light')}</button></div>
        <div className="setting"><span>{t('Полноэкранный режим','Full screen')}</span><button className="soft" onClick={toggleFull}>{full?<Minimize size={16}/>:<Maximize size={16}/>} {full?t('Выйти','Exit'):t('Включить','Enable')}</button></div>
      </div>
      <div className="panel"><h2>{t('Звук и голос','Sound and voice')}</h2>
        {range(t('Музыка','Music'),s.music,v=>set({music:v}))}
        {range(t('Эффекты','Sound effects'),s.sound,v=>set({sound:v}))}
        {range(t('Голос Дино','Dino’s voice'),s.voice,v=>set({voice:v}))}
        <label className="setting"><span>{t('Озвучивать уроки','Read lessons aloud')}</span><input type="checkbox" checked={s.speak} onChange={e=>set({speak:e.target.checked})}/></label>
        <p className="muted small">{t('Для озвучки используется голос из настроек устройства. Реплики Дино всегда можно прочитать.','Speech uses a voice available on your device. Dino’s lines are always displayed as text.')}</p>
      </div>
      <div className="panel"><h2>{t('Правила партии','Game defaults')}</h2>
        {select(t('Соперник','Opponent'),s.level,levels.map((l,i)=>[i,tr(l.name,s.lang)]),v=>set({level:+v}))}
        {select(t('Помощь Дино','Dino’s help'),s.help,helpNames.map((l,i)=>[i,tr(l,s.lang)]),v=>set({help:+v}))}
        {select(t('Контроль времени','Time control'),s.time,timeValues.map((value,i)=>[value,tr(timeNames[i],s.lang)]),v=>set({time:+v}))}
        {select(t('Цвет твоих фигур','Your color'),s.color,[['w',t('Белые','White')],['b',t('Чёрные','Black')],['random',t('Случайный','Random')]],v=>set({color:v as Settings['color']}))}
      </div>
      <div className="panel"><h2>{t('Доска и коллекция','Board and collection')}</h2>
        {select(t('Доска','Board'),s.board,[[0,t('Джунгли','Jungle')],...(p.lessons.length>=3?[[1,t('Песчаник','Sandstone')] as [number,string]]:[]),...(p.worlds.length?[[2,t('Сумерки','Twilight')] as [number,string]]:[])],v=>set({board:+v}))}
        {select(t('Фигуры','Pieces'),s.pieces,[[0,t('Резные','Carved')],...(p.puzzles.length>=2?[[1,t('Классические','Classic')] as [number,string]]:[])],v=>set({pieces:+v}))}
        {select(t('Облик Дино','Dino outfit'),s.skin,[[0,t('Лесной','Forest')],...(p.worlds.length?[[1,t('Янтарный','Amber')] as [number,string]]:[]),...(p.worlds.length>=3?[[2,t('Ледяной','Frost')] as [number,string]]:[])],v=>set({skin:+v}))}
      </div>
    </div>
  </section>;
}
