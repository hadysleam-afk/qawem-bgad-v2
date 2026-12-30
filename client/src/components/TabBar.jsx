import { useStore } from '../store.jsx';
import { ar } from '../lib/progress.js';

// The app's own tab bar, so it feels installed rather than opened in a browser.
export default function TabBar({ route, navigate, onAccount }) {
  const { memorised } = useStore();
  const items = [
    {
      id: 'home',
      label: 'الرئيسية',
      on: () => navigate('#/'),
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      id: 'review',
      label: 'المراجعة',
      on: () => navigate('#/review'),
      badge: memorised.weak,
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M5 5.5h11.5A2.5 2.5 0 0119 8v10.5H7.5A2.5 2.5 0 015 16z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M8.5 9.5h7M8.5 13h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      id: 'account',
      label: 'حسابي',
      on: onAccount,
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="9" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <path d="M5.5 20c.6-3.4 3.3-5.2 6.5-5.2s5.9 1.8 6.5 5.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="tabbar" aria-label="التنقل">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`tab ${route === item.id ? 'on' : ''}`}
          onClick={item.on}
          aria-current={route === item.id ? 'page' : undefined}
        >
          <span className="tab-ico">
            {item.icon}
            {item.badge ? <span className="tab-badge">{ar(item.badge)}</span> : null}
          </span>
          <span className="tab-label">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
