// Map EAC /v1/models rows to Magpie model declarations.
//
// OFM's EAC channel is every row returned by the sealed EAC gateway listing
// (buildEacCatalog(parseListing(listing))): `eac-managed/*` rows plus ordinary
// named rows (ofm-lightning-30b-a3b, poolside/laguna-xs-2.1, ...).
// The ordinary free / Kilo / channel rows are NOT part of this gateway listing.

const positive = (value, fallback) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Math.trunc(Number(value)) : fallback);

const EFFORT_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;

export function isEacModelId(id) {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  return /^eac-managed\//i.test(trimmed)
    || /^eac[_-]models?\//i.test(trimmed)
    || /^eac\//i.test(trimmed);
}

export function isEacRow(row) {
  if (!row || typeof row !== 'object') return false;
  if (isEacModelId(row.id)) return true;
  const owner = typeof row.owned_by === 'string' ? row.owned_by.trim() : '';
  return /^eac(?:[_-]models?)?$/i.test(owner);
}

function parseMaybeJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch { /* not JSON */ }
  }
  return [];
}

function displayNameOf(id) {
  const bare = id.replace(/^eac-managed\//i, '').replace(/^eac[_-]models?\//i, '').replace(/^eac\//i, '');
  const leaf = bare.includes('/') ? bare.slice(bare.lastIndexOf('/') + 1) : bare;
  return leaf.replace(/(^|[-_])([a-z])/g, (_, sep, ch) => `${sep ? ' ' : ''}${ch.toUpperCase()}`);
}

export function buildEacModel(row) {
  if (!row || typeof row.id !== 'string' || !row.id.trim()) return undefined;
  const id = row.id.trim();

  const name = (typeof row.display_name === 'string' && row.display_name.trim())
    || (typeof row.name === 'string' && row.name.trim())
    || displayNameOf(id);

  const rawEfforts = Array.isArray(row.x_ofm_efforts)
    ? row.x_ofm_efforts
    : Array.isArray(row.reasoning_efforts)
      ? row.reasoning_efforts
      : Array.isArray(row.reasoning?.efforts)
        ? row.reasoning.efforts
        : parseMaybeJsonArray(row.supported_reasoning_levels);
  const efforts = [...new Set(rawEfforts
    .map((value) => (typeof value === 'string' ? value : value?.effort ?? value?.id ?? value?.level))
    .filter((value) => typeof value === 'string' && EFFORT_RE.test(value)))];
  const variants = Object.fromEntries(efforts.map((effort) => [effort, { reasoningEffort: effort }]));

  const inputModalities = parseMaybeJsonArray(row.input_modalities).concat(
    Array.isArray(row.modalities?.input) ? row.modalities.input : []
  );
  const capabilities = Array.isArray(row.x_ofm_capabilities) ? row.x_ofm_capabilities : [];
  const vision = capabilities.includes('vision')
    || row.vision === true
    || inputModalities.includes('image');
  const reasoning = row.reasoning === true || efforts.length > 0;

  return {
    id,
    name,
    limit: {
      context: positive(row.context_window ?? row.context_length ?? row.contextWindow, 131_072),
      // The gateway listing reports e.g. 1048576 for some models and the
      // upstream rejects such a max_tokens; OFM caps output at 32768 by default.
      output: Math.min(positive(row.max_output_tokens ?? row.max_output ?? row.max_tokens, 32_768), 32_768),
    },
    reasoning,
    tool_call: true,
    modalities: { input: vision ? ['text', 'image'] : ['text'], output: ['text'] },
    capabilities: {
      reasoning,
      toolcall: true,
      attachment: vision,
      input: { text: true, image: vision },
      output: { text: true },
    },
    ...(efforts.length ? { variants } : {}),
  };
}

export function eacModelsFromRows(rows, previous = {}) {
  const models = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const model = buildEacModel(row);
    if (!model) continue;
    models[model.id] = { ...(previous?.[model.id] ?? {}), ...model };
  }
  return models;
}
