import {Engine} from './claude-engine.mjs';
import {resolveCli,verifyCli} from '../platform/cli-runtime.mjs';
import {fakeQuery} from '../mock.mjs';

// Only the first real turn loads the SDK. Node caches the module across sessions.
async function queryInstalledClaude(request) {
  const {query} = await import('./claude-sdk.mjs');
  request.options.abortController.signal.throwIfAborted();
  return query(request);
}

// Provider boundary: the desktop layer does not depend on the Claude SDK protocol.
export function createClaudeProvider({smoke=false}={}) {
  const fixture = !import.meta.release && smoke ? fakeQuery : null;
  const resolve = fixture ? () => 'test-fixture' : resolveCli;
  return {
    id:'claude', label:'Claude',
    async check(configured, verify = true) {
      const file = resolve(configured);
      if (!verify) return {path:file};
      return {path:file, version:fixture ? '测试模式 · 不连接模型' : await verifyCli(file)};
    },
    createEngine(store,emit) {return new Engine(store,fixture || queryInstalledClaude,emit,resolve);}
  };
}
