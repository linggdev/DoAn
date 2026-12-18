import fs from 'node:fs';
import path from 'node:path';

export const ROLE_FILES = {
  admin: {
    label: 'ADMIN (System Governance & IAM)',
    primaryFile: 'frontend/src/components/portals/admin-portal.tsx',
    files: [
      'frontend/src/components/portals/admin-portal.tsx',
      'frontend/src/components/portals/admin/admin-detail-views.tsx',
    ],
    heroGradient: /from-slate-700\s+via-slate-800\s+to-sky-800/,
    specFile: 'specs/006-ui-craft-acceptance/admin-acceptance.md',
  },
  hr: {
    label: 'HR (Recruitment Operations Hub)',
    primaryFile: 'frontend/src/components/portals/hr-portal.tsx',
    files: [
      'frontend/src/components/portals/hr-portal.tsx',
      'frontend/src/components/portals/job-setup-view.tsx',
    ],
    heroGradient: /from-blue-700\s+via-sky-700\s+to-cyan-700/,
    specFile: 'specs/006-ui-craft-acceptance/hr-acceptance.md',
  },
  hm: {
    label: 'HIRING_MANAGER (Department Cockpit)',
    primaryFile: 'frontend/src/components/portals/hiring-manager-portal.tsx',
    files: ['frontend/src/components/portals/hiring-manager-portal.tsx'],
    heroGradient: /from-emerald-600\s+via-teal-600\s+to-cyan-600/,
    specFile: 'specs/006-ui-craft-acceptance/hm-acceptance.md',
  },
  interviewer: {
    label: 'INTERVIEWER (Evaluation Studio)',
    primaryFile: 'frontend/src/components/portals/interviewer-portal.tsx',
    files: [
      'frontend/src/components/portals/interviewer-portal.tsx',
      'frontend/src/components/portals/evaluation-studio.tsx',
    ],
    heroGradient: /from-teal-700\s+via-cyan-700\s+to-sky-700/,
    specFile: 'specs/006-ui-craft-acceptance/interviewer-acceptance.md',
  },
  candidate: {
    label: 'CANDIDATE (Career & Tracking Portal)',
    primaryFile: 'frontend/src/components/portals/candidate-portal.tsx',
    files: ['frontend/src/components/portals/candidate-portal.tsx'],
    heroGradient: /from-sky-600\s+via-indigo-600\s+to-blue-600/,
    specFile: 'specs/006-ui-craft-acceptance/candidate-acceptance.md',
  },
};

export const SHARED_FILES = [
  'frontend/src/App.tsx',
  'frontend/src/components/modals/candidate-360-dialog.tsx',
  'frontend/src/components/animate-ui/user-profile-menu.tsx',
  'frontend/src/components/animate-ui/animated-sidebar.tsx',
  'frontend/src/components/analytics/analytics-dashboard.tsx',
  'frontend/src/components/logs/activity-log-archive.tsx',
];

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{23F0}-\u{23FF}\u{2600}-\u{27BF}]/u;

/**
 * Linear O(N) JSX opening-tag scanner that catches duplicate attributes on the same tag
 * (e.g., two aria-label attributes causing TS17001) without catastrophic regex backtracking.
 */
