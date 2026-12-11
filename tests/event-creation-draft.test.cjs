const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('../frontend/node_modules/typescript');
const React = require('../frontend/node_modules/react');
const { renderToStaticMarkup } = require('../frontend/node_modules/react-dom/server');

const source = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'pages', 'organizer', 'CreateEvent.tsx'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
}).outputText;

function renderCreation({ cleared = false, save }) {
  let stateIndex = 0;
  let blockerPredicate;
  let proceeded = false;
  const buttons = [];
  const wrapper = ({ children }) => React.createElement(React.Fragment, null, children);
  const context = {
    exports: {},
    require(name) {
      if (name === 'react') return {
        useEffect() {},
        useRef: value => ({ current: value }),
        useState: initial => {
          const index = stateIndex++;
          let value = typeof initial === 'function' ? initial() : initial;
          if (index === 0 && !cleared) value = { ...value, title: 'Unfinished event' };
          if (index === 5 || index === 18) value = false;
          if (index === 6) value = 'APPROVED';
          if (index === 19) value = true;
          if (index === 26 && cleared) {
            const previous = JSON.parse(value);
            previous.form.title = 'Previously saved event';
            value = JSON.stringify(previous);
          }
          return [value, () => {}];
        },
      };
      if (name === 'react/jsx-runtime') return require('../frontend/node_modules/react/jsx-runtime');
      if (name === 'react-router-dom') return {
        Link: wrapper,
        useParams: () => ({}),
        useLocation: () => ({ pathname: '/organizer/events/new', search: '', state: null }),
        useNavigate: () => () => {},
        useBlocker: predicate => {
          blockerPredicate = predicate;
          return { state: 'blocked', proceed: () => { proceeded = true; }, reset() {} };
        },
      };
      if (name === 'axios') return { isAxiosError: () => false };
      if (name === '@/components/legacy/Button') return props => {
        buttons.push(props);
        return React.createElement('button', null, props.children);
      };
      if (name === '@/components/ui/dialog') return {
        Dialog: wrapper, DialogContent: wrapper, DialogDescription: wrapper,
        DialogFooter: wrapper, DialogHeader: wrapper, DialogTitle: wrapper,
      };
      if (name === '@/components/layout/DashboardSidebar') return { DashboardHeader: wrapper };
      if (name.startsWith('@/components/')) return wrapper;
      if (name === '@/services/eventService') return { saveEventCreationProgress: save };
      if (name.startsWith('@/services/')) return {};
      throw new Error(`Unexpected dependency: ${name}`);
    },
  };
  vm.runInNewContext(compiled, context);
  renderToStaticMarkup(React.createElement(context.exports.default));
  return {
    shouldBlock: () => blockerPredicate({
      currentLocation: { pathname: '/organizer/events/new' },
      nextLocation: { pathname: '/organizer/events' },
    }),
    saveAndExit: async () => {
      buttons.find(button => button.children === 'Save draft and exit').onClick();
      await new Promise(resolve => setImmediate(resolve));
    },
    proceeded: () => proceeded,
  };
}

test('leaving saves incomplete details and does not proceed if saving fails', async () => {
  let fail = true;
  let saved;
  const page = renderCreation({ save: async progress => {
    if (fail) throw new Error('Save failed');
    saved = progress;
  } });
  assert.equal(page.shouldBlock(), true);
  await page.saveAndExit();
  assert.equal(page.proceeded(), false);
  fail = false;
  await page.saveAndExit();
  assert.equal(page.proceeded(), true);
  assert.equal(saved.form.title, 'Unfinished event');
  assert.equal(saved.form.description, '');
  assert.equal(saved.step, 0);
});

test('clearing previously saved details still prompts before leaving', () => {
  const page = renderCreation({ cleared: true, save: async () => {} });
  assert.equal(page.shouldBlock(), true);
});

