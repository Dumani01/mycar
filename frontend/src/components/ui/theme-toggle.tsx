import {Moon,Sun} from 'lucide-react';
import './theme-toggle.css';
export function ThemeToggle({theme,onChange}:{theme:'dark'|'light';onChange:(theme:'dark'|'light')=>void}){return <button type="button" className={`theme-toggle ${theme}`} aria-label={`Cambiar a tema ${theme==='dark'?'claro':'oscuro'}`} aria-pressed={theme==='light'} onClick={()=>onChange(theme==='dark'?'light':'dark')}><Moon size={14}/><span className="theme-toggle-knob"/><Sun size={14}/></button>;}
