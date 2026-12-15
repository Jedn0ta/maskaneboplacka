// Složí aplikaci do jednoho souboru index.html
import { build } from 'esbuild'; import { readFileSync as rd, writeFileSync, mkdirSync } from 'node:fs';
const test = process.argv.includes('--test'), ver = JSON.parse(rd('package.json')).version;
const js = (await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none', define: { __VER__: JSON.stringify(ver), __TEST__: String(test) } })).outputFiles[0].text;
const R = { latin: 'U+0000-00FF,U+2000-206F,U+20AC,U+2122', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0' };
const fonts = [400, 600].flatMap((w) => Object.entries(R).map(([s, u]) => `@font-face{font-family:Signika;font-weight:${w};src:url(data:font/woff2;base64,${rd(`node_modules/@fontsource/signika/files/signika-${s}-${w}-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${u}}`)).join('');
const html = rd('src/index.html', 'utf8').replace('/*CSS*/', () => fonts + rd('src/style.css', 'utf8')).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
const out = test ? '/tmp/placka' : 'dist'; mkdirSync(out, { recursive: true }); writeFileSync(out + '/index.html', html); console.log(out + '/index.html', Math.round(html.length / 1024), 'kB');
