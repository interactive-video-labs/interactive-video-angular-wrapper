import { defineConfig } from 'tsup';
import pkg from './package.json' with { type: 'json' };

const generatedAtIST = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'long',
}).format(new Date());

export default defineConfig((options) => ({
  entry: ['dist/index.js'],
  format: ['esm', 'cjs'],
  outExtension({ format }) {
    return {
      js: `.${format === 'esm' ? 'mjs' : 'cjs'}`,
    };
  },
  dts: false,
  external: ['@angular/core', '@angular/common', '@interactive-video-labs/core'],
  watch: options.watch,
  clean: false,
  banner: {
    js: `/**
 * 
 * ${pkg.description}
 * ${pkg.name} v${pkg.version}
 * @author: ${pkg.author?.name || 'Unknown'} <${pkg.author?.email || 'Unknown'}>
 * @license ${pkg.license}
 * Generated on ${generatedAtIST}
 * 
 */
    `,
  },
}));
