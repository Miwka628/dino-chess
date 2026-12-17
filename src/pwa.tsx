import {useEffect,useState} from 'react';
import {Download,RefreshCw,WifiOff} from 'lucide-react';
import {tr,type Lang} from './chess.ts';
interface InstallPrompt extends Event {
  prompt():Promise<void>;
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>;
}
let availablePrompt:InstallPrompt|undefined;
if (typeof window!=='undefined') window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  availablePrompt=event as InstallPrompt;
  window.dispatchEvent(new Event('dino-install-available'));
});
export function InstallControls({lang,settings=false,updateAllowed=true}:{lang:Lang;settings?:boolean;updateAllowed?:boolean}) {
  const t = (ru:string,en:string)=>tr([ru,en],lang);
  const [prompt,setPrompt]=useState(availablePrompt);
  const [installed,setInstalled]=useState(()=>matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
  const [waiting,setWaiting]=useState<ServiceWorker|null>(null);
  const [offline,setOffline]=useState(!navigator.onLine);
  const [ready,setReady]=useState(false);
  const [guide,setGuide]=useState(false);
  const [updating,setUpdating]=useState(false);
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  useEffect(()=>{
    const available=()=>setPrompt(availablePrompt);
    const complete=()=>{availablePrompt=undefined;setPrompt(undefined);setInstalled(true);setGuide(false);};
    const connection=()=>setOffline(!navigator.onLine);
    window.addEventListener('dino-install-available',available);
    window.addEventListener('appinstalled',complete);
    window.addEventListener('online',connection);
    window.addEventListener('offline',connection);
    return ()=>{
      window.removeEventListener('dino-install-available',available);
      window.removeEventListener('appinstalled',complete);
      window.removeEventListener('online',connection);
      window.removeEventListener('offline',connection);
    };
  },[]);
  useEffect(()=>{
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let active=true;
    let registration:ServiceWorkerRegistration|undefined;
    const refresh=()=>{if(active)setWaiting(registration?.waiting??null);};
    const listeners=new Map<ServiceWorker,()=>void>();
    const found=()=>{
      const worker=registration?.installing;
      if (!worker || listeners.has(worker)) return;
      listeners.set(worker,refresh);
      worker.addEventListener('statechange',refresh);
    };
    const check=()=>{if(document.visibilityState==='visible'&&navigator.onLine)void registration?.update().catch(()=>{});};
    void navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
      if(!active)return;
      registration=reg;
      refresh();
      found();
      reg.addEventListener('updatefound',found);
      return navigator.serviceWorker.ready.then(()=>{if(active)setReady(true);});
    }).catch(()=>{});
    window.addEventListener('focus',check);
    const timer=window.setInterval(check,30*60*1000);
    return ()=>{
      active=false;
      window.clearInterval(timer);
      window.removeEventListener('focus',check);
      registration?.removeEventListener('updatefound',found);
      for(const [worker,listener] of listeners)worker.removeEventListener('statechange',listener);
    };
  },[]);
  async function install() {
    if(!prompt){setGuide(!guide);return;}
    availablePrompt=undefined;
    setPrompt(undefined);
    try {
      await prompt.prompt();
      if((await prompt.userChoice).outcome==='accepted')setInstalled(true);
    } catch {setGuide(true);}
  }
  function applyUpdate() {
    if(!waiting||!updateAllowed||updating)return;
    setUpdating(true);
    navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
    waiting.postMessage({type:'ACTIVATE_DINO_UPDATE'});
  }
  if (!settings && !waiting && !offline && (installed || (!prompt && !apple))) return null;
  return <div className={settings?'panel install-settings':'pwa-strip'} aria-label={t('Установка и обновления','Installation and updates')}>
    {settings&&<h2>{t('Приложение и офлайн-режим','App and offline mode')}</h2>}
    <div className="actions">
      {!installed&&(settings||prompt||apple)&&<button className="soft" onClick={install}><Download size={17}/>{t('Установить Dino Chess','Install Dino Chess')}</button>}
      {offline&&<span className="pwa-status" role="status"><WifiOff size={16}/>{t('Офлайн','Offline')}</span>}
      {waiting&&<button className="primary" disabled={!updateAllowed||updating} onClick={applyUpdate}><RefreshCw size={16}/>{updating?t('Обновляю…','Updating…'):t('Обновить игру','Update game')}</button>}
    </div>
    {waiting&&!updateAllowed&&<p className="muted small">{t('Обновление доступно после выхода с доски.','Update is available when you leave the board.')}</p>}
    {settings&&<p className="muted small" role="status">{ready?t('Файлы игры сохранены для игры без интернета.','Game files are saved for offline play.'):t('Офлайн-режим станет доступен после загрузки файлов игры.','Offline play is available after the game files finish downloading.')}</p>}
    {guide&&<p className="muted small">{apple?t('Открой игру в Safari, нажми «Поделиться», выбери «На экран Домой» и подтверди добавление.','Open the game in Safari, tap Share, choose Add to Home Screen and confirm.'):t('Открой меню браузера и выбери «Установить приложение» или «Добавить на главный экран».','Open your browser menu and choose Install app or Add to Home screen.')}</p>}
  </div>;
}
