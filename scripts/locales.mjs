// Check static translations and derive the multilingual catalogue search aliases.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { LANDMARKS } from 'keshiki-engine/core/buildings/landmark';

const root = new URL('../', import.meta.url);
const read = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const locales = ['zh-CN', 'en', 'ja'];
const dictionaries = await Promise.all(locales.map(locale => read(`src/data/locales/${locale}.json`)));
const keys = Object.keys(dictionaries[0]).sort();
const placeholders = value => [...value.matchAll(/\{\d+\}/g)].map(match => match[0]).sort().join(',');
for (let index = 0; index < locales.length; index++) {
  const dictionary = dictionaries[index];
  if (Object.keys(dictionary).sort().join('\n') !== keys.join('\n')) throw new Error(`${locales[index]}: translation keys differ`);
  for (const key of keys) {
    if (typeof dictionary[key] !== 'string' || !dictionary[key].trim() || placeholders(dictionary[key]) !== placeholders(key))
      throw new Error(`${locales[index]}: missing text or invalid placeholders: ${key}`);
  }
}
const [stars, constellations, deepSky, showers] = await Promise.all([
  'bright-stars', 'constellations', 'deep-sky', 'meteor-showers',
].map(name => read(`src/data/${name}.json`)));
const names = [...Object.values(stars.names), ...constellations.constellations.map(row => row.name),
  ...deepSky.objects.flatMap(row => [row.name, ...row.aliases]), ...LANDMARKS.map(row => row.name), ...showers.showers.map(row => row.name)];
const targets = Object.fromEntries([...new Set(names)].filter(name => /\p{Script=Han}/u.test(name)).sort().map(name => {
  if (!keys.includes(name)) throw new Error(`Catalogue name needs translations: ${name}`);
  return [name, [dictionaries[1][name], dictionaries[2][name]]];
}));
const target = new URL('src/data/locales/targets.json', root);
const output = `${JSON.stringify(targets, null, 2)}\n`;
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== output) throw new Error('Search aliases changed. Run npm run locales.');
} else await writeFile(target, output);
console.log(`${keys.length} messages in 3 languages; ${Object.keys(targets).length} catalogue names checked (${fileURLToPath(target)}).`);
