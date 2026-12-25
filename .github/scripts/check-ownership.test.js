'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const {
  checkOwnership,
  parseNameStatus,
  resolveBranchPrefix,
  collectGitChanges,
} = require('./check-ownership');

const OWNER_ONLY = [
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
];

const AGENT_RULE_COPIES = ['CLAUDE.md', '.clinerules/00-rules.md'];

function change(status, filePath, oldPath) {
  return oldPath ? { status, path: filePath, oldPath } : { status, path: filePath };
}

function assertAllowed(branch, changes) {
  const result = checkOwnership({ branch, changes });
  assert.equal(result.ok, true, result.errors.join('\n'));
}

function assertRejected(branch, changes, snippet) {
  const result = checkOwnership({ branch, changes });
  assert.equal(result.ok, false, 'expected ownership check to fail');
  assert.ok(result.errors.length > 0, 'expected at least one error');
  if (snippet) {
    const joined = result.errors.join('\n');
    assert.match(joined, snippet);
  }
  return result;
}

describe('resolveBranchPrefix', () => {
  it('membaca awalan claude/, codex/, cline/, anti/, dan docs/', () => {
    assert.equal(resolveBranchPrefix('claude/5-alert-parser'), 'claude');
    assert.equal(resolveBranchPrefix('codex/6-calendar-rules'), 'codex');
    assert.equal(resolveBranchPrefix('cline/7-auth-context'), 'cline');
    assert.equal(resolveBranchPrefix('anti/7-github-actions-ci'), 'anti');
    assert.equal(resolveBranchPrefix('docs/2-fondasi-server'), 'docs');
  });

  it('menerima ref lengkap refs/heads/', () => {
    assert.equal(resolveBranchPrefix('refs/heads/anti/7-github-actions-ci'), 'anti');
  });

  it('menolak awalan yang tidak dikenal', () => {
    assert.equal(resolveBranchPrefix('cursor/7-github-actions-ci'), null);
    assert.equal(resolveBranchPrefix('feature/foo'), null);
    assert.equal(resolveBranchPrefix('main'), null);
    assert.equal(resolveBranchPrefix('claude'), null);
  });
});

describe('parseNameStatus', () => {
  it('membaca added, modified, deleted, copied, dan renamed dari output -z', () => {
    const raw = [
      'A', 'server/helpers/price.js',
      'M', 'server/app.js',
      'D', 'server/helpers/old.js',
      'C100', 'server/services/alertService.js', 'server/market/alertService.js',
      'R100', 'server/telegram/formatter.js', 'server/ai/formatter.js',
      '',
    ].join('\0');

    assert.deepEqual(parseNameStatus(raw), [
      { status: 'A', path: 'server/helpers/price.js' },
      { status: 'M', path: 'server/app.js' },
      { status: 'D', path: 'server/helpers/old.js' },
      {
        status: 'C',
        path: 'server/market/alertService.js',
        oldPath: 'server/services/alertService.js',
      },
      {
        status: 'R',
        path: 'server/ai/formatter.js',
        oldPath: 'server/telegram/formatter.js',
      },
    ]);
  });

  it('mengembalikan daftar kosong untuk diff kosong', () => {
    assert.deepEqual(parseNameStatus(''), []);
    assert.deepEqual(parseNameStatus('\0'), []);
  });
});

describe('empty diff', () => {
  it('mengizinkan diff kosong pada setiap awalan yang dikenal', () => {
    for (const branch of [
      'claude/1-models',
      'codex/2-market-client',
      'cline/3-vite',
      'anti/7-github-actions-ci',
      'docs/constants',
    ]) {
      assertAllowed(branch, []);
    }
  });
});

describe('unknown branch prefix', () => {
  it('menolak awalan yang tidak dikenal dengan pesan yang jelas', () => {
    const result = assertRejected(
      'feature/random',
      [change('M', 'README.md')],
      /unknown branch prefix|awalan branch tidak dikenal/i,
    );
    assert.match(result.errors.join('\n'), /feature\/random|unknown/i);
  });
});

