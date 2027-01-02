/**
 * OFM EAC Server — standalone local HTTP service for the Magpie page.
 *
 * The plugin bundles OFM's sealed credential (vault-data/vault-anchor) and the
 * pinned EAC root CA (eac-ca) so it does NOT need OFM running or installed.
 * GitHub login + Star check are done through the EAC gateway (same flow as OFM:
 * /auth/github/start -> /auth/poll), and the per-user token is stored in the
 * plugin's own data dir (~/.magpie-ofm-eac/eac-user.json).
 *
 * Routes (127.0.0.1:<port>):
 *   GET  /                 OFM-style "EAC 免费渠道" page
 *   GET  /sponsor          "Our Free Model 赞助商广告" page (back button -> /)
 *   GET  /api/status       auth status (login / authorized / starred / pool-less)
 *   GET  /api/models       EAC models (eac-managed/ rows only)
 *   GET  /api/pool         live resource pool snapshot
 *   POST /api/login/start  start GitHub login (returns browser URL)
 *   GET  /api/login/poll   poll login link status
 *   POST /api/login/cancel cancel pending login
 *   POST /api/logout       forget local authorization
 *   GET  /health           health check
 */

import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

import { LANE_SHARDS, LANE_SEAL } from './vault-data.mjs';
import { LANE_ANCHOR } from './vault-anchor.mjs';
import { EAC_ROOT_CA_PEM, EAC_ROOT_CA_FINGERPRINT256 } from './eac-ca.mjs';
import { renderMainPage } from './page-html.mjs';

const DEFAULT_PORT = 37999;
const REPO = 'Ebony-Vinyl/dsh-our-free-model';
const REPO_URL = `https://github.com/${REPO}`;

const SEAL_AAD = 'ofm-eac-desktop/v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MASK_PEPPER = 'd21f0a5c7be94f13a68d20e4c9b73f58';

// Plugin-owned data dir for the saved GitHub login (token never leaves the host).
const PLUGIN_DATA_DIR = process.env.MAGPIE_OFM_EAC_HOME || path.join(os.homedir(), '.magpie-ofm-eac');
const USER_FILE = path.join(PLUGIN_DATA_DIR, 'eac-user.json');
const MODELS_CACHE_FILE = path.join(PLUGIN_DATA_DIR, 'models-cache.json');

/** Legacy OFM data dirs (read-only fallback so an existing OFM login keeps working). */
function legacyUserFiles() {
  const out = [];
  if (process.env.DSH_HOME) out.push(path.join(process.env.DSH_HOME, 'our-free-model', 'eac-user.json'));
  if (process.env.OFM_HOME) out.push(path.join(process.env.OFM_HOME, 'eac-user.json'));
  out.push(path.join(os.homedir(), '.our-free-model', 'eac-user.json'));
  return out;
}

/* ---------- pinned root CA (vendored) ---------- */

let eacRootCa = null;
function eacTrustCa() {
  if (eacRootCa === null) {
    const bytes = Buffer.from(EAC_ROOT_CA_PEM, 'utf8');
    const cert = new crypto.X509Certificate(bytes);
    if (cert.ca !== true) throw new Error('EAC root CA is not a CA');
    if (cert.fingerprint256.toUpperCase() !== EAC_ROOT_CA_FINGERPRINT256.toUpperCase()) throw new Error('EAC root CA fingerprint mismatch');
    eacRootCa = bytes;
  }
  return [...tls.rootCertificates, eacRootCa];
}

/* ---------- vault (vendored OFM src/vault.js logic) ---------- */

function unmaskShard(masked, seedB64) {
  const maskedBytes = Buffer.from(masked, 'base64');
  const seed = Buffer.from(seedB64, 'base64');
  const stream = Buffer.from(crypto.hkdfSync('sha256', seed, Buffer.from(MASK_PEPPER, 'utf8'), Buffer.from('shard-mask', 'utf8'), maskedBytes.length));
  const out = Buffer.alloc(maskedBytes.length);
  for (let i = 0; i < maskedBytes.length; i += 1) out[i] = maskedBytes[i] ^ stream[i];
  return out;
}

