import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCommand as v} from './protocol.mjs';
test('allowed commands',()=>{for(const c of [{type:'status'},{type:'reset'},{type:'camera',preset:'iso'},{type:'wireframe',enabled:true},{type:'skeleton',enabled:false},{type:'animation',index:-1},{type:'loadModel',url:'https://example.com/model.glb'}])assert.ok(v({id:'test',...c}));});
test('reject unsafe commands',()=>{for(const c of [{type:'exec',code:'x'},{type:'loadModel',url:'file:///a'},{type:'loadModel',url:'https://user:pass@example.com/a'},{type:'camera',preset:'x'},{type:'animation',index:1.5},{type:'wireframe',enabled:'yes'}])assert.throws(()=>v({id:'test',...c}));});
