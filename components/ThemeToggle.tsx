'use client';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);
  const flip = () => {
    const n = !dark; setDark(n);
    document.documentElement.classList.toggle('dark', n);
    localStorage.setItem('sdd-theme', n ? 'dark' : 'light');
  };
  return <button aria-label="Toggle theme" className="btn" onClick={flip}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>;
}
