// Page HTML for the standalone OFM EAC plugin.
// Theme + tab bar mimic @magpie-community/page-fingerprint (the installed 模型指纹 plugin):
//  - parent.postMessage bridge handshake for Magpie theme tokens (--magpie-*)
//  - light/dark CSS variables with :root[data-theme=dark] and data-magpie token mapping
//  - .segs / .opt segmented tab bar (role=tablist) with keyboard navigation

export const REPO = 'Ebony-Vinyl/dsh-our-free-model';
export const REPO_URL = `https://github.com/${REPO}`;

export const SPONSOR = {
  name: '北辰 API',
  url: 'https://beichenapi.com/register?aff=DL49WAC2DQNG',
  invite: 'DL49WAC2DQNG',
  greeting: '非常抱歉，亲爱的朋友：',
  paragraphs: [
    '为了租上服务器(超级贵，我们几个穷学生...)，让我们的插件正常使用，我们不得不找甲方接一点广告和挣一点佣金。非常抱歉，这都是为了提高服务器并发量和号池(100%是为了提升体验和维护运营)(突然爆火了，我们的小服务器直接炸，只好花钱换)，属实是无奈之举。若广告带来了不好的体验，还望体谅。',
    '本插件旨在给大家学习提供免费的算力，可能响应速度确实偏慢，但已经尽我们所能在提升。(肯定不是为了骗你star，最近的爆火，真是意料之外)如果响应太慢，可能是因为同时多人使用，还希望多多包涵。',
    '关于广告：广告是为了用服务器以及运营，并且其来源是大家使用中转站的抽成。(所以如果可以，请务必使用我们的邀请码呀ʕ  •ᴥ•ʔ)',
    '这是我们甲方的中转站，可以去官网首页有群链接找群主要体验，提供了优质的外国大模型算力(肯定是有品质保证的，不然也不敢挂合作)。如果希望使用外国优质大模型(大胆进行鹈鹕)测试，请务必考虑使用我们的链接。(求求大家了，不要跳过这个邀请码，我们的某位成员为此什么都会做的( •̥́ ˍ •̀ू ))',
    '(•‾̑⌣‾̑•)✧˖如果你希望使用相关付费算力，请务必考虑我们提供的渠道(其实这个渠道很不错的，价格和质量还不错)。我们的项目还会继续运营，以后也会免费下去。打这个广告也是迫不得已...(相信我们，真的不想圈米，只想运营好这个项目(所以租了个很贵的服务器)，(ó﹏ò｡) 对于讨厌广告的朋友实在抱歉啊)',
    '总之，还是感谢大家的支持(没办法以中转站的形式中支持也没关系，愿意点Star和使用，就已经让我们非常高兴)和陪伴，有了这种变相的赞助，我们肯定会保障ofm服务的越来越好。再次真心谢谢大家。',
  ],
};

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const PAGE_CSS = `
  :root {
    color-scheme: light dark;
    --ease: cubic-bezier(.2,.8,.2,1);
    --bg: #f4f4f6; --card: #ffffff; --card-2: #f9f9fb; --pill: #f1f1f4; --pill-hover: #e9e9ee;
    --seg-track: #e6e6eb; --seg-thumb: var(--card);
    --seg-edge: 0 1px 2px rgba(0,0,0,.14), 0 0 0 .5px rgba(0,0,0,.08);
    --ctl-fg: #63636b; --line: #e3e3e8; --line-2: #ececf0;
    --fg: #1c1c21; --fg-2: #4b4b53; --muted: #85858d; --faint: #b9b9c2;
    --accent: #4f46e5; --accent-soft: #eeedfd; --accent-fg: #ffffff; --sel: #ecebfb;
    --green: #189a58; --green-soft: #e4f6ec; --red: #d64545; --red-soft: #fdecec; --amber: #b45309; --amber-soft: #fdf3e2;
    --font: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', system-ui, sans-serif;
    --code: ui-monospace, Consolas, Menlo, monospace;
  }
  @media (prefers-color-scheme: dark) { :root:not([data-theme=light]) {
    --bg: #1a1a1e; --card: #232327; --card-2: #1f1f23; --pill: #2d2d33; --pill-hover: #36363d;
    --seg-track: rgba(255,255,255,.035); --seg-thumb: rgba(255,255,255,.15);
    --seg-edge: inset 0 .5px 0 rgba(255,255,255,.08), 0 1px 2px rgba(0,0,0,.3);
    --line: #333339; --line-2: #2c2c32; --fg: #ededf1; --fg-2: #b9b9c1; --muted: #8b8b94; --faint: #56565f;
    --ctl-fg: #a1a1aa; --accent: #a5b4fc; --accent-soft: #2b2c47; --accent-fg: #14142a; --sel: #33345a;
    --green: #6fd99b; --green-soft: #1e3a2b; --red: #f87171; --red-soft: #3a1f22; --amber: #fbbf24; --amber-soft: #3a2f17;
  } }
  :root[data-theme=dark] {
    --bg: #1a1a1e; --card: #232327; --card-2: #1f1f23; --pill: #2d2d33; --pill-hover: #36363d;
    --seg-track: rgba(255,255,255,.035); --seg-thumb: rgba(255,255,255,.15);
    --seg-edge: inset 0 .5px 0 rgba(255,255,255,.08), 0 1px 2px rgba(0,0,0,.3);
    --line: #333339; --line-2: #2c2c32; --fg: #ededf1; --fg-2: #b9b9c1; --muted: #8b8b94; --faint: #56565f;
    --ctl-fg: #a1a1aa; --accent: #a5b4fc; --accent-soft: #2b2c47; --accent-fg: #14142a; --sel: #33345a;
    --green: #6fd99b; --green-soft: #1e3a2b; --red: #f87171; --red-soft: #3a1f22; --amber: #fbbf24; --amber-soft: #3a2f17;
  }
  :root[data-theme=light] {
    --bg: #f4f4f6; --card: #ffffff; --card-2: #f9f9fb; --pill: #f1f1f4; --pill-hover: #e9e9ee;
    --seg-track: #e6e6eb; --seg-thumb: var(--card);
    --seg-edge: 0 1px 2px rgba(0,0,0,.14), 0 0 0 .5px rgba(0,0,0,.08);
    --line: #e3e3e8; --line-2: #ececf0; --fg: #1c1c21; --fg-2: #4b4b53; --muted: #85858d; --faint: #b9b9c2;
    --ctl-fg: #63636b; --accent: #4f46e5; --accent-soft: #eeedfd; --accent-fg: #ffffff; --sel: #ecebfb;
    --green: #189a58; --green-soft: #e4f6ec; --red: #d64545; --red-soft: #fdecec; --amber: #b45309; --amber-soft: #fdf3e2;
  }
  /* Magpie design tokens (delivered by the bridge theme event) win over the defaults */
  :root[data-magpie] {
    --bg: var(--magpie-bg, var(--bg)); --card: var(--magpie-card, var(--card));
    --fg: var(--magpie-fg, var(--fg)); --fg-2: var(--magpie-fg-2, var(--magpie-fg, var(--fg-2)));
    --muted: var(--magpie-muted, var(--muted)); --faint: var(--magpie-faint, var(--magpie-muted, var(--faint)));
    --line: var(--magpie-line, var(--line)); --line-2: var(--magpie-line, var(--line-2));
    --accent: var(--magpie-accent, var(--accent)); --accent-soft: var(--magpie-accent-soft, var(--accent-soft));
    --accent-fg: var(--magpie-accent-fg, var(--accent-fg));
    --green: var(--magpie-green, var(--green)); --red: var(--magpie-red, var(--red)); --amber: var(--magpie-amber, var(--amber));
    --font: var(--magpie-font, var(--font)); --code: var(--magpie-code, var(--code));
    --card-2: var(--magpie-pane, var(--magpie-card, var(--card-2)));
    --pill: color-mix(in srgb, var(--fg) 6%, var(--card));
    --pill-hover: color-mix(in srgb, var(--fg) 10%, var(--card));
    --seg-track: color-mix(in srgb, var(--fg) 6%, var(--card));
    --seg-thumb: var(--card);
    --sel: var(--accent-soft);
  }
  :root[data-magpie-wall] { --card-2: color-mix(in srgb, var(--magpie-card) 28%, transparent); --pill: color-mix(in srgb, var(--fg) 7%, transparent); --pill-hover: color-mix(in srgb, var(--fg) 12%, transparent); --seg-track: color-mix(in srgb, var(--fg) 7%, transparent); --seg-thumb: color-mix(in srgb, var(--fg) 12%, transparent); }
  :root[data-magpie-wall], :root[data-magpie-wall] > body { background: transparent; }

  * { box-sizing: border-box; }
  html { background: var(--bg); color: var(--fg); font: 13px/1.45 var(--font); -webkit-font-smoothing: antialiased; }
  body { margin: 0; padding: 16px 20px 28px; background: var(--bg); color: var(--fg); min-height: 100vh; }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }
  button { font: inherit; color: inherit; }
  code, .mono { font-family: var(--code); font-size: 12px; }

  .app-shell { max-width: 920px; margin: 0 auto; }
  .brand-logo { width: 22px; height: 22px; border-radius: 5px; display: block; }
  .page-tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; flex-wrap: wrap; padding: 2px 0 10px; }
  .segs { position: relative; display: inline-flex; padding: 2px; border-radius: 7px; background: var(--pill); align-self: flex-start; flex: none; }
  .segs .opt { display: inline-flex; align-items: center; gap: 7px; border: 0; background: none; }
  .segs .opt.on { background: var(--seg-thumb); box-shadow: var(--seg-edge); }
  .opt { position: relative; z-index: 1; white-space: nowrap; height: 22px; padding: 0 10px; border-radius: 5px; font-size: 12px; color: var(--muted); cursor: pointer; transition: color .18s var(--ease), transform .14s var(--ease); }
  .opt.on { color: var(--fg); }
  .opt:hover:not(.on) { color: var(--fg-2); }
  .tab-count { color: var(--muted); font-size: 10.5px; font-variant-numeric: tabular-nums; }
  .page-status { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 12px; }
  .service-dot { display: inline-flex; align-items: center; gap: 6px; }
  .service-dot i { width: 7px; height: 7px; border-radius: 50%; background: var(--green); display: inline-block; }
  .service-dot i.bad { background: var(--red); }

  .hero { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; }
  .hero h3 { margin: 0 0 10px; font-size: 14px; font-weight: 600; }
  .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .row.spread { justify-content: space-between; }
  .pill { font-size: 11.5px; padding: 1px 9px; border-radius: 999px; border: 1px solid var(--line); color: var(--muted); background: var(--pill); }
  .pill.ok { color: var(--green); border-color: color-mix(in srgb, var(--green) 40%, transparent); background: var(--green-soft); }
  .pill.warn { color: var(--amber); border-color: color-mix(in srgb, var(--amber) 40%, transparent); background: var(--amber-soft); }
  .pill.err { color: var(--red); border-color: color-mix(in srgb, var(--red) 40%, transparent); background: var(--red-soft); }
  .pill.strong { font-weight: 600; }
  .pills { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
  .note { color: var(--muted); font-size: 12px; margin: 5px 0; }
  .btn { border: 1px solid var(--line); background: var(--card-2); color: var(--fg); padding: 5px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; line-height: 1.5; }
  .btn:hover:not(:disabled) { border-color: var(--muted); }
  .btn:disabled { opacity: .5; cursor: default; }
  .btn.primary { background: var(--accent); border-color: transparent; color: var(--accent-fg); font-weight: 600; }
  .btn.primary:hover:not(:disabled) { filter: brightness(1.05); }
  .btn.ghost { background: transparent; }
  .starbtn { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--line); background: var(--card-2); color: var(--fg); padding: 5px 12px; border-radius: 6px; font-size: 12px; text-decoration: none; }
  .starbtn:hover { text-decoration: none; border-color: var(--muted); }
  .callout { background: var(--card-2); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; margin: 8px 0; }
  .callout .mono { color: var(--accent); word-break: break-all; }
  .tankwrap { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
  .tank { width: 66px; height: 66px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: 14px; border: 4px solid var(--line); background: var(--card-2); color: var(--fg); }
  .tank.ok { border-color: var(--green); }
  .tank.busy { border-color: var(--amber); }
  .tank.over { border-color: var(--red); }
  .directory { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .card { flex: 1 1 240px; min-width: 220px; background: var(--card-2); border: 1px solid var(--line); border-radius: 9px; padding: 12px; }
  .card strong { display: block; font-size: 13.5px; }
  .card .note { font-family: var(--code); font-size: 11.5px; word-break: break-all; margin: 4px 0 0; }
  .tag { display: inline-block; margin-top: 7px; font-size: 11px; color: var(--accent); border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent); background: var(--accent-soft); padding: 0 7px; border-radius: 999px; }
  .letter p { line-height: 1.75; font-size: 12.5px; color: var(--fg-2); margin: 0 0 9px; }
  .contact { background: var(--card-2); border: 1px solid var(--line); border-radius: 8px; padding: 12px; margin: 10px 0; }
  .url { word-break: break-all; font-size: 12px; }
  .copy-btn { margin-top: 6px; background: var(--pill); color: var(--fg); border: 1px solid var(--line); padding: 4px 10px; border-radius: 6px; cursor: pointer; font-size: 12px; }
  .center-foot { color: var(--muted); font-size: 11.5px; text-align: center; margin-top: 18px; line-height: 1.9; }
  .notice { color: var(--muted); font-size: 12px; }
  .about-list { margin: 6px 0 0; padding-left: 18px; color: var(--fg-2); font-size: 12.5px; line-height: 1.8; }
  .standalone-title { font-size: 18px; font-weight: 600; margin: 0 0 8px; }
`;

