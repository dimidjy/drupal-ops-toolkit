import { execFileSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const toolkit = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const plugin = join(toolkit, 'claude');

async function project({ profile = true } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'dops-project-'));
  await mkdir(join(dir, '.claude', 'dops'), { recursive: true });
  if (profile) await writeFile(join(dir, '.claude', 'dops', 'project.md'), 'client_dir:\n');
  return dir;
}

describe('rules hook', () => {
  it('keeps rules.md well below what Claude Code keeps from a hook (about 10 000 characters)', async () => {
    const rules = await readFile(join(plugin, 'rules.md'), 'utf8');
    expect([...rules].length).toBeLessThan(9000);
  });

  it('adds the rules only in a project with a dops profile', async () => {
    const run = (dir) =>
      execFileSync(join(plugin, 'hooks', 'rules.sh'), {
        env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
      }).toString();
    expect(run(await project())).toMatch(/^# Правила роботи/);
    expect(run(await project({ profile: false }))).toBe('');
  });
});

describe('dops.sh template', () => {
  it('runs the toolkit CLI with the config and data of the project', async () => {
    const dir = await project();
    const template = await readFile(join(plugin, 'templates', 'dops.sh'), 'utf8');
    const script = join(dir, '.claude', 'dops', 'dops.sh');
    await writeFile(
      script,
      template
        .replace('<toolkit_abs>', toolkit)
        .replace('<node_bin_dir>', dirname(process.execPath)),
    );
    await chmod(script, 0o755);
    await writeFile(
      join(dir, '.claude', 'dops', 'dops.config.yml'),
      'sites:\n  fr:\n    uri: fr.example.test\n',
    );
    const out = execFileSync('.claude/dops/dops.sh', ['check'], { cwd: dir }).toString();
    expect(out).toMatch(/1 sites/);
    expect(out).toMatch(/0 error\(s\)/);
  });
});
