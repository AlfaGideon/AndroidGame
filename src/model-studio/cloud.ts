import {Capacitor,CapacitorHttp} from '@capacitor/core';
export type CloudModel={name:string;url:string;size:number;date:string;page:string};
export const RELEASES='https://api.github.com/repos/AlfaGideon/AndroidGame/releases?per_page=100';
export async function catalog():Promise<CloudModel[]>{
 const response=await fetch(RELEASES,{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(`GitHub HTTP ${response.status}. Возможно, исчерпан лимит; повторите позже.`);
 const releases=await response.json();if(!Array.isArray(releases))throw Error('Некорректный каталог');
 return releases.filter(r=>typeof r.tag_name==='string'&&r.tag_name.startsWith('blender-cloud-')).flatMap(r=>(r.assets||[]).filter((a:any)=>typeof a.name==='string'&&a.name.endsWith('.glb')&&a.size<=40*1024*1024).map((a:any)=>({name:(r.name||r.tag_name)+' / '+a.name,url:a.browser_download_url,size:a.size,date:r.published_at,page:r.html_url})));
}
export async function downloadModel(item:CloudModel):Promise<ArrayBuffer>{
 if(!item.url.startsWith('https://github.com/AlfaGideon/AndroidGame/releases/download/blender-cloud-'))throw Error('Неизвестный источник модели');
 if(item.size>40*1024*1024)throw Error('Лимит 40 МБ');
 if(Capacitor.isNativePlatform()){
  const r=await CapacitorHttp.get({url:item.url,responseType:'arraybuffer',connectTimeout:20000,readTimeout:60000});
  if(r.status!==200)throw Error('Скачивание: HTTP '+r.status);
  if(typeof r.data!=='string'||r.data.length>56*1024*1024)throw Error('Некорректный ответ загрузки');
  const s=atob(r.data);if(s.length>40*1024*1024)throw Error('Лимит 40 МБ');const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b.buffer;
 }
 const r=await fetch(item.url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error('HTTP '+r.status);const b=await r.arrayBuffer();if(b.byteLength>40*1024*1024)throw Error('Лимит 40 МБ');return b;
}
