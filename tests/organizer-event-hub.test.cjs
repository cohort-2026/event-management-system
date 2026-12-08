const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('../frontend/node_modules/typescript');
const React = require('../frontend/node_modules/react');
const { renderToStaticMarkup } = require('../frontend/node_modules/react-dom/server');

const source = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'pages', 'organizer', 'OrganizerEventHub.tsx'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
}).outputText;

function renderHub(status) {
  const event = {
    id: 'event-1', title: 'Market day', status, startTime: '2100-01-01T10:00:00Z',
    endTime: '2100-01-01T12:00:00Z', createdAt: '2026-01-01T10:00:00Z',
    venue: 'Venue', eventType: 'IN_PERSON', capacity: 10, availableCapacity: 10,
    vendorStandsAvailable: 0, ticketTypes: [],
  };
  let stateIndex = 0;
  const wrapper = ({ children }) => React.createElement(React.Fragment, null, children);
  const context = {
    exports: {},
    require(name) {
      if (name === 'react') return {
        useEffect() {},
        useCallback: callback => callback,
        useState: initial => {
          const index = stateIndex++;
          return [index === 0 ? event : index >= 3 && index <= 5 ? false : initial, () => {}];
        },
      };
      if (name === 'react/jsx-runtime') return require('../frontend/node_modules/react/jsx-runtime');
      if (name === 'react-router-dom') return {
        Link: ({ to, children }) => React.createElement('a', { href: to }, children),
        useParams: () => ({ id: event.id }),
        useSearchParams: () => [{ get: () => null }],
      };
      if (name === 'axios') return { isAxiosError: () => false };
      if (name === '@/components/layout/DashboardSidebar') return {
        DashboardHeader: ({ title, topBarPageTitle, subtitle, topBarSubtitle, organizerTitleSize }) =>
          React.createElement('header', null,
            React.createElement(topBarPageTitle ? 'h1' : 'span', { 'data-size': organizerTitleSize }, title),
            topBarPageTitle || topBarSubtitle ? null : React.createElement('div', null, title, subtitle),
            topBarSubtitle),
      };
      if (name === '@/components/legacy/Button') return ({ children }) => React.createElement('button', null, children);
      if (name.startsWith('@/components/')) return wrapper;
      if (name === '@/pages/organizer/OrganizerEventFinalReportDashboard') return { OrganizerEventFinalReport: wrapper };
      if (name === '@/pages/organizer/EventRegistrations') return { EventRegistrationsContent: wrapper };
      if (name === '@/pages/organizer/VendorApplications') return { VendorApplicationsContent: wrapper };
      if (name.startsWith('@/services/')) return {};
      throw new Error(`Unexpected dependency: ${name}`);
    },
  };
  vm.runInNewContext(compiled, context);
  return renderToStaticMarkup(React.createElement(context.exports.default));
}

test('navbar has one heading containing only the event name', () => {
  const html = renderHub('PUBLISHED');
  assert.match(html, /<header><h1 data-size="large">Market day<\/h1><\/header>/);
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
});

test('organizer navbar titles and custom headings use a larger responsive font', () => {
  const topBarSource = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'components', 'layout', 'OrganizerTopBar.tsx'), 'utf8');
  const topBarCode = ts.transpileModule(topBarSource, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const context = {
    exports: {},
    require(name) {
      if (name === 'react/jsx-runtime') return require('../frontend/node_modules/react/jsx-runtime');
      if (name === '@/components/layout/DashboardNavbar') return ({ title }) => React.createElement('nav', null, title);
      if (name === '@/components/layout/OrganizerNotificationsLink') return () => null;
      throw new Error(`Unexpected dependency: ${name}`);
    },
  };
  vm.runInNewContext(topBarCode, context);
  const TopBar = context.exports.default;
  const large = renderToStaticMarkup(React.createElement(TopBar, { title: 'Market day', titleAsHeading: true }));
  const normal = renderToStaticMarkup(React.createElement(TopBar, { title: 'Other page' }));
  const heading = renderToStaticMarkup(React.createElement(TopBar, { title: 'Overview', showTitle: false, heading: 'Overview', headingDetail: 'Details' }));
  for (const html of [large, normal, heading]) {
    assert.match(html, /text-2xl/);
    assert.match(html, /sm:text-3xl/);
  }
  assert.match(heading, /text-sm font-normal[^"]*">Details/);
});

test('event banner offers edit for drafts and published events, but not cancelled events', () => {
  const draft = renderHub('DRAFT');
  const published = renderHub('PUBLISHED');
  const cancelled = renderHub('CANCELLED');
  assert.equal((draft.match(/href="\/organizer\/events\/event-1\/edit"/g) || []).length, 2);
  assert.equal((published.match(/href="\/organizer\/events\/event-1\/edit"/g) || []).length, 1);
  assert.match(published, /Edit event/);
  assert.match(published, /Cancel event/);
  assert.doesNotMatch(cancelled, /href="\/organizer\/events\/event-1\/edit"/);
});

test('My events page displays its heading in the navbar', () => {
  const loadComponent = (file, dependencies) => {
    const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', ...file), 'utf8'), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
    }).outputText;
    const context = {
      exports: {},
      require(name) {
        if (name === 'react/jsx-runtime') return require('../frontend/node_modules/react/jsx-runtime');
        if (name in dependencies) return dependencies[name];
        throw new Error(`Unexpected dependency: ${name}`);
      },
    };
    vm.runInNewContext(code, context);
    return context.exports;
  };
  const react = { useState: initial => [initial, () => {}], useEffect() {} };
  const location = () => ({ pathname: '/organizer/events' });
  const auth = { useAuth: () => ({ user: { role: 'ORGANIZER' } }) };
  const link = ({ children }) => React.createElement('a', null, children);
  const topBar = loadComponent(['components', 'layout', 'OrganizerTopBar.tsx'], {
    '@/components/layout/DashboardNavbar': ({ title }) => React.createElement('nav', null, title),
    '@/components/layout/OrganizerNotificationsLink': () => null,
  }).default;
  const header = loadComponent(['components', 'layout', 'DashboardSidebar.tsx'], {
    react,
    'react-router-dom': { Link: link, useLocation: location },
    '@/context/useAuth': auth,
    'lucide-react': {},
    '@/components/layout/dashboardNavigationState': {},
    '@/components/layout/OrganizerTopBar': topBar,
  }).DashboardHeader;
  const wrapper = ({ children }) => React.createElement(React.Fragment, null, children);
  const dashboard = loadComponent(['pages', 'organizer', 'OrganizerDashboard.tsx'], {
    react,
    axios: {},
    'react-router-dom': { Link: link, useLocation: location, useSearchParams: () => [new URLSearchParams(), () => {}] },
    '@/context/useAuth': auth,
    '@/components/layout/PageWrapper': wrapper,
    '@/components/layout/DashboardSidebar': { DashboardHeader: header },
    '@/components/layout/OrganizerSidebar': wrapper,
    '@/components/layout/OrganizerTopBar': topBar,
    '@/components/layout/OrganizerNotificationInbox': wrapper,
    '@/components/app/StatCard': wrapper,
    '@/components/legacy/Button': wrapper,
    '@/components/legacy/Spinner': wrapper,
    '@/components/ui/StatusBadge': wrapper,
    '@/components/app/PublishedEventNotice': wrapper,
    '@/services/eventService': {},
    '@/services/vendorService': {},
    '@/services/organizerService': {},
  }).default;
  const html = renderToStaticMarkup(React.createElement(dashboard));
  assert.match(html, /<nav>.*<h1[^>]*>My events<\/h1>.*<\/nav>/);
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
});
