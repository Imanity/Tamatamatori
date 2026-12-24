import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const commit = 'be3cd6c5498806a2fbb2f7e0452ef802dbb02be0';
const root = `https://raw.githubusercontent.com/mattiaverga/OpenNGC/${commit}/`;
const paths = ['database_files/NGC.csv', 'database_files/addendum.csv', 'outlines/surfaces_catgen.dat'];
const inputs = await Promise.all(paths.map(async path => {
  const response = await fetch(root + path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  return { path, sha256: createHash('sha256').update(data).digest('hex'), text: data.toString('utf8') };
}));
function csv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted; }
    else if (c === ';' && !quoted) { row.push(field); field = ''; }
    else if (c === '\n' && !quoted) { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  const header = rows.shift();
  return rows.filter(row => row.length > 1).map(row => Object.fromEntries(header.map((key, i) => [key, row[i] ?? ''])));
}
const rows = new Map(inputs.slice(0, 2).flatMap(input => csv(input.text)).map(row => [row.Name, row]));
const selected = [
  ['NGC0224', '仙女座星系', 'galaxy', ['M31','M 31','NGC224','Andromeda Galaxy']],
  ['NGC1976', '猎户座大星云', 'mixed', ['M42','M 42','NGC1976','Orion Nebula','猎户座星云']],
  ['Mel022', '昴星团', 'reflection', ['M45','M 45','Pleiades','七姊妹星团']],
  ['NGC6523', '礁湖星云', 'emission', ['M8','M 8','NGC6523','Lagoon Nebula']],
  ['NGC7000', '北美星云', 'emission', ['NGC7000','North America Nebula']],
  ['NGC1499', '加州星云', 'emission', ['NGC1499','California Nebula']],
  ['IC1805', '心脏星云', 'emission', ['IC1805','Heart Nebula','心形星云']],
  ['IC1848', '灵魂星云', 'emission', ['IC1848','Soul Nebula']],
  ['NGC6514', '三裂星云', 'mixed', ['M20','M 20','NGC6514','Trifid Nebula']],
  ['NGC0598', '三角座星系', 'galaxy', ['M33','M 33','NGC598','Triangulum Galaxy']],
  ['NGC2237', '玫瑰星云', 'emission', ['NGC2237','NGC2238','NGC2239','NGC2244','Rosette Nebula']],
  ['IC0434', '马头星云区域', 'dark', ['IC434','B33','Barnard33','Barnard 33','Horsehead Nebula','马头星云']],
  ['NGC2024', '火树星云', 'emission', ['NGC2024','NGC 2024','Flame Nebula','火焰星云']],
];
const outlines = new Map(); let polygon;
for (const line of inputs[2].text.split(/\r?\n/)) {
  const columns = line.trim().split(/\s+/);
  if (columns.length < 3) continue;
  if (columns[2] === '0') {
    const key = columns[4]?.split('_')[0];
    polygon = selected.some(([id]) => id === key) ? { level: Number(columns[3]), points: [] } : null;
    if (polygon) { const list = outlines.get(key) ?? []; list.push(polygon); outlines.set(key, list); }
  }
  if (polygon) polygon.points.push([Number(columns[0]), Number(columns[1])]);
  if (columns[2] === '1') polygon = null;
}
const degrees = Math.PI / 180;
const sexagesimal = text => { const [d,m,s] = text.replace(/^[+-]/, '').split(':').map(Number); return (text.startsWith('-') ? -1 : 1) * (d + m / 60 + s / 3600); };
function tangent(ra, dec, ra0, dec0) {
  const a = (ra-ra0)*degrees, d = dec*degrees, d0 = dec0*degrees;
  const z = Math.sin(d0)*Math.sin(d)+Math.cos(d0)*Math.cos(d)*Math.cos(a);
  return [Math.cos(d)*Math.sin(a)/z, (Math.cos(d0)*Math.sin(d)-Math.sin(d0)*Math.cos(d)*Math.cos(a))/z];
}
/** A square of the longer axis when the angle is unknown. */
function ellipse(major, minor, positionAngle) {
  const pa = (positionAngle ?? 0)*degrees, a = Math.tan(major/120*degrees), b = Math.tan((positionAngle === null ? major : minor)/120*degrees);
  return Array.from({length:128},(_,i)=>{const t=i*Math.PI/64;return [a*Math.cos(t)*Math.sin(pa)+b*Math.sin(t)*Math.cos(pa),a*Math.cos(t)*Math.cos(pa)-b*Math.sin(t)*Math.sin(pa)];});
}
function boundsOf(xy) {
  const minX=Math.min(...xy.map(p=>p[0])),maxX=Math.max(...xy.map(p=>p[0])),minY=Math.min(...xy.map(p=>p[1])),maxY=Math.max(...xy.map(p=>p[1]));
  const padX=(maxX-minX)*0.12,padY=(maxY-minY)*0.12;
  return [minX-padX,minY-padY,maxX+padX,maxY+padY];
}
const objects = selected.map(([id, name, model, aliases]) => {
  const row = rows.get(id); if (!row) throw new Error(`Missing ${id}`);
  const ra = sexagesimal(row.RA)*15, dec = sexagesimal(row.Dec);
  const major = Number(row.MajAx), minor = Number(row.MinAx) || major;
  const positionAngle = row.PosAng === '' ? null : Number(row.PosAng);
  const rings = outlines.get(id) ?? [];
  return {id:`dso-${id.toLowerCase()}`,catalogId:id,name,aliases,model,catalogType:row.Type,ra,dec,majorArcmin:major,minorArcmin:minor,positionAngle,magnitude:row['V-Mag'] ? Number(row['V-Mag']) : row['B-Mag'] ? Number(row['B-Mag']) : null,
    bounds:boundsOf(rings.length ? rings.flatMap(ring => ring.points.map(([r,d]) => tangent(r,d,ra,dec))) : ellipse(major,minor,positionAngle))};
});
// Clouds wider than OpenNGC's own entries, from the sources stored with each.
const wide = [
  {
    "catalogId": "Sh2-276",
    "name": "巴纳德环",
    "aliases": [
      "Sh2-276",
      "Sh 2-276",
      "Barnard Loop",
      "Barnard's Loop",
      "Barnards Loop",
      "巴纳德环",
      "巴纳德弧"
    ],
    "model": "emission",
    "catalogType": "HII",
    "ra": 81.88,
    "dec": -3.97,
    "majorArcmin": 1200,
    "minorArcmin": 1200,
    "positionAngle": null,
    "magnitude": null,
    "positionSource": {
      "url": "https://raw.githubusercontent.com/Stellarium/stellarium/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/nebulae/default/catalog.txt",
      "sha256": "23a8f0b0b5a53e0cd93de8b64cff429ee5ae633d42c6e9430e96f5a9ee7d2477",
      "recordId": 13841,
      "reference": "Sharpless 1959 via Stellarium fixed catalogue, SH2 cross-index 276; coordinate/size facts"
    },
    "sizeSource": "Catalogue full angular size"
  },
  {
    "catalogId": "RhoOph",
    "name": "蛇夫座星云复合体",
    "aliases": [
      "Rho Oph",
      "Rho Ophiuchi",
      "Rho Ophiuchi Cloud Complex",
      "蛇夫座星云",
      "蛇夫座ρ",
      "天蝎调色盘",
      "IC4604区域"
    ],
    "model": "mixed",
    "catalogType": "CloudComplex",
    "ra": 247.0317,
    "dec": -25.7212,
    "majorArcmin": 480,
    "minorArcmin": 480,
    "positionAngle": null,
    "magnitude": null,
    "positionSource": {
      "url": "https://raw.githubusercontent.com/Stellarium/stellarium/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/nebulae/default/textures.json",
      "reference": "Shared published sky-quad vertex at the four-panel mosaic centre, a composition anchor"
    },
    "sizeSource": "Approximate eight-degree source footprint, not a single-nebula catalogue diameter"
  }
];
for (const {catalogId, ...target} of wide)
  objects.push({id:`dso-${catalogId.toLowerCase()}`,catalogId,...target,bounds:boundsOf(ellipse(target.majorArcmin,target.minorArcmin,target.positionAngle))});
const data = {
  source:`https://github.com/mattiaverga/OpenNGC/tree/${commit}`,commit,
  authors:'Mattia Verga / OpenNGC; outlines traced with Aladin from DSS2 Color',
  license:'CC-BY-SA-4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
  inputs:inputs.map(({path,sha256})=>({path,sha256})),
  fields:'ICRS/J2000 RA/Dec in degrees; major/minor axes are full diameters in arcminutes; position angle north through east, null if absent; bounds are gnomonic east/north coordinates of the outline, or of the catalogue ellipse, plus 12%.',
  modifications:'Thirteen-object OpenNGC subset plus two explicitly sourced wide clouds. Chinese names and search aliases added. Supplementary position/size provenance is stored per target. IC0434 is the Horsehead region, not a separate measurement of Barnard 33.',
  objects
};
await writeFile(new URL('../src/data/deep-sky.json',import.meta.url),JSON.stringify(data)+'\n');
console.log(objects.map(o=>({id:o.catalogId,bounds:o.bounds})));
