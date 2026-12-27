import { useEffect, useState } from 'react'
import { BookOpen, Calculator, ChevronDown, Monitor, Moon, Sun } from 'lucide-react'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from './ui/dropdown-menu'

const themes = [
  { id: 'light', icon: Sun, label: 'Clair' },
  { id: 'dark', icon: Moon, label: 'Sombre' },
  { id: 'system', icon: Monitor, label: 'Système' },
]

function Theme() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'system')
  const selected = themes.find(t => t.id === theme) ?? themes[2]!
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    function apply() {
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && query.matches))
      document.documentElement.dataset.theme = theme
    }
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [theme])
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" className="theme" aria-label={'Thème actuel, ' + selected.label}>
        <selected.icon/><span>{selected.label}</span><ChevronDown/>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-40">
      <DropdownMenuRadioGroup value={theme} onValueChange={id => {
        setTheme(id)
        try { localStorage.setItem('gradeflow.theme', id) } catch { /* Préférence en mémoire. */ }
      }}>
        {themes.map(t => <DropdownMenuRadioItem key={t.id} value={t.id} className="min-h-10 gap-3"><t.icon/>{t.label}</DropdownMenuRadioItem>)}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
}

export function Header() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const change = () => setHash(location.hash)
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  return <header className="mast"><div className="wrap">
    <a href="#calculateur" className="brand"><img src="/favicon.svg" width="37" height="37" alt=""/>GradeFlow</a>
    <nav aria-label="Navigation principale">
      <a href="#calculateur" aria-current={hash !== '#bareme' ? 'location' : undefined}><Calculator/>Calculateur</a>
      <a href="#bareme" aria-current={hash === '#bareme' ? 'location' : undefined}><BookOpen/>Barème</a>
    </nav>
    <Theme/>
  </div></header>
}
