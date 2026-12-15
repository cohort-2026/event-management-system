const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('../frontend/node_modules/typescript');
const React = require('../frontend/node_modules/react');
const { renderToStaticMarkup } = require('../frontend/node_modules/react-dom/server');

const source = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'components', 'layout', 'NotificationBell.tsx'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
}).outputText;

function renderBell(unreadCount, notifications = [], initiallyOpen = false) {
  const context = {
    exports: {},
    document: { body: {} },
    require(name) {
      if (name === 'react') return {
        useEffect() {},
        useRef: () => ({ current: null }),
        useState: initial => [initial, () => {}],
      };
      if (name === 'react/jsx-runtime') return require('../frontend/node_modules/react/jsx-runtime');
      if (name === 'react-dom') return { createPortal: children => children };
      if (name === 'react-router-dom') return { useNavigate: () => () => {} };
      if (name === '@/context/useAuth') return { useAuth: () => ({ user: { role: 'ORGANIZER' } }) };
      if (name === '@/hooks/useNotifications') return {
        useNotifications: () => ({ notifications, unreadCount, error: '', busy: false, loading: false }),
      };
      if (name === '@/services/notificationService') return { refreshNotifications() {} };
      throw new Error(`Unexpected dependency: ${name}`);
    },
  };
  vm.runInNewContext(compiled, context);
  return renderToStaticMarkup(React.createElement(context.exports.default, { appearance: 'header', initiallyOpen }));
}

test('organizer bell shows the unread count after a notification arrives', () => {
  const unread = renderBell(1);
  assert.match(unread, /aria-label="Notifications, 1 unread"/);
  assert.match(unread, /aria-hidden="true" class="[^"]*bg-rose-600[^"]*">1<\/span>/);
  assert.match(renderBell(100), />99\+<\/span>/);
  assert.doesNotMatch(renderBell(0), /bg-rose-600/);
});

test('bell preview includes the published event and at most five recent notifications', () => {
  const notifications = Array.from({ length: 6 }, (_, index) => ({
    id: `${index}`,
    title: index === 0 ? 'Event published' : `Notification ${index}`,
    message: index === 0 ? 'Market day has been published and is now available.' : 'Update',
    link: '/organizer/events/event-1',
    readAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
  }));
  const html = renderBell(6, notifications, true);
  assert.match(html, /Event published/);
  assert.match(html, /Market day has been published/);
  assert.equal((html.match(/notification-item-title/g) || []).length, 5);
  assert.doesNotMatch(html, /Notification 5/);
  assert.match(html, /View all notifications/);
});