function findDuplicateJsxAttrs(content) {
  const hits = [];
  const len = content.length;
  let lineNum = 1;
  let i = 0;

  while (i < len) {
    const ch = content[i];
    if (ch === '\n') {
      lineNum++;
      i++;
      continue;
    }
    if (ch === '<' && i + 1 < len && /[A-Za-z]/.test(content[i + 1])) {
      // Only treat as JSX tag if preceded by JSX-compatible boundary (start, whitespace, (, {, [, =, :, ?, ,, ;, !, &, |, >)
      const prevNonSpace = i > 0 ? content[i - 1] : '';
      if (prevNonSpace && /[A-Za-z0-9_$)\]]/.test(prevNonSpace)) {
        i++;
        continue;
      }
      // Read tag name
      let j = i + 1;
      while (j < len && /[A-Za-z0-9._-]/.test(content[j])) j++;
      if (j >= len || !/\s/.test(content[j])) {
        i = j;
        continue;
      }

      // Scan attributes until matching '>' at braceDepth === 0
      const seen = new Map();
      let braceDepth = 0;
      let quote = null;
      let curLine = lineNum;
      let validTag = true;

      while (j < len) {
        const c = content[j];
        if (c === '\n') curLine++;
        if (quote) {
          if (c === quote && content[j - 1] !== '\\') quote = null;
          j++;
          continue;
        }
        if (c === '"' || c === "'" || c === '`') {
          quote = c;
          j++;
          continue;
        }
        if (c === '{') {
          braceDepth++;
          j++;
          continue;
        }
        if (c === '}') {
          if (braceDepth > 0) braceDepth--;
          j++;
          continue;
        }
        if (braceDepth === 0) {
          if (c === '>') break;
          if (c === '<' || c === ';') {
            // Likely a TypeScript generic / comparison, not a JSX opening tag
            validTag = false;
            break;
          }
          if (/[A-Za-z]/.test(c) && /\s/.test(content[j - 1])) {
            let k = j;
            while (k < len && /[A-Za-z0-9:-]/.test(content[k])) k++;
            let m = k;
            while (m < len && (content[m] === ' ' || content[m] === '\t')) m++;
            if (m < len && content[m] === '=' && content[m + 1] !== '=') {
              const attrName = content.slice(j, k);
              if (seen.has(attrName)) {
                hits.push({
                  line: curLine,
                  message: `Thuộc tính JSX "${attrName}" bị khai báo lặp trên cùng thẻ (đã xuất hiện ở dòng ${seen.get(attrName)})`,
                });
              } else {
                seen.set(attrName, curLine);
              }
              j = m + 1;
              continue;
            }
          }
        }
        j++;
      }

      if (validTag && j < len && content[j] === '>') {
        lineNum = curLine;
        i = j + 1;
        continue;
      }
    }
    i++;
  }
  return hits;
}

/**
 * Extracts opening `<button ...>` attributes accurately even with `=>` arrows or multiline JSX expressions.
 */
function findButtonOpeningTags(content) {
  const results = [];
  let idx = 0;
  while ((idx = content.indexOf('<button', idx)) !== -1) {
    const nextChar = content[idx + 7];
    if (nextChar && !/[\s>]/.test(nextChar)) {
      idx += 7;
      continue;
    }
    const line = content.slice(0, idx).split(/\r?\n/).length;
    let i = idx + 7;
    let braceDepth = 0;
    let quote = null;
    while (i < content.length) {
      const ch = content[i];
      const prev = content[i - 1];
      if (quote) {
        if (ch === quote && prev !== '\\') quote = null;
      } else {
        if (ch === '"' || ch === "'" || ch === '`') {
          quote = ch;
        } else if (ch === '{') {
          braceDepth++;
        } else if (ch === '}') {
          if (braceDepth > 0) braceDepth--;
        } else if (ch === '>' && braceDepth === 0) {
          break;
        }
      }
      i++;
    }
    results.push({ line, tag: content.slice(idx, i + 1) });
    idx = i + 1;
  }
  return results;
}

