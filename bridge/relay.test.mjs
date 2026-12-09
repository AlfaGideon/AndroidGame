import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import net from 'node:net';
test('relay authenticates, delivers commands and replies, rejects bad secret',async()=>{
 const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
 const token='test-secret-not-for-production-12345';
 const child=spawn(process.execPath,['bridge/server.mjs'],{env:{...process.env,PORT:String(port),BRIDGE_TOKEN:token},stdio:['ignore','pipe','pipe']});
 const peers=[];
 const wait=(ws,predicate)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ws.off('message',f);reject(Error('Timeout'));},4000);function f(d){const m=JSON.parse(d);if(predicate(m)){clearTimeout(timer);ws.off('message',f);resolve(m);}}ws.on('message',f);});
 try{
 await once(child.stdout,'data');
 async function connect(role,key=token){const w=new WebSocket('ws://127.0.0.1:'+port);peers.push(w);await once(w,'open');const pending=wait(w,m=>m.type==='connected'||m.type==='error');w.send(JSON.stringify({type:'hello',version:1,role,token:key}));return [w,await pending];}
 const [bad,error]=await connect('device','incorrect');assert.equal(error.type,'error');bad.close();
 const [device,d]=await connect('device');assert.equal(d.type,'connected');
 const [controller,c]=await connect('controller');assert.equal(c.peerConnected,true);
 const received=wait(device,m=>m.type==='command');controller.send(JSON.stringify({id:'test',type:'camera',preset:'front'}));assert.equal((await received).command.preset,'front');
 const result=wait(controller,m=>m.type==='result');device.send(JSON.stringify({type:'result',id:'test',result:{ok:true}}));assert.equal((await result).result.ok,true);
 const invalid=wait(controller,m=>m.type==='error');controller.send(JSON.stringify({id:'bad',type:'exec'}));assert.equal((await invalid).type,'error');
 }finally{for(const w of peers)w.terminate();child.kill();await once(child,'exit');}
});
