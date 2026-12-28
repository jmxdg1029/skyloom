// Packs the viewer, the model and the reference into one HTML file that opens without a server.
import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/review.js'], bundle: true, minify: true, write: false, format: 'iife', loader: { '.glb': 'binary', '.webp': 'dataurl' } });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
fs.writeFileSync('boar-review.html', fs.readFileSync('src/review.html', 'utf8').replace('/*APP*/', () => js));
console.log('boar-review.html', (fs.statSync('boar-review.html').size / 1e6).toFixed(1) + ' MB');
