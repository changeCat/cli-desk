import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { query } from '@anthropic-ai/claude-agent-sdk';
import { Store } from '../src/core/store.mjs';
import { Engine } from '../src/providers/claude-engine.mjs';
import { createClaudeProvider } from '../src/providers/claude.mjs';

test('immediate cancellation during SDK loading does not launch the host CLI fixture',async()=>{
  fs.mkdirSync('test-artifacts',{recursive:true});
  const root=fs.mkdtempSync(path.resolve('test-artifacts/cli-cancel-fixture-'));
  const store=new Store(root), session=store.create(root);
  store.settings.cliPath=path.join(root,'fixture.mjs');
  fs.writeFileSync(store.settings.cliPath,"import fs from 'node:fs'; fs.writeFileSync('started','fixture');");
  const engine=createClaudeProvider().createEngine(store,()=>{});
  engine.start(session.id,'fixture cancellation');
  const run=engine.runs.get(session.id);
  engine.stop(session.id);
  await run.done;
  assert.equal(run.child,null);
  assert.equal(fs.existsSync(path.join(root,'started')),false);
  assert.equal(session.status,'interrupted');
});
test('real official SDK launches JS CLI, exchanges approval, streams and persists session', {timeout:20000},async()=>{
  fs.mkdirSync('test-artifacts',{recursive:true});const root=fs.mkdtempSync(path.resolve('test-artifacts/protocol-'));
  const store=new Store(root), session=store.create(root);
  const catalogs=[];
  const engine=new Engine(store,query,(type,data)=>{if(type==='models')catalogs.push(data);},()=>path.resolve('test/fixture-cli.mjs'));
  try {
    engine.start(session.id,'Hello');
    for(let i=0;i<600 && !engine.pending().length && engine.runs.size;i++) await new Promise(r=>setTimeout(r,20));
    assert.equal(engine.pending().length,1,JSON.stringify(session.messages));
    engine.answer(engine.pending()[0].id,true);
    for(let i=0;i<200 && engine.runs.size;i++) await new Promise(r=>setTimeout(r,20));
    assert.equal(session.status,'idle',JSON.stringify(session.messages));
    assert.equal(session.providerSessionId,'11111111-1111-4111-8111-111111111111');
    assert.equal(session.messages.filter(m=>m.role==='assistant').length,1);
    assert.equal(session.messages.find(m=>m.role==='assistant').text,'真实 SDK 协议测试');
    assert.equal(session.messages[0].replyModel,'fixture');
    assert.deepEqual(catalogs,[{cwd:root, cliPath:'', models:[{value:'fixture',displayName:'Fixture',resolvedModel:'',levels:['high']}]}]);
  } finally { await engine.shutdown(); }
});
