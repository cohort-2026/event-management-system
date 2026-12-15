const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const express = require('express');
const ts = require('typescript');

require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });

const eventId = 'c8314c38-2c5e-43bb-a219-8cffcd8ec9aa';
const staff = {
  id: 'staff-1',
  name: 'Test Staff',
  entryPassId: 'VND-12345678',
  checkedInAt: null,
  application: {
    status: 'APPROVED',
    invoice: { status: 'PAID' },
    event: {
      id: eventId,
      title: 'Test event',
      organizerId: 'organizer-1',
      status: 'PUBLISHED',
      startTime: new Date(Date.now() - 10 * 60 * 1000),
      endTime: new Date(Date.now() + 60 * 60 * 1000),
    },
  },
};
let duplicate = false;
const transaction = {
  $queryRaw: async (strings, ...values) => {
    const sql = strings.join('?');
    if (sql.includes('FROM "tickets"')) return [];
    if (sql.includes('FROM "vendor_staff_members" AS staff')) {
      const [code, organizer, expectedEvent] = values;
      if (code !== staff.entryPassId || organizer !== staff.application.event.organizerId ||
        (expectedEvent && expectedEvent !== staff.application.event.id)) return [];
      const match = { id: staff.id, applicationId: 'application-1', eventId };
      return duplicate ? [match, match] : [match];
    }
    return [];
  },
  vendorStaffMember: {
    findUnique: async () => staff,
    update: async ({ data }) => Object.assign(staff, data),
  },
};
const prisma = { $transaction: async callback => callback(transaction) };
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  return originalLoad.call(this, request, parent, isMain);
};
const { scanTicketQr } = require('../src/controllers/ticketController');
Module._load = originalLoad;

test('staff pass scans return the three results and preserve the first timestamp', async t => {
  const app = express();
  app.use(express.json());
  app.post('/scan', (req, _res, next) => {
    req.user = { id: req.headers['x-organizer'] || 'organizer-1' };
    next();
  }, scanTicketQr);
  const server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const scan = async (code, event = eventId, organizer = 'organizer-1') => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/scan?eventId=${event}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-organizer': organizer },
      body: JSON.stringify({ qrPayload: code }),
    });
    return { status: response.status, body: await response.json() };
  };

  const invalid = await scan('random-code');
  assert.equal(invalid.status, 404);
  assert.equal(invalid.body.status, 'invalid');
  assert.equal(invalid.body.message, 'Invalid code');
  assert.equal(staff.checkedInAt, null);

  assert.equal((await scan(staff.entryPassId, eventId, 'other-organizer')).status, 404);
  assert.equal((await scan(staff.entryPassId, 'c8314c38-2c5e-43bb-a219-8cffcd8ec9ab')).status, 404);
  staff.application.invoice.status = 'ISSUED';
  assert.equal((await scan(staff.entryPassId)).status, 404);
  staff.application.invoice.status = 'PAID';
  duplicate = true;
  assert.equal((await scan(staff.entryPassId)).status, 404);
  duplicate = false;
  staff.application.event.startTime = new Date(Date.now() + 60 * 60 * 1000);
  assert.equal((await scan(staff.entryPassId)).status, 409);
  assert.equal(staff.checkedInAt, null);
  staff.application.event.startTime = new Date(Date.now() - 10 * 60 * 1000);

  const first = await scan(staff.entryPassId);
  assert.equal(first.status, 201);
  assert.equal(first.body.status, 'checked_in');
  assert.equal(first.body.message, 'Checked-in');
  assert.equal(first.body.data.passType, 'staff');
  assert.equal(first.body.ticketType, 'Staff pass');
  assert.ok(staff.checkedInAt instanceof Date);
  assert.equal(first.body.checkedInAt, staff.checkedInAt.toISOString());

  const second = await scan(staff.entryPassId);
  assert.equal(second.status, 409);
  assert.equal(second.body.status, 'already_checked_in');
  assert.equal(second.body.message, 'Already checked-in');
  assert.equal(second.body.checkedInAt, first.body.checkedInAt);
  assert.equal(staff.checkedInAt.toISOString(), first.body.checkedInAt);
});

test('scanner renders full-screen green, red and grey results', () => {
  const page = fs.readFileSync(path.join(__dirname, '../../frontend/src/pages/organizer/CheckIn.tsx'), 'utf8');
  const frontendModules = path.join(__dirname, '../../frontend/node_modules');
  const React = require(path.join(frontendModules, 'react'));
  const { renderToStaticMarkup } = require(path.join(frontendModules, 'react-dom/server'));
  const compiled = ts.transpileModule(page, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;

  for (const [kind, color, title] of [
    ['success', 'bg-emerald-600', 'Checked in'],
    ['already_checked_in', 'bg-rose-600', 'Already checked in'],
    ['invalid', 'bg-neutral-600', 'Invalid code'],
  ]) {
    let stateIndex = 0;
    const hooks = {
      useState: initial => [stateIndex++ === 13 ? { kind, title, message: title } : initial, () => {}],
      useRef: initial => ({ current: initial }),
      useCallback: callback => callback,
      useEffect: () => {},
    };
    const module = { exports: {} };
    const load = name => {
      if (name === 'react') return hooks;
      if (name === 'react/jsx-runtime') return require(path.join(frontendModules, 'react/jsx-runtime'));
      if (name === 'react-router-dom') return { Link: () => null, useParams: () => ({ id: eventId }) };
      if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
      return {};
    };
    vm.runInNewContext(compiled, { module, exports: module.exports, require: load });
    const html = renderToStaticMarkup(React.createElement(module.exports.default));
    assert.match(html, new RegExp(`<section[^>]*class="[^"]*fixed inset-0[^"]*${color}`));
    assert.ok(html.includes(title));
    assert.ok(html.includes('Tap to scan next'));
  }
});
