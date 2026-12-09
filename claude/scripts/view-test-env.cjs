#!/usr/bin/env node
'use strict';

/**
 * Opens a page of a test environment for viewing only, with the HTTP auth and
 * back-office credentials of the dops env file, and prints what it saw as JSON.
 *
 * Usage (from the project root):
 *   node <toolkit>/claude/scripts/view-test-env.cjs <url> [--env <name>] [--login]
 *     [--eval <js expression>] [--screenshot <file>] [--viewport 1440x900] [--wait <ms>]
 *
 * Reads .claude/dops/project.md: env_file, remote_allowed_hosts, browser_cdp_url.
 * Credentials: <ENV>_HTTP_USER/_HTTP_PASS/_BO_USER/_BO_PASS, then TEST_*.
 * Requests to hosts outside remote_allowed_hosts are aborted.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require(path.join(__dirname, '..', '..', 'node_modules', 'playwright'));

function readProfile(file) {
  const values = {};
  if (!fs.existsSync(file)) return values;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = raw.match(/^([a-z_]+):\s*(.*)$/);
    if (m) values[m[1]] = m[2].trim();
  }
  return values;
}

function findProfile() {
  const rel = path.join('.claude', 'dops', 'project.md');
  let dir = process.cwd();
  for (;;) {
    if (fs.existsSync(path.join(dir, rel))) return path.join(dir, rel);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.join(__dirname, '..', '..', '..', rel);
}

function readEnvFile(file) {
  const values = {};
  if (!file || !fs.existsSync(file)) return values;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    let value = line.slice(i + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    values[
      line
        .slice(0, i)
        .replace(/^export\s+/, '')
        .trim()
    ] = value;
  }
  return values;
}

function parseArgs(argv) {
  const args = { viewport: '1440x900', wait: 2000 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--login') args.login = true;
    else if (['--env', '--eval', '--screenshot', '--viewport', '--wait'].includes(a))
      args[a.slice(2)] = argv[++i];
    else if (!args.url) args.url = a;
  }
  return args;
}

const expandHome = (p) => (p && p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);
const globToRegExp = (glob) =>
  new RegExp('^' + glob.trim().replace(/\./g, '\\.').replace(/\*/g, '[^/]*') + '$', 'i');

(async () => {
  const args = parseArgs(process.argv.slice(2));
  const profile = readProfile(findProfile());
  const env = readEnvFile(expandHome(profile.env_file));
  const allowed = (profile.remote_allowed_hosts || '')
    .split(',')
    .filter((h) => h.trim())
    .map(globToRegExp);
  const fail = (message) => {
    console.log(JSON.stringify({ error: message }));
    process.exit(2);
  };
  if (!args.url)
    fail(
      'usage: view-test-env.cjs <url> [--env <name>] [--login] [--eval <js>] [--screenshot <file>]',
    );
  if (!allowed.length) fail('remote_allowed_hosts is empty in .claude/dops/project.md');
  const isAllowed = (u) => {
    if (/^(data|blob|about):/.test(u)) return true;
    try {
      return allowed.some((re) => re.test(new URL(u).hostname));
    } catch {
      return false;
    }
  };
  if (!isAllowed(args.url)) fail('the URL is not on remote_allowed_hosts');

  const prefix = args.env ? args.env.toUpperCase().replace(/-/g, '_') + '_' : '';
  const pick = (name) => (prefix && env[prefix + name]) || env['TEST_' + name] || '';
  const origin = new URL(args.url).origin;
  const [width, height] = args.viewport.split('x').map(Number);
  const cdp = profile.browser_cdp_url;
  const browser = cdp
    ? await chromium.connectOverCDP(cdp)
    : await chromium.launch({ headless: false });
  const httpUser = pick('HTTP_USER');
  const context = await browser.newContext({
    viewport: { width, height },
    ...(httpUser
      ? { httpCredentials: { username: httpUser, password: pick('HTTP_PASS'), origin } }
      : {}),
  });
  const blocked = new Set();
  await context.route('**/*', (route) => {
    const u = route.request().url();
    if (isAllowed(u)) return route.continue();
    try {
      blocked.add(new URL(u).hostname);
    } catch {
      blocked.add(u.slice(0, 40));
    }
    return route.abort();
  });

  const result = { url: args.url };
  const page = await context.newPage();
  try {
    if (args.login) {
      const user = pick('BO_USER');
      const pass = pick('BO_PASS');
      if (!user || !pass)
        throw new Error('no BO_USER/BO_PASS for this environment in the env file');
      await page.goto(origin + '/user/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
      const form = page.locator('form#user-login-form');
      await form.locator('input[name="name"]').click();
      await page.keyboard.type(user, { delay: 30 });
      await form.locator('input[name="pass"]').click();
      await page.keyboard.type(pass, { delay: 30 });
      await page.mouse.move(200, 200);
      await page.mouse.move(420, 320, { steps: 12 });
      await Promise.all([
        page.waitForLoadState('domcontentloaded'),
        form.locator('[data-drupal-selector="edit-submit"]').first().click(),
      ]);
      await page.waitForTimeout(2000);
      result.loggedIn = await page.evaluate(() =>
        globalThis.document.body.classList.contains('user-logged-in'),
      );
      if (!result.loggedIn)
        throw new Error('back-office login refused; not retried (failed logins lock the account)');
    }
    const response = await page.goto(args.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(Number(args.wait));
    result.status = response && response.status();
    result.finalUrl = page.url();
    result.title = await page.title();
    if (args.eval) result.eval = await page.evaluate(args.eval);
    if (args.screenshot) {
      await page.screenshot({ path: args.screenshot, fullPage: true });
      result.screenshot = path.resolve(args.screenshot);
    }
  } catch (e) {
    result.error = String(e).split('\n')[0].slice(0, 300);
  } finally {
    result.blockedHosts = [...blocked];
    await context.close();
    if (!cdp) await browser.close();
  }
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.error ? 1 : 0);
})();
