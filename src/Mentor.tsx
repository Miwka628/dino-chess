import {useEffect,useState} from 'react';
import {Volume2} from 'lucide-react';
import {tr} from './chess.ts';
import {say} from './sound.ts';
import {type Settings} from './store.ts';
export function Mentor({message,settings,emotion='happy',label}:{message:string;settings:Settings;emotion?:string;label?:string}) {
  const [voiceMissing,setVoiceMissing] = useState(false);
  useEffect(() => {
    setVoiceMissing(false);
    if (settings.speak) say(message,settings);
  },[message,settings.speak,settings.lang]);
  const portrait = emotion==='concerned'||emotion==='excited' ? 'dino-'+emotion : 'dino';
  return <div className={'mentor '+emotion}>
    <div className={'mentor-avatar skin-'+settings.skin}><img src={"./art/"+portrait+".webp"} alt=""/></div>
    <div className="mentor-copy"><strong>{label ?? tr(['Дино','Dino'],settings.lang)}</strong><p aria-live="polite">{message}</p>{voiceMissing && <p className="small muted" role="status">{tr(['Голос нужного языка недоступен на этом устройстве.','A voice for this language is unavailable on this device.'],settings.lang)}</p>}</div>
    <button className="icon-button voice" title={tr(['Озвучить','Read aloud'],settings.lang)} aria-label={tr(['Озвучить','Read aloud'],settings.lang)} onClick={() => setVoiceMissing(!say(message,settings))}><Volume2 size={18}/></button>
  </div>;
}
