// Solo consulta metadatos de Commons; nunca descarga una URL proporcionada por el cliente.
export async function resolveCommonsPhoto(sourceUrl,{fetchImpl=fetch}={}){
  let source;
  try{source=new URL(sourceUrl);}catch{throw Object.assign(Error('Selecciona una fotografía de Wikimedia Commons.'),{status:400});}
  let title;
  try{title=decodeURIComponent(source.pathname.slice('/wiki/'.length));}catch{throw Object.assign(Error('La fuente de la foto no es válida.'),{status:400});}
  if(source.protocol!=='https:'||source.hostname!=='commons.wikimedia.org'||source.port||!source.pathname.startsWith('/wiki/')||!title.startsWith('File:')||title.length>512)throw Object.assign(Error('Selecciona una fotografía de Wikimedia Commons.'),{status:400});
  const params=new URLSearchParams({action:'query',titles:title,prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'960',format:'json'});
  const response=await fetchImpl(`https://commons.wikimedia.org/w/api.php?${params}`,{signal:AbortSignal.timeout(8000),headers:{'User-Agent':'MyCar/0.3 (vehicle photo attribution)'}});
  if(!response.ok)throw Object.assign(Error('La fuente de fotografías no está disponible. Intenta más tarde.'),{status:502});
  const data=await response.json();
  const info=Object.values(data.query?.pages||{}).find(page=>page.imageinfo?.length)?.imageinfo[0];
  const plain=value=>String(value||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim();
  const license=plain(info?.extmetadata?.LicenseShortName?.value),author=plain(info?.extmetadata?.Artist?.value);
  const photoUrl=info?.thumburl||info?.url;
  let imageUrl,descriptionUrl;
  try{imageUrl=new URL(photoUrl);descriptionUrl=new URL(info?.descriptionurl);}catch{throw Object.assign(Error('No se pudo verificar la fotografía.'),{status:422});}
  if(!['image/jpeg','image/png','image/webp'].includes(info.mime)||!imageUrl.hostname.endsWith('.wikimedia.org')||!['upload.wikimedia.org','thumb.wikimedia.org'].includes(imageUrl.hostname)||imageUrl.protocol!=='https:'||descriptionUrl.hostname!=='commons.wikimedia.org'||descriptionUrl.protocol!=='https:'||!author||author.length>160||license.length>100||! /^(CC BY(?:-SA)? \d|CC0|Public domain)/i.test(license)||imageUrl.href.length>1024||descriptionUrl.href.length>1024)throw Object.assign(Error('La fotografía no tiene formato, autor o licencia compatibles.'),{status:422});
  return {photoUrl:imageUrl.href,photoAuthor:author,photoSourceUrl:descriptionUrl.href,photoLicense:license};
}
