---
name: setup
description: Підключити dops до Drupal-проєкту - профіль проєкту, тека клієнта, CLAUDE.local.md з правилами, git exclude, файл секретів і URL set для візуальних перевірок. Лише за явною командою /dops:setup.
argument-hint: '[шлях до toolkit, за замовчуванням drupal-ops-toolkit]'
disable-model-invocation: true
---

Аргументи: $ARGUMENTS

# Setup

Мета: щоб усі skills `dops:*` працювали в цьому проєкті, нічого з проєкту не потрапило в git, а нічого клієнтського не потрапило в toolkit.

## Правила

- Нічого не комітити. Усе, що створює цей skill, або виключене з git проєкту, або ігнорується toolkit.
- У файли toolkit, які відстежує git, не записуй нічого про проєкт. Дозволені лише ignored-файли toolkit: `dops.config.yml`, `.env`, `.dops/`.
- Не перезаписуй наявні файли без моєї згоди: спершу покажи, що там є.
- Секрети не заповнюй і не питай у чаті: лише створи порожній файл і скажи, які ключі заповнити.
- Мережа (`npm install`, `playwright install`) лише з моєї згоди.

## Кроки

1. **Toolkit.** Шлях з аргументу або `drupal-ops-toolkit/` у корені проєкту. Перевір, що там є `claude/.claude-plugin/plugin.json`.
2. **Git exclude.** Додай у `.git/info/exclude` проєкту рядки, яких там ще немає: `drupal-ops-toolkit/`, `.claude/`, `CLAUDE.local.md`. Перевір через `git status --short`, що вони зникли зі списку.
3. **Профіль.** Створи `.claude/dops/project.md` з `${CLAUDE_PLUGIN_ROOT}/templates/project.md`. Заповни те, що видно з репозиторію:
   - `prod_base`: гілка, з якої йде production. `origin/HEAD` нею бути не зобов'язаний (буває гілкою за замовчуванням іншого процесу). Покажи кандидатів (`origin/HEAD`, `origin/main`, `origin/master`, гілки з релізними комітами чи тегами: `git log -20 --format=%s <гілка>`) і, якщо це не однозначно, спитай;
   - `dev_branch`: усі активні гілки розробки (кількість комітів за `git log <гілка> --since=60.days`), через кому, першою основна. Якщо їх кілька, спитай, яка основна;
   - `local_ddev_name`, `ddev_config_file`: `.ddev/config.yaml`;
   - `local_sites`: аліаси з `drush/sites/*.site.yml` або `web/sites/sites.php`, лише ті, що я назву для перевірок;
   - `theme_dir`, `compiled_assets`, `theme_build`, `theme_node`: кастомна тема, її `package.json`, lock-файл і `.nvmrc`. Якщо lock-файлів два (`yarn.lock` і `package-lock.json`) або версії з `.nvmrc` немає локально (`node -v`, `~/.nvm/versions/node/`), спитай, як тему збирають насправді;
   - `custom_commands_dir`, `task_commands`: де лежать кастомні drush-команди;
   - `db_core_major`: major `drupal/core` у `composer.lock` основної dev-гілки.

   Команди деплою (`deploy_default`, `deploy_config_import`, `deploy_form_or_view_display_import_prefix`, `deploy_task_command`, `deploy_one_site`) з коду майже ніколи не видно повністю. Збери підказки (обгортки drush у корені, README і docs модулів оновлень чи деплою, CI, `drush.services.yml`) і спитай мене, запропонувавши знайдене як варіант.

   `tracker_url` бери з `JIRA_URL` в `env_file`, якщо він там уже є. Решту (`client_dir`, `chat_source`, `tracker_url`, якщо його не знайдено, `ticket_key_pattern`, `report_greeting`, `report_dir`, середовища) теж спитай через AskUserQuestion (до 4 питань за раз). Покажи таблицю: ключ, значення, звідки взято, впевненість.

4. **Тека клієнта.** Одна на клієнта, спільна для всіх його сайтів: `client_dir` (за замовчуванням `~/work/<client>/ops`). Якщо такої ще немає, створи її з `${CLAUDE_PLUGIN_ROOT}/templates/client/` (з прихованими файлами) і зроби `git init` без remote. Якщо є (інший сайт того самого клієнта), нічого не перезаписуй, лише допиши цей проєкт у її `README.md`. Тека клієнта ніколи не всередині репозиторію проєкту чи toolkit.
5. **Правила.** Створи `CLAUDE.local.md` у корені проєкту з `${CLAUDE_PLUGIN_ROOT}/templates/CLAUDE.local.md`. Якщо toolkit лежить не в `drupal-ops-toolkit/`, заміни шлях у першому рядку. Якщо файл уже є, лише додай рядки `@...`, яких бракує, а рядки `@<client_dir>/...` прибери: `conventions.md`, `people.md` і `glossary.md` теки клієнта додає в кожну сесію hook плагіна (`hooks/client-context.sh`), без запиту дозволу.
6. **Секрети.** Один файл на проєкт для всього: CLI, dashboard, `dops-ai` і skills. Якщо `env_file` не існує, створи його з `${CLAUDE_PLUGIN_ROOT}/templates/project.env.example` з правами `600`. Скажи, які ключі заповнити.
7. **Конфіг toolkit.** Якщо `<toolkit>/dops.config.yml` немає, створи його з `<toolkit>/examples/dops.config.example.yml`. Залиш лише те, що стосується проєкту, першим рядком вкажи `envFile: <env_file>` і додай URL set для `visual_set`:
   ```yaml
   envFile: ~/.config/dops/<project>.env
   visual:
     cacheBust: true
     hide: ['.messages']
     urlSets:
       local:
         baseUrl: https://<local-site>.ddev.site
         paths: [/]
   ```
   Для кількох локальних сайтів зроби окремий URL set на кожен або спитай, який основний. Для QA кожен URL set отримує `environments` з адресами цього сайту на кожному середовищі з `remote_test_envs` і `httpAuth` (`TEST_HTTP_USER`, `TEST_HTTP_PASS`), а `uiTests.suites` — набір `qa-<site>` на кожен сайт:
   ```yaml
   uiTests:
     suites:
       qa-<site>:
         testDir: <client_dir абсолютним шляхом>/qa/<site>
         baseUrl: https://<local-site>.ddev.site
         readOnly: true
         environments: { <env>: https://<site on env> }
         httpAuth: { usernameEnv: TEST_HTTP_USER, passwordEnv: TEST_HTTP_PASS }
   ```
   Створи порожні теки `<client_dir>/qa/<site>/`. У профілі заповни `qa_env_by_branch` (яка dev-гілка деплоїться на яке тестове середовище; спитай) і `qa_viewports`.