function renderDashboard({ filter = 'ALL', search = '', draft = { form: { title: '', venue: '', category: '', categoryOther: '' }, step: 0 }, events = [] } = {}) {
  const dashboardSource = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'pages', 'organizer', 'OrganizerDashboard.tsx'), 'utf8');
  const dashboardCode = ts.transpileModule(dashboardSource, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  }).outputText;
  let stateIndex = 0;
  const wrapper = ({ children }) => React.createElement(React.Fragment, null, children);
  const context = {
    exports: {},
    require(name) {
      if (name === 'react') return {
        useEffect() {},
        useState: initial => {
          const index = stateIndex++;
          return [index === 0 ? events : index === 1 ? false : index === 17 ? filter : index === 20 ? draft : initial, () => {}];
        },
      };
      if (name === 'react/jsx-runtime') return require('../frontend/node_modules/react/jsx-runtime');
      if (name === 'react-router-dom') return {
        Link: ({ to, children }) => React.createElement('a', { href: to }, children),
        useLocation: () => ({ pathname: '/organizer/events' }),
        useSearchParams: () => [new URLSearchParams(search ? { search } : {}), () => {}],
      };
      if (name === '@/context/useAuth') return { useAuth: () => ({ user: {} }) };
      if (name === 'axios') return { isAxiosError: () => false };
      if (name === '@/components/layout/DashboardSidebar') return { DashboardHeader: wrapper };
      if (name === '@/components/legacy/Button') return ({ children }) => React.createElement('button', null, children);
      if (name.startsWith('@/components/')) return wrapper;
      if (name.startsWith('@/services/')) return {};
      throw new Error(`Unexpected dependency: ${name}`);
    },
    URLSearchParams,
  };
  vm.runInNewContext(dashboardCode, context);
  return renderToStaticMarkup(React.createElement(context.exports.default));
}

test('unfinished drafts appear in All and Draft with a resume link and correct counts', () => {
  for (const filter of ['ALL', 'DRAFT']) {
    const html = renderDashboard({ filter });
    assert.match(html, /Unfinished draft/);
    assert.match(html, /Untitled event/);
    assert.match(html, /href="\/organizer\/events\/new"><button>Continue draft<\/button>/);
    assert.match(html, /All<span[^>]*>1<\/span>/);
    assert.match(html, /Draft<span[^>]*>1<\/span>/);
    assert.match(html, /Showing 1 of 1 events/);
    assert.doesNotMatch(html, /No events yet|No events match this search/);
  }
});

test('unfinished drafts respect status and search filters', () => {
  const draft = { form: { title: 'Market day', venue: 'Town hall', category: 'other', categoryOther: 'Art' }, step: 0 };
  assert.doesNotMatch(renderDashboard({ filter: 'PUBLISHED', draft }), /Continue draft/);
  assert.match(renderDashboard({ filter: 'DRAFT', search: 'town hall', draft }), /Continue draft/);
  assert.match(renderDashboard({ filter: 'DRAFT', search: 'art', draft }), /Continue draft/);
  const html = renderDashboard({ filter: 'DRAFT', search: 'missing', draft });
  assert.doesNotMatch(html, /Continue draft/);
  assert.match(html, /No events match this search/);
  assert.match(html, /Draft<span[^>]*>1<\/span>/);
});

test('draft count combines unfinished and created event drafts', () => {
  const events = [{
    id: 'event-1', title: 'Created draft', status: 'DRAFT', venue: 'Venue', category: 'Workshop',
    startTime: '2100-01-03T10:00:00Z', endTime: '2100-01-03T12:00:00Z', createdAt: '2026-01-01T10:00:00Z',
    capacity: 10, availableCapacity: 10, vendorStandsAvailable: 0, availableVendorStands: 0,
  }];
  const html = renderDashboard({ filter: 'DRAFT', events });
  assert.match(html, /Draft<span[^>]*>2<\/span>/);
  assert.match(html, /Showing 2 of 2 events/);
  assert.match(html, /Created draft/);
  assert.match(html, /Continue draft/);
});