describe('valid paths per prefix', () => {
  it('claude/ boleh mengubah path Claude Code dan test miliknya', () => {
    assertAllowed('claude/5-alert-parser', [
      change('M', 'server/app.js'),
      change('M', 'server/bin/www.js'),
      change('M', 'server/config/config.js'),
      change('A', 'server/models/Alert.js'),
      change('A', 'server/migrations/20260902000000-create-alerts.js'),
      change('A', 'server/seeders/20260902000000-demo-user.js'),
      change('M', 'server/telegram/formatter.js'),
      change('M', 'server/services/entitlementService.js'),
      change('A', 'server/controllers/alertController.js'),
      change('A', 'server/routes/alerts.js'),
      change('M', 'server/middlewares/errorHandler.js'),
      change('A', 'server/helpers/price.js'),
      change('M', 'server/package.json'),
      change('M', 'server/package-lock.json'),
      change('M', 'server/__tests__/setup.js'),
      change('A', 'server/__tests__/factories/userFactory.js'),
      change('A', 'server/__tests__/fixtures/telegram/start.json'),
      change('A', 'server/__tests__/fixtures/parsing/alertParser.json'),
      change('M', 'server/__tests__/mocks/telegramClient.js'),
      change('A', 'server/__tests__/unit/alertParser.test.js'),
      change('A', 'server/__tests__/integration/alertService.test.js'),
      change('A', 'server/__tests__/e2e/webhook.start.test.js'),
      change('A', 'server/__tests__/e2e/api.alerts.test.js'),
    ]);
  });

  it('codex/ boleh mengubah market, ai, jobs, cron, dan test Codex', () => {
    assertAllowed('codex/6-calendar-rules', [
      change('A', 'server/market/marketCalendar.js'),
      change('A', 'server/ai/complianceFilter.js'),
      change('A', 'server/jobs/alertCheckJob.js'),
      change('A', 'server/bin/cron.js'),
      change('A', 'server/__tests__/factories/market/quoteFactory.js'),
      change('A', 'server/__tests__/fixtures/market/idx-quote.json'),
      change('A', 'server/__tests__/mocks/marketClient.js'),
      change('A', 'server/__tests__/mocks/aiClient.js'),
      change('A', 'server/__tests__/unit/marketCalendar.test.js'),
      change('A', 'server/__tests__/unit/alertRules.test.js'),
      change('A', 'server/__tests__/unit/complianceFilter.test.js'),
      change('A', 'server/__tests__/integration/quoteService.test.js'),
      change('A', 'server/__tests__/e2e/jobs.alertCheck.test.js'),
    ]);
  });

  it('cline/ hanya boleh mengubah client/**', () => {
    assertAllowed('cline/3-vite', [
      change('A', 'client/package.json'),
      change('A', 'client/src/pages/Login.jsx'),
    ]);
  });

  it('anti/ boleh mengubah .github, docs, README, dan konfigurasi root', () => {
    assertAllowed('anti/7-github-actions-ci', [
      change('A', '.github/workflows/ci.yml'),
      change('A', '.github/scripts/check-ownership.js'),
      change('M', 'docs/GITHUB-SETUP.md'),
      change('M', 'README.md'),
      change('M', '.gitignore'),
      change('M', '.env.example'),
    ]);
  });

  it('docs/ boleh mengubah file owner-only dan Markdown root', () => {
    assertAllowed('docs/constants', [
      change('M', 'SPEC.md'),
      change('M', 'AGENTS.md'),
      change('M', 'WORKFLOW.md'),
      change('M', 'server/config/constants.js'),
      change('M', 'server/config/marketHolidays.js'),
      change('M', 'server/jest.config.js'),
      change('M', 'CLAUDE.md'),
      change('M', '.clinerules/00-rules.md'),
    ]);
  });
});

