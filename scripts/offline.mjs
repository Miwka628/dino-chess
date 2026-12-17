import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { relative, join } from 'node:path';
const entries = await readdir('dist', {recursive:true, withFileTypes:true});
const files = entries.filter(file => file.isFile() && !file.name.startsWith('.') && !['sw.js','_headers'].includes(file.name))
  .map(file => relative('dist',join(file.parentPath,file.name)).replaceAll('\\','/')).sort();
const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(join('dist',file)));
}
const worker = await readFile('scripts/sw-template.js','utf8');
hash.update(worker);
await writeFile('dist/sw.js',
  'const VERSION = ' + JSON.stringify(hash.digest('hex').slice(0,16)) + ';\n' +
  'const FILES = ' + JSON.stringify(files) + ';\n' + worker);
