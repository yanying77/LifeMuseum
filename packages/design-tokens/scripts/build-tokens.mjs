import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function flatten(tree, parents = []) {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = [...parents, key];
    return value && typeof value === 'object' && '$value' in value
      ? [{ path, value: value.$value }]
      : flatten(value, path);
  });
}

function variableName(path) {
  return `--lm-${path.join('-')}`;
}

function resolveNative(tree, primitives) {
  return Object.fromEntries(Object.entries(tree).map(([key, value]) => {
    if (value && typeof value === 'object' && '$value' in value) {
      const ref = value.$value.match(/^\{primitive\.([^}]+)\}$/);
      if (!ref) throw new Error(`Semantic token ${key} must reference a primitive token`);
      const resolved = ref[1].split('.').reduce((node, segment) => node?.[segment], primitives)?.$value;
      if (resolved === undefined) throw new Error(`Unknown token reference: ${value.$value}`);
      return [key, typeof resolved === 'string' && resolved.endsWith('px') ? Number.parseFloat(resolved) : resolved];
    }
    return [key, resolveNative(value, primitives)];
  }));
}

export function buildTokens(source) {
  const primitive = flatten(source.primitive).map(({ path, value }) =>
    `  ${variableName(['primitive', ...path])}: ${value};`);
  const semantic = (theme) => flatten(source.semantic[theme]).map(({ path, value }) => {
    const ref = value.match(/^\{primitive\.([^}]+)\}$/);
    if (!ref) throw new Error(`Semantic token ${path.join('.')} must reference primitive`);
    return `  ${variableName(path)}: var(${variableName(['primitive', ...ref[1].split('.')])});`;
  });
  const component = flatten(source.component).map(({ path, value }) => {
    const ref = value.match(/^\{semantic\.([^}]+)\}$/);
    if (!ref) throw new Error(`Component token ${path.join('.')} must reference semantic`);
    return `  ${variableName(['component', ...path])}: var(${variableName(ref[1].split('.'))});`;
  });
  const dark = semantic('dark').join('\n');
  const css = [
    ':root {', ...primitive, ...semantic('light'), ...component, '}',
    '[data-theme="dark"] {', dark, '}',
    '@media (prefers-color-scheme: dark) {',
    '  :root:not([data-theme="light"]) {', dark, '  }', '}',
  ].join('\n') + '\n';
  return {
    css,
    native: {
      light: resolveNative(source.semantic.light, source.primitive),
      dark: resolveNative(source.semantic.dark, source.primitive),
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const source = JSON.parse(readFileSync(join(root, 'src/tokens.json'), 'utf8'));
  const output = buildTokens(source);
  mkdirSync(join(root, 'dist'), { recursive: true });
  writeFileSync(join(root, 'dist/tokens.css'), output.css);
  writeFileSync(join(root, 'dist/native.ts'),
    `// Generated from src/tokens.json. Do not edit.\nexport const nativeTokens = ${JSON.stringify(output.native, null, 2)} as const;\n`);
  process.stdout.write('Web CSS and native semantic tokens generated.\n');
}
