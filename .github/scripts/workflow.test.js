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
    assert.match(yaml, /node-version:\s*['"]?22/);
  });

  it('lint dan frontend bersifat kondisional dan jujur jika belum dikonfigurasi', () => {
    const yaml = readWorkflow();
    assert.match(yaml, /lint is not configured yet|lint belum dikonfigurasi/i);
    assert.match(yaml, /client\/ is not configured yet|client\/ belum dikonfigurasi/i);
    assert.match(yaml, /client\/package\.json/);
  });
});
