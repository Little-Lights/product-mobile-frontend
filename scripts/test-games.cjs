// Run with node scripts/test-games.cjs. Resolve the app alias and require real asset paths.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const lib = path.resolve(__dirname, '../src/features/games/lib');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...args) {
  return resolve.call(this, name.startsWith('@/') ? path.resolve(__dirname, '../src', name.slice(2)) : name, ...args);
};
for (const ext of ['.jpg', '.png', '.webp']) {
  require.extensions[ext] = (mod, filename) => { mod.exports = filename; };
}
require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  mod._compile(ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText, filename);
};
if (require.main === module) {
  for (const test of fs.readdirSync(path.join(lib, '__tests__')).filter(file => file.endsWith('.test.ts'))) {
    try {
      require(path.join(lib, '__tests__', test));
    } catch (error) {
      console.error(test, error);
      process.exitCode = 1;
    }
  }
}
