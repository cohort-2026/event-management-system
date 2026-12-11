const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Module = require('node:module');
const express = require('express');
const ts = require('typescript');

require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });

const eventId = 'c8314c38-2c5e-43bb-a219-8cffcd8ec9aa';
const otherEventId = 'c8314c38-2c5e-43bb-a219-8cffcd8ec9ab';
const staff = [
  { id: '1', name: 'Jane Smith', entryPassId: 'VND-12345678', checkedInAt: null, eventId, organizerId: 'organizer', status: 'APPROVED', invoiceStatus: 'PAID' },
  { id: '2', name: 'Jane Other', entryPassId: 'VND-OTHER', checkedInAt: null, eventId: otherEventId, organizerId: 'organizer', status: 'APPROVED', invoiceStatus: 'PAID' },
  { id: '3', name: 'Jane Unpaid', entryPassId: 'VND-UNPAID', checkedInAt: null, eventId, organizerId: 'organizer', status: 'APPROVED', invoiceStatus: 'ISSUED' },
  { id: '4', name: 'Jane Rejected', entryPassId: 'VND-REJECT', checkedInAt: null, eventId, organizerId: 'organizer', status: 'REJECTED', invoiceStatus: 'PAID' },
];
const prisma = {
  event: {
    findFirst: async ({ where }) => where.id === eventId && where.organizerId === 'organizer' ? { id: eventId } : null,
  },
  vendorStaffMember: {
    findMany: async ({ where, select, take }) => {
      assert.deepEqual(select, { id: true, name: true, entryPassId: true, checkedInAt: true });
      assert.equal(take, 10);
      const application = where.application.is;
      return staff.filter(member =>
        member.eventId === application.eventId &&
        member.organizerId === application.event.is.organizerId &&
        member.status === application.status &&
        member.invoiceStatus === application.invoice.is.status &&
        where.OR.some(condition => {
          const [field, filter] = Object.entries(condition)[0];
          assert.equal(filter.mode, 'insensitive');
          return member[field].toLowerCase().includes(filter.contains.toLowerCase());
        }),
      ).map(({ id, name, entryPassId, checkedInAt }) => ({ id, name, entryPassId, checkedInAt }));
    },
  },
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  return originalLoad.call(this, request, parent, isMain);
};
const { searchEventStaffPasses } = require('../src/controllers/ticketController');
Module._load = originalLoad;

test('staff search matches name or pass reference and enforces event ownership and eligibility', async t => {
  const app = express();
  app.get('/events/:id/staff-passes', (req, _res, next) => {
    req.user = { id: req.headers['x-organizer'] || 'organizer' };
    next();
  }, searchEventStaffPasses);
  const server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const search = async (term, organizer = 'organizer') => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/events/${eventId}/staff-passes?q=${encodeURIComponent(term)}`, {
      headers: { 'x-organizer': organizer },
    });
    return { status: response.status, body: await response.json() };
  };
  for (const term of ['jAnE', '12345678']) {
    const result = await search(term);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.data.map(member => member.id), ['1']);
  }
  assert.deepEqual((await search('missing')).body.data, []);
  assert.equal((await search('Jane', 'other-organizer')).status, 404);
  assert.equal((await search('')).status, 400);
  assert.equal((await search('a'.repeat(121))).status, 400);
});

test('selecting a staff search result requires explicit check-in confirmation', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../frontend/src/pages/organizer/CheckIn.tsx'), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const state = [
    { title: 'Event', venue: 'Venue' }, [], null, false, '', 0, '', false, false, false, false,
    'jane', null, null, false, [staff[0]], false, '', null,
  ];
  let stateIndex = 0;
  let scans = [];
  const hooks = {
    useState: initial => {
      const index = stateIndex++;
      if (state[index] === undefined) state[index] = initial;
      return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
    },
    useRef: initial => ({ current: initial }),
    useCallback: callback => callback,
    useEffect: () => {},
  };
  const jsx = (type, props) => ({ type, props: props || {} });
  const module = { exports: {} };
  const load = name => {
    if (name === 'react') return hooks;
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' };
    if (name === 'react-router-dom') return { Link: 'a', useParams: () => ({ id: eventId }) };
    if (name === 'lucide-react') return new Proxy({}, { get: () => 'icon' });
    if (name === '@/services/ticketService') return {
      scanTicketQr: (...args) => { scans.push(args); return new Promise(() => {}); },
    };
    return {};
  };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: load });
  const render = () => { stateIndex = 0; return module.exports.default(); };
  const text = node => typeof node === 'string' ? node : !node || typeof node !== 'object' ? '' :
    (Array.isArray(node) ? node : [node.props.children]).map(text).join('');
  const findButton = (node, label) => {
    if (!node || typeof node !== 'object') return undefined;
    if (Array.isArray(node)) return node.map(child => findButton(child, label)).find(Boolean);
    if (node.type === 'button' && text(node).includes(label)) return node;
    return findButton(node.props.children, label);
  };
  const result = findButton(render(), 'Jane Smith');
  assert.ok(result);
  result.props.onClick();
  assert.equal(state[18].id, '1');
  assert.equal(scans.length, 0);
  const confirm = findButton(render(), 'Check in staff pass');
  assert.ok(confirm);
  confirm.props.onClick();
  assert.deepEqual(scans, [['VND-12345678', eventId]]);
});
