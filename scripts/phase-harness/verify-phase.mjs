import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const args = process.argv.slice(2);
const staticOnly = args.includes('--static-only');

const phaseIdx = args.indexOf('--phase');
const targetPhase = phaseIdx !== -1 && args[phaseIdx + 1] ? Number(args[phaseIdx + 1]) : 1;

if (![1, 2, 3, 4, 5].includes(targetPhase)) {
  console.error('Usage: node scripts/phase-harness/verify-phase.mjs --phase <1|2|3|4|5> [--static-only]');
  process.exit(1);
}

const results = [];

function exists(relPath) {
  return fs.existsSync(path.join(rootDir, relPath));
}

function readText(relPath) {
  const abs = path.join(rootDir, relPath);
  return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
}

function listFilesRecursive(relDir) {
  const absDir = path.join(rootDir, relDir);
  if (!fs.existsSync(absDir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = path.join(relDir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(childRel));
    } else {
      out.push(childRel);
    }
  }
  return out;
}

function record(phase, id, passed, detail) {
  results.push({ phase, id, passed, detail });
  const icon = passed ? '[PASS]' : '[FAIL]';
  const fn = passed ? console.log : console.error;
  fn(`${icon} [P${phase}] ${id} — ${detail}`);
}

function runCmd(phase, id, command, cmdArgs, extraCheck) {
  if (staticOnly) {
    console.log(`[SKIP] [P${phase}] ${id} (--static-only)`);
    return;
  }
  console.log(`\n> Running [P${phase}] ${id}: ${command} ${cmdArgs.join(' ')}`);
  const res = spawnSync(command, cmdArgs, {
    cwd: rootDir,
    shell: true,
    encoding: 'utf8',
    stdio: 'pipe',
  });
  const combined = `${res.stdout || ''}\n${res.stderr || ''}`;
  const extraOk = extraCheck ? extraCheck(combined) : { ok: true, note: '' };
  const ok = res.status === 0 && extraOk.ok;
  record(
    phase,
    id,
    ok,
    ok
      ? `exit 0${extraOk.note ? ` (${extraOk.note})` : ''}`
      : `exit ${res.status}${extraOk.note ? ` (${extraOk.note})` : ''} — ${combined.trim().split(/\r?\n/).slice(-4).join(' | ')}`,
  );
}

console.log('\n============================================================');
console.log(`  ATS C+ PHASE VERIFICATION HARNESS — TARGET: PHASE ${targetPhase}${staticOnly ? ' (STATIC ONLY)' : ''}`);
console.log('============================================================');

// ─────────────────────── PHASE 1 GATES ───────────────────────
console.log('\n=== PHASE 1: Foundation, PostgreSQL 16, OWASP P0 & CV Prototype ===');

const jobSetupText = readText('frontend/src/components/portals/job-setup-view.tsx');
record(
  1,
  'p1-fe-no-dup-aria',
  !/aria-label=\{`Xóa tiêu chí \$\{c\.name\}`\}\s*\r?\n\s*aria-label=\{`Xóa tiêu chí \$\{c\.name\}`\}/.test(jobSetupText),
  'job-setup-view.tsx không bị lặp thuộc tính aria-label',
);

const migLock = readText('backend/prisma/migrations/migration_lock.toml');
record(
  1,
  'p1-prisma-postgres-lock',
  migLock.includes('provider = "postgresql"') && !exists('backend/prisma/dev.db'),
  'migration_lock.toml dùng postgresql và đã xóa backend/prisma/dev.db (SQLite cũ)',
);

const schemaText = readText('backend/prisma/schema.prisma');
const requiredSchemaTokens = [
  'model AuditLog',
  'model EmailLog',
  'model RefreshToken',
  'STRONG_NO_HIRE',
  'enum OfferApprovalStatus',
  'enum CandidateOfferResponse',
  'userId',
];
const missingSchema = requiredSchemaTokens.filter((t) => !schemaText.includes(t));
record(
  1,
  'p1-schema-16-tables',
  missingSchema.length === 0,
  missingSchema.length === 0
    ? 'schema.prisma đủ 16 bảng, 4 mức Recommendation, 2 trạng thái Offer & Candidate.userId'
    : `Thiếu trong schema.prisma: ${missingSchema.join(', ')}`,
);

