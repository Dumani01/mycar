import {motion} from 'framer-motion';

export function Glitchy404({onHome}:{onHome:()=>void}){
  return <section className="error-page" role="alert" aria-labelledby="error-page-title">
    <motion.div className="error-code" aria-hidden="true" animate={{x:[0,-2,2,0]}} transition={{duration:1.2,repeat:Infinity,repeatType:'mirror'}}>
      404
    </motion.div>
    <span className="eyebrow">RUTA NO DISPONIBLE</span>
    <h2 id="error-page-title">No encontramos esta sección</h2>
    <p>La página puede haberse movido o el enlace ya no está disponible.</p>
    <button className="primary" type="button" onClick={onHome}>Volver al inicio</button>
  </section>;
}
