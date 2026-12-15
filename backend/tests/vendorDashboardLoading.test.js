const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const vendorPages = path.join(__dirname, '../../frontend/src/pages/vendor');

function mount(filename, mocks) {
  const source = fs.readFileSync(path.join(vendorPages, filename), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const state = [];
  const dependencies = [];
  let stateIndex = 0;
  let effectIndex = 0;
  let effects = [];
  const hooks = {
    useState(initial) {
      const index = stateIndex++;
      if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial;
      return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
    },
    useEffect(callback, deps) {
      const index = effectIndex++;
      if (!dependencies[index] || deps.some((value, i) => value !== dependencies[index][i])) {
        dependencies[index] = deps;
        effects.push(callback);
      }
    },
    useMemo: callback => callback(),
  };
  const jsx = (type, props) => ({ type, props: props || {} });
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require(name) {
      if (name === 'react') return hooks;
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'fragment' };
      if (name === 'react-router-dom') return {
        Link: 'a', useParams: () => ({}), useLocation: () => ({ state: null }), useNavigate: () => () => {},
      };
      if (name === '@/context/useAuth') return { useAuth: () => ({ user: { firstname: 'Vendor' } }) };
      return mocks[name] || {};
    },
    Set, Date, Intl,
  });
  return {
    render() {
      stateIndex = 0;
      effectIndex = 0;
      return module.exports.default();
    },
    async flush() {
      const pending = effects;
      effects = [];
      pending.forEach(effect => effect());
      await new Promise(resolve => setImmediate(resolve));
    },
  };
}

function text(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node || typeof node !== 'object') return '';
  return (Array.isArray(node) ? node : [node.props.children]).map(text).join('');
}

function button(node, label) {
  if (!node || typeof node !== 'object') return undefined;
  if (Array.isArray(node)) return node.map(child => button(child, label)).find(Boolean);
  if (node.type === 'button' && text(node).includes(label)) return node;
  return button(node.props.children, label);
}

test('all applications include every API page and propagate a page failure', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../../frontend/src/services/vendorService.ts'), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const requestedPages = [];
  let failSecondPage = false;
  const api = {
    get: async (_url, { params }) => {
      requestedPages.push(params.page);
      if (params.page === 2 && failSecondPage) throw new Error('offline');
      return { data: { data: [{ id: String(params.page) }], pagination: { totalPages: 2 } } };
    },
  };
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require: name => name === '@/services/api' ? api : {},
  });
  const results = await module.exports.getAllMyApplications();
  assert.deepEqual(Array.from(results, item => item.id), ['1', '2']);
  assert.deepEqual(requestedPages, [1, 2]);
  failSecondPage = true;
  await assert.rejects(module.exports.getAllMyApplications(), /offline/);
});

test('staff passes load all applications and retry a failed initial request', async () => {
  let calls = 0;
  const application = {
    id: 'later-page', status: 'APPROVED', allocatedStaffPasses: 1,
    event: { title: 'Later application', date: '2030-01-01' },
    invoice: { status: 'PAID' },
  };
  const page = mount('StaffManagement.tsx', {
    '@/services/vendorService': {
      getAllMyApplications: async () => {
        calls += 1;
        if (calls === 1) throw new Error('offline');
        return [application];
      },
      getMyStaffMembers: async () => ({ data: { data: [] } }),
    },
  });
  page.render();
  await page.flush();
  let tree = page.render();
  assert.match(text(tree), /Unable to load your staff passes/);
  assert.doesNotMatch(text(tree), /No approved stands yet/);
  button(tree, 'Try again').props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  tree = page.render();
  assert.equal(calls, 2);
  assert.match(text(tree), /Later application/);
});

test('notifications retry loading without presenting an empty result as success', async () => {
  let calls = 0;
  const page = mount('VendorNotifications.tsx', {
    '@/services/notificationService': {
      getNotifications: async () => {
        calls += 1;
        if (calls === 1) throw new Error('offline');
        return { data: { data: [{ id: '1', title: 'Application approved', message: 'Your stand is ready', createdAt: '2030-01-01', readAt: null }], unreadCount: 1, pagination: { total: 1, totalPages: 1 } } };
      },
    },
  });
  page.render();
  await page.flush();
  let tree = page.render();
  assert.match(text(tree), /Unable to load your notifications/);
  button(tree, 'Try again').props.onClick();
  page.render();
  await page.flush();
  tree = page.render();
  assert.equal(calls, 2);
  assert.match(text(tree), /Application approved/);
  assert.match(text(tree), /1 unread notification/);
});

test('applications retry a failed load and show an empty result only after success', async () => {
  let calls = 0;
  const page = mount('MyApplications.tsx', {
    '@/services/vendorService': {
      getAllMyApplications: async () => {
        calls += 1;
        if (calls === 1) throw new Error('offline');
        return [];
      },
    },
  });
  page.render();
  await page.flush();
  let tree = page.render();
  assert.match(text(tree), /Unable to load your applications/);
  button(tree, 'Try again').props.onClick();
  page.render();
  await page.flush();
  tree = page.render();
  assert.equal(calls, 2);
  assert.doesNotMatch(text(tree), /Unable to load your applications/);
});

test('business profile and documents can be retried independently', async () => {
  let profileCalls = 0;
  let documentCalls = 0;
  const profile = {
    businessName: 'Test business', businessType: '', businessAddress: '', businessDescription: '',
    businessRegistrationNumber: '', contactPerson: '', contactEmail: '', contactPhone: '',
    productsServices: [], supportingDocumentUrls: [], status: 'DRAFT',
  };
  const page = mount('VendorProfile.tsx', {
    'libphonenumber-js': { getCountries: () => [], getCountryCallingCode: () => '', parsePhoneNumberFromString: () => undefined },
    '@/services/vendorService': {
      getVendorProfile: async () => {
        profileCalls += 1;
        if (profileCalls === 1) throw new Error('offline');
        return { data: { data: profile } };
      },
      getVendorDocuments: async () => {
        documentCalls += 1;
        if (documentCalls === 1) throw new Error('offline');
        return { data: { data: [] } };
      },
    },
  });
  page.render();
  await page.flush();
  let tree = page.render();
  assert.match(text(tree), /Unable to load your business profile/);
  button(tree, 'Try again').props.onClick();
  page.render();
  await page.flush();
  tree = page.render();
  assert.match(text(tree), /Unable to load your uploaded documents/);
  assert.doesNotMatch(text(tree), /No documents uploaded yet/);
  button(tree, 'Try again').props.onClick();
  page.render();
  await page.flush();
  tree = page.render();
  assert.match(text(tree), /No documents uploaded yet/);
  assert.equal(profileCalls, 2);
  assert.equal(documentCalls, 2);
});