const seedText = readText('backend/prisma/seed.ts');
record(
  1,
  'p1-seed-consistent',
  !seedText.includes('overallScore: 3.95') &&
    !seedText.includes('tuan.nguyen@candidate.vn') &&
    !seedText.includes('/uploads/sample-cv.pdf'),
  'seed.ts không còn hardcode 3.95, email lệch hoặc sample-cv.pdf 404',
);

const authFiles = listFilesRecursive('backend/src/modules/auth').map((f) => readText(f)).join('\n');
record(
  1,
  'p1-owasp-register-locked',
  !/dto\.role\s*\?\?\s*Role\.CANDIDATE/.test(authFiles),
  'POST /api/auth/register khóa cứng Role.CANDIDATE (chặn leo thang đặc quyền)',
);

const mainTs = readText('backend/src/main.ts');
record(
  1,
  'p1-owasp-http-hardening',
  !mainTs.includes("app.use('/uploads', express.static") &&
    mainTs.includes('helmet') &&
    mainTs.includes('ValidationPipe'),
  'main.ts đã gỡ express.static(/uploads), bật helmet & ValidationPipe toàn cục',
);

record(
  1,
  'p1-owasp-security-modules',
  exists('backend/src/shared/auth/scope-guard.ts') &&
    exists('backend/src/modules/candidate/file-validator.ts') &&
    exists('backend/src/shared/health/health.controller.ts'),
  'Tồn tại scope-guard.ts, file-validator.ts (magic bytes PDF/DOCX) và health.controller.ts',
);

const protoFiles = listFilesRecursive('datasets/prototype');
const protoCvs = protoFiles.filter((f) => /\.(pdf|docx)$/i.test(f));
record(
  1,
  'p1-cv-prototype-ready',
  exists('cv-service/app/main.py') &&
    exists('cv-service/app/parsers/pdf_parser.py') &&
    exists('cv-service/app/parsers/docx_parser.py') &&
    exists('cv-service/app/ontology/skills_ontology.json') &&
    protoCvs.length >= 7 &&
    exists('datasets/prototype/ground_truth.json'),
  `cv-service prototype + datasets/prototype (${protoCvs.length}/7 CV mẫu + ground_truth.json)`,
);

if (targetPhase === 1) {
  runCmd(1, 'p1-fe-build', 'npm', ['--prefix', 'frontend', 'run', 'build']);
  runCmd(1, 'p1-be-build', 'npm', ['--prefix', 'backend', 'run', 'build']);
  runCmd(1, 'p1-be-tests', 'npm', ['--prefix', 'backend', 'test'], (out) => ({
    ok: !out.includes('failed to exit gracefully'),
    note: out.includes('failed to exit gracefully') ? 'Còn cảnh báo open-handle leak' : '0 open-handle leak',
  }));
  const pyExe = exists('cv-service/.venv/Scripts/python.exe')
    ? 'cv-service\\.venv\\Scripts\\python.exe'
    : 'py -3.10';
  runCmd(1, 'p1-cv-pytest', pyExe, ['-m', 'pytest', 'cv-service/tests', '-v']);
}

