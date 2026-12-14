'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'

type Theme = 'light' | 'dark'

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light')
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false)

  useEffect(() => {
    const timeout = setTimeout(() => {
      const savedTheme = (localStorage.getItem('ph-theme') as Theme) || (document.documentElement.dataset.theme as Theme) || 'light'
      setTheme(savedTheme)
      document.documentElement.setAttribute('data-theme', savedTheme)
      document.cookie = `ph-theme=${savedTheme}; Path=/; Max-Age=31536000; SameSite=Lax`
    }, 0)
    return () => clearTimeout(timeout)
  }, [])

  const toggleTheme = () => {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    localStorage.setItem('ph-theme', next)
    document.cookie = `ph-theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
    document.documentElement.setAttribute('data-theme', next)
  }

  if (!mounted) return null

  return (
    <div
      className="ph-theme-toggle-bar"
      aria-label="Theme toggle"
    >
      {/* Dark / Light toggle */}
      <button
        onClick={toggleTheme}
        className={`ph-theme-toggle-btn${theme === 'dark' ? ' active' : ''}`}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      >
        {theme === 'dark'
          ? <Sun size={15} strokeWidth={2.5} />
          : <Moon size={15} strokeWidth={2.5} />
        }
      </button>
    </div>
  )
}