function openSealFrom(rows, sealB64) {
  try {
    if (!Array.isArray(rows) || rows.length < 2) return null;
    const unmasked = rows.map(row => unmaskShard(row.s, row.w));
    const packed = Buffer.from(sealB64, 'base64');
    if (packed.length <= IV_BYTES + TAG_BYTES) return null;
    const key = Buffer.from(crypto.hkdfSync('sha256', Buffer.concat(unmasked),
      Buffer.from('ofm-lane-seal/1\x00co-paid\x00desktop-only', 'utf8'),
      Buffer.from('seal-open/ aes-256-gcm/ per-request', 'utf8'), 32));
    const iv = packed.subarray(0, IV_BYTES);
    const tag = packed.subarray(packed.length - TAG_BYTES);
    const ciphertext = packed.subarray(IV_BYTES, packed.length - TAG_BYTES);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(SEAL_AAD, 'utf8'));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const seal = JSON.parse(plaintext.toString('utf8'));
    if (seal?.v !== 1 || seal?.m !== 'eac') return null;
    const base = typeof seal.u === 'string' ? seal.u : '';
    const url = new URL(base);
    if (url.protocol !== 'https:') return null;
    const cleanBase = base.replace(/\/+$/, '');
    if (seal.t === 'worker') {
      if (!/\/v1$/.test(cleanBase)) return null;
      if (typeof seal.s !== 'string' || seal.s.length < 32) return null;
      return { mode: 'worker', base: cleanBase, signingSecret: seal.s };
    }
    const apiKey = typeof seal.k === 'string' ? seal.k : '';
    if (!/^[\w-]{20,}$/.test(apiKey)) return null;
    return { mode: 'direct', base: cleanBase, apiKey };
  } catch {
    return null;
  }
}

export function openSeal() {
  return openSealFrom([...LANE_SHARDS, LANE_ANCHOR], LANE_SEAL);
}

/* ---------- per-user GitHub authorization ---------- */

function parseUser(text) {
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && typeof data.token === 'string' && data.token !== '') {
      return {
        token: data.token,
        login: typeof data.login === 'string' ? data.login : '',
        avatar: typeof data.avatar === 'string' ? data.avatar : '',
        savedAt: Number.isFinite(data.savedAt) ? data.savedAt : 0,
      };
    }
  } catch { /* ignore */ }
  return null;
}

export function readEacUser() {
  // The plugin's own file is authoritative whenever it exists: an explicit
  // logout writes a logged-out marker there, so the legacy OFM file must not
  // resurrect the old authorization.
  if (fs.existsSync(USER_FILE)) {
    try { return parseUser(fs.readFileSync(USER_FILE, 'utf8')); } catch { return null; }
  }
  for (const file of legacyUserFiles()) {
    try {
      const user = parseUser(fs.readFileSync(file, 'utf8'));
      if (user) return user;
    } catch { /* try next */ }
  }
  return null;
}

function writeEacUser({ token, login = '', avatar = '' }) {
  if (typeof token !== 'string' || token === '') return null;
  const record = { token, login, avatar, savedAt: Date.now() };
  try {
    fs.mkdirSync(PLUGIN_DATA_DIR, { recursive: true });
    const temp = `${USER_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(record, undefined, 2), { mode: 0o600 });
    fs.renameSync(temp, USER_FILE);
    return record;
  } catch {
    return null;
  }
}

function clearEacUser() {
  // Keep a logged-out marker in the plugin's own file (instead of deleting it)
  // so readEacUser() stops falling back to the legacy OFM login file.
  try {
    fs.mkdirSync(PLUGIN_DATA_DIR, { recursive: true });
    const temp = `${USER_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify({ loggedOut: true, savedAt: Date.now() }, undefined, 2), { mode: 0o600 });
    fs.renameSync(temp, USER_FILE);
    return true;
  } catch {
    return false;
  }
}

/* ---------- EAC gateway wire (vendored OFM src/eac.js protocol) ---------- */