function bridgeScript() {
  // Theme handshake + service-page calls with the Magpie parent frame.
  // Same protocol as page-fingerprint's magpie-bridge: {magpie:1, id, method, params}.
  return `
(function(){
  var seq = 100;
  var pending = new Map();
  function apply(t){
    if (!t || typeof t.dark !== 'boolean') return;
    var el = document.documentElement;
    el.dataset.theme = t.dark ? 'dark' : 'light';
    el.style.colorScheme = t.dark ? 'dark' : 'light';
    if (t.lang) el.lang = t.lang;
    if (t.wall) el.setAttribute('data-magpie-wall', ''); else el.removeAttribute('data-magpie-wall');
    var tokens = t.tokens || {};
    Object.keys(tokens).forEach(function(k){ if (typeof tokens[k] === 'string') el.style.setProperty('--magpie-' + k, tokens[k]); });
    if (Object.keys(tokens).length > 0) el.dataset.magpie = 'connected';
  }
  try {
    var q = new URLSearchParams(location.search);
    var hint = q.get('theme');
    if (hint === 'dark' || hint === 'light') document.documentElement.dataset.theme = hint;
    var lang = q.get('lang');
    if (lang) document.documentElement.lang = lang;
  } catch(e){}
  function call(method, params) {
    return new Promise(function(resolve, reject){
      if (!window.parent || window.parent === window) { reject(new Error('no bridge')); return; }
      var id = ++seq;
      var timer = setTimeout(function(){ if (pending.has(id)) { pending.delete(id); reject(new Error('bridge timeout')); } }, 5000);
      pending.set(id, { resolve: function(v){ clearTimeout(timer); resolve(v); }, reject: function(e){ clearTimeout(timer); reject(e); } });
      try { window.parent.postMessage({ magpie: 1, id: id, method: method, params: params || {} }, '*'); }
      catch (e) { pending.delete(id); clearTimeout(timer); reject(e); }
    });
  }
  window.ofmBridge = {
    call: call,
    open: function(url){ return call('url.open', { url: url }); },
    copy: function(text){ return call('text.copy', { text: text }); }
  };
  window.addEventListener('message', function(ev){
    if (ev.source !== window.parent) return;
    var d = ev.data;
    if (!d || d.magpie !== 1) return;
    if (d.event === 'theme') { apply(d.data); return; }
    if (d.id === 1 && d.result) { apply(d.result); return; }
    var p = pending.get(d.id);
    if (p) {
      pending.delete(d.id);
      if (d.error) p.reject(new Error((d.error && d.error.message) || String(d.error)));
      else p.resolve(d.result);
    }
  });
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ magpie: 1, id: 1, method: 'hello' }, '*'); } catch(e){}
  }
})();`;
}

