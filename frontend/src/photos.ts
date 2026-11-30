import corolla2022 from './assets/corolla-2022.jpg';

export type VehiclePhoto = {
  url: string; title: string; author: string; license: string; licenseUrl: string; sourceUrl: string;
};
export const corollaPhoto: VehiclePhoto = {
  url: corolla2022,
  title: 'Toyota Corolla L 2022 · Classic Silver Metallic',
  author: 'Elise240SX',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:2022_Toyota_Corolla_L_in_Classic_Silver_Metallic,_Front_Right,_03-20-2022.jpg',
};

// Índice de acceso rápido, no inventario exhaustivo ni clasificación de ventas.
export const vehicleDirectory: Record<string, string[]> = {
  Toyota: ['Corolla','Yaris','RAV4','Hilux','Land Cruiser','Prado','Fortuner','Rush','Agya','Avanza','Camry'],
  Nissan: ['Sentra','Versa','March','Tiida','Kicks','Qashqai','X-Trail','Frontier','Navara','Patrol'],
  Hyundai: ['Accent','Elantra','Tucson','Santa Fe','Creta','Venue','i10','Kona'],
  Kia: ['Picanto','Rio','Cerato','Sportage','Seltos','Sorento','Sonet','Niro'],
  Suzuki: ['Swift','Vitara','Jimny','Baleno','Alto','S-Cross','Celerio','Ertiga'],
  Honda: ['Civic','Accord','CR-V','HR-V','Fit','Pilot','City'],
  Mitsubishi: ['Lancer','ASX','Outlander','Montero','Pajero','L200','Mirage','Xpander'],
  Mazda: ['2','3','6','CX-3','CX-30','CX-5','CX-9','BT-50','MX-5'],
  Ford: ['Fiesta','Focus','Escape','Explorer','Ranger','F-150','Mustang','Bronco'],
  Chevrolet: ['Spark','Aveo','Sail','Onix','Cruze','Tracker','Captiva','Colorado','Silverado'],
  Volkswagen: ['Polo','Golf','Jetta','Virtus','T-Cross','Tiguan','Amarok','Taos'],
  Renault: ['Clio','Sandero','Logan','Duster','Koleos','Kwid','Captur'],
  Peugeot: ['208','308','2008','3008','5008','Partner'],
  Citroën: ['C3','C4','C5 Aircross','Berlingo'],
  BMW: ['1 Series','3 Series','5 Series','X1','X3','X5','i4'],
  'Mercedes-Benz': ['A-Class','C-Class','E-Class','GLA','GLC','GLE'],
  Audi: ['A1','A3','A4','Q2','Q3','Q5','Q7'],
  Lexus: ['IS','ES','UX','NX','RX','GX'],
  Subaru: ['Impreza','Forester','Outback','Crosstrek','XV','WRX'],
  Isuzu: ['D-Max','MU-X'],
  Daihatsu: ['Terios','Sirion','Rocky'],
  Geely: ['Coolray','Azkarra','Emgrand','GX3'],
  Changan: ['CS15','CS35','CS55','CS75','Alsvin','Hunter'],
  Chery: ['Tiggo 2','Tiggo 4','Tiggo 7','Tiggo 8','Arrizo 5'],
  BYD: ['Dolphin','Atto 3','Yuan Plus','Seagull','Seal','Song Plus','Tang'],
  MG: ['3','5','ZS','HS','4'],
  Haval: ['Jolion','H6','H9'],
  'Great Wall': ['Wingle','Poer'],
  JAC: ['S2','S3','JS4','T8','E10X'],
  DFSK: ['Glory 500','Glory 560','Glory 580'],
  Tesla: ['Model 3','Model Y','Model S','Model X'],
  Volvo: ['XC40','XC60','XC90','EX30'],
  Jeep: ['Wrangler','Compass','Renegade','Grand Cherokee'],
  Dodge: ['Journey','Durango','Charger'],
  Ram: ['1500','2500'],
  Fiat: ['500','Uno','Argo','Strada','Toro'],
  SEAT: ['Ibiza','Leon','Arona','Ateca'],
  Škoda: ['Fabia','Octavia','Karoq','Kodiaq'],
  Porsche: ['911','Cayenne','Macan','Taycan'],
  LandRover: ['Defender','Discovery','Range Rover','Range Rover Evoque'],
  MINI: ['Cooper','Countryman'],
  SsangYong: ['Tivoli','Korando','Rexton'],
};

type CommonsPage = { title: string; index?: number; imageinfo?: { thumburl?: string; url?: string; descriptionurl?: string; mime?: string; extmetadata?: Record<string, {value?: string}> }[] };
function plainText(html: string) { return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() || ''; }
function safeUrl(raw: string, hosts: string[]) {
  try { const url = new URL(raw); return url.protocol === 'https:' && hosts.includes(url.hostname) ? url.href : ''; } catch { return ''; }
}
export function mapCommonsPhotos(pages: CommonsPage[]): VehiclePhoto[] {
  return [...pages].sort((a,b)=>(a.index || 0)-(b.index || 0)).flatMap(page => {
    const info = page.imageinfo?.[0];
    if (!info || !['image/jpeg','image/png','image/webp'].includes(info.mime || '')) return [];
    const metadata = info.extmetadata || {};
    const license = plainText(metadata.LicenseShortName?.value || '');
    if (!/^(CC BY(?:-SA)? \d|CC0|Public domain)/i.test(license)) return [];
    const url = safeUrl(info.thumburl || info.url || '', ['upload.wikimedia.org','thumb.wikimedia.org']);
    const sourceUrl = safeUrl(info.descriptionurl || '', ['commons.wikimedia.org']);
    const licenseUrl = safeUrl(metadata.LicenseUrl?.value || '', ['creativecommons.org','commons.wikimedia.org']) || sourceUrl;
    const author = plainText(metadata.Artist?.value || '');
    if (!url || !sourceUrl || !author) return [];
    return [{url, sourceUrl, licenseUrl, author, license, title:page.title.replace(/^File:/,'')}];
  });
}

export async function searchVehiclePhotos(make: string, model: string, year: string, signal: AbortSignal) {
  const clean = (value: string) => value.trim().replace(/["|<>]/g,'').slice(0,70);
  const query = [clean(make), clean(model), /^\d{4}$/.test(year) ? year : '', 'filetype:bitmap', '-interior', '-engine'].filter(Boolean).join(' ');
  const params = new URLSearchParams({action:'query',generator:'search',gsrsearch:query,gsrnamespace:'6',gsrlimit:'8',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl',iiurlwidth:'960',format:'json',origin:'*'});
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw new Error(`La fuente de fotos respondió con error ${response.status}. Intenta de nuevo.`);
  const data = await response.json();
  if (data.error) throw new Error('La fuente no pudo procesar la búsqueda. Prueba con otra marca o modelo.');
  return mapCommonsPhotos(Object.values(data.query?.pages || {}));
}