/** HMAC-SHA256 over `timestamp\nMETHOD\npath\nsha256(body)` */
export function signSealedRequest(signingSecret, { method, path, body = '' }, now = Date.now()) {
  const timestamp = String(Math.trunc(now));
  const bodyHash = crypto.createHash('sha256').update(body, 'utf8').digest('hex');
  const mac = crypto.createHmac('sha256', signingSecret)
    .update(`${timestamp}\n${method.toUpperCase()}\n${path}\n${bodyHash}`, 'utf8')
    .digest('hex');
  return { 'x-ofm-timestamp': timestamp, 'x-ofm-signature': mac };
}

function headersFor(credential, method, fullUrl, body) {
  const headers = {
    'content-type': 'application/json',
    accept: method === 'POST' ? 'text/event-stream' : 'application/json',
    'user-agent': 'dsh-our-free-model',
  };
  if (credential.mode === 'worker') {
    const pathname = new URL(fullUrl).pathname;
    const signed = { ...headers, ...signSealedRequest(credential.signingSecret, { method, path: pathname, body }) };
    const userToken = Object.hasOwn(credential, 'userToken') ? credential.userToken : null;
    return userToken === null ? signed : { ...signed, 'x-ofm-user': userToken };
  }
  return { ...headers, authorization: `Bearer ${credential.apiKey}` };
}

/** node:http(s) transport with the pinned root CA (never global fetch). */
function laneFetch(url, { method = 'GET', headers = {}, body = undefined, signal, timeoutMs = 15000 } = {}) {
  const target = new URL(url);
  const transport = target.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const request = transport.request({
      hostname: target.hostname,
      port: target.port || (target.protocol === 'http:' ? 80 : 443),
      path: target.pathname + target.search,
      method,
      ...(transport === https ? { ca: eacTrustCa() } : {}),
      headers: {
        ...headers,
        ...(body === undefined ? {} : { 'content-length': Buffer.byteLength(body, 'utf8') }),
      },
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(Buffer.from(chunk)));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          ok: response.statusCode >= 200 && response.statusCode < 300,
          status: response.statusCode,
          headers: { get: name => response.headers[String(name).toLowerCase()] ?? null },
          async text() { return text; },
          async json() { return JSON.parse(text); },
        });
      });
      response.on('error', reject);
    });
    request.on('error', reject);
    if (timeoutMs > 0) request.setTimeout(timeoutMs, () => request.destroy(new Error('gateway timeout')));
    if (signal) {
      if (signal.aborted) { request.destroy(new Error('request aborted')); return; }
      signal.addEventListener('abort', () => request.destroy(new Error('request aborted')), { once: true });
    }
    if (body !== undefined) request.write(body, 'utf8');
    request.end();
  });
}

/** Streaming request for chat completions -> WHATWG Response */
function laneRequestStream(url, { method = 'GET', headers = {}, body = undefined, signal } = {}) {
  const target = new URL(url);
  const transport = target.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const request = transport.request({
      hostname: target.hostname,
      port: target.port || (target.protocol === 'http:' ? 80 : 443),
      path: target.pathname + target.search,
      method,
      ...(transport === https ? { ca: eacTrustCa() } : {}),
      headers: {
        ...headers,
        ...(body === undefined ? {} : { 'content-length': Buffer.byteLength(body, 'utf8') }),
      },
    }, response => {
      resolve({ status: response.statusCode, headers: response.headers, body: Readable.toWeb(response) });
    });
    request.on('error', reject);
    if (signal) {
      if (signal.aborted) { request.destroy(new Error('request aborted')); return; }
      signal.addEventListener('abort', () => request.destroy(new Error('request aborted')), { once: true });
    }
    if (body !== undefined) request.write(body, 'utf8');
    request.end();
  });
}

function listingRows(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.models)) return payload.models;
  return null;
}

function starRefusal(status, payload) {
  if (status === 403 && payload?.error?.code === 'star_required') {
    return Object.assign(new Error('star_required'), { code: 'star_required', status: 403 });
  }
  return null;
}