export const RULES = [
  {
    id: 'zero-harsh-black',
    severity: 'error',
    description: 'Cấm màu đen gắt (bg-slate-900, bg-slate-950, bg-black, from-slate-950)',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/\b(?:bg-slate-900|bg-slate-950|bg-black|from-slate-950)\b/.test(l)) {
          hits.push({ line: i + 1, message: 'Phát hiện màu đen gắt bị cấm theo AGENTS.md §2.1' });
        }
      });
      return hits;
    },
  },
  {
    id: 'no-raw-select',
    severity: 'error',
    description: 'Cấm thẻ <select> HTML thô; bắt buộc dùng ModernSelect',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/<select[\s>]/.test(l)) {
          hits.push({ line: i + 1, message: 'Phát hiện thẻ <select> thô; phải thay bằng ModernSelect' });
        }
      });
      return hits;
    },
  },
  {
    id: 'no-handrolled-modal',
    severity: 'error',
    description: 'Cấm modal tự chế fixed inset-0 trong Portal; dùng AnimatedSpringDialog',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/\bfixed\s+inset-0\b/.test(l)) {
          hits.push({ line: i + 1, message: 'Phát hiện modal tự chế fixed inset-0; phải dùng AnimatedSpringDialog' });
        }
      });
      return hits;
    },
  },
  {
    id: 'unslop-no-emoji-icons',
    severity: 'error',
    description: 'Unslop: Cấm dùng Emoji thô làm icon; chỉ dùng SVG Lucide đồng nhất',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (EMOJI_REGEX.test(l)) {
          hits.push({ line: i + 1, message: 'Phát hiện ký tự Emoji; phải thay bằng vector icon từ lucide-react' });
        }
      });
      return hits;
    },
  },
  {
    id: 'unslop-no-sparkles',
    severity: 'error',
    description: 'Unslop: Cấm dùng icon trang trí <Sparkles> kiểu AI slop trong Portal',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/<Sparkles[\s/>]/.test(l)) {
          hits.push({ line: i + 1, message: 'Phát hiện <Sparkles>; thay bằng icon nghiệp vụ cụ thể (Award/ShieldCheck)' });
        }
      });
      return hits;
    },
  },
  {
    id: 'unslop-no-blur-blobs',
    severity: 'error',
    description: 'Unslop: Cấm các đốm nền mờ trang trí blur-2xl / blur-3xl',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/\bblur-(?:2|3)xl\b/.test(l)) {
          hits.push({ line: i + 1, message: 'Phát hiện ambient blur-2xl/blur-3xl slop; dùng RoleHeroBanner' });
        }
      });
      return hits;
    },
  },
  {
    id: 'unslop-no-stale-db-or-jargon',
    severity: 'error',
    description: 'Unslop & Nhất quán tài liệu: Cấm chuỗi SQL Server/SSMS lỗi thời hoặc mã nội bộ S1..S5',
    check(_filePath, _content, lines) {
      const hits = [];
      const forbidden =
        /(?:SQL Server 1433|SSMS Sẵn Sàng|Dual-Sync SQL Server|Tra Cứu SSMS|ATS_Enterprise_DB|Magic Link|HTTP 40\d|\bS[1-5]\.\d)/;
      lines.forEach((l, i) => {
        const trimmed = l.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) return;
        if (forbidden.test(l)) {
          hits.push({ line: i + 1, message: `Phát hiện thuật ngữ lỗi thời / nội bộ: ${trimmed.slice(0, 90)}` });
        }
      });
      return hits;
    },
  },
  {
    id: 'a11y-focus-ring',
    severity: 'error',
    description: 'A11y Focus: Cấm outline-none mà không có fallback focus:ring / focus-visible:ring',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/\boutline-none\b/.test(l)) {
          const context = lines.slice(Math.max(0, i - 1), i + 3).join(' ');
          if (!/(?:focus:|focus-visible:)[^\s]*ring/.test(context)) {
            hits.push({ line: i + 1, message: 'outline-none thiếu focus:ring-* hoặc focus-visible:ring-*' });
          }
        }
      });
      return hits;
    },
  },
  {
    id: 'a11y-button-pointer',
    severity: 'error',
    description: 'A11y Interaction: Mọi <button> bắt buộc có type= và cursor-pointer (trừ khi className động)',
    check(_filePath, content) {
      const hits = [];
      const buttons = findButtonOpeningTags(content);
      for (const b of buttons) {
        if (!/\btype=/.test(b.tag)) {
          hits.push({ line: b.line, message: '<button> thiếu thuộc tính type="button" hoặc "submit"' });
        }
        if (!/\bcursor-pointer\b/.test(b.tag) && !/disabled:cursor-not-allowed/.test(b.tag)) {
          hits.push({ line: b.line, message: '<button> thiếu class cursor-pointer' });
        }
      }
      return hits;
    },
  },
  {
    id: 'taste-tabular-nums',
    severity: 'error',
    description: 'Taste Typography: Số liệu font-mono cỡ >= text-xl phải bật tabular-nums (hoặc dùng AnimatedNumber)',
    check(_filePath, _content, lines) {
      const hits = [];
      lines.forEach((l, i) => {
        if (/\bfont-mono\b/.test(l) && /\btext-(?:xl|2xl|3xl|4xl)\b/.test(l) && !/\btabular-nums\b/.test(l)) {
          const snippet = lines.slice(i, i + 3).join(' ');
          if (!snippet.includes('<AnimatedNumber')) {
            hits.push({ line: i + 1, message: 'Số liệu font-mono lớn thiếu class tabular-nums' });
          }
        }
      });
      return hits;
    },
  },
  {
    id: 'taste-table-hygiene',
    severity: 'error',
    description: 'Taste Data Table: File chứa <table> phải có overflow-x-auto và TablePagination',
    check(_filePath, content) {
      if (!/<table[\s>]/.test(content)) return [];
      const hits = [];
      if (!/\boverflow-x-auto\b/.test(content)) {
        hits.push({ line: 1, message: 'Có <table> nhưng thiếu wrapper overflow-x-auto' });
      }
      if (!content.includes('<TablePagination')) {
        hits.push({ line: 1, message: 'Có <table> nhưng thiếu <TablePagination>' });
      }
      return hits;
    },
  },
  {
    id: 'motion-primitives-used',
    severity: 'error',
    description: 'Animate UI: Portal chính phải dùng motion-primitives hoặc motion/react + AnimatedTabsList',
    check(filePath, content, _lines, ctx) {
      if (ctx.primaryFile !== filePath) return [];
      const hits = [];
      if (!content.includes('motion-primitives') && !content.includes('motion/react')) {
        hits.push({ line: 1, message: 'Portal chính chưa tích hợp Animate UI / motion-primitives' });
      }
      return hits;
    },
  },
  {
    id: 'unslop-no-purple-slop',
    severity: 'error',
    description: 'Unslop: Cấm tông màu tím (violet-* / purple-*) trong Portal; dùng bảng màu Steel-Sky / Teal / Cyan doanh nghiệp',
    check(_filePath, _content, lines) {
      const hits = [];
      const purpleRegex = /\b(?:from|via|to|bg|text|border|ring|shadow)-(?:violet|purple)-\d{2,3}\b/;
      lines.forEach((l, i) => {
        if (purpleRegex.test(l)) {
          hits.push({
            line: i + 1,
            message: 'Phát hiện tông tím (violet/purple); thay bằng slate/sky/teal/cyan theo quy chuẩn Executive',
          });
        }
      });
      return hits;
    },
  },
  {
    id: 'no-duplicate-jsx-attr',
    severity: 'error',
    description: 'JSX Hygiene: Cấm khai báo lặp cùng một thuộc tính trên một thẻ JSX (ngăn lỗi TS17001)',
    check(_filePath, content) {
      return findDuplicateJsxAttrs(content);
    },
  },
  {
    id: 'no-swallowed-api-error',
    severity: 'error',
    description: 'Full-Stack Integrity: Cấm nuốt lỗi API im lặng (.catch(() => { /* rỗng */ })) khi gọi atsApi.*',
    check(_filePath, content) {
      if (!content.includes('atsApi.')) return [];
      const hits = [];
      const emptyCatchRegex =
        /\.catch\(\s*\([^)]*\)\s*=>\s*(?:\{(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*\}|undefined|null)\s*\)/g;
      let match;
      while ((match = emptyCatchRegex.exec(content)) !== null) {
        const line = content.slice(0, match.index).split(/\r?\n/).length;
        const lookback = content.slice(Math.max(0, match.index - 800), match.index);
        if (lookback.includes('atsApi.')) {
          hits.push({
            line,
            message: 'Phát hiện nuốt lỗi API im lặng (.catch rỗng) sau lời gọi atsApi — phải thông báo lỗi & rollback trạng thái minh bạch',
          });
        }
      }
      return hits;
    },
  },
];

