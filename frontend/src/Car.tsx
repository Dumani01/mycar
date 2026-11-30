export function Car({ compact = false }: { compact?: boolean }) {
  return <svg className={`car-art ${compact ? 'compact' : ''}`} viewBox="0 0 760 310" role="img" aria-label="Ilustración de un sedán plateado">
    <defs>
      <linearGradient id="body" x1="0" y1="0" x2="0.25" y2="1"><stop stopColor="#f1f8fc"/><stop offset=".3" stopColor="#94a9ba"/><stop offset=".52" stopColor="#d0dce5"/><stop offset=".75" stopColor="#658095"/><stop offset="1" stopColor="#263e52"/></linearGradient>
      <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#45454d"/><stop offset=".6" stopColor="#1c1c21"/><stop offset="1" stopColor="#09090b"/></linearGradient>
      <linearGradient id="hood"><stop stopColor="#cbd9e3"/><stop offset="1" stopColor="#819caf"/></linearGradient>
      <radialGradient id="glow"><stop stopColor="var(--ring)" stopOpacity=".32"/><stop offset="1" stopColor="var(--ring)" stopOpacity="0"/></radialGradient>
      <radialGradient id="rim"><stop stopColor="#a4b6c1"/><stop offset=".35" stopColor="#344d61"/><stop offset=".7" stopColor="#a5b8c4"/><stop offset="1" stopColor="#2c4255"/></radialGradient>
    </defs>
    <ellipse cx="395" cy="257" rx="340" ry="52" fill="url(#glow)"/><ellipse cx="390" cy="259" rx="293" ry="18" fill="#09090b" opacity=".8"/>
    <path d="M80 191 Q87 166 123 155 L201 137 Q252 67 310 63 L438 65 Q485 73 536 131 L650 154 Q691 161 699 193 L699 221 Q687 240 651 242 L114 242 Q80 231 77 215Z" fill="url(#body)" stroke="#b0c8d6" strokeWidth="1.4"/>
    <path d="M220 137 Q263 80 316 77 L366 78 L367 136Z" fill="url(#glass)" stroke="#c2d6e0" strokeWidth="3"/>
    <path d="M382 78 L434 80 Q472 86 515 135 L384 136Z" fill="url(#glass)" stroke="#bfd2de" strokeWidth="3"/>
    <path d="M225 131 Q287 85 330 84" fill="none" stroke="var(--ring)" strokeWidth="2" opacity=".4"/>
    <path d="M525 143 L646 163 L682 187 L507 180Z" fill="url(#hood)"/><path d="M94 181 L504 178 L690 195" fill="none" stroke="#e5f4fb" strokeWidth="2" opacity=".7"/>
    <path d="M251 147 L251 216 Q254 224 275 225 L369 225 L369 147 M382 147 L382 225 L469 224 Q485 218 484 201 L492 148" fill="none" stroke="#425e72" strokeWidth="1.5"/>
    <path d="M287 153h26m100 0h26" stroke="#3b566c" strokeWidth="5" strokeLinecap="round"/><path d="M287 152h25m101 0h25" stroke="#d8e9f2" strokeWidth="2" strokeLinecap="round"/>
    <path d="M504 139l-25-12q-10 0-11 9l16 10Z" fill="#b0c6d3" stroke="#38566c"/>
    <path d="M108 225 H641" stroke="#27272a" strokeWidth="13"/>
    {[205, 567].map(cx => <g key={cx}><circle cx={cx} cy="225" r="48" fill="#09090b"/><circle cx={cx} cy="225" r="36" fill="url(#rim)" stroke="#27272a" strokeWidth="4"/>{[0, 60, 120, 180, 240, 300].map(a => <path key={a} d={`M${cx - 4} 219 L${cx - 10} 193 L${cx + 3} 194 L${cx + 5} 218Z`} fill="#c0d0da" transform={`rotate(${a} ${cx} 225)`}/>)}<circle cx={cx} cy="225" r="9" fill="#27272a" stroke="#b7cbd5" strokeWidth="2"/></g>)}
    <path d="M625 175l62 14 4 11-68-8Z" fill="#fff4d3" stroke="var(--ring)" strokeWidth="2"/><path d="M88 178l32-5-6 18-30 4Z" fill="#ff6174"/>
    <path d="M636 209h59l-10 13h-45Z" fill="#17171b"/><path d="M646 212h37m-34 5h30" stroke="#6b899b"/><path d="M137 156l54-9" stroke="#e8f4fa" strokeWidth="2"/>
  </svg>;
}

\n