describe('cross-boundary violations', () => {
  it('claude/ tidak boleh menyentuh server/market atau mock Codex', () => {
    assertRejected('claude/5-alert-parser', [change('M', 'server/market/quoteService.js')], /claude/i);
    assertRejected('claude/5-alert-parser', [change('M', 'server/ai/aiClient.js')], /claude/i);
    assertRejected('claude/5-alert-parser', [change('M', 'server/jobs/eodJob.js')], /claude/i);
    assertRejected('claude/5-alert-parser', [change('M', 'server/bin/cron.js')], /claude/i);
    assertRejected(
      'claude/5-alert-parser',
      [change('M', 'server/__tests__/mocks/marketClient.js')],
      /claude/i,
    );
    assertRejected(
      'claude/5-alert-parser',
      [change('M', 'server/__tests__/mocks/aiClient.js')],
      /claude/i,
    );
    assertRejected(
      'claude/5-alert-parser',
      [change('A', 'server/__tests__/unit/marketCalendar.test.js')],
      /claude/i,
    );
  });

  it('codex/ tidak boleh menyentuh server/services atau telegram/formatter.js', () => {
    assertRejected('codex/6-calendar-rules', [change('M', 'server/services/alertService.js')], /codex/i);
    assertRejected('codex/6-calendar-rules', [change('M', 'server/telegram/formatter.js')], /codex/i);
    assertRejected('codex/6-calendar-rules', [change('M', 'client/src/App.jsx')], /codex/i);
    assertRejected('codex/6-calendar-rules', [change('M', '.github/workflows/ci.yml')], /codex/i);
  });

  it('cline/ tidak boleh menyentuh server atau .github', () => {
    assertRejected('cline/3-vite', [change('M', 'server/app.js')], /cline/i);
    assertRejected('cline/3-vite', [change('M', '.github/workflows/ci.yml')], /cline/i);
  });

  it('anti/ diblokir dari server/config/constants.js, config.js, dan jest.config.js', () => {
    assertRejected('anti/7-github-actions-ci', [change('M', 'server/config/constants.js')]);
    assertRejected('anti/7-github-actions-ci', [change('M', 'server/config/config.js')]);
    assertRejected('anti/7-github-actions-ci', [change('M', 'server/jest.config.js')]);
    assertRejected('anti/7-github-actions-ci', [change('M', 'server/app.js')]);
    assertRejected('anti/7-github-actions-ci', [change('M', 'client/package.json')]);
  });

  it('docs/ tidak boleh mengubah file agent seperti server/app.js atau .github', () => {
    assertRejected('docs/constants', [change('M', 'server/app.js')], /docs/i);
    assertRejected('docs/constants', [change('M', '.github/workflows/ci.yml')], /docs/i);
    assertRejected('docs/constants', [change('M', 'README.md')], /docs/i);
  });
});

