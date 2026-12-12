import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const script = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'claude',
  'scripts',
  'git-check.sh',
);

let repo;
const git = (...args) => execFileSync('git', args, { cwd: repo }).toString().trim();
const write = (name, text) => writeFile(join(repo, name), text);
const check = (...args) =>
  execFileSync('sh', [script, ...args], { cwd: repo })
    .toString()
    .trim();

beforeAll(async () => {
  repo = await mkdtemp(join(tmpdir(), 'dops-git-check-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'test');
  await write('a.txt', 'one\ntwo\nthree\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('checkout', '-qb', 'develop');
  await write('a.txt', 'one\nTWO\nthree\n');
  git('commit', '-qam', 'T-1 : change two');
  await write('b.txt', 'new\n');
  git('add', '.');
  git('commit', '-qm', 'T-2 : add b');
  git('checkout', '-q', 'main');
  git('checkout', '-q', 'develop~1', '--', 'a.txt');
  git('commit', '-qm', 'Release : T-1');
  git('checkout', '-qb', 'ticket/conflict', 'main~1');
  await write('a.txt', 'one\nzwei\nthree\n');
  git('commit', '-qam', 'T-3 : other change');
  git('checkout', '-q', 'main');
});

describe('git-check.sh', () => {
  it('finds a squashed release by content, where --contains does not', () => {
    const t1 = git('log', 'develop', '--format=%H', '--grep=T-1');
    const t2 = git('log', 'develop', '--format=%H', '--grep=T-2');
    expect(git('branch', '--contains', t1)).not.toContain('main');
    expect(check('in-prod', 'main', t1, t2)).toBe(`${t1} in-prod\n${t2} not-in-prod`);
  });

  it('tells clean merges from conflicts without merge-tree --write-tree', () => {
    expect(check('merges', 'main', 'develop', 'ticket/conflict')).toBe(
      'develop clean\nticket/conflict conflicts: a.txt',
    );
  });

  it('leaves the repository untouched', () => {
    expect(git('status', '--porcelain')).toBe('');
    expect(git('rev-parse', '--abbrev-ref', 'HEAD')).toBe('main');
  });
});
