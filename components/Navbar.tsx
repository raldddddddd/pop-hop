'use client'

import Link from 'next/link'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { Bell, MessageCircle, Menu, X } from 'lucide-react'
import ThemeToggle from './ThemeToggle'

function AlienBug({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="22" y1="18" x2="16" y2="8" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="15" cy="7" r="3" fill="var(--ph-orange)" stroke="currentColor" strokeWidth="2"/>
      <line x1="42" y1="18" x2="48" y2="8" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="49" cy="7" r="3" fill="var(--ph-orange)" stroke="currentColor" strokeWidth="2"/>
      <ellipse cx="32" cy="38" rx="20" ry="18" fill="var(--ph-orange)" stroke="currentColor" strokeWidth="3"/>
      <ellipse cx="23" cy="33" rx="6" ry="8" fill="var(--on-magenta)" stroke="currentColor" strokeWidth="2.5"/>
      <ellipse cx="41" cy="33" rx="6" ry="8" fill="var(--on-magenta)" stroke="currentColor" strokeWidth="2.5"/>
      <circle cx="23" cy="34" r="3" fill="currentColor"/>
      <circle cx="41" cy="34" r="3" fill="currentColor"/>
      <circle cx="25" cy="31" r="1.5" fill="var(--on-magenta)"/>
      <circle cx="43" cy="31" r="1.5" fill="var(--on-magenta)"/>
      <line x1="14" y1="44" x2="6" y2="52" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      <line x1="14" y1="50" x2="6" y2="58" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      <line x1="50" y1="44" x2="58" y2="52" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      <line x1="50" y1="50" x2="58" y2="58" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  )
}