8. **Запуск CLI.** Створи `.claude/dops/dops.sh` з `${CLAUDE_PLUGIN_ROOT}/templates/dops.sh` з правами `755`: `<toolkit_abs>` — абсолютний шлях до toolkit; `<node_bin_dir>` — порожньо, якщо `node -v` задовольняє `engines.node` з `<toolkit>/package.json`, інакше тека `bin` підхожої версії (наприклад, `~/.nvm/versions/node/v<версія з .nvmrc>.*/bin`, абсолютним шляхом). У профілі `dops_cli: .claude/dops/dops.sh`. Скрипт сам переходить у теку toolkit (CLI рахує `.dops/` від поточної теки), тож сесія Claude Code після виклику лишається в корені проєкту. Так само створи `.claude/dops/node.sh` з `${CLAUDE_PLUGIN_ROOT}/templates/node.sh` з тим самим `<node_bin_dir>`: через нього запускаються скрипти toolkit з Playwright (`view-test-env.cjs`), яким потрібен той самий Node.
9. **Залежності** (лише з моєї згоди): `npm install` і `npx playwright install chromium` у toolkit. Потрібен Node із `<toolkit>/.nvmrc`.
10. **Дозволи**, щоб skills і агенти працювали без постійних запитів. Злий `${CLAUDE_PLUGIN_ROOT}/templates/settings.local.json` у `.claude/settings.local.json` проєкту: `<client_dir_abs>` — абсолютний шлях теки клієнта (правила стають `Read(//home/...)`), `<toolkit_abs>` — абсолютний шлях toolkit, `<toolkit_dir>` — `toolkit_dir` профілю. Якщо файл уже є, списки об'єднуй без дублікатів, нічого не видаляй, наявний `defaultMode` не міняй; покажи мені різницю перед записом. Що дає шаблон:
    - тека клієнта стає робочою (`additionalDirectories` і правила Read, Edit, Write), тож агенти читають бриф і джерела, а зведення пишуться без запитів;
    - дозволені `Skill(dops:*)`, читання git, `fetch_jira.py`, перегляд тестових середовищ через `node.sh`, `dops.sh`, `ddev drush` і прості команди читання;
    - запит лишається на все, що змінює базу чи конфіг (`cim`, `cset`, `updb`, `deploy`, `pmu`, `sql:drop`, `sqlq` із записом, імпорт бази). Це робить hook плагіна `hooks/drush-guard.py`: він читає саму підкоманду drush, тож читання на кшталт `sqlq "... JOIN x si ..."` чи `updatedb:status` не питає. Правила `Bash(*drush* ...)` і `Bash(*ddev ...*)` зі старої версії шаблону запропонуй мені прибрати, бо вони ловлять і такі команди. `git push` питає (`ask`), заборона (`deny`) на `reset --hard` і `git clean`;
    - `defaultMode: acceptEdits`. У VS Code режим першої сесії задає ще й налаштування розширення (Initial Permission Mode): постав там Accept Edits.
11. **Перевірка.**

- `<dops_cli> check`: немає помилок (конфіг, env-файл і його права, SSH-ключі, змінні). Попередження покажи мені.
- `<dops_cli> targets`: середовища й production-цілі такі, як я очікую.
- `git status --short` у проєкті: нових файлів немає.
- `git -C <toolkit> status --short`: відстежувані файли toolkit не змінились.
- `<dops_cli> visual capture <visual_set> --label setup-check --force` проходить без зламаних сторінок.
- Якщо в `env_file` уже є `JIRA_*`: `python3 -I ${CLAUDE_PLUGIN_ROOT}/skills/jira-fetch/fetch_jira.py --fields <свіжий тікет>` і запропонуй мені `jira_meta_fields` з цього списку (поля, що кажуть, який сайт, середовище, клієнт чи версія). Якщо ключів ще немає, скажи, що це буде після їх заповнення.

## Результат

Зроблено / Не зроблено / Що заповнити мені (ключі секретів, порожні поля профілю). Якщо `conventions.md` теки клієнта ще порожній, запропонуй `/dops:conventions`.