describe('root package.json ownership for anti/', () => {
  it('anti/11-eslint-prettier boleh menambah dan mengubah package.json dan package-lock.json di root', () => {
    assertAllowed('anti/11-eslint-prettier', [
      change('A', 'package.json'),
      change('A', 'package-lock.json'),
    ]);
    assertAllowed('anti/11-eslint-prettier', [
      change('M', 'package.json'),
      change('M', 'package-lock.json'),
    ]);
  });

  it('anti/11-eslint-prettier tetap ditolak untuk package.json dan package-lock.json di luar root', () => {
    assertRejected('anti/11-eslint-prettier', [change('A', 'server/package.json')]);
    assertRejected('anti/11-eslint-prettier', [change('M', 'server/package.json')]);
    assertRejected('anti/11-eslint-prettier', [change('A', 'server/package-lock.json')]);
    assertRejected('anti/11-eslint-prettier', [change('M', 'server/package-lock.json')]);
    assertRejected('anti/11-eslint-prettier', [change('A', 'client/package.json')]);
    assertRejected('anti/11-eslint-prettier', [change('M', 'client/package.json')]);
    assertRejected('anti/11-eslint-prettier', [change('A', 'client/package-lock.json')]);
    assertRejected('anti/11-eslint-prettier', [change('M', 'client/package-lock.json')]);
    assertRejected('anti/11-eslint-prettier', [change('A', 'nested/package.json')]);
    assertRejected('anti/11-eslint-prettier', [change('M', 'nested/package.json')]);
  });

  it('claude/, codex/, dan cline/ tetap ditolak untuk package.json dan package-lock.json di root', () => {
    for (const branch of ['claude/5-alert-parser', 'codex/6-calendar-rules', 'cline/3-vite']) {
      assertRejected(branch, [change('A', 'package.json')]);
      assertRejected(branch, [change('M', 'package.json')]);
      assertRejected(branch, [change('A', 'package-lock.json')]);
      assertRejected(branch, [change('M', 'package-lock.json')]);
    }
  });
});

describe('owner-only files blocked on agent prefixes', () => {
  const agentBranches = [
    'claude/1-models',
    'codex/2-market-client',
    'cline/3-vite',
    'anti/7-github-actions-ci',
  ];

  it('menolak setiap file owner-only pada keempat awalan agent', () => {
    for (const branch of agentBranches) {
      for (const filePath of OWNER_ONLY) {
        assertRejected(branch, [change('M', filePath)]);
      }
    }
  });

  it('menolak salinan aturan agent CLAUDE.md dan .clinerules/00-rules.md pada branch agent', () => {
    for (const branch of agentBranches) {
      for (const filePath of AGENT_RULE_COPIES) {
        assertRejected(branch, [change('M', filePath)]);
      }
    }
  });
});

describe('added, modified, deleted, copied, and renamed files', () => {
  it('memeriksa added, modified, dan deleted dengan aturan path yang sama', () => {
    assertAllowed('claude/5-alert-parser', [
      change('A', 'server/helpers/alertParser.js'),
      change('M', 'server/helpers/alertParser.js'),
      change('D', 'server/helpers/alertParser.js'),
    ]);
    assertRejected('claude/5-alert-parser', [change('D', 'server/market/alertRules.js')]);
  });

  it('rename lintas folder ditolak karena sumber dan tujuan sama-sama dicek', () => {
    assertRejected(
      'claude/5-alert-parser',
      [change('R', 'server/market/formatter.js', 'server/telegram/formatter.js')],
      /rename|tujuan|server\/market/i,
    );
    assertRejected(
      'codex/6-calendar-rules',
      [change('R', 'server/telegram/quoteService.js', 'server/market/quoteService.js')],
    );
  });

  it('copy lintas folder ditolak karena sumber dan tujuan sama-sama dicek', () => {
    assertRejected(
      'codex/6-calendar-rules',
      [change('C', 'server/market/alertService.js', 'server/services/alertService.js')],
    );
    assertRejected(
      'claude/5-alert-parser',
      [change('C', 'server/ai/price.js', 'server/helpers/price.js')],
    );
  });

  it('rename di dalam wilayah yang sama tetap diizinkan', () => {
    assertAllowed('claude/5-alert-parser', [
      change('R', 'server/helpers/parseAlert.js', 'server/helpers/alertParser.js'),
    ]);
    assertAllowed('codex/6-calendar-rules', [
      change('R', 'server/market/calendar.js', 'server/market/marketCalendar.js'),
    ]);
  });
});

