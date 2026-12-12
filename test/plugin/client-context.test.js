import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const hook = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'claude',
  'hooks',
  'client-context.sh',
);

async function project(files) {
  const root = await mkdtemp(join(tmpdir(), 'dops-hook-'));
  const client = join(root, 'client');
  await mkdir(join(root, 'proj', '.claude', 'dops'), { recursive: true });
  await mkdir(client);
  await writeFile(join(root, 'proj', '.claude', 'dops', 'project.md'), `client_dir: ${client}\n`);
  for (const [name, text] of Object.entries(files)) {
    await writeFile(join(client, `${name}.md`), text);
  }
  return join(root, 'proj');
}

function run(dir) {
  return execFileSync('sh', [hook], {
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
  }).toString();
}

describe('client-context hook', () => {
  it('adds all client files when they fit', async () => {
    const out = run(await project({ conventions: '# C\n', people: '# P\n', glossary: '# G\n' }));
    expect(out.match(/<dops-client-file /g)).toHaveLength(3);
    expect(out).not.toContain('not loaded');
  });

  it('stays under the session-start limit and names the files left out', async () => {
    const out = run(
      await project({
        conventions: `# C\n${'c'.repeat(8400)}\n`,
        people: `# P\n${'p'.repeat(2800)}\n`,
        glossary: '# G\n',
      }),
    );
    expect(Buffer.byteLength(out)).toBeLessThanOrEqual(9400);
    expect(out).toContain('ccc');
    expect(out).not.toContain('ppp');
    expect(out).toMatch(/not loaded at start-up.*people\.md \(3 KB\)/);
    expect(out).toContain('# G');
  });

  it('keeps the smaller files when conventions alone is too big', async () => {
    const out = run(await project({ conventions: 'x'.repeat(12000), people: '# P\n' }));
    expect(Buffer.byteLength(out)).toBeLessThanOrEqual(9400);
    expect(out).toContain('# P');
    expect(out).toMatch(/conventions\.md \(12 KB\)/);
  });

  it('prints nothing without a profile', async () => {
    expect(run(join(tmpdir(), 'dops-no-such-project'))).toBe('');
  });
});
