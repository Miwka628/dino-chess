import {useRef,useState} from 'react';
import {Download,Upload} from 'lucide-react';
import {makeSave,parseSave,type Save} from './save.ts';
import {type Progress,type Settings} from './store.ts';
export function SaveTransfer({settings,progress,restore}:{settings:Settings;progress:Progress;restore:(save:Save)=>Promise<void>}) {
  const [pending,setPending]=useState<Save>();
  const [status,setStatus]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const t=(ru:string,en:string)=>settings.lang==='ru'?ru:en;
  function download() {
    const data=new Blob([JSON.stringify(makeSave(settings,progress))],{type:'application/json'});
    const url=URL.createObjectURL(data),link=document.createElement('a');
    link.href=url;
    link.download='dino-chess-save-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),10000);
    void navigator.storage?.persist?.().catch(()=>false);
  }
  async function read(file:File) {
    setPending(undefined);
    setStatus('');
    try {
      if(file.size>6_000_000)throw new Error('save size');
      setPending(parseSave(await file.text()));
    } catch {setStatus(t('Не удалось прочитать сохранение Dino Chess.','This file is not a valid Dino Chess save.'));}
  }
  async function apply() {
    if(!pending)return;
    try {
      await restore(pending);
      setPending(undefined);
      setStatus(t('Сохранение импортировано.','Save imported.'));
    } catch {setStatus(t('Хранилище недоступно. Профиль не изменён.','Storage unavailable. Your profile is unchanged.'));}
  }
  return <section className="panel transfer">
    <h2>{t('Перенос прогресса','Transfer progress')}</h2>
    <p className="muted">{t('Сохрани файл и открой его на другом устройстве. Партии, уроки и настройки перенесутся вместе.','Save a file and open it on another device to transfer games, lessons and settings together.')}</p>
    <div className="actions"><button className="soft" onClick={download}><Download size={17}/>{t('Экспорт сохранения','Export save')}</button>
      <button className="soft" onClick={()=>input.current?.click()}><Upload size={17}/>{t('Импорт сохранения','Import save')}</button>
      <input hidden type="file" accept=".json,application/json" ref={input} aria-label={t('Файл сохранения','Save file')} onChange={e=>{const file=e.target.files?.[0];if(file)void read(file);e.target.value='';}}/>
    </div>
    {pending&&<div className="import-confirm" role="group" aria-label={t('Подтверждение импорта','Confirm import')}>
      <p>{t('Заменить настройки, историю и прогресс на этом устройстве данными из файла?','Replace this device’s settings, game history and progress with this file?')}</p>
      <div className="actions"><button className="primary" onClick={()=>void apply()}>{t('Заменить сохранение','Replace save')}</button><button className="soft" onClick={()=>setPending(undefined)}>{t('Отмена','Cancel')}</button></div>
    </div>}
    <p className="small" role="status">{status}</p>
  </section>;
}