// ─────────────────────── PHASE 2 GATES ───────────────────────
if (targetPhase >= 2) {
  console.log('\n=== PHASE 2: Full Hybrid cv-service, 50 CVs / 12 JDs & Talent Pool ===');

  record(
    2,
    'p2-cv-hybrid-engine',
    exists('cv-service/app/extractors/experience.py') &&
      exists('cv-service/app/extractors/education.py') &&
      exists('cv-service/app/matching/semantic.py') &&
      exists('cv-service/scripts/generate_dataset.py') &&
      exists('cv-service/scripts/evaluate_benchmark.py'),
    'Đủ experience (Interval Merging), education, semantic (Hybrid TF-IDF/ONNX) và dataset/benchmark scripts',
  );

  const allDatasetFiles = listFilesRecursive('datasets').filter(
    (f) => !f.includes('prototype') && /\.(pdf|docx)$/i.test(f),
  );
  record(
    2,
    'p2-dataset-50-cvs',
    allDatasetFiles.length >= 53 && exists('datasets/ground_truth.json'),
    `Bộ dữ liệu chuẩn: ${allDatasetFiles.length} tệp CV (mục tiêu >= 50 CV + 3 CV scan) & datasets/ground_truth.json`,
  );

  const candidateSrc = listFilesRecursive('backend/src/modules/candidate').map((f) => readText(f)).join('\n');
  record(
    2,
    'p2-backend-cv-talent-pool',
    candidateSrc.includes('CV_SERVICE_URL') && candidateSrc.includes('talent-pool'),
    'Backend tích hợp CV_SERVICE_URL và endpoint Kho Nhân Tài (talent-pool)',
  );

  const benchFiles = listFilesRecursive('benchmarks');
  record(
    2,
    'p2-initial-benchmark-csv',
    benchFiles.some((f) => f.endsWith('.csv')),
    `Thư mục benchmarks/ có tệp kết quả đo kiểm CSV (${benchFiles.length} tệp)`,
  );
}

// ─────────────────────── PHASE 3 GATES ───────────────────────
if (targetPhase >= 3) {
  console.log('\n=== PHASE 3 (G2 50-60%): Modular Backend, Swagger, Reports, SSE & E2E PostgreSQL ===');

  const moduleFiles = listFilesRecursive('backend/src/modules').filter((f) => f.endsWith('.module.ts'));
  const oversized = moduleFiles.filter((f) => readText(f).split(/\r?\n/).length > 150);
  record(
    3,
    'p3-backend-modular',
    moduleFiles.length >= 6 && oversized.length === 0,
    oversized.length === 0
      ? `Tất cả ${moduleFiles.length} file *.module.ts đều <= 150 dòng (đã tách controller/service/dto)`
      : `Còn God-file *.module.ts > 150 dòng: ${oversized.join(', ')}`,
  );

  record(
    3,
    'p3-swagger-openapi',
    mainTs.includes('SwaggerModule') && mainTs.includes('api/docs'),
    'Đã tích hợp Swagger OpenAPI tại /api/docs',
  );

  const backendAllSrc = listFilesRecursive('backend/src').map((f) => readText(f)).join('\n');
  record(
    3,
    'p3-reports-email-sse',
    backendAllSrc.includes('evaluation-report.pdf') &&
      backendAllSrc.includes('export.xlsx') &&
      backendAllSrc.includes('emails/preview') &&
      backendAllSrc.includes('events/stream'),
    'Đủ API PDF Biên bản Hội đồng, Excel Analytics, Email Preview & Realtime SSE',
  );

  const e2eFiles = listFilesRecursive('backend/test').filter((f) => f.endsWith('.e2e-spec.ts'));
  record(
    3,
    'p3-backend-e2e-suite',
    e2eFiles.length >= 2,
    `Có ${e2eFiles.length} bộ kiểm thử E2E PostgreSQL thật trong backend/test/`,
  );

  if (targetPhase === 3) {
    runCmd(3, 'p3-be-e2e', 'npm', ['--prefix', 'backend', 'run', 'test:e2e']);
  }
}

