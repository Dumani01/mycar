import {useId,type SVGProps} from 'react';

/** A spinning chrome wheel, with tire smoke and two skid marks. */
export function MyCarMark(props:SVGProps<SVGSVGElement>){
  const chrome=useId();
  const smoke=useId();
  const haze=useId();
  return <svg viewBox="0 0 96 96" fill="none" role="img" aria-label="Símbolo MyCar: rueda derrapando con humo" {...props}>
    <defs><linearGradient id={chrome} x1="39" y1="25" x2="72" y2="67" gradientUnits="userSpaceOnUse"><stop stopColor="#fafafa"/><stop offset=".34" stopColor="#8e929a"/><stop offset=".58" stopColor="#f5f5f2"/><stop offset="1" stopColor="#6b6e76"/></linearGradient><linearGradient id={smoke} x1="2" y1="39" x2="37" y2="47" gradientUnits="userSpaceOnUse"><stop stopColor="#a1a1aa" stopOpacity="0"/><stop offset=".42" stopColor="#bfc0c5" stopOpacity=".48"/><stop offset="1" stopColor="#e2e2e3" stopOpacity=".82"/></linearGradient><filter id={haze} x="-20%" y="-30%" width="150%" height="170%"><feGaussianBlur stdDeviation="1.8"/></filter></defs>
    <g strokeLinecap="round" strokeLinejoin="round">
      <g fill={`url(#${smoke})`} filter={`url(#${haze})`}><path d="M37 38c-7-7-12-6-16-10-5-4-12-3-14 2-2 5 2 8 7 9-8 1-11 6-9 11 2 5 9 6 15 3 4 7 13 8 19 2z"/><path d="M36 48c-8-1-10 5-17 4-6-1-11 2-11 7 0 5 5 7 10 5 5 5 12 3 17-1z"/></g>
      <path d="M31 34c-6-5-11-4-14-9M29 42c-8-3-13 1-19-1M31 54c-8 5-13 2-20 7" stroke="#f1f1f2" strokeWidth="1.4" opacity=".52"/>
      <path d="M5 75c12 0 22-3 31-8M13 84c13-2 23-6 31-11" stroke="#e3af35" strokeWidth="2.7" opacity=".85"/>
      <circle cx="58" cy="47" r="29" fill="#09090b" stroke="#e3af35" strokeWidth="3.5"/>
      <circle cx="58" cy="47" r="24" stroke="#43454b" strokeWidth="4"/>
      <circle cx="58" cy="47" r="18" fill="#16171b" stroke={`url(#${chrome})`} strokeWidth="5"/>
      <path d="M58 33v9m13 4-8 2m3 12-6-8m-16 5 9-6m-6-16 7 8" stroke={`url(#${chrome})`} strokeWidth="3.8"/>
      <circle cx="58" cy="47" r="5" fill="#e3af35" stroke="#fafafa" strokeWidth="1.7"/>
      <path d="M40 35c3-5 7-8 12-9" stroke="#fafafa" strokeWidth="2.2"/>
      <path d="M73 60c-2 3-5 6-9 7" stroke="#e3af35" strokeWidth="2"/>
    </g>
  </svg>;
}