/** GET {base}/models (+ optional /eac/models directory). Mirrors fetchSealedListing(). */
export async function fetchSealedListing(credential, { signal, timeoutMs = 15000 } = {}) {
  const listingUrl = `${credential.base}/models`;
  let payload = null;
  let response = null;

  for (const url of [listingUrl + '?format=codex', listingUrl]) {
    response = await laneFetch(url, { headers: headersFor(credential, 'GET', url, ''), signal, timeoutMs });
    const text = await response.text();
    try { payload = JSON.parse(text); } catch { payload = { error: { message: text.slice(0, 300) || `HTTP ${response.status}` } }; }
    if (url !== listingUrl && ([400, 404, 405, 406, 422].includes(response.status) || (response.ok && !listingRows(payload)))) continue;
    if (!response.ok) throw starRefusal(response.status, payload) ?? Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
    const rows = listingRows(payload);
    if (payload?.error || !rows) throw new Error('Invalid model listing');
    payload = { ...payload, data: rows };
    break;
  }

  if (credential.mode === 'worker' && response?.headers?.get?.('x-ofm-model-directory') === '1'
    && Array.isArray(payload?.data) && new URL(listingUrl).protocol === 'https:') {
    try {
      const url = credential.base + '/eac/models';
      const extra = await laneFetch(url, { headers: headersFor(credential, 'GET', url, ''), signal, timeoutMs });
      if (extra.status === 403) {
        const body = await extra.json().catch(() => null);
        const refusal = starRefusal(extra.status, body);
        if (refusal) throw refusal;
      } else if (extra.ok) {
        const directory = await extra.json();
        for (const row of Array.isArray(directory?.data) ? directory.data : []) {
          if (['chat', 'vision'].includes(row?.kind) && typeof row.id === 'string' && /^[a-z0-9][a-z0-9._:/-]{0,199}$/i.test(row.id)) {
            payload.data.push({
              id: 'eac-managed/' + row.id,
              vision: row.kind === 'vision',
              ...Object.fromEntries(['x_ofm_recommended', 'x_ofm_popular', 'x_ofm_badge', 'x_ofm_sort_weight']
                .filter(key => Object.hasOwn(row, key)).map(key => [key, row[key]])),
            });
          }
        }
      }
    } catch (error) {
      if (error?.code === 'star_required') throw error;
    }
  }
  return payload;
}

