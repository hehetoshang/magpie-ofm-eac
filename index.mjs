// OFM EAC for Magpie
//
// Standalone plugin: reads OFM's local data (eac-user.json + vault seal),
// opens the EAC gateway credential itself, signs requests like OFM's src/eac.js,
// and serves the EAC 免费渠道 page (login status + EAC model list + sponsor ad)
// through a local HTTP service (magpie.page.service).
//
// Module contract: export default { id, server } — server is the plugin function
// `async (input, options) => hooks`. No other function exports (helpers live on
// _internal).

import { createServer, gatewayFetch, loadLane, listingWithCache } from './src/server.mjs';
import { buildEacModel, eacModelsFromRows, isEacModelId, isEacRow } from './src/models.mjs';

export const PROVIDER_ID = 'ofm-eac';
export const PROVIDER_NAME = 'OFM EAC';
export const CHAT_API = '@ai-sdk/openai-compatible';

const DEFAULT_PORT = 37999;

function getPort(options) {
  const p = Number(options?.port);
  return Number.isInteger(p) && p > 0 && p < 65536 ? p : DEFAULT_PORT;
}

function errorText(error) {
  return String(error?.message || error || 'unknown error');
}

async function createPlugin({ options = {}, log = () => {} } = {}) {
  const port = getPort(options);
  try {
    createServer(port);
  } catch (error) {
    log(`ofm-eac: 无法启动本地页面服务（${port}）：${errorText(error)}`);
  }

  const pageUrl = `http://127.0.0.1:${port}/`;

  const method = {
    type: 'oauth',
    label: 'GitHub 登录 EAC 免费渠道',
    async authorize() {
      const loaded = loadLane();
      if (loaded.error) return { type: 'failed', error: loaded.error };
      const account = loaded.eacUser.login || 'local';
      let modelNote = '';
      try {
        const listing = await listingWithCache();
        modelNote = listing.rows.length > 0
          ? `，EAC 模型 ${listing.rows.length} 个${listing.cached ? '（缓存列表）' : ''}`
          : `（刷新模型失败：${listing.error || 'unknown'}）`;
      } catch (error) {
        modelNote = `（刷新模型失败：${errorText(error)}）`;
      }
      return {
        url: pageUrl,
        method: 'auto',
        instructions: `已读取 EAC 登录：${account}${modelNote}。如需重新登录 GitHub 或完成 Star 校验，请在打开的页面操作；授权完成后本账号自动就绪。`,
        async callback() {
          // oauth-style result (with refresh) so Magpie keeps accountId as the
          // account name; no real token is handed over — the plugin's loader
          // builds requests from its own sealed credential.
          return {
            type: 'success',
            refresh: '',
            access: '',
            expires: 0,
            accountId: account,
            metadata: { mode: loaded.credential.mode },
          };
        },
      };
    },
  };

  return {
    async config(config) {
      config.provider ??= {};
      config.provider[PROVIDER_ID] ??= {
        name: PROVIDER_NAME,
        npm: CHAT_API,
        api: `http://127.0.0.1:${port}/v1`,
        website: 'https://github.com/Ebony-Vinyl/dsh-our-free-model',
        models: {},
      };
    },

    auth: {
      provider: PROVIDER_ID,
      methods: [method],

      async loader(getAuth) {
        const auth = await getAuth();
        if (!auth) return {};
        return {
          baseURL: `http://127.0.0.1:${port}/v1`,
          apiKey: 'local',
          headers: { 'x-magpie-plugin': 'ofm-eac' },
          async fetch(input, init) {
            const loaded = loadLane();
            if (loaded.error) throw new Error(loaded.error);
            return gatewayFetch(loaded.credential, input, init);
          },
        };
      },

      async usage(getAuth) {
        const auth = await getAuth();
        if (!auth) return { windows: [] };
        try {
          const loaded = loadLane();
          if (loaded.error) return { error: loaded.error, windows: [] };
          const login = loaded.eacUser?.login || '';
          // kind: "balance" = 按量计费 (pay-as-you-go), not a subscription/plan.
          return { kind: 'balance', user: login, windows: [] };
        } catch (error) {
          return { error: `无法读取 OFM 的 EAC 状态：${errorText(error)}`, windows: [] };
        }
      },
    },

    provider: {
      id: PROVIDER_ID,
      async models(provider, { auth } = {}) {
        if (!auth) return provider.models;
        try {
          const loaded = loadLane();
          if (loaded.error) {
            log(`ofm-eac: ${loaded.error}`);
            return provider.models;
          }
          // Live listing, falling back to the last successful one on disk
          // (a failed/empty listing makes Magpie drop the provider endpoint).
          const listing = await listingWithCache();
          if (listing.rows.length === 0) {
            log(`ofm-eac: 刷新 EAC 模型失败：${listing.error || 'empty listing'}`);
            return provider.models;
          }
          if (listing.cached) log(`ofm-eac: EAC 模型列表暂时不可用（${listing.error || 'gateway error'}），使用上次缓存的 ${listing.rows.length} 个模型`);
          return eacModelsFromRows(listing.rows, provider.models);
        } catch (error) {
          log(`ofm-eac: 刷新 EAC 模型失败：${errorText(error)}`);
          return provider.models;
        }
      },
    },
  };
}

export default {
  id: PROVIDER_ID,
  async server(input, options) {
    return createPlugin({ options: options ?? {}, log: (message) => console.warn(message) });
  },
};

export const _internal = {
  createPlugin,
  buildEacModel,
  eacModelsFromRows,
  isEacRow,
  isEacModelId,
  PROVIDER_ID,
  PROVIDER_NAME,
};
