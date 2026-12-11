export const TERMS_VERSION = '2026-12-10-v1';
export const PRIVACY_VERSION = '2026-12-10-v2';
export const policyVersion = (key: 'terms' | 'privacy') => key === 'terms' ? TERMS_VERSION : PRIVACY_VERSION;

export const POLICY_CONTENT = {
  terms: {
    title: 'Términos y condiciones',
    paragraphs: [
      'MyCar permite organizar información de vehículos, solicitudes de servicio, citas, presupuestos e historial de mantenimiento. Al crear una cuenta, declaras que la información proporcionada es correcta y que tienes autorización para registrar los vehículos indicados.',
      'Las citas son solicitudes hasta que el taller las confirme. Los presupuestos tienen una vigencia de 15 días. Si durante un trabajo se detectan tareas adicionales, el taller debe enviarte el desglose de repuestos, otros gastos y mano de obra; el trabajo adicional espera tu aprobación.',
      'La información de mantenimiento y la asistencia automatizada son orientativas y no sustituyen la inspección ni el diagnóstico de un profesional. No se ejecutan lecturas OBD-II ni diagnósticos remotos sin hardware compatible y una integración habilitada.',
      'Solo publica un vehículo en el marketplace si tienes derecho a ofrecerlo. Tú decides cuándo publicar o retirar el anuncio y debes mantener sus datos y fotografías actualizados.',
      'Usa la cuenta de forma segura, conserva la confidencialidad de tu contraseña y no intentes interferir con el servicio, acceder a cuentas ajenas o enviar contenido malicioso. MyCar puede limitar el acceso ante uso abusivo o riesgos de seguridad.',
      'Este texto funcional describe el alcance actual del proyecto y requiere revisión legal antes de su uso como política comercial definitiva.'
    ]
  },
  privacy: {
    title: 'Política de privacidad',
    paragraphs: [
      'MyCar trata los datos de cuenta y contacto, vehículos y placas que registres, citas, presupuestos, trabajos, historial, reportes y anuncios del marketplace para ofrecer las funciones del taller y mantener la seguridad del servicio.',
      'Los datos de cuenta y operación se almacenan en los servicios de MyCar. El propietario puede consultar sus registros; el personal autorizado del taller puede acceder a la información necesaria para atender solicitudes y servicios. No ingreses datos personales de terceros sin autorización.',
      'Cuando solicitas una consulta tributaria, MyCar envía el número de identificación a la API pública del Ministerio de Hacienda y recibe el nombre, el régimen, la situación tributaria y las actividades económicas. La respuesta queda temporalmente en la memoria del servidor por hasta 24 horas para evitar consultas repetidas; no se guarda en las tablas ni en el historial de MyCar. El tipo de cambio también se obtiene de Hacienda, sin enviar datos de tu cuenta. Otras funciones pueden transmitir solo los datos que necesitan a proveedores de correo, vehículos, imágenes o IA cuando se habiliten.',
      'El plazo de conservación acordado para los datos vinculados al servicio es de 12 meses desde el cierre del último servicio. Las excepciones y el proceso definitivo de eliminación aún deben definirse; por ahora no se promete un borrado automático. Puedes solicitar acceso, rectificación o baja desde tu cuenta.',
      'Este texto funcional describe el tratamiento previsto en el proyecto y requiere revisión legal antes de producción.'
    ]
  }
} as const;
