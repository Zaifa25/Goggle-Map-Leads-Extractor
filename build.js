const esbuild = require('esbuild');

esbuild
  .build({
    entryPoints: ['src/index.js'],
    bundle: true,
    outfile: 'popup.bundle.js',
    format: 'iife',
    target: ['chrome100'],
    minify: true,
    loader: { '.js': 'jsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  .then(() => console.log('Build complete: popup.bundle.js'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
