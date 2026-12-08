/* Публичное превью обслуживает запросы только в браузере. */
(() => {
  const key = 'sk-nexus-preview';
  const pool = 'preview';
  const modelList = [
    { id: 'deepseek-v4.1-flash-1017', factor: 1.3, object: 'model', context_window: 1000000 },
    { id: 'zai-org/GLM-5.3-Flash', factor: 1, object: 'model' },
    { id: 'MiniMaxAI/MiniMax-M2.7', factor: 1.2, object: 'model' },
  ];
  const sample = [
    [0, 0, 9200],
    [0, 1, 14200],
    [1, 2, 44000],
    [2, 0, 18300],
    [3, 1, 6800],
    [4, 2, 29600],
    [6, 0, 25400],
    [7, 1, 12000],
    [8, 0, 16400],
    [9, 2, 23400],
    [10, 1, 5700],
    [11, 2, 16000],
    [13, 0, 10800],
  ];
  const history = sample.map(([daysAgo, model, tokens], index) => ({
    model: modelList[model].id,
    tokens,
    at: new Date(Date.now() - daysAgo * 86400000 - index * 60000).toISOString(),
  }));
  const totalSpent = history.reduce((total, row) => total + row.tokens, 0);
  const paymentOff = { enabled: false };
  const account = {
    key, is_active: true, default_pool: pool, unlimited: false, guide_seen: true,
    routes: modelList.map(model => ({ pattern: model.id, pool })),
    pools: [{ code: pool, balance: 248000000, total_spent: totalSpent }],
    topup: paymentOff,
  };

  function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  function sumBy(rows, label, name) {
    const totals = new Map();
    for (const row of rows) {
      const value = label(row);
      totals.set(value, (totals.get(value) || 0) + row.tokens);
    }
    return Array.from(totals, ([value, tokens]) => ({ [name]: value, tokens }));
  }

  function usage(searchParams) {
    const days = Math.min(365, Math.max(1, Number(searchParams.get('days')) || 30));
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - days + 1);
    const rows = history.filter(row => new Date(row.at) >= since);
    return {
      days, total: rows.reduce((total, row) => total + row.tokens, 0),
      requests: rows.length, by_day: sumBy(rows, row => row.at.slice(0, 10), 'date'),
      by_model: sumBy(rows, row => row.model, 'model'),
    };
  }

  window.fetch = async (input, options) => {
    const request = new Request(input, options);
    if (request.signal.aborted) throw request.signal.reason;
    const url = new URL(request.url);
    const route = request.method + ' ' + url.pathname;
    if (url.origin !== location.origin) return json({ error: 'Доступно только внутри превью.' }, 403);

    if (route === 'GET /buy/config') return json(paymentOff);
    if (route === 'POST /demo/chat') {
      return json({
        model: 'NEXUS Preview',
        reply: 'Это демонстрационный ответ. В этой версии можно посмотреть интерфейс и кабинет.',
      });
    }
    if (request.headers.get('Authorization') !== 'Bearer ' + key) {
      return json({
        error: { code: 'invalid_api_key', message: 'Используйте тестовый ключ sk-nexus-preview.' },
      }, 401);
    }

    switch (route) {
      case 'GET /me':
        return json(account);
      case 'GET /me/history':
        return json({ items: history });
      case 'GET /me/usage':
        return json(usage(url.searchParams));
      case 'GET /v1/models':
        return json({ data: modelList });
      case 'GET /news':
        return json({ items: [{
          id: 1, title: 'Публичное превью NEXUS', kind: 'update',
          body: 'Баланс, история и каталог показывают демонстрационные данные.',
          created_at: new Date().toISOString(),
        }] });
      case 'GET /contests':
        return json({ enabled: false, windows: [] });
      case 'POST /me/guide-seen':
        return json({ ok: true, guide_seen: true });
      default:
        return json({ error: 'Эта операция недоступна в публичном превью.' }, 403);
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('previewKey').textContent = key;
    document.getElementById('previewLogin').addEventListener('click', () => {
      document.getElementById('gatekey').value = key;
      window.auth();
    });
  });
})();
