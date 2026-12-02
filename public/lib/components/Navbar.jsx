'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Header() {
  return (
    <header
      style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e2e8f0',
        height: '36px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      <div
        style={{
          maxWidth: '448px',
          margin: '0 auto',
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Link
          href="/"
          style={{
            fontWeight: 800,
            fontSize: '16px',
            color: '#0f172a',
            textDecoration: 'none',
            letterSpacing: '-0.025em',
          }}
        >
          Prof Monday Night
        </Link>
      </div>
    </header>
  );
}

export function BottomNav() {
  const pathname = usePathname();

  const navItems = [
    {
      href: '/',
      label: 'Campo',
      icon: (isActive) => (
        <svg
          style={{ width: '24px', height: '24px' }}
          fill="none"
          stroke="currentColor"
          strokeWidth={isActive ? '2.5' : '2'}
          viewBox="0 0 24 24"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="12" y1="4" x2="12" y2="20" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
    },
    {
      href: '/statistiche',
      label: 'Classifiche',
      icon: (isActive) => (
        <svg
          style={{ width: '24px', height: '24px' }}
          fill="none"
          stroke="currentColor"
          strokeWidth={isActive ? '2.5' : '2'}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      ),
    },
    {
      href: '/giocatore',
      label: 'Giocatore',
      icon: (isActive) => (
        <svg
          style={{ width: '24px', height: '24px' }}
          fill="none"
          stroke="currentColor"
          strokeWidth={isActive ? '2.5' : '2'}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
      ),
    },
    {
      href: '/admin',
      label: 'Admin',
      icon: (isActive) => (
        <svg
          style={{ width: '24px', height: '24px' }}
          fill="none"
          stroke="currentColor"
          strokeWidth={isActive ? '2.5' : '2'}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
          />
        </svg>
      ),
    },
  ];

  return (
    <nav
      style={{
        backgroundColor: '#ffffff',
        borderTop: '1px solid #e2e8f0',
        width: '100%',
        position: 'sticky',
        bottom: 0,
        zIndex: 50,
        paddingBottom: 'env(safe-area-inset-bottom, 8px)',
        paddingTop: '6px',
      }}
    >
      <div
        style={{
          maxWidth: '340px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          height: '36px',
          padding: '0 12px',
        }}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
                color: isActive ? '#0f172a' : '#94a3b8',
                flex: 1,
              }}
            >
              {item.icon(isActive)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default function Navbar({ children }) {
  return (
    <div 
      style={{ 
        minHeight: '100dvh', 
        display: 'flex', 
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <Header />
      <div style={{ width: '100%', maxWidth: '448px', margin: '0 auto', padding: '4px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {children}
      </div>
      <BottomNav />
    </div>
  );
}