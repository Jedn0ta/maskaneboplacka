// Složí aplikaci i výpočetní vlákno do jednoho souboru index.html
import { build } from 'esbuild'; import { readFileSync as rd, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
const test = process.argv.includes('--test'), ver = JSON.parse(rd('package.json')).version;
const pack = async (f) => (await build({ entryPoints: [f], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none', define: { __VER__: JSON.stringify(ver), __TEST__: String(test) } })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const R = { latin: 'U+0000-00FF,U+2000-206F,U+20AC,U+2122', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0' }, b64 = (f) => rd('node_modules/' + f).toString('base64');
const fonts = Object.entries(R).map(([s, u]) => `@font-face{font-family:Figtree;font-weight:300 900;src:url(data:font/woff2;base64,${b64(`@fontsource-variable/figtree/files/figtree-${s}-wght-normal.woff2`)}) format("woff2");unicode-range:${u}}@font-face{font-family:Sora;font-weight:700;src:url(data:font/woff2;base64,${b64(`@fontsource/sora/files/sora-${s}-700-normal.woff2`)}) format("woff2");unicode-range:${u}}`).join('');
const [app, wk] = [await pack('src/app.js'), await pack('src/worker.js')];
const N = 'src/nahledy', thumbs = JSON.stringify({ img: existsSync(N) ? Object.fromEntries(readdirSync(N).filter((f) => f.endsWith('.webp')).map((f) => [f.slice(0, -5), rd(`${N}/${f}`).toString('base64')])) : {}, n: existsSync(N + '/pocty.json') ? JSON.parse(rd(N + '/pocty.json', 'utf8')) : {} });
const html = rd('src/index.html', 'utf8').replace('/*CSS*/', () => fonts + rd('src/style.css', 'utf8')).replace('/*WORKER*/', () => wk).replace('/*JS*/', () => app).replace('/*THUMBS*/', () => thumbs);
const out = test ? '/tmp/placka' : 'dist'; mkdirSync(out, { recursive: true }); writeFileSync(out + '/index.html', html); console.log(out + '/index.html', Math.round(html.length / 1024), 'kB');