export function runGlobalChecks(rootDir) {
  const hits = [];
  const indexCssPath = path.join(rootDir, 'frontend/src/index.css');
  const motionPath = path.join(rootDir, 'frontend/src/components/animate-ui/motion-primitives.tsx');
  const tabsPath = path.join(rootDir, 'frontend/src/components/animate-ui/animated-tabs.tsx');
  const dialogPath = path.join(rootDir, 'frontend/src/components/animate-ui/guard-dialog.tsx');

  const css = fs.existsSync(indexCssPath) ? fs.readFileSync(indexCssPath, 'utf8') : '';
  if (!css.includes('prefers-reduced-motion')) {
    hits.push({ file: 'frontend/src/index.css', line: 1, rule: 'global-css-a11y-and-motion', message: 'Thiếu @media (prefers-reduced-motion: reduce)' });
  }
  if (!css.includes(':focus-visible')) {
    hits.push({ file: 'frontend/src/index.css', line: 1, rule: 'global-css-a11y-and-motion', message: 'Thiếu quy tắc :focus-visible toàn cục' });
  }
  if (!css.includes('scroll-padding-top')) {
    hits.push({ file: 'frontend/src/index.css', line: 1, rule: 'global-css-a11y-and-motion', message: 'Thiếu scroll-padding-top cho sticky header' });
  }

  for (const [rel, filePath] of [
    ['frontend/src/components/animate-ui/motion-primitives.tsx', motionPath],
    ['frontend/src/components/animate-ui/animated-tabs.tsx', tabsPath],
    ['frontend/src/components/animate-ui/guard-dialog.tsx', dialogPath],
  ]) {
    if (!fs.existsSync(filePath)) {
      hits.push({ file: rel, line: 1, rule: 'global-css-a11y-and-motion', message: 'Thiếu file Animate UI primitive bắt buộc' });
    } else if (!fs.readFileSync(filePath, 'utf8').includes('useReducedMotion')) {
      hits.push({ file: rel, line: 1, rule: 'global-css-a11y-and-motion', message: 'Component Animate UI chưa tôn trọng useReducedMotion()' });
    }
  }
  return hits;
}
