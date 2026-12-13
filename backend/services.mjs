import {randomUUID} from 'node:crypto';

const codePattern=/^[A-Z0-9_-]{2,40}$/;
const pricePattern=/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/;
const adminOnly=(req,res,next)=>req.user.roles.includes('administrador')?next():res.status(403).json({error:'Solo el administrador puede modificar el catálogo.'});

export function installServiceRoutes(app,{db,authenticate}){
  app.get('/api/services',authenticate,async(_req,res)=>{
    const [rows]=await db.execute(`SELECT s.id,s.code,s.name,s.category,s.description,s.estimated_minutes AS estimatedMinutes,s.is_active AS isActive,
      MAX(CASE WHEN p.currency_code='CRC' THEN p.unit_price END) AS priceCRC,
      MAX(CASE WHEN p.currency_code='USD' THEN p.unit_price END) AS priceUSD
      FROM service_catalog s LEFT JOIN service_prices p ON p.service_id=s.id
      WHERE UPPER(COALESCE(s.code,'')) NOT LIKE 'QA%' AND UPPER(COALESCE(s.name,'')) NOT LIKE 'QA %'
      GROUP BY s.id ORDER BY s.name,s.id`);
    res.json({services:rows});
  });

  app.post('/api/services',authenticate,adminOnly,async(req,res,next)=>{
    const {code,name,category='servicio',description='',estimatedMinutes,priceCRC,priceUSD}=req.body||{};
    const cleanCode=typeof code==='string'?code.trim().toUpperCase():'';
    const cleanName=typeof name==='string'?name.trim():'';
    const cleanDescription=typeof description==='string'?description.trim():'';
    const prices=[['CRC',priceCRC],['USD',priceUSD]].filter(([,value])=>value!==undefined&&value!==null&&value!=='');
    const durationValid=estimatedMinutes===null&&category!=='servicio'||Number.isInteger(estimatedMinutes)&&estimatedMinutes>=1&&estimatedMinutes<=1440;
    if(!codePattern.test(cleanCode)||!cleanName||cleanName.length>160||!['servicio','repuesto','mano_obra'].includes(category)||cleanDescription.length>5000||!durationValid||prices.some(([,value])=>typeof value!=='string'||!pricePattern.test(value)))return res.status(400).json({error:'Revisa código, nombre, categoría, duración en minutos y precios decimales de hasta dos cifras.'});
    const id=randomUUID();
    const connection=await db.getConnection();
    try{
      await connection.beginTransaction();
      await connection.execute('INSERT INTO service_catalog (id,code,name,category,description,estimated_minutes) VALUES (?,?,?,?,?,?)',[id,cleanCode,cleanName,category,cleanDescription||null,estimatedMinutes]);
      for(const[currency,value]of prices)await connection.execute('INSERT INTO service_prices (service_id,currency_code,unit_price) VALUES (?,?,?)',[id,currency,value]);
      await connection.commit();
      res.status(201).json({service:{id,code:cleanCode,name:cleanName,category,description:cleanDescription,estimatedMinutes,priceCRC:priceCRC||null,priceUSD:priceUSD||null}});
    }catch(error){
      await connection.rollback();
      if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Ya existe un servicio con ese código.'});
      next(error);
    }finally{connection.release();}
  });
}