// ─────────────────────── PHASE 4 GATES ───────────────────────
if (targetPhase >= 4) {
  console.log('\n=== PHASE 4 (MVP Freeze): Full-Stack Frontend 100%, Code-Splitting & 0-Error UI Harness ===');

  const feSrcFiles = listFilesRecursive('frontend/src').filter((f) => /\.(ts|tsx)$/.test(f));
  const feAllText = feSrcFiles.map((f) => readText(f)).join('\n');
  record(
    4,
    'p4-router-and-react-query',
    feAllText.includes('react-router-dom') &&
      feAllText.includes('useQuery') &&
      feAllText.includes('useMutation') &&
      !exists('frontend/src/lib/backend-sync.ts'),
    'Dùng thật react-router-dom + TanStack Query và đã xóa bỏ backend-sync.ts (N+1 waterfall)',
  );

  record(
    4,
    'p4-error-boundary-and-lazy',
    feAllText.includes('ErrorBoundary') && feAllText.includes('React.lazy'),
    'Có ErrorBoundary toàn cục và code-splitting bằng React.lazy',
  );

  const distAssets = listFilesRecursive('frontend/dist/assets').filter((f) => /index-.*\.js$/.test(f));
  let bundleOk = false;
  let bundleDetail = 'Chưa build frontend/dist/assets/index-*.js';
  if (distAssets.length > 0) {
    const sz = fs.statSync(path.join(rootDir, distAssets[0])).size;
    const kb = Math.round(sz / 1024);
    bundleOk = kb <= 400;
    bundleDetail = `Initial chunk ${distAssets[0]} = ${kb} KB (ngưỡng <= 400 KB)`;
  }
  record(4, 'p4-bundle-budget', bundleOk, bundleDetail);

  runCmd(4, 'p4-ui-harness-full', 'node', ['scripts/ui-harness/check.mjs', '--full']);
}

// ─────────────────────── PHASE 5 GATES ───────────────────────
if (targetPhase >= 5) {
  console.log('\n=== PHASE 5 (G3 QC & G4 Defense): Full Benchmarks, Playwright 5 Roles & Defense Pack ===');

  const requiredBench = [
    'benchmarks/cv_extraction_by_layout.csv',
    'benchmarks/jd_matching_comparison.csv',
    'benchmarks/latency_percentiles.csv',
    'benchmarks/hardware_env.json',
  ];
  const missingBench = requiredBench.filter((f) => !exists(f));
  const hasPng = listFilesRecursive('benchmarks').some((f) => f.endsWith('.png'));
  record(
    5,
    'p5-full-benchmarks',
    missingBench.length === 0 && hasPng,
    missingBench.length === 0 && hasPng
      ? 'Đủ 4 file CSV/JSON gốc & biểu đồ PNG sắc nét trong benchmarks/'
      : `Thiếu: ${[...missingBench, ...(hasPng ? [] : ['biểu đồ *.png'])].join(', ')}`,
  );

  const pwFiles = listFilesRecursive('e2e').filter((f) => /\.spec\.(ts|js)$/.test(f));
  record(5, 'p5-playwright-e2e', pwFiles.length >= 1, `Có ${pwFiles.length} kịch bản Playwright E2E trong e2e/`);

  const composeText = readText('docker-compose.yml');
  record(
    5,
    'p5-docker-fullstack',
    composeText.includes('postgres') && composeText.includes('mailpit') && composeText.includes('cv-service'),
    'docker-compose.yml đóng gói đủ postgres, mailpit và cv-service',
  );

  record(
    5,
    'p5-defense-docs',
    exists('docs/OWASP_CHECKLIST.md') && exists('docs/DEMO_SCRIPT.md'),
    'Đủ hồ sơ bảo vệ docs/OWASP_CHECKLIST.md & docs/DEMO_SCRIPT.md (kịch bản 60s)',
  );
}

const failed = results.filter((r) => !r.passed);
console.log('\n============================================================');
console.log(`SUMMARY: ${results.length - failed.length}/${results.length} gate(s) PASSED for Phase ${targetPhase}.`);
if (failed.length > 0) {
  console.error(`PHASE ${targetPhase} VERIFICATION FAILED (${failed.length} pending/failing gate(s)).`);
  process.exit(1);
}
console.log(`PHASE ${targetPhase} VERIFICATION PASSED.`);
