import { ArrowRight, CalendarDays, CarFront, History, ShieldCheck } from 'lucide-react';
import { MyCarMark } from './components/ui/mycar-mark';
import { ThemeToggle } from './components/ui/theme-toggle';
import './public-welcome.css';

interface PublicWelcomeProps {
  theme: 'dark' | 'light';
  onThemeChange: (theme: 'dark' | 'light') => void;
  onLogin: () => void;
  onRegister: () => void;
}

const capabilities = [
  {
    icon: CarFront,
    title: 'Tu garaje, en un solo lugar',
    text: 'Registra tus vehículos y mantén sus datos disponibles para cada visita al taller.',
  },
  {
    icon: CalendarDays,
    title: 'Solicitudes con seguimiento',
    text: 'Pide una cita y consulta su estado, junto con los presupuestos que requieren tu decisión.',
  },
  {
    icon: History,
    title: 'Un historial que puedes consultar',
    text: 'Revisa los servicios y avances que el taller comparte en tu cuenta.',
  },
];

export function PublicWelcome({ theme, onThemeChange, onLogin, onRegister }: PublicWelcomeProps) {
  return (
    <div className="public-welcome" id="inicio">
      <div className="public-welcome-frame">
        <header className="public-header">
          <a className="public-brand" href="#inicio" aria-label="MyCar, inicio">
            <MyCarMark src="/mycar-wheel-smoke-720.webp" width={42} height={42} alt="" aria-hidden="true" />
            <span>MyCar<span className="public-brand-dot">.</span></span>
          </a>

          <nav className="public-nav" aria-label="Navegación principal">
            <a href="#propietarios">Propietarios</a>
            <a href="#talleres">Talleres</a>
            <a href="#funciones">Cómo funciona</a>
          </nav>

          <div className="public-header-actions">
            <ThemeToggle theme={theme} onChange={onThemeChange} />
            <button className="public-login" type="button" onClick={onLogin}>Acceder</button>
            <button className="public-signup" type="button" onClick={onRegister}>Crear cuenta</button>
          </div>
        </header>

        <main className="public-main">
          <section className="public-hero" aria-labelledby="public-hero-title">
            <div className="public-hero-copy">
              <h1 id="public-hero-title">El cuidado de tu vehículo, con todo más claro.</h1>
              <p className="public-hero-lede">Tu garaje, tus solicitudes y el historial de servicio, reunidos en un espacio que puedes consultar cuando lo necesites.</p>
              <div className="public-hero-actions">
                <button className="public-signup public-signup-large" type="button" onClick={onRegister}>Crear mi cuenta <ArrowRight size={17} aria-hidden="true" /></button>
                <button className="public-text-action" type="button" onClick={onLogin}>Ya tengo una cuenta</button>
              </div>
              <p className="public-hero-note"><ShieldCheck size={15} aria-hidden="true" /> Cada cuenta consulta su propia información.</p>
            </div>
            <div className="public-hero-art" aria-hidden="true">
              <div className="public-art-glow" />
              <MyCarMark src="/mycar-wheel-smoke-720.webp" className="public-wheel-mark" width={430} height={430} alt="" />
            </div>
          </section>

          <section className="public-capabilities" id="funciones" aria-labelledby="public-capabilities-title">
            <div className="public-section-intro">
              <span className="public-eyebrow">TU VEHÍCULO, TU TALLER</span>
              <h2 id="public-capabilities-title">La información importante, a mano.</h2>
              <p>Consulta lo que ocurre desde que solicitas una visita hasta que el servicio queda registrado.</p>
            </div>
            <div className="public-capability-list">
              {capabilities.map(({ icon: Icon, title, text }) => (
                <article className="public-capability" key={title}>
                  <span className="public-capability-icon"><Icon size={20} aria-hidden="true" /></span>
                  <div><h3>{title}</h3><p>{text}</p></div>
                </article>
              ))}
            </div>
          </section>

          <section className="public-audience" aria-label="MyCar para propietarios y talleres">
            <div id="propietarios">
              <span className="public-eyebrow">PARA PROPIETARIOS</span>
              <h2>Decide con información clara.</h2>
              <p>Consulta los datos de tus vehículos, revisa los detalles de cada propuesta y conserva a la vista los servicios realizados.</p>
            </div>
            <div id="talleres">
              <span className="public-eyebrow">PARA TALLERES</span>
              <h2>Coordina cada servicio.</h2>
              <p>Organiza solicitudes, agenda, presupuestos y órdenes de trabajo desde las herramientas de tu equipo.</p>
            </div>
          </section>

          <section className="public-final-cta" aria-labelledby="public-final-title">
            <div><h2 id="public-final-title">Empieza por crear tu espacio en MyCar.</h2><p>Accede para registrar un vehículo o continuar con la gestión de tu taller.</p></div>
            <button className="public-signup public-signup-large" type="button" onClick={onRegister}>Crear cuenta <ArrowRight size={17} aria-hidden="true" /></button>
          </section>
        </main>

        <footer className="public-footer">
          <a className="public-brand public-footer-brand" href="#inicio" aria-label="MyCar, volver al inicio">
            <MyCarMark src="/mycar-wheel-smoke-720.webp" width={30} height={30} alt="" aria-hidden="true" />
            <span>MyCar<span className="public-brand-dot">.</span></span>
          </a>
          <p>Cuidamos cada parte del camino.</p>
          <a href="#inicio" className="public-back-top">Volver al inicio <ArrowRight size={15} aria-hidden="true" /></a>
        </footer>
      </div>
    </div>
  );
}
