import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export class ModelViewer {
 scene=new T.Scene(); camera=new T.PerspectiveCamera(40,1,.01,1000); renderer:T.WebGLRenderer; controls:OrbitControls;
 model:T.Object3D|null=null; helper:T.SkeletonHelper|null=null; mixer:T.AnimationMixer|null=null; clips:T.AnimationClip[]=[];
 disposed=false; frame=0; generation=0; size=1; clock=new T.Clock(); observer:ResizeObserver;
 constructor(public host:HTMLElement) {
  this.scene.background=new T.Color('#151d2c');this.renderer=new T.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;host.append(this.renderer.domElement);
  this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;
  this.scene.add(new T.HemisphereLight(0xcde4ff,0x554232,2));for(const [x,y,z,p] of [[3,5,4,3],[-4,2,-2,2]]){const l=new T.DirectionalLight(0xffffff,p);l.position.set(x,y,z);this.scene.add(l);}
  const grid=new T.GridHelper(10,20,0x51617a,0x28374b);grid.name='floor';this.scene.add(grid);
  this.observer=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);});this.observer.observe(host);
  this.preset('iso');const loop=()=>{if(this.disposed)return;this.frame=requestAnimationFrame(loop);this.mixer?.update(Math.min(this.clock.getDelta(),.05));this.controls.update();this.renderer.render(this.scene,this.camera);};loop();
 }
 disposeObject(root:T.Object3D){const textures=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const x of Object.values(m))if(x instanceof T.Texture)textures.add(x);m.dispose();}}});textures.forEach(t=>t.dispose());}
 async load(buffer:ArrayBuffer){
  if(buffer.byteLength>40*1024*1024)throw Error('Лимит GLB — 40 МБ');
  const d=new DataView(buffer);if(buffer.byteLength<20||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buffer.byteLength)throw Error('Нужен корректный GLB 2.0');
  if(d.getUint32(16,true)!==0x4e4f534a)throw Error('Нет GLB JSON');
  const n=d.getUint32(12,true);if(n>buffer.byteLength-20)throw Error('Повреждён GLB');
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  for(const x of [...(json.buffers||[]),...(json.images||[])])if(x.uri&&!x.uri.startsWith('data:'))throw Error('Только автономный GLB: внешние ресурсы запрещены');
  const generation=++this.generation;
  const gltf=await new GLTFLoader().parseAsync(buffer,'');
  if(this.disposed||generation!==this.generation){this.disposeObject(gltf.scene);throw Error('Загрузка отменена');}
  let triangles=0,vertices=0,bones=0;
  gltf.scene.traverse(o=>{if(o instanceof T.Mesh){vertices+=o.geometry.attributes.position?.count||0;triangles+=(o.geometry.index?.count||o.geometry.attributes.position?.count||0)/3;}if(o instanceof T.Bone)bones++;});
  if(triangles>1000000){this.disposeObject(gltf.scene);throw Error('Лимит просмотрщика — 1 млн треугольников');}
  this.clear();this.model=gltf.scene;this.scene.add(this.model);const box=new T.Box3().setFromObject(this.model);if(box.isEmpty()){this.clear();throw Error('В модели нет геометрии');}
  const center=box.getCenter(new T.Vector3());this.model.position.sub(center);this.model.position.y+=box.getSize(new T.Vector3()).y/2;
  this.size=Math.max(...box.getSize(new T.Vector3()).toArray(),.1);this.helper=new T.SkeletonHelper(this.model);this.helper.visible=false;this.scene.add(this.helper);
  this.clips=gltf.animations;this.mixer=new T.AnimationMixer(this.model);this.preset('iso');
  return {vertices,triangles:Math.round(triangles),bones,animations:this.clips.map(c=>c.name||'Без имени')};
 }
 clear(){if(this.model){this.mixer?.stopAllAction();this.mixer?.uncacheRoot(this.model);this.scene.remove(this.model);this.disposeObject(this.model);}if(this.helper){this.scene.remove(this.helper);this.helper.dispose();}this.model=null;this.helper=null;this.mixer=null;this.clips=[];}
 preset(p:string){const s=this.size;const v:Record<string,number[]>={front:[0,.6,2.5],back:[0,.6,-2.5],side:[2.5,.6,0],iso:[1.8,1.4,1.8],top:[0,2.8,.001]};this.camera.position.fromArray((v[p]||v.iso).map(x=>x*s));this.controls.target.set(0,s*.45,0);this.camera.near=s/1000;this.camera.far=s*100;this.camera.updateProjectionMatrix();this.controls.update();}
 wireframe(enabled:boolean){this.model?.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if('wireframe' in m)m.wireframe=enabled;});}
 skeleton(enabled:boolean){if(this.helper)this.helper.visible=enabled;}
 animation(index:number){if(index>=this.clips.length||index< -1)throw Error('Анимация отсутствует');this.mixer?.stopAllAction();if(index>=0)this.mixer?.clipAction(this.clips[index]).play();}
 dispose(){this.disposed=true;this.generation++;cancelAnimationFrame(this.frame);this.observer.disconnect();this.clear();this.controls.dispose();this.renderer.dispose();this.renderer.domElement.remove();}
}
