'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', 'workflows', 'ci.yml');

function readWorkflow() {
  assert.equal(fs.existsSync(workflowPath), true, 'ci.yml must exist');
  return fs.readFileSync(workflowPath, 'utf8');
}

describe('CI workflow contract', () => {
  it('memakai nama check yang stabil untuk required_status_checks', () => {
    const yaml = readWorkflow();
    assert.match(yaml, /name:\s*Ownership Check/);
    assert.match(yaml, /name:\s*Server Test & Coverage/);
    assert.match(yaml, /name:\s*Lint & Frontend/);
  });

  it('permissions contents: read dan trigger PR/push yang diminta', () => {
    const yaml = readWorkflow();
    assert.match(yaml, /permissions:\s*\n\s*contents:\s*read/);
    assert.match(yaml, /pull_request:/);
    assert.match(yaml, /branches:\s*\[main\]|branches:\s*\n\s*-\s*main/);
    assert.match(yaml, /claude\/\*\*/);
    assert.match(yaml, /codex\/\*\*/);
    assert.match(yaml, /cline\/\*\*/);
    assert.match(yaml, /anti\/\*\*/);
    assert.match(yaml, /docs\/\*\*/);
  });

  it('tidak menyisipkan head_ref atau ref_name langsung ke perintah run', () => {
    const yaml = readWorkflow();
    const runBlocks = yaml.split(/^\s*run:\s*[|>]?\s*$/m).slice(1);
    const inlineRuns = [...yaml.matchAll(/^\s*run:\s+(?!\|)(?!>).+$/gm)].map((match) => match[0]);
    const combined = `${runBlocks.join('\n')}\n${inlineRuns.join('\n')}`;
    assert.equal(combined.includes('${{ github.head_ref }}'), false);
    assert.equal(combined.includes('${{ github.ref_name }}'), false);
  });

  it('menjalankan tes checker, Postgres, DATABASE_URL_TEST, dan tanpa forceExit', () => {
    const yaml = readWorkflow();
    assert.match(yaml, /node --test/);
    assert.match(yaml, /postgres:/);
    assert.match(yaml, /DATABASE_URL_TEST/);
    assert.match(yaml, /npm run test:unit/);
    assert.match(yaml, /npm run test:integration/);
    assert.match(yaml, /npm run test:e2e/);
    assert.match(yaml, /npm run test:coverage/);
    assert.equal(yaml.includes('--forceExit'), false);
  });

  it('memakai Node.js 20 di ketiga job sesuai SPEC.md §9', () => {
    const yaml = readWorkflow();
    const versions = [...yaml.matchAll(/node-version:\s*['"]?(\d+)/g)].map((match) => match[1]);
    assert.deepEqual(versions, ['20', '20', '20']);
    assert.equal(yaml.includes("node-version: '22'"), false);
    assert.equal(yaml.includes('node-version: "22"'), false);
  });

  it('menjalankan checker dari origin/main agar PR tidak bisa bypass skripnya sendiri', () => {
    const yaml = readWorkflow();
    assert.match(yaml, /git cat-file -e origin\/main:\.github\/scripts\/check-ownership\.js/);
    assert.match(yaml, /git show origin\/main:\.github\/scripts\/check-ownership\.js/);
    assert.match(yaml, /RUNNER_TEMP/);
    assert.match(yaml, /node "\$TMP_SCRIPT"/);
    assert.match(yaml, /[Bb]ootstrap/);
    assert.match(yaml, /node \.github\/scripts\/check-ownership\.js/);
    assert.match(yaml, /node --test \.github\/scripts\/\*\.test\.js/);
    assert.match(yaml, /rm -f/);
    assert.equal(yaml.includes('git checkout origin/main'), false);
    assert.equal(yaml.includes('git checkout main'), false);
  });

  it('lint root sungguhan dan frontend tetap jujur jika client belum ada', () => {
    const yaml = readWorkflow();
    const lintFrontend = yaml.slice(yaml.indexOf('name: Lint & Frontend'));
    assert.match(lintFrontend, /npm ci --ignore-scripts/);
    assert.match(lintFrontend, /npm run lint/);
    assert.match(lintFrontend, /npm run format:check/);
    assert.match(lintFrontend, /continue-on-error:\s*true/);
    assert.match(lintFrontend, /warning-only until formatted in dedicated PRs/);
    assert.equal(lintFrontend.includes('lint is not configured yet'), false);
    assert.match(yaml, /client\/ is not configured yet|client\/ belum dikonfigurasi/i);
    assert.match(yaml, /client\/package\.json/);
  });

  it('client/ menjalankan npm ci paling banyak sekali', () => {
    const yaml = readWorkflow();
    const lintFrontend = yaml.slice(yaml.indexOf('name: Lint & Frontend'));
    assert.ok(lintFrontend.length > 0, 'Lint & Frontend job must exist');

    const lintStepStart = lintFrontend.indexOf('Install root lint dependencies');
    const frontendStepStart = lintFrontend.indexOf('Frontend install/build/test if client exists');
    assert.ok(lintStepStart >= 0);
    assert.ok(frontendStepStart > lintStepStart);

    const lintStep = lintFrontend.slice(lintStepStart, frontendStepStart);
    const frontendStep = lintFrontend.slice(frontendStepStart);

    assert.equal(lintStep.includes("targets.push('client')"), false);
    assert.equal(lintStep.includes('cwd: \'client\''), false);
    assert.equal(lintStep.includes('working-directory: client'), false);
    assert.equal((frontendStep.match(/\['ci'\]|npm ci/g) || []).length, 1);
    assert.match(lintFrontend, /client\/ is not configured yet/);
    assert.match(lintStep, /run: npm run lint/);
    const lintOnly = lintStep.slice(lintStep.indexOf('name: Lint\n'), lintStep.indexOf('name: Format check'));
    assert.equal(lintOnly.includes('continue-on-error'), false);
    assert.match(lintStep.slice(lintStep.indexOf('name: Format check')), /continue-on-error:\s*true/);
  });
});
