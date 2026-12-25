'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const KNOWN_PREFIXES = new Set(['claude', 'codex', 'cline', 'anti', 'docs']);

const OWNER_ONLY_PATHS = new Set([
  'server/config/constants.js',
  'server/config/marketHolidays.js',
  'server/jest.config.js',
  'SPEC.md',
  'PRD.md',
  'ARCHITECTURE.md',
  'ERD.md',
  'STYLE.md',
  'TESTING.md',
  'AGENTS.md',
  'WORKFLOW.md',
  // Copies of AGENTS.md; owner must keep them identical (AGENTS.md intro, WORKFLOW Fase 0).
  'CLAUDE.md',
  '.clinerules/00-rules.md',
]);

const CLAUDE_EXACT = new Set([
  'server/app.js',
  'server/bin/www.js',
  'server/config/config.js',
  'server/package.json',
  'server/package-lock.json',
  'server/.sequelizerc',
  'server/__tests__/setup.js',
  'server/__tests__/globalTeardown.js',
  'server/__tests__/mocks/telegramClient.js',
]);

const CLAUDE_PREFIXES = [
  'server/models/',
  'server/migrations/',
  'server/seeders/',
  'server/telegram/',
  'server/services/',
  'server/controllers/',
  'server/routes/',
  'server/middlewares/',
  'server/helpers/',
  'server/__tests__/fixtures/telegram/',
  'server/__tests__/fixtures/parsing/',
];

const CODEX_EXACT = new Set([
  'server/bin/cron.js',
  'server/__tests__/mocks/marketClient.js',
  'server/__tests__/mocks/aiClient.js',
]);

const CODEX_PREFIXES = [
  'server/market/',
  'server/ai/',
  'server/jobs/',
  'server/__tests__/factories/market/',
  'server/__tests__/fixtures/market/',
];

const CODEX_TEST_STEMS = new Set([
  'marketClient',
  'quoteService',
  'historyService',
  'metricsService',
  'marketCalendar',
  'alertRules',
  'aiClient',
  'contextService',
  'complianceFilter',
  'alertCheckJob',
  'eodJob',
  'expiryJob',
  'stockSyncJob',
  'cron',
]);

const ROOT_CONFIG_EXACT = new Set([
  '.gitignore',
  '.env.example',
  'env-example',
  '.editorconfig',
  '.prettierrc',
  '.prettierignore',
  '.eslintrc',
  '.eslintignore',
  '.nvmrc',
  '.node-version',
  'package.json',
  'package-lock.json',
]);

function normalizePath(filePath) {
  return String(filePath || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '');
}

function startsWithAny(filePath, prefixes) {
  return prefixes.some((prefix) => filePath.startsWith(prefix));
}

function resolveBranchPrefix(branch) {
  const name = String(branch || '').replace(/^refs\/heads\//, '');
  const slash = name.indexOf('/');
  if (slash <= 0) {
    return null;
  }
  const prefix = name.slice(0, slash);
  return KNOWN_PREFIXES.has(prefix) ? prefix : null;
}

function parseNameStatus(raw) {
  const text = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw || '');
  const tokens = text.split('\0').filter((token) => token !== '');
  const changes = [];

  for (let index = 0; index < tokens.length; ) {
    const statusRaw = tokens[index];
    index += 1;
    const status = statusRaw.charAt(0);
    if (status === 'R' || status === 'C') {
      const oldPath = normalizePath(tokens[index]);
      const newPath = normalizePath(tokens[index + 1]);
      index += 2;
      changes.push({ status, path: newPath, oldPath });
    } else {
      const filePath = normalizePath(tokens[index]);
      index += 1;
      changes.push({ status, path: filePath });
    }
  }

  return changes;
}

function candidateStems(stem) {
  const parts = stem.split('.');
  const first = parts[0];
  const stems = new Set([stem, first, `${first}Service`, `${stem}Service`]);
  if (first.endsWith('Model')) {
    stems.add(first.slice(0, -'Model'.length));
  }
  if (first.endsWith('Route')) {
    stems.add(first.slice(0, -'Route'.length));
  }
  return [...stems].filter(Boolean);
}

function fileExists(repoRoot, relativePath) {
  return fs.existsSync(path.join(repoRoot, relativePath));
}

