import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOOK = ROOT / "claude" / "hooks" / "drush-guard.py"
spec = importlib.util.spec_from_file_location("drush_guard", HOOK)
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)

READ_ONLY = [
    'ddev drush @fr sqlq "SELECT n.nid FROM node n JOIN search_index si ON si.sid = n.nid"',
    "ddev drush @es php:eval 'echo 1;' && ls deployment-tool/tasks",
    "ddev drush updatedb:status",
    "ddev drush -l fr.ddev.site updbst",
    "cd web && ../vendor/bin/drush --uri=fr status",
    "grep -rn 'drush si' docs/",
    "ddev drush @self.es cr; ddev drush @self.es watchdog:show --count=20",
    "ddev drush deploy:hook-status",
    "ddev describe",
]
CHANGING = [
    "ddev drush @fr cim -y",
    "ddev drush -l fr updb -y",
    "cd web && ../vendor/bin/drush --uri=fr si standard",
    "ddev exec drush deploy",
    "ddev exec -s web vendor/bin/drush cset system.site name X",
    "ddev drush sqlq 'DELETE FROM cache_render'",
    "ddev drush sql:query --file=/tmp/x.sql",
    "ddev drush en devel",
    "X=1 drush pm:uninstall foo",
    "ddev import-db --file=db.sql.gz",
    "ddev snapshot restore --latest",
    "ddev drush @fr status\nddev drush @fr cim",
    "php vendor/bin/drush.php sql-drop",
]


class RiskTest(unittest.TestCase):
    def test_read_only_commands_pass(self):
        for command in READ_ONLY:
            with self.subTest(command=command):
                self.assertIsNone(guard.risk(command))

    def test_changing_commands_ask(self):
        for command in CHANGING:
            with self.subTest(command=command):
                self.assertIsNotNone(guard.risk(command))


class HookTest(unittest.TestCase):
    def run_hook(self, project, command):
        payload = {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": project}
        env = {**os.environ, "CLAUDE_PROJECT_DIR": project}
        out = subprocess.run([sys.executable, "-I", str(HOOK)], input=json.dumps(payload),
                             capture_output=True, text=True, env=env, check=True)
        return out.stdout.strip()

    def test_asks_only_in_a_dops_project(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(self.run_hook(tmp, "ddev drush cim -y"), "")
            Path(tmp, ".claude", "dops").mkdir(parents=True)
            Path(tmp, ".claude", "dops", "project.md").write_text("client_dir:\n")
            out = json.loads(self.run_hook(tmp, "ddev drush cim -y"))["hookSpecificOutput"]
            self.assertEqual(out["permissionDecision"], "ask")
            self.assertIn("drush cim", out["permissionDecisionReason"])
            self.assertEqual(self.run_hook(tmp, "ddev drush status"), "")


if __name__ == "__main__":
    unittest.main()