export default function Navbar() {
  const pathname = usePathname()
  const [auth, setAuth] = useState<{ role: string | null; name: string | null }>({ role: null, name: null })
  const [unread, setUnread] = useState(0)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false)
  const [menuOpen, setMenuOpen] = useState(false)

  const syncAuth = async () => {
    try {
      const res = await fetch('/api/auth/me')
      if (res.ok) {
        const data = await res.json()
        setAuth({ role: data.user.role, name: data.user.name })

        const unreadRes = await fetch('/api/messages/unread')
        if (unreadRes.ok) {
          const { unreadCount } = await unreadRes.json()
          setUnread(unreadCount)
        }
        const notificationsRes = await fetch('/api/notifications')
        if (notificationsRes.ok) setUnreadNotifications((await notificationsRes.json()).unreadCount)
      } else {
        setAuth({ role: null, name: null })
        setUnread(0)
        setUnreadNotifications(0)
      }
    } catch {
      // Ignore
    }
  }

  useEffect(() => {
    const firstSync = setTimeout(syncAuth, 0)

    window.addEventListener('ph-auth-change', syncAuth)
    const interval = setInterval(syncAuth, 30000)

    return () => {
      window.removeEventListener('ph-auth-change', syncAuth)
      clearTimeout(firstSync)
      clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    const timeout = setTimeout(() => setMenuOpen(false), 0)
    return () => clearTimeout(timeout)
  }, [pathname])

  if (!mounted) return null
  if (pathname === '/login' || pathname === '/register') return null

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setAuth({ role: null, name: null })
    setUnread(0)
    setUnreadNotifications(0)
    window.dispatchEvent(new Event('ph-auth-change'))
    window.location.href = '/'
  }

  const { role } = auth
  const organizerDashboardActive = pathname.startsWith('/dashboard/organizer') &&
    !pathname.startsWith('/dashboard/organizer/create-event') &&
    !pathname.startsWith('/dashboard/organizer/profile')

  const desktopLinks = (
    <>
      {role === 'ORGANIZER' && (
        <Link href="/dashboard/organizer" aria-current={organizerDashboardActive ? 'page' : undefined} style={navLink(organizerDashboardActive)}>My events</Link>
      )}
      {role === 'VENDOR' && (
        <Link href="/dashboard/vendor" style={navLink(pathname === '/dashboard/vendor')}>Dashboard</Link>
      )}
      <Link href="/events" style={navLink(pathname.startsWith('/events'))}>{role === 'ORGANIZER' ? 'Browse events' : 'Events'}</Link>
      {role === 'ORGANIZER' && (
        <Link href="/dashboard/organizer/create-event" aria-current={pathname.startsWith('/dashboard/organizer/create-event') ? 'page' : undefined} style={navLink(pathname.startsWith('/dashboard/organizer/create-event'))}>Create event</Link>
      )}
      {role && (
        <Link href="/dashboard/notifications" style={{ ...navLink(pathname === '/dashboard/notifications'), display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Bell size={14} /> Updates{unreadNotifications > 0 && ` (${unreadNotifications})`}</Link>
      )}
      {role && (
        <Link href="/dashboard/chat" style={{ ...navLink(pathname.startsWith('/dashboard/chat')), display: 'inline-flex', alignItems: 'center', gap: '4px', position: 'relative' }}>
          <MessageCircle size={14} strokeWidth={2.5} />
          Chat
          {unread > 0 && (
            <span style={{
              position: 'absolute', top: '-6px', right: '-6px',
              background: 'var(--ph-magenta)', color: 'var(--on-magenta)',
              borderRadius: '12px', padding: '1px 5px',
              fontSize: '0.65rem', fontWeight: 800,
              border: '1.5px solid var(--ph-ink)'
            }}>
              {unread}
            </span>
          )}
        </Link>
      )}
      {role === 'ORGANIZER' && (
        <Link href="/dashboard/organizer/profile" aria-current={pathname.startsWith('/dashboard/organizer/profile') ? 'page' : undefined} style={navLink(pathname.startsWith('/dashboard/organizer/profile'))}>Organizer profile</Link>
      )}
      {role === 'VENDOR' && (
        <Link href="/dashboard/vendor/profile" style={navLink(pathname === '/dashboard/vendor/profile')}>Profile</Link>
      )}
    </>
  )

  const mobileLinks = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}>
      {role === 'ORGANIZER' && (
        <Link href="/dashboard/organizer" aria-current={organizerDashboardActive ? 'page' : undefined} style={mobileNavLink(organizerDashboardActive)}>My events</Link>
      )}
      {role === 'VENDOR' && (
        <Link href="/dashboard/vendor" style={mobileNavLink(pathname === '/dashboard/vendor')}>Dashboard</Link>
      )}
      <Link href="/events" style={mobileNavLink(pathname.startsWith('/events'))}>{role === 'ORGANIZER' ? 'Browse events' : 'Browse Events'}</Link>
      {role === 'ORGANIZER' && (
        <Link href="/dashboard/organizer/create-event" aria-current={pathname.startsWith('/dashboard/organizer/create-event') ? 'page' : undefined} style={mobileNavLink(pathname.startsWith('/dashboard/organizer/create-event'))}>Create event</Link>
      )}
      {role && (
        <Link href="/dashboard/notifications" style={{ ...mobileNavLink(pathname === '/dashboard/notifications'), display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Bell size={16} /> Updates{unreadNotifications > 0 && ` (${unreadNotifications})`}</Link>
      )}
      {role && (
        <Link href="/dashboard/chat" style={{ ...mobileNavLink(pathname.startsWith('/dashboard/chat')), display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <MessageCircle size={16} strokeWidth={2.5} />
          Chat {unread > 0 && <span style={{ background: 'var(--ph-magenta)', color: 'var(--on-magenta)', padding: '2px 8px', borderRadius: '999px', fontSize: '0.7rem' }}>{unread} unread</span>}
        </Link>
      )}
      {role === 'ORGANIZER' && (
        <Link href="/dashboard/organizer/profile" aria-current={pathname.startsWith('/dashboard/organizer/profile') ? 'page' : undefined} style={mobileNavLink(pathname.startsWith('/dashboard/organizer/profile'))}>Organizer profile</Link>
      )}
      {role === 'VENDOR' && (
        <Link href="/dashboard/vendor/profile" style={mobileNavLink(pathname === '/dashboard/vendor/profile')}>Vendor Profile</Link>
      )}
      
      <div style={{ height: '1px', background: 'rgba(0,0,0,0.1)', margin: '8px 0' }} />
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Theme</span>
        <ThemeToggle />
      </div>

      {role ? (
        <button onClick={handleLogout} style={{ ...mobileNavLink(false), color: 'var(--ph-magenta-nav)', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}>
          Logout
        </button>
      ) : (
        <Link href="/login" style={mobileNavLink(false)}>Sign In</Link>
      )}
    </div>
  )

  return (
    <>
      <nav style={{
        background: 'var(--ph-yellow)',
        borderBottom: '2.5px solid var(--ph-ink)',
        padding: '0 16px',
        height: '56px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      }}>
        {/* LOGO */}
        <Link href={role === 'ORGANIZER' ? '/dashboard/organizer' : role === 'VENDOR' ? '/dashboard/vendor' : '/'} style={{ textDecoration: 'none' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'var(--ph-green)',
            border: '2px solid var(--ph-ink)',
            borderRadius: '999px',
            padding: '3px 12px 3px 6px',
            fontFamily: 'var(--font-brand)',
            fontWeight: 800,
            fontSize: '0.95rem',
            color: 'var(--ph-ink)',
          }}>
            <AlienBug size={20} />
            POP HOP!
          </span>
        </Link>

        {/* DESKTOP NAV (hidden on small screens) */}
        <div className="ph-desktop-nav" style={{ display: 'none', alignItems: 'center', gap: '4px' }}>
          {desktopLinks}
          
          <div style={{ marginLeft: '8px' }}>
            <ThemeToggle />
          </div>

          {role ? (
            <button onClick={handleLogout} style={{
              background: 'var(--ph-magenta)',
              color: 'var(--on-magenta)',
              border: '2px solid var(--ph-ink)',
              borderRadius: '999px',
              padding: '5px 14px',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: 'pointer',
              marginLeft: '4px',
            }}>
              Logout
            </button>
          ) : (
            <Link href="/login" style={{
              background: 'var(--ph-green)',
              color: 'var(--ph-ink)',
              border: '2px solid var(--ph-ink)',
              borderRadius: '999px',
              padding: '5px 14px',
              fontWeight: 700,
              fontSize: '0.8rem',
              textDecoration: 'none',
              marginLeft: '4px',
            }}>
              Sign In
            </Link>
          )}
        </div>

        {/* MOBILE HAMBURGER BUTTON */}
        <div className="ph-mobile-nav" style={{ display: 'block' }}>
          <button 
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--ph-ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              width: '44px',
              height: '44px',
              padding: 0
            }}
          >
            {menuOpen ? <X size={24} strokeWidth={2.5} /> : <Menu size={24} strokeWidth={2.5} />}
          </button>
        </div>
      </nav>

      {/* MOBILE MENU DROPDOWN */}
      {menuOpen && (
        <nav aria-label="Mobile menu" className="ph-mobile-nav-dropdown" style={{
          position: 'fixed',
          top: '56px',
          right: 0,
          width: 'min(100%, 400px)',
          maxHeight: 'calc(100dvh - 56px)',
          overflowY: 'auto',
          background: 'var(--ph-yellow)',
          borderBottom: '2.5px solid var(--ph-ink)',
          zIndex: 49,
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          animation: 'ph-slide-down 0.2s ease',
          color: 'var(--ph-ink)'
        }}>
          {mobileLinks}
        </nav>
      )}

      {/* RESPONSIVE STYLES */}
      <style>{`
        @media (min-width: 1024px) {
          .ph-desktop-nav { display: flex !important; }
          .ph-mobile-nav { display: none !important; }
          .ph-mobile-nav-dropdown { display: none !important; }
        }
        @keyframes ph-slide-down {
          from { transform: translateY(-10px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </>
  )
}

const navLink = (active: boolean): React.CSSProperties => ({
  color: active ? 'var(--ph-magenta-nav)' : 'var(--ph-ink)',
  fontWeight: active ? 800 : 700,
  fontSize: '0.85rem',
  textDecoration: 'none',
  padding: '5px 10px',
  borderRadius: '8px',
  background: active ? 'rgba(0,0,0,0.05)' : 'transparent',
  transition: 'background 0.15s, color 0.15s',
  position: 'relative',
})

const mobileNavLink = (active: boolean): React.CSSProperties => ({
  color: active ? 'var(--ph-magenta-nav)' : 'var(--ph-ink)',
  fontWeight: active ? 800 : 700,
  fontSize: '1rem',
  textDecoration: 'none',
  padding: '10px 12px',
  borderRadius: '8px',
  background: active ? 'rgba(0,0,0,0.05)' : 'transparent',
  display: 'block'
})
