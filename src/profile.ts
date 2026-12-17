import {useEffect,useState} from 'react';
import {defaults,initial,type Progress,type Settings} from './store.ts';
export type Profile={settings:Settings;progress:Progress};
const storageKey='dino.profile';
let database:Promise<IDBDatabase>|undefined;
function openStorage() {
  return database??=new Promise((resolve,reject)=>{
    if(!window.indexedDB){reject(new Error('IndexedDB unavailable'));return;}
    const request=indexedDB.open('dino-chess',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('profile');
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('IndexedDB blocked'));
    request.onsuccess=()=>resolve(request.result);
  });
}
function localProfile():Profile {
  const read=(key:string)=>{try{return JSON.parse(localStorage.getItem(key)??'null');}catch{return null;}};
  const profile=read(storageKey);
  return {settings:{...defaults,...(profile?.settings??read('dino.settings'))},progress:{...initial,...(profile?.progress??read('dino.progress'))}};
}
async function readProfile():Promise<Profile> {
  const fallback=localProfile();
  try {
    const db=await openStorage();
    const stored=await new Promise<Profile|undefined>((resolve,reject)=>{
      const request=db.transaction('profile').objectStore('profile').get('current');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>resolve(request.result);
    });
    if(stored)return {settings:{...defaults,...stored.settings},progress:{...initial,...stored.progress}};
  } catch {/* Local storage covers browsers that disable IndexedDB. */}
  return fallback;
}
async function persist(profile:Profile) {
  let local=false;
  try {localStorage.setItem(storageKey,JSON.stringify(profile));local=true;}catch {/* IDB is the primary store. */}
  try {
    const db=await openStorage();
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('profile','readwrite');
      tx.oncomplete=()=>resolve();
      tx.onabort=tx.onerror=()=>reject(tx.error);
      tx.objectStore('profile').put(profile,'current');
    });
  } catch(error) {
    if(!local)throw error;
  }
}
export function useProfile() {
  const [state,setState]=useState<Profile>();
  const [error,setError]=useState(false);
  useEffect(()=>{let active=true;void readProfile().then(profile=>{if(active)setState(profile);});return()=>{active=false;};},[]);
  useEffect(()=>{
    if(!state)return;
    let current=true;
    void persist(state).then(()=>{if(current)setError(false);},()=>{if(current)setError(true);});
    return()=>{current=false;};
  },[state]);
  const setSettings=(update:(s:Settings)=>Settings)=>setState(old=>old?{...old,settings:update(old.settings)}:old);
  const setProgress=(update:(p:Progress)=>Progress)=>setState(old=>old?{...old,progress:update(old.progress)}:old);
  async function restore(profile:Profile) {
    const next={progress:profile.progress,settings:profile.settings};
    await persist(next);
    setState(next);
  }
  return {settings:state?.settings??defaults,progress:state?.progress??initial,ready:!!state,error,setSettings,setProgress,restore};
}