describe('unit/integration test filename ownership', () => {
  it('claude/ boleh mengubah test file Claude dan menolak test file Codex', () => {
    assertAllowed('claude/5-alert-parser', [
      change('M', 'server/__tests__/unit/entitlementService.test.js'),
      change('M', 'server/__tests__/unit/formatter.test.js'),
      change('M', 'server/__tests__/unit/config.test.js'),
      change('M', 'server/__tests__/integration/onboarding.race.test.js'),
    ]);
    assertRejected(
      'claude/5-alert-parser',
      [change('A', 'server/__tests__/unit/quoteService.test.js')],
    );
    assertRejected(
      'claude/5-alert-parser',
      [change('A', 'server/__tests__/integration/metricsService.test.js')],
    );
  });

  it('codex/ boleh mengubah test file Codex dan menolak test file Claude', () => {
    assertAllowed('codex/6-calendar-rules', [
      change('A', 'server/__tests__/unit/quoteService.test.js'),
      change('A', 'server/__tests__/unit/aiClient.test.js'),
      change('A', 'server/__tests__/integration/historyService.test.js'),
    ]);
    assertRejected(
      'codex/6-calendar-rules',
      [change('M', 'server/__tests__/unit/entitlementService.test.js')],
    );
    assertRejected(
      'codex/6-calendar-rules',
      [change('M', 'server/__tests__/unit/formatter.test.js')],
    );
  });
});

