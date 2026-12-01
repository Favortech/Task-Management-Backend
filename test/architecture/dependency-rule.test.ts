import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '..', '..', 'src');

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(fullPath) : entry.name.endsWith('.ts') ? [fullPath] : [];
  });
}

function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const matches = source.matchAll(/(?:import|from)\s+['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\)/g);
  return [...matches].map((match) => match[1] ?? match[2] ?? '');
}

function layerOf(fromFile: string, importPath: string): string | null {
  if (!importPath.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), importPath);
  return path.relative(SRC, target).split(path.sep)[0] ?? null;
}

const RULES: Record<string, { allowedLayers: string[]; forbiddenPackages: RegExp }> = {
  domain: { allowedLayers: ['domain'], forbiddenPackages: /.*/ },
  application: { allowedLayers: ['domain', 'application'], forbiddenPackages: /.*/ },
  infrastructure: { allowedLayers: ['domain', 'application', 'infrastructure'], forbiddenPackages: /^express$/ },
  presentation: { allowedLayers: ['domain', 'application', 'presentation'], forbiddenPackages: /^mssql/ },
};

describe('Architecture: dependency rule', () => {
  for (const [layer, rule] of Object.entries(RULES)) {
    it(`${layer} only depends on ${rule.allowedLayers.join(', ')}`, () => {
      const violations: string[] = [];

      for (const file of filesIn(path.join(SRC, layer))) {
        for (const importPath of importsOf(file)) {
          if (importPath.startsWith('node:')) continue;

          const targetLayer = layerOf(file, importPath);
          const isBadLayer = targetLayer !== null && !rule.allowedLayers.includes(targetLayer);
          const isBadPackage = targetLayer === null && rule.forbiddenPackages.test(importPath);

          if (isBadLayer || isBadPackage) {
            violations.push(`${path.relative(SRC, file)} imports "${importPath}"`);
          }
        }
      }

      assert.deepEqual(violations, [], `Dependency rule broken:\n  ${violations.join('\n  ')}`);
    });
  }
});
