import {motion} from 'framer-motion';

export function Glitchy404({onHome}:{onHome:()=>void}){
  return <section className="error-page" role="alert" aria-labelledby="error-page-title">
    <div className="error-art" aria-hidden="true"><motion.span className="error-code error-code-red" animate={{x:[-4,3,-2,0]}} transition={{duration:.8,repeat:Infinity,repeatType:'mirror'}}>404</motion.span><motion.span className="error-code error-code-cyan" animate={{x:[4,-3,2,0]}} transition={{duration:1.1,repeat:Infinity,repeatType:'mirror'}}>404</motion.span><motion.span className="error-code">404</motion.span><i/><i/><i/></div>
    <span className="eyebrow">RUTA NO DISPONIBLE</span>
    <h2 id="error-page-title">No encontramos esta sección</h2>
    <p>La página puede haberse movido o el enlace ya no está disponible.</p>
    <button className="primary" type="button" onClick={onHome}>Volver al inicio</button>
  </section>;
}
