import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, FileText, LockKeyhole, Mail, ShieldCheck, X } from 'lucide-react';
import { registerOwner } from '../../auth-client';
import { POLICY_CONTENT, PRIVACY_VERSION, TERMS_VERSION, policyVersion } from '../../policy-content';
import { MeshBackground } from './mesh-background';
import { MyCarMark } from './mycar-mark';
import './owner-registration.css';

type PolicyKey = keyof typeof POLICY_CONTENT;

export function OwnerRegistration({ onBack, onCreated }: { onBack: () => void; onCreated: () => void }) {
  const [accepted, setAccepted] = useState<Record<PolicyKey, boolean>>({ terms: false, privacy: false });
  const [opened, setOpened] = useState<PolicyKey | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const policyDialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!opened) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = policyDialogRef.current;
    dialog?.querySelector<HTMLElement>('button')?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpened(null); }
      if (event.key !== 'Tab' || !dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]'));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => { window.removeEventListener('keydown', handleKey); previousFocus?.focus(); };
  }, [opened]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accepted.terms || !accepted.privacy) {
      setError('Acepta ambos documentos para crear tu cuenta.');
      return;
    }
    const data = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      await registerOwner(String(data.get('name')), String(data.get('email')), String(data.get('password')), {
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
      });
      onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear la cuenta.');
    } finally {
      setPending(false);
    }
  };

  const policy = opened ? POLICY_CONTENT[opened] : null;

  return <main className="auth-layout"><MeshBackground/><div className="auth-story"><div className="brand"><span><MyCarMark width={40} height={40}/></span><strong>mycar<span>.</span></strong></div><h1>Tu vehículo, en buenas manos.</h1><p>Organiza cada cuidado desde un mismo lugar.</p><p className="registration-note">Tu cuenta mantiene tus vehículos, citas e historial en un solo lugar.</p></div><div className="auth-form"><button className="text-button" type="button" onClick={onBack}><ArrowLeft size={17}/> Volver al acceso</button><div className="panel registration-panel"><div className="registration-heading"><div className="registration-icon"><ShieldCheck size={21}/></div><div><h2>Crea tu cuenta</h2><p className="muted">Regístrate como propietario de MyCar.</p></div></div><form className="stack-form" onSubmit={submit}>
    <label>Nombre<input name="name" required autoComplete="name" maxLength={160}/></label>
    <label>Correo electrónico<div className="registration-input-icon"><Mail size={16}/><input name="email" type="email" required autoComplete="email" placeholder="tu@correo.com" maxLength={254}/></div></label>
    <label>Contraseña<div className="registration-input-icon"><LockKeyhole size={16}/><input name="password" type="password" minLength={12} maxLength={72} required autoComplete="new-password"/></div><small>Al menos 12 caracteres.</small></label>
    <fieldset className="policy-consents"><legend>Antes de continuar</legend>
      {(['terms','privacy'] as const).map(key => <div className="policy-consent" key={key}>
        <input id={`consent-${key}`} type="checkbox" required checked={accepted[key]} onChange={event => { setAccepted(current => ({ ...current, [key]: event.target.checked })); setError(''); }}/>
        <label htmlFor={`consent-${key}`}>Leí y acepto {POLICY_CONTENT[key].title.toLowerCase()}.</label>
        <button type="button" className="policy-icon-button" aria-label={`Leer ${POLICY_CONTENT[key].title}`} title={`Leer ${POLICY_CONTENT[key].title}`} onClick={event => { event.preventDefault(); event.stopPropagation(); setOpened(key); }}><FileText size={16}/></button>
      </div>)}
    </fieldset>
    {error && <p className="registration-error" role="alert">{error}</p>}
    <button className="primary" type="submit" disabled={pending || !accepted.terms || !accepted.privacy}>{pending ? 'Creando cuenta…' : 'Crear cuenta'}</button>
  </form><p className="registration-legal-note">Los textos describen el alcance actual de MyCar y están pendientes de revisión legal antes de producción.</p></div></div>
    {policy && <div className="policy-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setOpened(null); }}><section ref={policyDialogRef} className="policy-dialog" role="dialog" aria-modal="true" aria-labelledby="policy-dialog-title"><header><div><span className="policy-dialog-icon"><FileText size={18}/></span><div><h2 id="policy-dialog-title">{policy.title}</h2><small>Versión {policyVersion(opened!)}</small></div></div><button type="button" aria-label="Cerrar documento" onClick={() => setOpened(null)}><X size={19}/></button></header><div className="policy-dialog-body" tabIndex={0} aria-label="Contenido del documento">{policy.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div><footer><button type="button" className="secondary" onClick={() => setOpened(null)}>Cerrar</button><button type="button" className="primary" onClick={() => { setAccepted(current => ({ ...current, [opened!]: true })); setOpened(null); }}><Check size={16}/> Aceptar documento</button></footer></section></div>}
  </main>;
}
