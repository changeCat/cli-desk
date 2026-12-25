import { effortLabels, effortLevels, modelAliases, modelSelection } from './core/models.mjs';

// Keep the last CLI handshake per project in memory. Never reuse another project's choices.
const catalogs = new Map();
const key = (cwd, cliPath) => JSON.stringify([cwd.trim(), cliPath.trim()]);

export function rememberModels({cwd, cliPath, models}) {
  const id = key(cwd, cliPath);
  catalogs.delete(id);
  if (models.length) catalogs.set(id, models);
  if (catalogs.size > 32) catalogs.delete(catalogs.keys().next().value);
}

export function createModelFields(id, context) {
  const root = document.querySelector(`[data-field="${id}"]`);
  root.append(document.querySelector('#model-fields-template').content.cloneNode(true));
  const input = root.querySelector('input'), options = root.querySelector('.model-options');
  const effort = root.querySelector('.model-effort'), help = root.querySelector('.model-help');
  input.id = id;
  options.id = id + '-options';
  effort.id = id + '-effort';
  let rows, source;

  function sync(level) {
    input.setCustomValidity('');
    try { modelSelection(input.value); }
    catch (error) { input.setCustomValidity(error.message); }
    const value = input.value.trim();
    const match = rows.find(row => row.value === value);
    const info = match || (value && rows.find(row => row.resolvedModel === value));
    options.selectedIndex = value && !match ? 1 : 0;
    if (match) options.value = match.value;
    const levels = info?.levels ?? effortLevels;
    effort.replaceChildren(new Option('跟随 CLI', ''), ...levels.map(item => new Option(effortLabels[item], item)));
    effort.disabled = !levels.length;
    effort.value = levels.includes(level) ? level : '';
    const detail = info?.resolvedModel && info.resolvedModel !== value ? ` · ${info.resolvedModel}` : '';
    help.textContent = source + detail + (!levels.length ? ' · 此模型不支持设置推理强度' :
      level && !effort.value ? ' · 原强度不可用，保存后跟随 CLI' : ' · 实际可用性由 CLI 和账号决定');
  }

  function refresh(level = effort.value) {
    const {cwd, cliPath} = context();
    const catalog = catalogs.get(key(cwd, cliPath));
    rows = catalog || modelAliases;
    source = catalog ? '来自此目录最近一次 CLI 连接' : '常用别名，发送后按目录更新';
    const custom = new Option('自定义', '');
    custom.disabled = true;
    options.replaceChildren(new Option('跟随 CLI', ''), custom,
      ...rows.map(row => new Option(row.displayName, row.value)));
    sync(level);
  }

  input.oninput = () => sync('');
  options.onchange = () => { input.value = options.value; sync(''); };
  return {
    set({model, effort}) { input.value = model || ''; refresh(effort || ''); },
    read() { return {model:input.value, effort:effort.value}; },
    refresh: () => refresh()
  };
}
