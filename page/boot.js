(() => {
  // 带路页：把 Magpie 页面框架导航到插件的本地服务（同 @magpie-community/page-fingerprint 做法）。
  // 页面的 CSP 是 connect-src 'none'，无法先探测服务；只能直接跳转并重试。
  const DEFAULT_PORT = 37999;
  const messages = {
    en: {
      title: 'OFM EAC Channels',
      connecting: 'Connecting to OFM EAC service…',
      invalidPort: 'Invalid OFM EAC service port.',
      failed: 'Could not connect',
      fallback: 'If the page does not open, copy this address into a browser on this computer:',
      copyAddress: 'Copy address',
      copied: 'Address copied.',
      copyFallback: 'Address selected. Copy it and open it in a browser on this computer.',
    },
    'zh-Hans': {
      title: 'OFM EAC 免费渠道',
      connecting: '正在连接 OFM EAC 服务…',
      invalidPort: 'OFM EAC 服务端口无效。',
      failed: '连接失败',
      fallback: '如果页面未打开，请将此地址复制到本机浏览器：',
      copyAddress: '复制地址',
      copied: '地址已复制。',
      copyFallback: '已选中地址，请复制后在本机浏览器中打开。',
    },
  };
  let text = messages['zh-Hans'];
  const status = document.getElementById('status');
  function followLanguage(theme) {
    const language = String(theme?.lang || 'zh-Hans').toLowerCase().replaceAll('_', '-');
    const parts = language.split('-');
    const key = parts[0] === 'zh'
      ? (parts.includes('hant') || (!parts.includes('hans') && parts.some(p => ['tw', 'hk', 'mo'].includes(p))) ? 'zh-Hant' : 'zh-Hans')
      : parts[0];
    text = messages[key] || messages['zh-Hans'];
    document.documentElement.lang = messages[key] ? key : 'zh-Hans';
    document.title = text.title;
    const titleEl = document.getElementById('title');
    if (titleEl) titleEl.textContent = text.title;
    if (status) status.textContent = text.connecting;
  }

  return (async () => {
    const theme = await window.magpie?.ready;
    followLanguage(theme);
    window.magpie?.onTheme?.(followLanguage);
    const config = (await window.magpie?.options?.get?.()) || {};
    let service = window.magpie?.service;

    let localFallback = '';
    if (!service) {
      const port = Number(config.port ?? DEFAULT_PORT);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(text.invalidPort);
      service = `http://127.0.0.1:${port}/`;
      localFallback = service;
    }

    const url = new URL(service, location.href);
    if (theme) {
      url.searchParams.set('theme', theme.dark ? 'dark' : 'light');
      if (theme.lang) url.searchParams.set('lang', theme.lang);
    }

    if (localFallback) {
      const showFallback = () => {
        if (status) status.textContent = text.fallback;
        const hint = document.getElementById('fallback-hint');
        if (hint) hint.textContent = text.fallback;
        const field = document.getElementById('service-url');
        if (field) { field.value = localFallback; field.onclick = () => field.select(); }
        const copy = document.getElementById('copy-service-url');
        if (copy) {
          copy.textContent = text.copyAddress;
          copy.onclick = async () => {
            try {
              const clipboard = window.navigator?.clipboard;
              if (!clipboard?.writeText) throw new Error('Clipboard unavailable');
              await clipboard.writeText(localFallback);
              if (status) status.textContent = text.copied;
            } catch {
              field?.focus();
              field?.select();
              if (status) status.textContent = text.copyFallback;
            }
          };
        }
        const fb = document.getElementById('fallback');
        if (fb) fb.hidden = false;
      };
      // 插件宿主可能还在懒加载/重启：按退避重试导航（一次成功，本文档及其定时器即消失）。
      const retryDelays = [800, 1600, 3200];
      const connect = attempt => {
        location.replace(url.href);
        if (attempt < retryDelays.length) setTimeout(() => connect(attempt + 1), retryDelays[attempt]);
        else setTimeout(showFallback, 4000);
      };
      connect(0);
    } else {
      location.replace(url.href);
    }
  })().catch(error => {
    if (status) status.textContent = `${text.failed}: ${String(error?.message || error)}`;
  });
})();
