# dops: Claude Code plugin

Skills I use with Claude Code on Drupal projects. They sit on top of the
toolkit (`dops visual` for screenshots) and read everything project-specific
from a profile file in the project, so the plugin itself stays generic.

| Skill                                       | What it does                                                                                                                                                                                                          |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dops:setup`                               | Connects a project: profile, client workspace, `CLAUDE.local.md`, git exclude, secrets file, visual URL set                                                                                                           |
| `dops:brief`                                | A ticket's context in the client workspace: verbatim sources and a short brief (ask, why, who decides)                                                                                                                |
| `/dops:conventions`                         | How code is written in the client's projects, with example paths, into `conventions.md`                                                                                                                               |
| `dops:task-history`                         | Why something behaves as it does: ticket chain, commits, verdict (bug or changed requirement)                                                                                                                         |
| `dops:jira-fetch`                           | Read-only Jira tickets and epics as markdown, with every comment                                                                                                                                                      |
| `dops:ticket-recap`                         | What a finished ticket changed, from git history, as an English report                                                                                                                                                |
| `dops:drush-command-audit`                  | Risk review of a custom drush command before it runs outside local                                                                                                                                                    |
| `dops:deploy-prep`                          | Builds the ticket branch from the production base as one commit, resolves conflicts, lists deploy steps                                                                                                               |
| `dops:task-report`                          | Chat-ready English report with a fixed shape and a Deploy info block, screenshots and a diagram                                                                                                                       |
| `dops:ticket-triage`                        | A list of tickets at once: one read-only agent per ticket in parallel, then one summary saved to the client workspace                                                                                                 |
| `dops:ticket-estimate`                      | Solutions and a step-by-step estimate from the ticket, history, code and the local site; chat summary                                                                                                                 |
| `dops:ticket-diagram`                       | Small Mermaid diagrams of what a ticket changes, rendered to PNG and checked                                                                                                                                          |
| `dops:prod-readonly-check`                  | Anonymous read-only look at production pages (scripts, cookies, redirects), only on explicit request                                                                                                                  |
| `dops:pipelines`                            | Writes pipeline and environment files by the project's rules and checks them with a dry run                                                                                                                           |
| `dops:test-content`                         | Test pages and redirects on non-production environments through the back office                                                                                                                                       |
| `dops:qa-start`, `dops:qa-check`            | QA agent in the background at the start of a ticket: baseline (desktop, mobile) on the branch's test environment and read-only tests; after your deploy, a retest from the saved manifest with diff, tests and triage |
| `/dops:ticket-start`, `/dops:ticket-finish` | Run the skills above as one flow at the start and the end of a ticket (start: brief, history, baseline)                                                                                                               |
| `dops:drupal-gotchas`                       | Known fixes for caches, Varnish, patches, config imports and Playwright                                                                                                                                               |

My skills are written in Ukrainian, the language I work in. Everything they
produce (code, commits, reports) is in English.

Viewing a test environment to reproduce a bug needs no approval:
[scripts/view-test-env.cjs](scripts/view-test-env.cjs), run through `.claude/dops/node.sh`, opens a page with
the environment's HTTP auth (and back-office login with `--login`) from the
env file, blocks every host outside `remote_allowed_hosts` and prints the
status, final URL and an optional `--eval` result or screenshot. It never
saves forms. With `browser_cdp_url` in the profile it uses an already
running browser.

## Drupal knowledge

Reference skills that Claude loads when the task calls for them. They are
third-party, copied unchanged; sources and licenses are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

| Skill                                  | When it helps                                                                       |
| -------------------------------------- | ----------------------------------------------------------------------------------- |
| `dops:drupal-at-your-fingertips`       | Core API: services, hooks, plugins, entities, forms, routes, Twig, caching, queries |
| `dops:drupal-config-mgmt`              | Exporting and importing config, Config Split, single config objects                 |
| `dops:drupal-config-reconcile`         | Config drift between local and a deployed environment, item by item                 |
| `dops:drupal-contrib-mgmt`             | Contrib updates, Composer patches, major upgrades, contributing back                |
| `dops:drupal-deploy-safety`            | Update hooks, deploy order, what passes locally and breaks on deploy                |
| `dops:drupal-ddev`                     | DDEV commands, databases, Xdebug, recovery                                          |
| `dops:drupal-testing`                  | PHPUnit and DTT, bootstrap levels, regression tests                                 |
| `dops:drupal-performance`              | Query counts, cache metadata, slow pages                                            |
| `dops:drupal-views-patterns`           | Views mechanics, and when not to use a View                                         |
| `dops:drupal-api-endpoints`            | Custom endpoints, webhooks, JSON:API filters                                        |
| `dops:drupal-search-api`               | Search API indexes, boosting, Solr                                                  |
| `dops:drupal-simple-oauth`             | OAuth2 tokens, scopes, permissions                                                  |
| `dops:drupal-mail`                     | Mail locally and in production                                                      |
| `dops:ivangrynenko-cursorrules-drupal` | Security by OWASP category                                                          |

Their examples use other hosting (Pantheon, Acquia) and remote commands. The
project profile and [rules.md](rules.md) win over them.

## Install in a project

The toolkit is cloned once per project, next to the code, and kept out of the
project's git:

```bash
cd ~/projects/<project>
git clone https://github.com/dimidjy/drupal-ops-toolkit.git
claude plugin marketplace add ./drupal-ops-toolkit
claude plugin install dops@drupal-ops-toolkit --scope local
```

With DDEV in Mutagen mode the whole project folder is synced into the web
container, the toolkit and its `node_modules` included (about 15k files). If
that is too much, clone the toolkit outside the project and pass its path to
`/dops:setup`; Claude Code then asks once before it loads `rules.md` from there.

Then, in Claude Code, run `/dops:setup`. It creates, all outside git:

- `.claude/dops/project.md`: the project profile (tracker, branches, deploy commands, local sites)
- `CLAUDE.local.md`: imports [rules.md](rules.md) and the profile into every session
- `~/.config/dops/<project>.env`: the project's secrets, the one file read by the skills, the CLI and the dashboard (`envFile` in `dops.config.yml`), never printed
- `drupal-ops-toolkit/dops.config.yml`: the URL set used by the visual skills
- `.claude/dops/node.sh`: the same Node for toolkit scripts such as `view-test-env.cjs`
- `.claude/settings.local.json` (merged, nothing removed): the client workspace as a working directory and allow rules for the dops skills, scripts, git reads and `ddev drush`, so skills and parallel agents run without prompts in Accept Edits mode; database and config changes and `git push` still ask, `reset --hard` and `git clean` are denied
- `.claude/dops/dops.sh`: how the skills run the CLI. It changes into the toolkit folder by itself, so the session stays in the project root, and puts a Node version that fits the toolkit first on the PATH

and adds `drupal-ops-toolkit/`, `.claude/` and `CLAUDE.local.md` to
`.git/info/exclude`.

It also creates the client workspace, one per client and shared by all of
its sites (default `~/work/<client>/ops`, a private git repository of its
own): people, glossary, decisions, code conventions and a folder per ticket
with its brief and sources. A SessionStart hook of the plugin
([hooks/client-context.sh](hooks/client-context.sh)) adds the conventions,
people and glossary to every session of a project that has a profile, so no
approval for files outside the project is needed. Claude Code keeps only about
10 000 characters of a session-start hook in the context, so the hook adds the
files in that order while they fit in 9.4 KB and names the rest with their path.
A PreToolUse hook ([hooks/drush-guard.py](hooks/drush-guard.py)) asks before
drush and ddev commands that change the database, config or modules. It reads
the actual drush subcommand, so read-only commands are not caught by a
substring the way permission globs like `Bash(*drush* si*)` were. Templates:
[templates/client/](templates/client/), [templates/brief.md](templates/brief.md).

Updates: `git -C drupal-ops-toolkit pull`, then `/reload-plugins` or a new session.

## Rules for this folder

Third-party skills stay unchanged; my own notes on the same topics go into
`drupal-gotchas` or a skill of my own. Nothing about a client or a project goes into tracked files here: no names,
domains, ticket keys, people or credentials. Project values belong in the
profile; secrets in the env file. Examples use `example.com` and `SHOP-123`.
