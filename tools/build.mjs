// Builds the website into dist/: one small script, hashed file names, share preview, headers for Cloudflare or Netlify.
//   npm run build                                      to try it at the root of localhost:8000
//   npm run build -- https://example.com/some/folder   for a real address, folder included
//   add "hidden" at the end to ask search engines to stay away
import { build } from 'esbuild'; import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), src = path.join(root, 'web'), out = path.join(root, 'dist');
const [,, at = 'http://localhost:8000', hidden = ''] = process.argv, url = at.replace(/\/+$/, ''), base = new URL(url).pathname.replace(/\/+$/, '');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]).sort();
const pics = walk(src + '/data').filter(f => !f.endsWith('.js')), h = createHash('sha256'); for (const f of pics) h.update(path.relative(src, f)).update(fs.readFileSync(f)); const data = `${base}/a/${h.digest('hex').slice(0, 10)}/`;
for (const f of pics) { const t = out + data.slice(base.length) + path.relative(src + '/data', f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(f, t); }
const r = await build({ entryPoints: [src + '/js/app.js', src + '/app.css'], bundle: true, minify: true, splitting: true, format: 'esm', target: ['es2022', 'safari16.4'], outdir: out + '/a', entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', assetNames: '[name]-[hash]', publicPath: base + '/a', loader: { '.woff2': 'file' }, define: { __DATA__: JSON.stringify(data) }, legalComments: 'linked', metafile: true });
const outs = Object.entries(r.metafile.outputs).map(([k, v]) => ({ n: base + '/a/' + path.basename(k), e: v.entryPoint || '', b: v.bytes })), find = q => outs.find(o => o.e.endsWith(q)).n, js = find('js/app.js'), css = find('app.css'), font = outs.find(o => /b612-latin-400/.test(o.n)).n;
let t = fs.readFileSync(src + '/index.html', 'utf8'); const say = 'Fly as one of ten thousand birds at sunset, then pull back and steer the whole murmuration. Four birds, four places, all in your browser.', name = 'Murmuration Simulator', full = name + ': Birds of a feather';
const swap = (a, b) => { if (t.split(a).length !== 2) throw new Error('not once: ' + a); t = t.replace(a, () => b); };
swap(/<meta name="claude:search"[^>]*>/.exec(t)[0], `<meta name="description" content="${say}">
<link rel="canonical" href="${url}/">
<meta property="og:type" content="website"><meta property="og:url" content="${url}/"><meta property="og:title" content="${full}"><meta property="og:description" content="${say}"><meta property="og:image" content="${url}/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${full}"><meta name="twitter:description" content="${say}"><meta name="twitter:image" content="${url}/share.jpg">
<link rel="icon" href="${base}/icon.svg" type="image/svg+xml"><link rel="icon" href="${base}/icon-192.png" sizes="192x192"><link rel="apple-touch-icon" href="${base}/icon-180.png"><link rel="manifest" href="${base}/site.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin>`);
swap('<title>Murmuration Simulator</title>', `<title>${full}</title>`); swap('<link rel="stylesheet" href="app.css">', `<link rel="stylesheet" href="${css}">`); swap('<script type="module" src="js/app.js"></script>', `<script type="module" src="${js}"></script>`);
fs.writeFileSync(out + '/index.html', t);
const st = path.join(root, 'static'); for (const f of fs.readdirSync(st)) fs.copyFileSync(path.join(st, f), path.join(out, f));
fs.writeFileSync(out + '/404.html', fs.readFileSync(out + '/404.html', 'utf8').replace('href="/"', `href="${base}/"`));
fs.writeFileSync(out + '/site.webmanifest', JSON.stringify({ name, short_name: 'Murmuration', description: say, start_url: base + '/', display: 'fullscreen', orientation: 'any', background_color: '#0d1017', theme_color: '#0d1017', icons: [192, 512].map(s => ({ src: `${base}/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }));
fs.writeFileSync(out + '/_headers', `${base}/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'
${hidden ? '  X-Robots-Tag: noindex\n' : ''}${base}/a/*
  Cache-Control: public, max-age=31536000, immutable
`);
console.log(js, css, data); for (const o of outs.sort((a, b) => b.b - a.b)) console.log((o.b / 1024 | 0) + ' KB', o.n);
