import fs from 'node:fs';
import path from 'node:path';
import { ROLE_FILES, RULES, SHARED_FILES, runGlobalChecks } from './rules.mjs';

const rootDir = process.cwd();
const args = process.argv.slice(2);

const includeSharedOnly = args.includes('--shared');
const includeFull = args.includes('--full') || args.includes('--include-shared');
let targetRoles = ['admin'];

const roleIdx = args.indexOf('--role');
if (includeSharedOnly) {
  targetRoles = [];
} else if (args.includes('--all') || args.includes('--full')) {
  targetRoles = Object.keys(ROLE_FILES);
} else if (roleIdx !== -1 && args[roleIdx + 1]) {
  targetRoles = args[roleIdx + 1].split(',').map((r) => r.trim().toLowerCase());
}

for (const r of targetRoles) {
  if (!ROLE_FILES[r]) {
    console.error(`Unknown role "${r}". Valid roles: ${Object.keys(ROLE_FILES).join(', ')}`);
    process.exit(1);
  }
}

let totalErrors = 0;

function checkSingleFile(relPath, ctx) {
  const absPath = path.join(rootDir, relPath);
  if (!fs.existsSync(absPath)) {
    totalErrors++;
    console.error(`[FAIL] missing-file -> ${relPath}`);
    return;
  }
  const content = fs.readFileSync(absPath, 'utf8');
  const lines = content.split(/\r?\n/);

  let fileViolations = 0;
  for (const rule of RULES) {
    const hits = rule.check(relPath, content, lines, ctx);
    for (const h of hits) {
      totalErrors++;
      fileViolations++;
      console.error(`[FAIL] ${rule.id} -> ${relPath}:${h.line} :: ${h.message}`);
    }
  }
  if (fileViolations === 0) {
    console.log(`[PASS] ${relPath} (${RULES.length}/${RULES.length} static UI craft & integrity rules)`);
  }
}

console.log('\n============================================================');
console.log('  ATS UI CRAFT & HARNESS VERIFICATION');
console.log('============================================================');

// 1. Global checks
const globalHits = runGlobalChecks(rootDir);
if (globalHits.length === 0) {
  console.log('[PASS] global-css-a11y-and-motion (index.css + animate-ui reduced motion)');
} else {
  for (const h of globalHits) {
    totalErrors++;
    console.error(`[FAIL] ${h.rule} -> ${h.file}:${h.line} :: ${h.message}`);
  }
}

// 2. Per-role checks
for (const roleKey of targetRoles) {
  const cfg = ROLE_FILES[roleKey];
  console.log(`\n--- Role: ${cfg.label} ---`);

  const primaryAbs = path.join(rootDir, cfg.primaryFile);
  if (!fs.existsSync(primaryAbs)) {
    totalErrors++;
    console.error(`[FAIL] role-hallmark -> Missing primary file ${cfg.primaryFile}`);
  } else {
    const primaryContent = fs.readFileSync(primaryAbs, 'utf8');
    if (cfg.heroGradient.test(primaryContent)) {
      console.log(`[PASS] role-hallmark-gradient (${cfg.primaryFile})`);
    } else {
      totalErrors++;
      console.error(
        `[FAIL] role-hallmark-gradient -> ${cfg.primaryFile} thiếu gradient chuẩn (${cfg.heroGradient})`,
      );
    }
  }

  const specAbs = path.join(rootDir, cfg.specFile);
  if (fs.existsSync(specAbs)) {
    const specContent = fs.readFileSync(specAbs, 'utf8');
    if (specContent.trim().length >= 300 && /\bAC-[A-Z]+-\d{2}\b/.test(specContent)) {
      console.log(`[PASS] role-acceptance-spec (${cfg.specFile})`);
    } else {
      totalErrors++;
      console.error(
        `[FAIL] role-acceptance-spec -> ${cfg.specFile} rỗng hoặc thiếu tiêu chí AC-*-XX (>= 300 ký tự)`,
      );
    }
  } else {
    totalErrors++;
    console.error(`[FAIL] role-acceptance-spec -> Thiếu spec nghiệm thu tại ${cfg.specFile}`);
  }

  for (const relPath of cfg.files) {
    checkSingleFile(relPath, cfg);
  }
}

// 3. Shared components check (--shared or --full / --include-shared)
if (includeSharedOnly || includeFull) {
  console.log('\n--- Shared Components & App Shell ---');
  for (const relPath of SHARED_FILES) {
    checkSingleFile(relPath, { primaryFile: null });
  }
}

console.log('\n============================================================');
if (totalErrors > 0) {
  console.error(`HARNESS FAILED with ${totalErrors} violation(s).`);
  process.exit(1);
}
console.log('HARNESS PASSED: 0 violations.');