function sourceOwnerForStem(stem, repoRoot) {
  const claudeCandidates = [
    `server/${stem}.js`,
    `server/bin/${stem}.js`,
    `server/config/${stem}.js`,
    `server/services/${stem}.js`,
    `server/helpers/${stem}.js`,
    `server/middlewares/${stem}.js`,
    `server/telegram/${stem}.js`,
    `server/controllers/${stem}.js`,
    `server/routes/${stem}.js`,
    `server/models/${stem}.js`,
    `server/models/${stem.charAt(0).toUpperCase()}${stem.slice(1)}.js`,
  ];
  const codexCandidates = [
    `server/market/${stem}.js`,
    `server/ai/${stem}.js`,
    `server/jobs/${stem}.js`,
  ];

  if (stem === 'cron' && fileExists(repoRoot, 'server/bin/cron.js')) {
    return 'codex';
  }
  if (codexCandidates.some((candidate) => fileExists(repoRoot, candidate))) {
    return 'codex';
  }
  if (claudeCandidates.some((candidate) => fileExists(repoRoot, candidate))) {
    return 'claude';
  }
  return null;
}

function stemLooksCodex(stem) {
  const first = stem.split('.')[0];
  if (CODEX_TEST_STEMS.has(stem) || CODEX_TEST_STEMS.has(first)) {
    return true;
  }
  if (/Job$/.test(first)) {
    return true;
  }
  return /^(market|ai|quote|metrics|history|compliance)/i.test(first);
}

function ownerOfUnitOrIntegrationTest(filePath, repoRoot) {
  const base = path.posix.basename(filePath);
  if (!base.endsWith('.test.js')) {
    return null;
  }
  const stem = base.slice(0, -'.test.js'.length);
  for (const candidate of candidateStems(stem)) {
    const owner = sourceOwnerForStem(candidate, repoRoot);
    if (owner) {
      return owner;
    }
  }
  return stemLooksCodex(stem) ? 'codex' : 'claude';
}

function isClaudeFactory(filePath) {
  return (
    filePath.startsWith('server/__tests__/factories/') &&
    !filePath.startsWith('server/__tests__/factories/market/')
  );
}

function isUnitOrIntegrationTest(filePath) {
  return (
    filePath.startsWith('server/__tests__/unit/') ||
    filePath.startsWith('server/__tests__/integration/')
  );
}

function isClaudePath(filePath, repoRoot) {
  if (OWNER_ONLY_PATHS.has(filePath) || isCodexOwnedPath(filePath, repoRoot)) {
    return false;
  }
  if (CLAUDE_EXACT.has(filePath) || startsWithAny(filePath, CLAUDE_PREFIXES) || isClaudeFactory(filePath)) {
    return true;
  }
  if (/^server\/__tests__\/e2e\/(webhook|api)\..+\.test\.js$/.test(filePath)) {
    return true;
  }
  if (isUnitOrIntegrationTest(filePath)) {
    return ownerOfUnitOrIntegrationTest(filePath, repoRoot) === 'claude';
  }
  return false;
}

function isCodexOwnedPath(filePath, repoRoot) {
  if (CODEX_EXACT.has(filePath) || startsWithAny(filePath, CODEX_PREFIXES)) {
    return true;
  }
  if (/^server\/__tests__\/e2e\/jobs\..+\.test\.js$/.test(filePath)) {
    return true;
  }
  if (isUnitOrIntegrationTest(filePath)) {
    return ownerOfUnitOrIntegrationTest(filePath, repoRoot) === 'codex';
  }
  return false;
}

function isRootConfig(filePath) {
  if (filePath.includes('/')) {
    return false;
  }
  if (ROOT_CONFIG_EXACT.has(filePath)) {
    return true;
  }
  return (
    filePath.startsWith('.prettierrc') ||
    filePath.startsWith('.eslintrc') ||
    filePath.startsWith('eslint.config.') ||
    filePath.startsWith('prettier.config.')
  );
}

function isRootMarkdown(filePath) {
  return !filePath.includes('/') && filePath.endsWith('.md') && filePath !== 'README.md';
}

function isAntiPath(filePath) {
  if (OWNER_ONLY_PATHS.has(filePath)) {
    return false;
  }
  return (
    filePath.startsWith('.github/') ||
    filePath.startsWith('docs/') ||
    filePath === 'README.md' ||
    isRootConfig(filePath)
  );
}

function isDocsPath(filePath) {
  if (filePath === 'README.md') {
    return false;
  }
  return OWNER_ONLY_PATHS.has(filePath) || isRootMarkdown(filePath);
}

function isPathAllowed(prefix, filePath, repoRoot) {
  const normalized = normalizePath(filePath);
  if (!normalized || normalized.includes('..')) {
    return false;
  }
  if (prefix !== 'docs' && OWNER_ONLY_PATHS.has(normalized)) {
    return false;
  }
  if (prefix === 'claude') {
    return isClaudePath(normalized, repoRoot);
  }
  if (prefix === 'codex') {
    return isCodexOwnedPath(normalized, repoRoot);
  }
  if (prefix === 'cline') {
    return normalized === 'client' || normalized.startsWith('client/');
  }
  if (prefix === 'anti') {
    return isAntiPath(normalized);
  }
  if (prefix === 'docs') {
    return isDocsPath(normalized);
  }
  return false;
}

