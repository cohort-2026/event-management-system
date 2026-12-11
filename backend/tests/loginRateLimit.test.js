const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');

require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { loginLimiter } = require('../src/middleware/rateLimiter');

test('successful logins do not exhaust the failed-login limit', async t => {
  const app = express();
  app.use(express.json());
  app.post('/login', loginLimiter, (req, res) => {
    res.status(req.body.success ? 200 : 401).json({ success: req.body.success });
  });
  const server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(async () => {
    loginLimiter.resetKey('127.0.0.1');
    await new Promise(resolve => server.close(resolve));
  });
  const login = async success => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ success }),
    });
    return { response, body: await response.json() };
  };

  for (let i = 0; i < 12; i++) {
    assert.equal((await login(true)).response.status, 200);
  }
  for (let i = 0; i < 10; i++) {
    assert.equal((await login(false)).response.status, 401);
  }
  const blocked = await login(true);
  assert.equal(blocked.response.status, 429);
  assert.match(blocked.body.message, /Too many unsuccessful sign-in attempts/);
  assert.ok(blocked.body.retryAfter > 0 && blocked.body.retryAfter <= 900);
  assert.equal(Number(blocked.response.headers.get('retry-after')), blocked.body.retryAfter);
});
