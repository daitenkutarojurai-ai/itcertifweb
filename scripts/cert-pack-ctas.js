#!/usr/bin/env node
/**
 * scripts/cert-pack-ctas.js — kept so that `npm run cert-pack-ctas` and older notes still work.
 *
 * It used to rewrite the pack tiles inside certifications/<brand>.html. Those pages are now
 * generated whole by scripts/gen-exam-pages.js, so this only runs that generator.
 */
require('child_process').execFileSync('node', [require('path').join(__dirname, 'gen-exam-pages.js'), ...process.argv.slice(2)], { stdio: 'inherit' });