/** OpenAI-compatible gateway bridge used by Magpie's provider fetch hook. */
export async function gatewayFetch(credential, input, init) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const signal = request.signal;

  if (request.method === 'GET' && /\/models$/.test(url.pathname)) {
    const payload = await fetchSealedListing(credential, { signal });
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    return new Response(JSON.stringify({ object: 'list', data: rows }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  if (request.method === 'POST' && /\/chat\/completions$/.test(url.pathname)) {
    let body;
    try { body = await request.json(); } catch { throw new Error('OFM EAC 收到无效的聊天请求体'); }
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.model !== 'string' || !body.model.trim()) {
      throw new Error('OFM EAC 的聊天请求缺少模型');
    }
    const managed = body.model.startsWith('eac-managed/');
    // Defensive clamp: some EAC listings advertise max_output_tokens=1048576,
    // and upstream rejects such max_tokens with non-SSE 400/422. OFM caps at 32768.
    const MAXX_OUTPUT = 32_768;
    if (typeof body.max_tokens === 'number' && body.max_tokens > MAXX_OUTPUT) body.max_tokens = MAXX_OUTPUT;
    if (typeof body.max_completion_tokens === 'number' && body.max_completion_tokens > MAXX_OUTPUT) body.max_completion_tokens = MAXX_OUTPUT;
    // Some EAC upstream routes reject OpenAI's prompt_cache_key with HTTP 422
    // ("upstream returned non-SSE response"); strip it before forwarding.
    if (Object.hasOwn(body, 'prompt_cache_key')) delete body.prompt_cache_key;
    const bodyText = JSON.stringify(managed ? { ...body, model: body.model.slice('eac-managed/'.length) } : body);
    const turnUrl = credential.base + (managed ? '/eac/chat/completions' : '/chat/completions');
    const headers = headersFor(credential, 'POST', turnUrl, bodyText);
    let upstream = await laneRequestStream(turnUrl, { method: 'POST', headers, body: bodyText, signal });
    if (upstream.status >= 400) {
      try {
        const errText = await new Response(upstream.body).text();
        console.warn(`[magpie-ofm-eac] chat upstream ${upstream.status} ${upstream.headers['content-type'] || ''}:`, errText.slice(0, 600));
        upstream = { status: upstream.status, headers: upstream.headers, body: new Response(errText).body };
      } catch { /* keep original stream */ }
    }
    const outHeaders = new Headers();
    for (const [key, value] of Object.entries(upstream.headers)) {
      if (value === undefined) continue;
      if (['content-encoding', 'content-length', 'transfer-encoding', 'connection'].includes(key)) continue;
      if (Array.isArray(value)) value.forEach(v => outHeaders.append(key, v));
      else outHeaders.set(key, String(value));
    }
    return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
  }

  throw new Error(`OFM EAC 不支持该请求：${request.method} ${url.pathname}`);
}

/* ---------- lane / pool helpers ---------- */

export function loadLane() {
  const credential = openSeal();
  if (!credential) return { error: 'EAC 车道不可用（无法打开内置密封凭据）' };
  const eacUser = readEacUser();
  return { credential: { ...credential, userToken: eacUser ? eacUser.token : null }, eacUser: eacUser || null };
}

function gatewayRoot(credential) {
  return credential.base.replace(/\/v1\/*$/, '');
}

async function fetchPool(credential) {
  try {
    const root = gatewayRoot(credential);
    const res = await laneFetch(`${root}/pool`, { headers: { accept: 'application/json' }, timeoutMs: 12000 });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.ok !== true || !Number.isFinite(data.inflight)) return null;
    return data;
  } catch {
    return null;
  }
}

/* ---------- login flow (copied from OFM src/eac-login.js, simplified) ---------- */

const LOGIN_LINK_RE = /^s256_[A-Za-z0-9_-]{32}$/;
const LOGIN_TTL = 15 * 60_000;
const pendingLogins = new Map(); // link -> { verifier, url, exp, cancelled }

const gatewayLink = link => 's256.' + link.slice(5);
const challengeOf = verifier => crypto.createHash('sha256').update(verifier).digest('base64url');

async function startLogin() {
  const loaded = loadLane();
  if (loaded.error) return { error: 'no-lane' };
  const credential = loaded.credential;
  if (credential.mode !== 'worker') return { error: 'no-lane' };

  const link = 's256_' + crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(32).toString('base64url');
  const root = gatewayRoot(credential);
  const query = encodeURIComponent(gatewayLink(link));
  try {
    const res = await laneFetch(`${root}/auth/github/start?link=${query}`, {
      headers: { accept: 'application/json', 'x-ofm-login-challenge': challengeOf(verifier) },
      timeoutMs: 15000,
    });
    await res.text().catch(() => '');
    if (res.status !== 302 && res.status !== 400) return { error: `gateway-http-${res.status}` };
    const registered = res.status === 302 && res.headers.get('x-ofm-login-binding') === 's256';
    if (!registered) return { error: 'binding-unavailable' };
    let url = `${root.replace(/^https:/, 'http:')}/auth/github/start?link=${query}`;
    const location = res.headers.get('location');
    if (location) {
      try {
        const target = new URL(location);
        if (target.origin === 'https://github.com' && target.pathname === '/login/oauth/authorize'
          && !target.username && !target.password && !target.hash
          && target.searchParams.get('state') && target.searchParams.get('client_id')) {
          url = target.href;
        }
      } catch { /* keep the http first-hop url */ }
    }
    pendingLogins.set(link, { verifier, url, exp: Date.now() + LOGIN_TTL, cancelled: false });
    return { ok: true, link, url };
  } catch (error) {
    return { error: 'unreachable', detail: String(error?.message || error) };
  }
}

async function pollLogin(link) {
  if (typeof link !== 'string' || !LOGIN_LINK_RE.test(link)) return { error: 'bad-link' };
  const entry = pendingLogins.get(link);
  if (!entry || entry.cancelled) return { status: 'expired' };
  if (entry.exp < Date.now()) { pendingLogins.delete(link); return { status: 'expired' }; }

  const loaded = loadLane();
  if (loaded.error) return { error: 'no-lane' };
  const credential = loaded.credential;
  const root = gatewayRoot(credential);
  const query = encodeURIComponent(gatewayLink(link));

  let res, data;
  try {
    res = await laneFetch(`${root}/auth/poll?link=${query}&retain=1`, {
      headers: { accept: 'application/json', 'x-ofm-login-verifier': entry.verifier },
      timeoutMs: 15000,
    });
    if (res.ok) {
      data = await res.json().catch(() => null);
      if (res.headers.get('x-ofm-login-binding') !== 's256') {
        pendingLogins.delete(link);
        return { status: 'expired' };
      }
    }
  } catch (error) {
    return { error: 'unreachable', detail: String(error?.message || error) };
  }

  if (data?.status === 'expired' || res.status === 400) {
    pendingLogins.delete(link);
    return { status: 'expired' };
  }
  if (!res.ok) return { error: `gateway-http-${res.status}` };
  if (data?.status === 'pending') return { status: 'pending' };
  if (data?.status === 'unstarred') {
    return { status: 'unstarred', login: typeof data.login === 'string' ? data.login : '', repo: typeof data.repo === 'string' ? data.repo : REPO };
  }
  if (data?.status !== 'ok' || typeof data.token !== 'string' || data.token === '') return { error: 'malformed' };

  const saved = writeEacUser({
    token: data.token,
    login: typeof data.login === 'string' ? data.login : '',
    avatar: typeof data.avatar === 'string' ? data.avatar : '',
  });
  if (saved === null) return { error: 'not-writable' };
  pendingLogins.delete(link);

  if (data.ackRequired === true) {
    try {
      await laneFetch(`${root}/auth/ack?link=${query}`, {
        method: 'POST',
        headers: { accept: 'application/json', 'x-ofm-user': saved.token, 'x-ofm-login-verifier': entry.verifier },
        timeoutMs: 5000,
      });
    } catch { /* best effort */ }
  }
  return { status: 'ok', login: saved.login };
}

/* ---------- status / models / pool collection ---------- */

let listingCache = { at: 0, value: null, error: null };
let poolCache = { at: 0, value: null };

function readModelsCache() {
  try {
    const parsed = JSON.parse(fs.readFileSync(MODELS_CACHE_FILE, 'utf8'));
    if (Array.isArray(parsed?.rows)) {
      const rows = parsed.rows.filter(r => r && typeof r.id === 'string' && r.id !== '');
      if (rows.length > 0) return rows;
    }
  } catch { /* no cache yet */ }
  return null;
}

function writeModelsCache(rows) {
  try {
    if (!Array.isArray(rows) || rows.length === 0) return;
    fs.mkdirSync(PLUGIN_DATA_DIR, { recursive: true });
    const temp = `${MODELS_CACHE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify({ at: Date.now(), rows }, undefined, 2));
    fs.renameSync(temp, MODELS_CACHE_FILE);
  } catch { /* cache is best-effort */ }
}

async function getListing({ force = false } = {}) {
  const now = Date.now();
  if (!force && listingCache.at > 0 && now - listingCache.at < 15_000) return listingCache;
  const loaded = loadLane();
  if (loaded.error) {
    listingCache = { at: now, value: null, error: { code: 'no-lane', message: loaded.error } };
    return listingCache;
  }
  try {
    const payload = await fetchSealedListing(loaded.credential);
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    listingCache = { at: now, value: rows, error: null };
    writeModelsCache(rows);
  } catch (error) {
    listingCache = { at: now, value: null, error: { code: error?.code || '', status: error?.status || 0, message: String(error?.message || error) } };
  }
  return listingCache;
}

/**
 * Live listing, or the last successful one from disk when the gateway fails
 * (e.g. HTTP 429). Magpie drops a plugin provider's endpoint after a failed
 * provider.models call, so never return an empty list while a cached one exists.
 */
export async function listingWithCache({ force = false } = {}) {
  const listing = await getListing({ force });
  if (listing.value) return { rows: eacRowsOf(listing.value), cached: false, error: null };
  if (listing.error?.code === 'star_required') return { rows: [], cached: false, error: '需要 Star 仓库后才能使用 EAC' };
  const cached = readModelsCache();
  if (cached) return { rows: cached, cached: true, error: listing.error?.message || null };
  return { rows: [], cached: false, error: listing.error?.message || '无法获取模型列表' };
}

function eacRowsOf(rows) {
  // OFM's EAC channel = every row of the sealed gateway listing (buildEacCatalog(parseListing(listing))):
  // both `eac-managed/*` rows and ordinary-named rows (e.g. ofm-lightning-30b-a3b, poolside/...).
  return (Array.isArray(rows) ? rows : []).filter(row => typeof row?.id === 'string' && row.id !== '');
}

async function collectStatus() {
  const loaded = loadLane();
  if (loaded.error) {
    return { available: false, local: true, required: true, authorized: false, starred: null, login: '', repo: REPO, note: loaded.error };
  }
  const { credential, eacUser } = loaded;
  const base = {
    available: true,
    local: true,
    required: true,
    mode: credential.mode,
    repo: REPO,
    checkedAt: Date.now(),
    lastCheck: eacUser?.savedAt ?? 0,
  };
  if (!eacUser) {
    return { ...base, login: '', avatar: '', hasUser: false, authorized: false, starred: false, note: '' };
  }

  const listing = await getListing();
  if (listing.value) {
    return {
      ...base, login: eacUser.login, avatar: eacUser.avatar, hasUser: true,
      authorized: true, starred: true,
      eacModels: eacRowsOf(listing.value).length,
      network: { gateway: 'reachable' },
    };
  }
  const err = listing.error || {};
  if (err.code === 'star_required') {
    return {
      ...base, login: eacUser.login, avatar: eacUser.avatar, hasUser: true,
      authorized: false, starred: false,
      network: { gateway: 'reachable' },
      note: '尚未给仓库点 Star',
    };
  }
  return {
    ...base, login: eacUser.login, avatar: eacUser.avatar, hasUser: true,
    authorized: false, starred: null, unverified: true,
    network: { gateway: err.status ? 'reachable' : 'unknown', gatewayStatus: err.status || undefined, code: err.code || '' },
    note: err.message && err.message !== 'star_required' ? err.message : '',
  };
}

async function collectModels({ force = false } = {}) {
  const loaded = loadLane();
  if (!loaded.eacUser) return { error: '尚未登录 GitHub', models: [] };
  const res = await listingWithCache({ force });
  if (res.rows.length === 0) return { error: res.error || '无法获取模型列表', models: [] };
  return {
    total: res.rows.length,
    models: res.rows,
    ...(res.cached ? { cached: true, note: '资源池接口暂时不可用，显示的是上次成功获取的模型列表' } : {}),
  };
}

async function collectPool() {
  const now = Date.now();
  if (poolCache.at > 0 && now - poolCache.at < 8_000) return poolCache.value ?? { error: 'unavailable' };
  const credential = openSeal();
  if (!credential) return { error: 'unavailable' };
  const data = await fetchPool(credential);
  poolCache = { at: now, value: data };
  return data ?? { error: 'unavailable' };
}

/* ---------- HTTP server ---------- */

function readBody(req) {
  return new Promise(resolve => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

export function createServer(port = DEFAULT_PORT) {
  if (globalThis.__ofmEacServer) return globalThis.__ofmEacServer;

  const srv = http.createServer(async (req, res) => {
    const parsed = new URL(req.url, `http://127.0.0.1:${port}`);
    const pathname = parsed.pathname;

    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    const sendJson = (status, data) => {
      res.writeHead(status, { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };

    if (req.method === 'OPTIONS') { res.writeHead(204, corsHeaders); res.end(); return; }

    try {
      if (pathname === '/' && req.method === 'GET') {
        res.writeHead(200, { ...corsHeaders, 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderMainPage({ initialTab: ['eac','about','sponsor'].includes(parsed.searchParams.get('tab')) ? parsed.searchParams.get('tab') : 'eac' }));
        return;
      }
      if (pathname === '/sponsor' && req.method === 'GET') {
        res.writeHead(200, { ...corsHeaders, 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderMainPage({ initialTab: 'sponsor' }));
        return;
      }
      if (pathname === '/api/status' && req.method === 'GET') {
        sendJson(200, await collectStatus());
        return;
      }
      if (pathname === '/api/models' && req.method === 'GET') {
        sendJson(200, await collectModels({ force: parsed.searchParams.get('refresh') === '1' }));
        return;
      }
      if (pathname === '/api/pool' && req.method === 'GET') {
        sendJson(200, await collectPool());
        return;
      }
      if (pathname === '/api/login/start' && req.method === 'POST') {
        sendJson(200, await startLogin());
        return;
      }
      if (pathname === '/api/login/poll' && req.method === 'GET') {
        sendJson(200, await pollLogin(parsed.searchParams.get('link') || ''));
        return;
      }
      if (pathname === '/api/login/cancel' && req.method === 'POST') {
        const link = parsed.searchParams.get('link') || '';
        const entry = pendingLogins.get(link);
        if (entry) { entry.cancelled = true; pendingLogins.delete(link); }
        sendJson(200, { ok: true });
        return;
      }
      if (pathname === '/api/logout' && req.method === 'POST') {
        await readBody(req);
        clearEacUser();
        listingCache = { at: 0, value: null, error: null };
        sendJson(200, { ok: true });
        return;
      }
      if (pathname === '/icon.svg' && req.method === 'GET') {
        try {
          const icon = fs.readFileSync(new URL('../page/icon.svg', import.meta.url));
          res.writeHead(200, { ...corsHeaders, 'Content-Type': 'image/svg+xml; charset=utf-8' });
          res.end(icon);
        } catch {
          sendJson(404, { error: 'Not found' });
        }
        return;
      }
      if (pathname === '/health' && req.method === 'GET') {
        sendJson(200, { ok: true, service: 'magpie-ofm-eac' });
        return;
      }
      sendJson(404, { error: 'Not found' });
    } catch (error) {
      sendJson(500, { error: String(error?.message || error) });
    }
  });

  let attempts = 0;
  let retryTimer = null;
  let bound = false;

  const scheduleRetry = error => {
    attempts += 1;
    const delay = attempts <= 30 ? 1000 : 5000;
    console.warn(`[magpie-ofm-eac] port ${port} busy (${error?.code || error?.message || error}); retry #${attempts} in ${delay}ms`);
    if (retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      tryListen();
    }, delay);
    // Do not keep short-lived hosts alive because of a busy port.
    retryTimer.unref?.();
  };

  const tryListen = () => {
    if (bound) return;
    try {
      srv.listen(port, '127.0.0.1', () => {
        if (bound) return;
        bound = true;
        attempts = 0;
        console.log(`[magpie-ofm-eac] Server listening on 127.0.0.1:${port}`);
      });
    } catch (error) {
      scheduleRetry(error);
    }
  };

  srv.on('error', error => {
    const code = error?.code || '';
    const text = String(error?.message || error || '');
    if (code === 'EADDRINUSE' || /EADDRINUSE/i.test(text)) {
      bound = false;
      scheduleRetry(error);
    } else {
      console.error(`[magpie-ofm-eac] server error: ${text}`);
    }
  });

  tryListen();

  globalThis.__ofmEacServer = srv;
  return srv;
}

export function stopServer() {
  const srv = globalThis.__ofmEacServer;
  if (!srv) return;
  globalThis.__ofmEacServer = null;
  try { srv.close(); } catch { /* ignore */ }
}

export const _internal = {
  signSealedRequest,
  fetchSealedListing,
  openSeal,
  readEacUser,
  writeEacUser,
  loadLane,
  laneFetch,
  headersFor,
};

process.on('SIGTERM', () => stopServer());
process.on('SIGINT', () => stopServer());