export function renderMainPage({ initialTab = 'eac' } = {}) {
  const body = `
<div class="app-shell" id="app-shell">
  <div class="page-tools">
    <div class="row" style="gap:8px;">
      <img class="brand-logo" src="/icon.svg" alt="OFM EAC" width="22" height="22" />
      <nav class="segs" role="tablist" aria-label="EAC 免费渠道视图" id="tabs">
      <button type="button" class="opt on" id="tab-eac" role="tab" data-tab="eac" aria-selected="true" aria-controls="eac-panel" tabindex="0">EAC 免费渠道</button>
      <button type="button" class="opt" id="tab-about" role="tab" data-tab="about" aria-selected="false" aria-controls="eac-panel" tabindex="-1">关于</button>
      <button type="button" class="opt" id="tab-sponsor" role="tab" data-tab="sponsor" aria-selected="false" aria-controls="eac-panel" tabindex="-1">赞助商广告</button>
      </nav>
    </div>
    <div class="page-status">
      <span class="service-dot" role="status"><i id="svcDot" class="bad"></i><span id="svcText">正在连接…</span></span>
    </div>
  </div>
  <main class="main" id="eac-panel" role="tabpanel" aria-labelledby="tab-eac"></main>
  <div class="center-foot">Our Free Model 赞助商广告 · 由 magpie-ofm-eac 插件呈现（独立运行）</div>
</div>`;

  const script = bridgeScript() + `
(function(){
  const REPO = ${JSON.stringify(REPO)};
  const REPO_URL = ${JSON.stringify(REPO_URL)};
  const INITIAL_TAB = ${JSON.stringify(initialTab)};
  const SPONSOR = ${JSON.stringify(SPONSOR)};
  const TABS = ['eac', 'about', 'sponsor'];
  let tab = TABS.includes(INITIAL_TAB) ? INITIAL_TAB : 'eac';
  let state = { status: null, models: null, pool: undefined };
  let pending = null;
  let pollTimer = null;
  let busy = false;
  let notice = '';
  let statusLoaded = false;
  let lastSig = '';

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

  // Open an external http(s) URL in the system browser via Magpie's url.open
  // bridge (the sandboxed iframe has no popups, so window.open is blocked).
  function openExternal(url) {
    try {
      if (window.ofmBridge && window.ofmBridge.open) {
        return window.ofmBridge.open(url).catch(() => { try { window.open(url, '_blank', 'noopener'); } catch (e) {} });
      }
    } catch (e) {}
    try { window.open(url, '_blank', 'noopener'); } catch (e) {}
    return Promise.resolve();
  }

  function execCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  // Copy via Magpie's text.copy bridge (the sandboxed frame cannot reach the
  // clipboard itself); fall back to navigator.clipboard / execCommand.
  function copyText(text) {
    const fallback = () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).then(() => true, () => execCopy(text));
        }
      } catch (e) {}
      return Promise.resolve(execCopy(text));
    };
    try {
      if (window.ofmBridge && window.ofmBridge.copy) {
        return window.ofmBridge.copy(text).then(r => r && r.ok !== false, fallback).catch(fallback);
      }
    } catch (e) {}
    return fallback();
  }
  const fmtCompact = n => { n = Number(n); if (!isFinite(n) || n <= 0) return ''; if (n >= 1e6) return (n/1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M'; if (n >= 1024) return Math.round(n/1024) + 'K'; return String(n); };
  const dispName = leaf => String(leaf||'').replace(/(^|[-_. ])([a-z0-9])/g, (_, sep, ch) => (sep ? (sep === '-' ? '-' : ' ') : '') + ch.toUpperCase()).replace(/^-/, '');
  const ago = ts => { if (!ts) return '—'; const s = Math.max(0, Math.floor((Date.now() - ts) / 1000)); if (s < 60) return s + ' 秒前'; if (s < 3600) return Math.floor(s/60) + ' 分钟前'; if (s < 86400) return Math.floor(s/3600) + ' 小时前'; return Math.floor(s/86400) + ' 天前'; };

  function applyStatusDot() {
    const dot = $('svcDot'), text = $('svcText');
    if (!dot || !text) return;
    const st = state.status;
    if (!st) { text.textContent = '正在连接…'; dot.className = 'bad'; return; }
    if (st.available === false) { text.textContent = 'EAC 车道不可用'; dot.className = 'bad'; return; }
    if (st.authorized === true) { text.textContent = '已授权' + (st.login ? ' · @' + st.login : ''); dot.className = ''; return; }
    if (st.unverified) { text.textContent = '暂时无法核验'; dot.className = 'bad'; return; }
    text.textContent = st.hasUser ? '未授权（需要 Star）' : '未登录'; dot.className = 'bad';
  }

  function sponsorHtml() {
    let html = '<div class="hero"><h3>让免费服务，继续陪伴。</h3>'
      + '<p class="note" style="margin:0 0 14px;">一封来自 OFM 团队的说明，也是一份坦诚的赞助邀请。</p><div class="letter">'
      + '<p><strong>' + esc(SPONSOR.greeting) + '</strong></p>';
    SPONSOR.paragraphs.forEach((p, i) => {
      html += '<p>' + esc(p) + '</p>';
      if (i === 2) {
        html += '<div class="contact"><p>这里是附上了邀请码的链接：</p>'
          + '<a class="url" href="' + esc(SPONSOR.url) + '" target="_blank" rel="noopener noreferrer">' + esc(SPONSOR.url) + '</a>'
          + '<p>邀请码 <strong>' + esc(SPONSOR.invite) + '</strong></p>'
          + '<button type="button" class="copy-btn" data-copy="' + esc(SPONSOR.invite) + '">复制邀请码</button></div>';
      }
    });
    html += '<p>感谢你的理解与陪伴</p><p><strong>OFM 团队</strong></p></div>'
      + '<div class="callout">赞助商：' + esc(SPONSOR.name) + ' · 邀请码：<strong>' + esc(SPONSOR.invite) + '</strong></div>'
      + '<a class="btn primary" style="display:inline-block;text-decoration:none;" href="' + esc(SPONSOR.url) + '" target="_blank" rel="noopener noreferrer">前往北辰 API（含邀请码）</a></div>';
    return html;
  }

  function eacDisplayName(id) {
    const base = String(id || '').trim();
    const bare = base.includes('/') ? base.slice(base.indexOf('/') + 1) : base;
    const pretty = bare.replace(/[-_.]+/g, ' ').trim().split(' ').filter(Boolean)
      .map(w => /^\\d/.test(w) ? w : (w.toUpperCase() === w ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
    return 'EAC ' + pretty;
  }

  function aboutHtml() {
    const models = Array.isArray(state.models && state.models.models) ? state.models.models : [];
    const count = state.models ? models.length : null;
    return '<div class="hero"><h3>关于 OFM EAC 免费渠道（magpie-ofm-eac）</h3>'
      + '<p class="note" style="margin:0 0 10px;">把 Our Free Model（OFM）的 EAC 免费渠道带进 Magpie：独立运行，不依赖 OFM 进程，也不读取 OFM 安装目录（插件内置密封凭据与固定根证书，按 OFM 相同协议直连 EAC 网关并完成 GitHub 登录 / Star 校验）。</p>'
      + '<div class="callout" style="margin:0 0 10px;">'
      + '<div class="note" style="margin:0 0 4px;">插件信息</div>'
      + '<div class="note" style="margin:0;">名称：magpie-ofm-eac · 版本：0.2.0 · 作者：hehetoshang · 许可：MIT</div>'
      + '<div class="note" style="margin:0;">仓库：<a href="https://github.com/hehetoshang/magpie-ofm-eac" target="_blank" rel="noopener noreferrer">https://github.com/hehetoshang/magpie-ofm-eac</a></div>'
      + '<div class="note" style="margin:0;">上游 / EAC 授权仓库：<a href="' + esc(REPO_URL) + '" target="_blank" rel="noopener noreferrer">' + esc(REPO) + '</a></div>'
      + '</div>'
      + '<ul class="about-list">'
      + '<li>EAC 渠道的对话在服务器侧校验授权：用 GitHub 登录，并给 <a href="' + esc(REPO_URL) + '" target="_blank" rel="noopener noreferrer">' + esc(REPO) + '</a> 点一个 Star 即可解锁；取消 Star 后授权会自动失效。</li>'
      + '<li>EAC 渠道模型以 EAC 网关 <code>/v1/models</code> 返回的全部行为准（包含普通命名模型与 <code>eac-managed/</code> 前缀模型，例如 ofm-lightning-30b-a3b、poolside/laguna-xs-2.1、qwen/qwen4-35b-a3b、thinkingmachines/inkling-2-mini 等）' + (count !== null ? '，当前共 <strong>' + count + ' 个</strong>。' : '。') + '其余 free / Kilo / 渠道模型不属于 EAC，本插件不暴露。</li>'
      + '<li>使用 EAC 免费渠道时，整形后的完整请求体会发送到 EAC 网关，包含提示词、上下文、工具结果与附件。网关运营方可以看到请求正文；其留存、训练使用和删除政策仍待运营方说明。</li>'
      + '<li>网关限流（HTTP 429）时页面会显示「暂时无法核验」，稍后点「重新检查」或「刷新模型」即可。</li>'
      + '<li>登录令牌保存在本机插件数据目录 <code>~/.magpie-ofm-eac/eac-user.json</code>，不会发送到浏览器。</li>'
      + '</ul></div>';
  }

  function authBlock() {
    const auth = state.status;
    if (!auth || !statusLoaded) return '<div class="hero"><p class="note">加载中…</p></div>';
    if (auth.available === false) return '<div class="hero"><p class="note">' + esc(auth.note || '当前运行环境未解锁 EAC 车道') + '</p></div>';

    const starred = auth.unverified || typeof auth.starred !== 'boolean' ? 'Star 状态未核验' : (auth.starred ? 'GitHub Star 已确认' : '尚未给仓库点 Star');
    const starTone = (!auth.unverified && auth.starred === true) ? 'ok' : 'warn';
    const pills = '<div class="pills">'
      + '<span class="pill strong ' + (auth.authorized ? 'ok' : 'warn') + '">' + (auth.authorized ? '已授权' : '未授权') + '</span>'
      + '<span class="pill ' + starTone + '">' + esc(starred) + '</span>'
      + (auth.required === true ? '<span class="pill err">已开启强制</span>' : '')
      + (auth.unverified === true ? '<span class="pill warn">暂时无法核验</span>' : '')
      + '</div>';
    const intro = '<p class="note">EAC 渠道的对话在服务器侧校验授权：用 GitHub 登录，并给 ' + esc(REPO) + ' 点一个 Star，即可解锁。登录在浏览器里完成，无需复制粘贴；取消 Star 后授权会自动失效。</p>';

    let actions;
    if (auth.authorized === true) {
      actions = '<div class="row">'
        + '<span class="note">已授权：@' + esc(auth.login || '—') + ' · 上次复查 ' + esc(ago(auth.checkedAt || auth.lastCheck)) + '</span>'
        + '<button type="button" class="btn" id="btnRecheck">重新检查</button>'
        + '<button type="button" class="btn" id="btnLogout">退出登录</button>'
        + '</div>';
    } else if (auth.hasUser) {
      actions = '<div class="row">'
        + '<span class="note">已登录 @' + esc(auth.login || '—') + (auth.starred === false ? '，但还没有 star 仓库' : '') + '</span>'
        + '<button type="button" class="btn" id="btnRecheck">重新检查</button>'
        + '<button type="button" class="btn primary" id="btnLogin">重新登录</button>'
        + '<a class="starbtn" href="' + esc(REPO_URL) + '" target="_blank" rel="noopener noreferrer">★ 去 Star</a>'
        + '<button type="button" class="btn" id="btnLogout">退出登录</button>'
        + '</div>';
    } else {
      actions = '<div class="row">'
        + '<button type="button" class="btn primary" id="btnLogin"' + (busy ? ' disabled' : '') + '>' + (busy ? '正在打开浏览器…' : '使用 GitHub 登录') + '</button>'
        + '<a class="starbtn" href="' + esc(REPO_URL) + '" target="_blank" rel="noopener noreferrer">★ 去 Star</a>'
        + (auth.unverified ? '<button type="button" class="btn" id="btnRecheck">重新检查</button>' : '')
        + '</div>';
    }

    let pendingHtml = '';
    if (pending) {
      pendingHtml = '<div class="callout">'
        + '<div class="note">已打开浏览器授权页；若没有自动打开，请手动访问下面的地址完成授权。完成后本页会自动确认。</div>'
        + '<div class="row" style="margin-top:6px;"><span class="mono" style="flex:1;">' + esc(pending.url) + '</span>'
        + '<button type="button" class="btn ghost" id="btnCopy">复制链接</button>'
        + '<button type="button" class="btn ghost" id="btnCancelLogin">取消此次登录</button></div>'
        + '<div class="row" style="margin-top:6px;"><a class="btn ghost" style="text-decoration:none;" href="' + esc(pending.url) + '" target="_blank" rel="noopener noreferrer">重新打开授权页</a></div>'
        + '</div>';
    }
    const noticeHtml = notice ? '<p class="note" role="status">' + esc(notice) + '</p>' : '';

    return '<div class="hero">' + pills + intro + actions + pendingHtml + noticeHtml + '</div>';
  }

  function poolBlock() {
    const pool = state.pool;
    if (pool === undefined) return '<div class="hero"><h3>EAC 实时资源池</h3><p class="note">正在查询资源池…</p></div>';
    if (pool === null || pool.error) return '<div class="hero"><h3>EAC 实时资源池</h3><p class="note">资源池暂时无法查询，请稍后刷新。</p></div>';
    const active = Number.isFinite(pool.active24h) ? pool.active24h : null;
    const cap = Number.isFinite(pool.pool) && pool.pool > 0 ? pool.pool : null;
    const rawPct = cap && active !== null ? Math.round(100 * active / cap) : null;
    const pct = rawPct === null ? null : Math.max(0, Math.min(100, rawPct));
    const level = pool.level === 'over' || (pool.level === undefined && pool.inflight >= 80) ? 'over'
      : pool.level === 'busy' || (pool.level === undefined && pool.inflight >= 30) ? 'busy' : 'ok';
    const unknown = '未知';
    const line = '当前并发：' + pool.inflight + ' · 24 小时活跃：' + (active ?? unknown) + ' · 容量：' + (pool.pool ?? unknown);
    return '<div class="hero"><h3>EAC 实时资源池</h3><div class="tankwrap">'
      + '<div class="tank ' + level + '">' + (pct === null ? '—' : (rawPct > 100 ? rawPct + '%' : pct + '%')) + '</div>'
      + '<div><p class="note" style="margin:0;">' + esc(line) + '</p>'
      + '<p class="note" style="margin:3px 0 0;">' + (pool.poolSource === 'formula' ? '容量按 Star 数估算（' + esc(pool.stars ?? '—') + '）' : pool.poolSource === 'configured' ? '容量为网关配置值' : 'Star 数据暂不可用') + '</p></div>'
      + '</div></div>';
  }

  function modelsBlock() {
    const data = state.models;
    let inner;
    if (data === null) inner = '<p class="note">加载中…</p>';
    else {
      const models = Array.isArray(data.models) ? data.models : [];
      if (data.error && models.length === 0) inner = '<p class="note">' + esc(data.error) + '</p>';
      else if (models.length === 0) inner = '<p class="note">当前没有可用的 EAC 模型。完成授权或稍后刷新目录。</p>';
      else {
        inner = data.cached ? '<p class="note">' + esc(data.note || '资源池接口暂时不可用，显示的是上次成功获取的模型列表') + '</p>' : '';
        inner += '<div class="directory">';
        for (const m of models) {
          const id = m.id || '';
          const leaf = id.replace(/^eac-managed\\//, '');
          const name = eacDisplayName(id) || m.display_name || m.name || dispName(leaf);
          const ctx = m.context_window ?? m.context_length ?? m.contextWindow ?? m.context ?? 0;
          const c = fmtCompact(ctx);
          inner += '<div class="card" data-model-id="' + esc(id) + '"><strong>' + esc(name) + '</strong>'
            + '<div class="note">' + esc(id) + '</div>'
            + (c ? '<span class="tag">上下文 ' + esc(c) + '</span>' : '') + '</div>';
        }
        inner += '</div>';
      }
    }
    return '<div class="hero"><div class="row spread"><h3 style="margin:0;">渠道模型</h3>'
      + '<button type="button" class="btn ghost" id="refreshModels">刷新模型</button></div>' + inner + '</div>';
  }

  function renderMain() {
    const panel = $('eac-panel');
    if (tab === 'about') { panel.innerHTML = aboutHtml(); return; }
    if (tab === 'sponsor') { panel.innerHTML = sponsorHtml(); bindSponsorCopy(); return; }
    panel.innerHTML = authBlock() + poolBlock() + modelsBlock();
    bindAuth();
    const rm = $('refreshModels');
    if (rm) rm.addEventListener('click', () => { state.models = null; renderMain(); api('/api/models?refresh=1').then(m => { state.models = m; renderMain(); }).catch(() => {}); });
  }

  function bindSponsorCopy() {
    document.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await copyText(btn.dataset.copy);
        if (ok) { btn.textContent = '已复制'; setTimeout(() => { btn.textContent = '复制邀请码'; }, 2500); }
        else btn.textContent = '请手动复制';
      });
    });
  }

  function bindAuth() {
    const btnLogin = $('btnLogin');
    if (btnLogin) btnLogin.addEventListener('click', startLogin);
    const btnRecheck = $('btnRecheck');
    if (btnRecheck) btnRecheck.addEventListener('click', () => { statusLoaded = false; refreshAll(true); });
    const btnLogout = $('btnLogout');
    if (btnLogout) btnLogout.addEventListener('click', logout);
    const btnCancel = $('btnCancelLogin');
    if (btnCancel) btnCancel.addEventListener('click', cancelLogin);
    const btnCopy = $('btnCopy');
    if (btnCopy) btnCopy.addEventListener('click', async () => {
      const ok = await copyText(pending.url);
      if (ok) { btnCopy.textContent = '已复制'; setTimeout(() => { btnCopy.textContent = '复制链接'; }, 1600); }
      else btnCopy.textContent = '请手动复制';
    });
  }

  async function api(path, opts) { const res = await fetch(path, opts); return res.json(); }

  async function refreshAll(force) {
    try {
      const q = force ? '?refresh=1' : '';
      const [status, models, pool] = await Promise.all([
        api('/api/status' + q),
        api('/api/models' + q),
        api('/api/pool'),
      ]);
      const sig = JSON.stringify([status, models, pool]);
      if (!force && sig === lastSig) { statusLoaded = true; return; }
      lastSig = sig;
      state.status = status; state.models = models; state.pool = pool;
      statusLoaded = true;
      applyStatusDot(); renderMain();
    } catch (e) {
      notice = '加载失败：' + (e && e.message || e);
      statusLoaded = true; renderMain();
    }
  }

  async function startLogin() {
    if (busy || pending) return;
    busy = true; notice = ''; renderMain();
    try {
      const res = await api('/api/login/start', { method: 'POST' });
      if (!res || res.error) {
        notice = res && res.error === 'no-lane' ? '当前运行环境未解锁 EAC 车道。' : '无法发起登录（' + esc((res && res.error) || 'unknown') + '）。';
        busy = false; renderMain(); return;
      }
      pending = { link: res.link, url: res.url };
      busy = false; renderMain();
      openExternal(res.url);
      beginPoll();
    } catch (e) {
      busy = false; notice = '无法发起登录：' + (e && e.message || e); renderMain();
    }
  }

  function beginPoll() {
    stopPoll();
    pollTimer = setInterval(async () => {
      if (!pending) return;
      try {
        const res = await api('/api/login/poll?link=' + encodeURIComponent(pending.link));
        if (!res) return;
        if (res.status === 'pending') return;
        if (res.status === 'ok') {
          stopPoll(); pending = null; notice = '已登录 @' + (res.login || '') + '。';
          await refreshAll(true);
        } else if (res.status === 'unstarred') {
          stopPoll(); pending = null;
          notice = '已用 @' + (res.login || '') + ' 登录，但还没有 star 仓库；请先 Star，再点“重新检查”。';
          await refreshAll(true);
        } else if (res.status === 'expired') {
          stopPoll(); pending = null; notice = '登录链接已失效，请重新发起 GitHub 登录。'; renderMain();
        } else if (res.error) {
          stopPoll(); pending = null; notice = '登录失败（' + res.error + '）。'; renderMain();
        }
      } catch {}
    }, 2000);
  }

  function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

  async function cancelLogin() {
    if (pending) {
      try { await api('/api/login/cancel?link=' + encodeURIComponent(pending.link), { method: 'POST' }); } catch {}
      pending = null;
    }
    stopPoll(); notice = ''; renderMain();
  }

  async function logout() {
    try {
      await api('/api/logout', { method: 'POST' });
      pending = null; stopPoll(); notice = '';
      await refreshAll(true);
    } catch (e) { notice = '退出登录失败：' + (e && e.message || e); renderMain(); }
  }

  function setTab(next) {
    if (!TABS.includes(next)) next = 'eac';
    tab = next;
    document.querySelectorAll('#tabs .opt').forEach(btn => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
    const panel = $('eac-panel');
    if (panel) panel.setAttribute('aria-labelledby', 'tab-' + tab);
    renderMain();
  }

  document.querySelectorAll('#tabs .opt').forEach(btn => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });
  $('tabs').addEventListener('keydown', ev => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)) return;
    ev.preventDefault();
    const i = TABS.indexOf(tab);
    const next = ev.key === 'Home' ? TABS[0] : ev.key === 'End' ? TABS[TABS.length - 1]
      : TABS[(i + (ev.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    setTab(next);
    const el = document.getElementById('tab-' + next); if (el) el.focus();
  });

  try {
    const q = new URLSearchParams(location.search);
    const qt = q.get('tab');
    if (TABS.includes(qt)) tab = qt;
  } catch {}

  // External http(s) links: open in the system browser via Magpie's url.open
  // bridge instead of letting the sandboxed iframe swallow target=_blank.
  document.addEventListener('click', ev => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!/^https?:\\/\\//i.test(href)) return;
    ev.preventDefault();
    openExternal(href);
  });

  // Real-time data: poll status / pool / models every 5s (server caches keep it
  // gentle); only re-render when the data actually changed. Pause while hidden
  // or while a GitHub login is pending.
  const AUTO_MS = 5000;
  setInterval(() => {
    if (document.hidden || pending || busy) return;
    refreshAll(false);
  }, AUTO_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !pending && !busy) refreshAll(false);
  });

  setTab(tab);
  refreshAll(false);
})();`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>OFM EAC 免费渠道</title>
<style>${PAGE_CSS}</style>
</head>
<body>
${body}
<script>${script}</script>
</body>
</html>`;
}
