import { build } from 'esbuild'; import { readdirSync, readFileSync, statSync } from 'fs'; import { createHash } from 'crypto'; import { join } from 'path';
const walk = (d, p = '') => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f), `${p}/${f}`) : [`${p}/${f}`]));
const files = walk('dist').filter((f) => f !== '/sw.js' && !f.endsWith('.map') && !f.startsWith('/maps/')).map((f) => (f === '/index.html' ? '/' : f)), h = createHash('sha256'); files.forEach((f) => h.update(f).update(readFileSync('dist' + (f === '/' ? '/index.html' : f))));
await build({ entryPoints: ['src/sw.ts'], outfile: 'dist/sw.js', bundle: true, minify: true, format: 'iife', define: { __FILES__: JSON.stringify(files.map((f) => '.' + f)), __V__: JSON.stringify(h.digest('hex').slice(0, 10)) } });
console.log(`offline copy: ${files.length} files`);
