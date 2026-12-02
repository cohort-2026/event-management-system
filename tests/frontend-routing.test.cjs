const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('../frontend/node_modules/typescript');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

test('both Vercel frontend configurations proxy API requests and exclude them from the SPA fallback', () => {
  const configs = ['vercel.json', path.join('frontend', 'vercel.json')]
    .map(file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')));
  assert.deepEqual(configs[0], configs[1]);
  const [api, rule] = configs[0].rewrites;
  assert.equal(api.source, '/api/:path*');
  assert.equal(api.destination, 'https://event-management-system-2ebu.vercel.app/api/:path*');
  assert.equal(rule.destination, '/index.html');
  assert.match(rule.source, /^\/:path\(.+\)$/);
  const matches = new RegExp(`^/${rule.source.slice('/:path('.length, -1)}$`);
  for (const url of ['/', '/organizer', '/events/123', '/vendor/applications', '/apiary']) {
    assert.ok(matches.test(url), url);
  }
  for (const url of ['/api', '/api/', '/api/health', '/api/auth/me']) {
    assert.ok(!matches.test(url), url);
  }
});

test('return path keeps query and fragment and rejects external destinations', () => {
  const source = fs.readFileSync(path.join(root, 'frontend', 'src', 'lib', 'returnPath.ts'), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {} };
  vm.runInNewContext(js, context);
  const { getReturnPath } = context.exports;
  assert.equal(getReturnPath({ from: { pathname: '/vendor/applications', search: '?tab=approved', hash: '#invoice' } }), '/vendor/applications?tab=approved#invoice');
  for (const state of [null, {}, { from: { pathname: '//example.com' } }, { from: { pathname: '/\\example.com' } }, { from: { pathname: 'https://example.com' } }]) {
    assert.equal(getReturnPath(state), null);
  }
});
