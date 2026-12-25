export const effortLabels = { low:'低', medium:'中', high:'高', xhigh:'超高', max:'最高' };
export const effortLevels = Object.keys(effortLabels);

// Suggestions only. The installed CLI resolves aliases for the user's provider.
export const modelAliases = [
  ['default', '账号默认模型'],
  ['opus', 'Opus · 复杂编程'], ['sonnet', 'Sonnet · 日常开发'],
  ['haiku', 'Haiku · 快速响应'], ['fable', 'Fable · 长时任务'],
  ['opusplan', 'Opus 规划 / Sonnet 执行']
].map(([value, displayName]) => ({value, displayName}));

function validId(value) {
  return typeof value === 'string' && value.length <= 150 &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value) && !value.trim().startsWith('-');
}

export function modelSelection(model, effort = '') {
  if (!validId(model)) throw new Error('模型 ID 无效，请检查长度、控制字符或开头的短横线。');
  if (effort !== '' && !effortLevels.includes(effort)) throw new Error('无效的推理强度');
  return {model:model.trim(), effort};
}

export function sessionSelection(session, settings) {
  // Pre-model sessions inherited the global model. Explicit blanks defer to Claude Code.
  const {model, effort} = Object.hasOwn(session,'model') ? session : settings;
  return {model, effort};
}

export function reportedModel(value) {
  return validId(value) && value.trim() !== '<synthetic>' ? value.trim() : '';
}

// Only forward bounded, displayable model metadata from the initialization response.
export function modelCatalog(rows) {
  const models = new Map();
  if (!Array.isArray(rows)) return [];
  for (const row of rows.slice(0, 100)) {
    const value = reportedModel(row?.value);
    if (!value || models.has(value)) continue;
    const name = row.displayName;
    const displayName = value === 'default' ? '账号默认模型'
      : validId(name) && name.length <= 100 && name.trim() ? name.trim() : value;
    const levels = row.supportsEffort === false ? [] : Array.isArray(row.supportedEffortLevels)
      ? effortLevels.filter(level => row.supportedEffortLevels.includes(level)) : undefined;
    models.set(value, {value, displayName, resolvedModel:reportedModel(row.resolvedModel), levels});
  }
  return [...models.values()];
}