describe('collectGitChanges', () => {
  let repoDir;

  function git(args) {
    const result = spawnSync('git', args, { cwd: repoDir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result.stdout;
  }

  before(() => {
    repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ownership-git-'));
    git(['init']);
    git(['config', 'user.email', 'ci@example.test']);
    git(['config', 'user.name', 'CI']);
    fs.mkdirSync(path.join(repoDir, 'server/telegram'), { recursive: true });
    fs.mkdirSync(path.join(repoDir, 'server/market'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'server/telegram/formatter.js'), 'formatter\n');
    fs.writeFileSync(path.join(repoDir, 'README.md'), 'readme\n');
    git(['add', '.']);
    git(['commit', '-m', 'base']);
  });

  after(() => {
    fs.rmSync(repoDir, { recursive: true, force: true });
  });

  it('mengumpulkan rename lintas folder dari git diff --name-status -M -C', () => {
    git(['checkout', '-b', 'claude/rename-smuggle']);
    git(['mv', 'server/telegram/formatter.js', 'server/market/formatter.js']);
    git(['commit', '-m', 'rename']);

    const changes = collectGitChanges({
      cwd: repoDir,
      base: 'HEAD~1',
      head: 'HEAD',
    });

    const renamed = changes.find((item) => item.status === 'R' || item.status === 'C');
    assert.ok(renamed, `expected rename/copy, got ${JSON.stringify(changes)}`);
    assert.equal(renamed.oldPath, 'server/telegram/formatter.js');
    assert.equal(renamed.path, 'server/market/formatter.js');

    const result = checkOwnership({ branch: 'claude/rename-smuggle', changes });
    assert.equal(result.ok, false);
  });

  it('diff kosong pada repo tanpa perubahan baru lolos', () => {
    const changes = collectGitChanges({
      cwd: repoDir,
      base: 'HEAD',
      head: 'HEAD',
    });
    assert.deepEqual(changes, []);
    assertAllowed('anti/7-github-actions-ci', changes);
  });
});

describe('pull_request merge-base diff', () => {
  const checkerPath = path.join(__dirname, 'check-ownership.js');
  let repoDir;
  let shaB;
  let staleTip;
  let ciEditTip;

  function git(args) {
    const result = spawnSync('git', args, { cwd: repoDir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return result.stdout.trim();
  }

  function changedPaths(changes) {
    return [...new Set(changes.flatMap((item) => [item.path, item.oldPath].filter(Boolean)))].sort();
  }

  function runChecker({ argv = [], env = {} }) {
    return spawnSync(process.execPath, [checkerPath, ...argv], {
      cwd: repoDir,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
  }

  before(() => {
    repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ownership-merge-base-'));
    git(['init', '-b', 'main']);
    git(['config', 'user.email', 'ci@example.test']);
    git(['config', 'user.name', 'CI']);
    fs.writeFileSync(path.join(repoDir, 'README.md'), 'base\n');
    git(['add', '.']);
    git(['commit', '-m', 'A']);

    git(['checkout', '-b', 'claude/test-stale']);
    fs.mkdirSync(path.join(repoDir, 'server/models'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'server/models/foo.js'), 'foo\n');
    git(['add', '.']);
    git(['commit', '-m', 'add foo model']);
    staleTip = git(['rev-parse', 'HEAD']);

    git(['checkout', 'main']);
    fs.mkdirSync(path.join(repoDir, '.github/workflows'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, '.github/workflows/ci.yml'), 'name: CI\n');
    git(['add', '.']);
    git(['commit', '-m', 'B']);
    shaB = git(['rev-parse', 'HEAD']);

    git(['checkout', '-b', 'claude/edits-ci']);
    fs.writeFileSync(path.join(repoDir, '.github/workflows/ci.yml'), 'name: CI edited\n');
    git(['add', '.']);
    git(['commit', '-m', 'edit ci']);
    ciEditTip = git(['rev-parse', 'HEAD']);
  });

  after(() => {
    fs.rmSync(repoDir, { recursive: true, force: true });
  });

  it('PR stale hanya melaporkan server/models/foo.js dan lolos ownership', () => {
    const env = {
      EVENT_NAME: 'pull_request',
      HEAD_REF: 'claude/test-stale',
      PR_BASE_SHA: shaB,
      PR_HEAD_SHA: staleTip,
    };
    const result = runChecker({ env });
    const output = `${result.stdout}\n${result.stderr}`;

    const changes = collectGitChanges({
      cwd: repoDir,
      base: shaB,
      head: staleTip,
    });
    assert.deepEqual(changedPaths(changes), ['server/models/foo.js']);
    assert.equal(changes.some((item) => item.path === '.github/workflows/ci.yml'), false);
    assert.equal(
      checkOwnership({ branch: 'claude/test-stale', changes, repoRoot: repoDir }).ok,
      true,
    );

    assert.equal(result.status, 0, output);
    assert.match(result.stdout, /Ownership check passed for claude\/test-stale/);
    assert.equal(output.includes('.github/workflows/ci.yml'), false);
  });

  it('PR yang benar-benar mengubah .github/workflows/ci.yml tetap gagal', () => {
    const env = {
      EVENT_NAME: 'pull_request',
      HEAD_REF: 'claude/edits-ci',
      PR_BASE_SHA: shaB,
      PR_HEAD_SHA: ciEditTip,
    };
    const result = runChecker({ env });
    const output = `${result.stdout}\n${result.stderr}`;

    const changes = collectGitChanges({
      cwd: repoDir,
      base: shaB,
      head: ciEditTip,
    });
    assert.equal(
      changes.some((item) => item.path === '.github/workflows/ci.yml'),
      true,
      JSON.stringify(changes),
    );
    assert.equal(
      checkOwnership({ branch: 'claude/edits-ci', changes, repoRoot: repoDir }).ok,
      false,
    );

    assert.equal(result.status, 1, output);
    assert.match(output, /\.github\/workflows\/ci\.yml/);
    assert.match(output, /not allowed to change/);
  });

  it('CLI --branch --base --head memakai merge-base saat base sudah maju', () => {
    const result = runChecker({
      argv: ['--branch', 'claude/test-stale', '--base', shaB, '--head', staleTip],
    });
    const output = `${result.stdout}\n${result.stderr}`;

    const changes = collectGitChanges({
      cwd: repoDir,
      base: shaB,
      head: staleTip,
    });
    assert.deepEqual(changedPaths(changes), ['server/models/foo.js']);

    assert.equal(result.status, 0, output);
    assert.match(result.stdout, /Ownership check passed for claude\/test-stale \(1 change/);
    assert.equal(output.includes('.github/workflows/ci.yml'), false);
  });
});
