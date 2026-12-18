import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function runStep(label, command, args, cwd = rootDir) {
  console.log(`\n==> ${label}`);
  const res = spawnSync(command, args, {
    cwd,
    shell: true,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    console.error(`FAILED at step "${label}" (exit ${res.status}).`);
    process.exit(res.status ?? 1);
  }
}

console.log('============================================================');
console.log('  ATS NEW MACHINE QUICK SETUP');
console.log('============================================================');

// 1. Ensure backend/.env exists
const envExample = path.join(rootDir, 'backend', '.env.example');
const envTarget = path.join(rootDir, 'backend', '.env');
if (!fs.existsSync(envTarget) && fs.existsSync(envExample)) {
  fs.copyFileSync(envExample, envTarget);
  console.log('[OK] Created backend/.env from backend/.env.example');
} else {
  console.log('[OK] backend/.env already exists');
}

// 2. Install backend & frontend dependencies
runStep('Install Backend dependencies', 'npm', ['--prefix', 'backend', 'install']);
runStep('Install Frontend dependencies', 'npm', ['--prefix', 'frontend', 'install']);

// 3. Generate Prisma Client
runStep('Generate Prisma Client', 'npm', ['--prefix', 'backend', 'run', 'prisma:generate']);

console.log('\n============================================================');
console.log('SETUP COMPLETE! Next steps to run the app:');
console.log('  1. Start Docker Desktop, then run: docker compose up -d');
console.log('  2. Migrate & seed PostgreSQL:      npm run db:init');
console.log('  3. Terminal 1 (Backend :3000):     npm run dev:backend');
console.log('  4. Terminal 2 (Frontend :5173):    npm run dev:frontend');
console.log('============================================================');
