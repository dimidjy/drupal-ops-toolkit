import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertReadOnlySpecs, playwrightConfig, runSuite, suiteRoot } from '../src/runner.js';

const testDir = join(import.meta.dirname, 'fixtures', 'suite');

describe('playwrightConfig', () => {
  it('points Playwright at the suite and the run folder', () => {
    const source = playwrightConfig(
      {
        testDir,
        baseUrl: 'https://shop.ddev.site',
        retries: 0,
        workers: 1,
        timeoutSeconds: 5,
        environments: {},
      },
      '/runs/1',
      { username: 'qa', password: 'x' },
    );
    expect(source).toContain('"baseURL": "https://shop.ddev.site"');
    expect(source).toContain('"outputFile": "/runs/1/results.json"');
    expect(source).toContain('"httpCredentials"');
  });
});

describe.skipIf(!existsSync(chromium.executablePath()))('runSuite', () => {
  /** @type {import('node:http').Server} */
  let server;
  let baseUrl = '';
  let aboutTitle = 'About the shop';
  let posts = 0;

  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.method === 'POST') posts += 1;
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(`<h1>${req.url === '/about' ? aboutTitle : 'Home'}</h1>`);
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
  });

  afterAll(() => new Promise((resolve) => server.close(() => resolve(undefined))));

  const suite = () => ({
    testDir,
    baseUrl,
    retries: 0,
    workers: 1,
    timeoutSeconds: 15,
    environments: {},
  });

  it('reports a passing suite', async () => {
    const outputDir = await mkdtemp(join(tmpdir(), 'dops-ui-'));
    const run = await runSuite('smoke', suite(), { outputDir });
    expect(run.status).toBe('passed');
    expect(run.stats).toMatchObject({ passed: 2, failed: 0 });
    expect(existsSync(join(run.reportDir, 'index.html'))).toBe(true);
  }, 120_000);

  it('runs one file against an environment and passes the URL list', async () => {
    const outputDir = await mkdtemp(join(tmpdir(), 'dops-ui-'));
    const run = await runSuite(
      'smoke',
      { ...suite(), baseUrl: 'http://127.0.0.1:9', environments: { local: baseUrl } },
      {
        outputDir,
        testFile: 'pages.spec.js',
        environment: 'local',
        urls: ['/a', '/b'],
        browser: 'mobile',
      },
    );
    expect(run).toMatchObject({
      status: 'passed',
      testFile: 'pages.spec.js',
      environment: 'local',
      baseUrl,
      browser: 'mobile',
    });
    await expect(
      runSuite('smoke', suite(), { outputDir, testFile: '../../etc/passwd' }),
    ).resolves.toMatchObject({ status: 'error', error: expect.stringMatching(/No test file/) });
  }, 120_000);

  it('can be cancelled', async () => {
    const outputDir = await mkdtemp(join(tmpdir(), 'dops-ui-'));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 300);
    const run = await runSuite('smoke', suite(), { outputDir, signal: controller.signal });
    expect(run.status).toBe('cancelled');
  }, 60_000);

  it('runs a read-only suite kept outside the toolkit and blocks posts', async () => {
    const outputDir = await mkdtemp(join(tmpdir(), 'dops-ui-'));
    const external = await mkdtemp(join(tmpdir(), 'dops-specs-'));
    await writeFile(
      join(external, 'ticket.spec.js'),
      [
        "import { expect, test } from '@dops/ui-tests/readonly';",
        '',
        "test('reads the page but cannot post', async ({ page }) => {",
        "  await page.goto('/');",
        "  await expect(page.locator('h1')).toHaveText('Home');",
        '  const result = await page.evaluate(() =>',
        "    fetch('/save', { method: 'POST' }).then((r) => r.status).catch(() => 'blocked'),",
        '  );',
        "  expect(result).toBe('blocked');",
        '});',
        '',
      ].join('\n'),
    );
    posts = 0;
    const run = await runSuite(
      'qa',
      { ...suite(), testDir: external, readOnly: true, readOnlyAllow: [] },
      { outputDir, testFile: 'ticket.spec.js' },
    );
    expect(run.status).toBe('passed');
    expect(posts).toBe(0);
  });

  it('lists failing tests with their first error line', async () => {
    aboutTitle = 'Our story';
    const outputDir = await mkdtemp(join(tmpdir(), 'dops-ui-'));
    const run = await runSuite('smoke', suite(), { outputDir });
    expect(run.status).toBe('failed');
    expect(run.failures).toHaveLength(1);
    expect(run.failures[0]).toMatchObject({ title: 'pages › about mentions the shop' });
    expect(run.failures[0]?.error).toMatch(/toHaveText/);
  }, 120_000);
});

describe('read-only suites', () => {
  it('accepts specs that use the read-only module and refuses the others', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dops-ro-'));
    await writeFile(join(dir, 'ok.spec.js'), "import { test } from '@dops/ui-tests/readonly';\n");
    await writeFile(join(dir, 'raw.spec.js'), "import { test } from '@playwright/test';\n");
    await expect(assertReadOnlySpecs(dir, ['ok.spec.js'])).resolves.toBeUndefined();
    await expect(assertReadOnlySpecs(dir, ['raw.spec.js'])).rejects.toThrow('read-only suite');
  });

  it('expands ~ in the suite folder', () => {
    expect(suiteRoot({ testDir: '~/qa' })).toBe(join(process.env.HOME ?? '', 'qa'));
  });
});

describe('run options', () => {
  it('maps browsers to Playwright settings', async () => {
    const { browserSettings } = await import('../src/runner.js');
    expect(browserSettings('firefox')).toEqual({ browserName: 'firefox' });
    expect(browserSettings('mobile')).toMatchObject({
      isMobile: true,
      defaultBrowserType: 'chromium',
    });
  });

  it('lists the spec files of a suite', async () => {
    const { listTestFiles } = await import('../src/runner.js');
    const suite = {
      testDir,
      baseUrl: 'https://a.test',
      retries: 0,
      workers: 1,
      timeoutSeconds: 5,
      environments: {},
    };
    expect(await listTestFiles(suite)).toEqual(['pages.spec.js']);
  });
});