function pathsForChange(change) {
  const paths = [normalizePath(change.path)];
  if (change.oldPath) {
    paths.push(normalizePath(change.oldPath));
  }
  return paths.filter(Boolean);
}

function checkOwnership({ branch, changes, repoRoot = process.cwd() }) {
  const errors = [];
  const prefix = resolveBranchPrefix(branch);

  if (!prefix) {
    errors.push(
      `Unknown branch prefix for "${branch}". Expected claude/, codex/, cline/, anti/, or docs/.`,
    );
    return { ok: false, errors };
  }

  for (const change of changes || []) {
    for (const filePath of pathsForChange(change)) {
      if (!isPathAllowed(prefix, filePath, repoRoot)) {
        const renameNote =
          change.oldPath && (change.status === 'R' || change.status === 'C')
            ? ` (${change.status === 'R' ? 'rename' : 'copy'} ${change.oldPath} -> ${change.path})`
            : '';
        errors.push(
          `Branch ${branch} (${prefix}/) is not allowed to change ${filePath}${renameNote}.`,
        );
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

function gitOutput(args, cwd) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr || `git ${args.join(' ')} failed`);
  }
  return result.stdout.trim();
}

function resolveDiffBase(base, head, cwd) {
  try {
    return gitOutput(['merge-base', `${base}`, `${head}`], cwd);
  } catch {
    return base;
  }
}

function collectGitChanges({ cwd = process.cwd(), base, head }) {
  const diffBase = resolveDiffBase(base, head, cwd);
  const result = spawnSync(
    'git',
    ['diff', '--name-status', '-M', '-C', '-z', `${diffBase}`, `${head}`],
    { cwd, encoding: 'utf8' },
  );
  if (result.status !== 0) {
    throw new Error(result.stderr || 'git diff failed');
  }
  return parseNameStatus(result.stdout);
}

function resolveCliRange(env, cwd) {
  const eventName = env.EVENT_NAME || '';
  const refName = String(env.REF_NAME || '').replace(/^refs\/heads\//, '');
  const headRef = env.HEAD_REF || '';

  if (eventName === 'push' && refName === 'main') {
    return { skip: true, reason: 'push-to-main' };
  }

  if (eventName === 'pull_request') {
    return {
      skip: false,
      branch: headRef,
      base: env.PR_BASE_SHA,
      head: env.PR_HEAD_SHA,
    };
  }

  const branch = headRef || refName;
  let base = env.BASE_SHA;
  if (!base) {
    try {
      gitOutput(['rev-parse', '--verify', 'origin/main'], cwd);
      base = gitOutput(['merge-base', 'origin/main', 'HEAD'], cwd);
    } catch (error) {
      base = env.PUSH_BEFORE && env.PUSH_BEFORE !== '0000000000000000000000000000000000000000'
        ? env.PUSH_BEFORE
        : 'HEAD~1';
    }
  }

  return {
    skip: false,
    branch,
    base,
    head: env.HEAD_SHA || env.PUSH_SHA || 'HEAD',
  };
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === '--branch' || key === '--base' || key === '--head') {
      parsed[key.slice(2)] = argv[index + 1];
      index += 1;
    }
  }
  return parsed;
}

function main(argv = process.argv.slice(2), env = process.env, cwd = process.cwd()) {
  const args = parseArgs(argv);
  const range = args.branch
    ? { skip: false, branch: args.branch, base: args.base || 'origin/main', head: args.head || 'HEAD' }
    : resolveCliRange(env, cwd);

  if (range.skip) {
    console.log(
      'Push to main: skipping path ownership check. Merged commits on main may contain files from every agent. Checker unit tests still ran.',
    );
    return 0;
  }

  if (!range.branch) {
    console.error('Missing branch name. Pass --branch or set HEAD_REF / REF_NAME.');
    return 1;
  }

  const changes = collectGitChanges({ cwd, base: range.base, head: range.head });
  if (changes.length === 0) {
    console.log(`No files changed between ${range.base} and ${range.head}.`);
  }

  const result = checkOwnership({ branch: range.branch, changes, repoRoot: cwd });
  if (!result.ok) {
    for (const error of result.errors) {
      console.error(error);
    }
    return 1;
  }

  console.log(`Ownership check passed for ${range.branch} (${changes.length} change(s)).`);
  return 0;
}

if (require.main === module) {
  process.exit(main());
}

module.exports = {
  checkOwnership,
  parseNameStatus,
  resolveBranchPrefix,
  collectGitChanges,
  isPathAllowed,
};
