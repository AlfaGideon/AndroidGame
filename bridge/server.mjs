import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { validateCommand, VERSION } from './protocol.mjs';
const token = process.env.BRIDGE_TOKEN;
if (!token || token.length < 24) throw Error('Set BRIDGE_TOKEN to a random secret of at least 24 characters');
const server = http.createServer((req,res) => { res.setHeader('Content-Type','application/json'); res.end(JSON.stringify({service:'Model Studio Bridge',version:VERSION})); });
const wss = new WebSocketServer({server,maxPayload:8192});
const peers = new Map();
function send(ws,m) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }
function equal(a,b) { const x=Buffer.from(a),y=Buffer.from(b); return x.length===y.length && timingSafeEqual(x,y); }
wss.on('connection', ws => {
  let role=null, count=0, start=Date.now();
  const timer=setTimeout(()=>ws.close(1008,'Authentication required'),5000);
  ws.on('message', data => {
    try {
      if(Date.now()-start>60000) {start=Date.now();count=0;}
      if(++count>120) throw Error('Rate limit');
      const m=JSON.parse(data.toString());
      if(!role) {
        if(m.type!=='hello'||m.version!==VERSION||!['device','controller'].includes(m.role)||typeof m.token!=='string'||!equal(m.token,token)) throw Error('Authentication failed');
        if(peers.has(m.role)) throw Error('Role already connected');
        role=m.role; peers.set(role,ws); clearTimeout(timer);
        send(ws,{type:'connected',version:VERSION,peerConnected:peers.has(role==='device'?'controller':'device')});
        send(peers.get(role==='device'?'controller':'device'),{type:'peer',role,connected:true}); return;
      }
      if(role==='controller') {
        const command=validateCommand(m);
        if(!peers.has('device')) {send(ws,{type:'error',id:command.id,message:'Device offline'});return;}
        send(peers.get('device'),{type:'command',command});
      } else if(['result','rejected','deviceStatus'].includes(m.type)) {
        send(peers.get('controller'),m);
      } else throw Error('Unsupported message');
    } catch(e) { send(ws,{type:'error',message:e.message}); ws.close(1008,'Protocol error'); }
  });
  ws.on('close',()=>{clearTimeout(timer);if(role&&peers.get(role)===ws){peers.delete(role);send(peers.get(role==='device'?'controller':'device'),{type:'peer',role,connected:false});}});
  ws.on('error',()=>{});
});
server.listen(Number(process.env.PORT||8787),'0.0.0.0',()=>console.log('Model Studio bridge listening on port '+(process.env.PORT||8787)+'; TLS reverse proxy required for public use.'));
