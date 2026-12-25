import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createService } from '../src/backend/service.mjs';
import { modelCatalog, modelSelection } from '../src/core/models.mjs';
import { Store } from '../src/core/store.mjs';
import { Engine } from '../src/providers/claude-engine.mjs';

function fixture() {
  fs.mkdirSync('test-artifacts', {recursive:true});
  return fs.mkdtempSync(path.resolve('test-artifacts/models-fixture-'));
}

test('catalog filters unsafe IDs, unrelated fields, duplicates and unknown levels', () => {
  const models = modelCatalog([
    null, {value:'--flag'}, {value:'bad\nname'}, {value:'a'.repeat(151)},
    {value:'alias', resolvedModel:'fixture-id', displayName:'Fixture', account:'ignored',
      supportedEffortLevels:['high','high','other','low']},
    {value:'alias'}, {value:'fast', supportsEffort:false, supportedEffortLevels:['high']}
  ]);
  assert.deepEqual(models, [
    {value:'alias', resolvedModel:'fixture-id', displayName:'Fixture', levels:['low','high']},
    {value:'fast', resolvedModel:'', displayName:'fast', levels:[]}
  ]);
  assert.deepEqual(modelCatalog({}), []);
  assert.deepEqual(modelSelection('  provider:custom/id[1m]  ', 'xhigh'), {model:'provider:custom/id[1m]', effort:'xhigh'});
});

test('fixture IPC validates selection before saving and keeps session effort separate', async () => {
  const root = fixture();
  const service = createService({root, version:'fixture', smoke:true, emit:()=>{}});
  const settings = {cliPath:'', defaultCwd:root, model:'opus', effort:'max'};
  await service.request('settings', settings);
  const session = await service.request('create', {cwd:root, model:'sonnet', effort:'high'});
  await assert.rejects(service.request('create', {cwd:root, model:' --flag'}), /模型 ID/);
  await assert.rejects(service.request('settings', {...settings, effort:5}), /推理强度/);
  await assert.rejects(service.request('model', {id:session.id, model:'opus', effort:'other'}), /推理强度/);
  assert.equal(session.model, 'sonnet');
  assert.equal(session.effort, 'high');
  const fresh = new Store(root);
  assert.equal(fresh.settings.effort, 'max');
  assert.equal(fresh.get(session.id).effort, 'high');
  await service.request('model', {id:session.id, model:''});
  assert.equal(new Store(root).get(session.id).effort, '');
});

test('fixture CLI discovery cannot block a turn, override an alias or mix in a child model', async () => {
  const root = fixture(), store = new Store(root), session = store.create(root,'opus','xhigh');
  const calls = [];
  function query({options}) {
    calls.push(options);
    const iterator = (async function* () {
      yield {type:'system', subtype:'init', session_id:'fixture-session', model:'fixture-init'};
      yield {type:'stream_event', event:{type:'message_start', message:{id:'m1', model:'fixture-stream'}}};
      yield {type:'assistant', message:{id:'m1', model:'fixture-main', content:[{type:'text',text:'ok'}]}};
      yield {type:'assistant', parent_tool_use_id:'child', message:{model:'fixture-child', content:[]}};
      yield {type:'result', subtype:'success'};
    })();
    iterator.supportedModels = () => calls.length === 1 ? Promise.reject(new Error('fixture')) : new Promise(()=>{});
    return iterator;
  }
  const engine = new Engine(store, query, ()=>{}, ()=> 'fixture');
  engine.start(session.id,'one');
  await engine.runs.get(session.id).done;
  assert.equal(calls[0].effort, 'xhigh');
  assert.equal(calls[0].model, 'opus');
  assert.equal(session.model, 'opus');
  assert.equal(session.messages[0].replyModel, 'fixture-main');
  session.model = ''; session.effort = '';
  engine.start(session.id,'two');
  await engine.runs.get(session.id).done;
  assert.equal(session.status, 'idle');
  assert.equal(calls[1].resume, 'fixture-session');
  assert.ok(!('effort' in calls[1]) && !('model' in calls[1]));
  assert.equal(new Store(root).get(session.id).messages[0].replyModel, 'fixture-main');
});
