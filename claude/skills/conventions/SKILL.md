---
name: conventions
description: Вивчити, як пишуть код у проєктах клієнта, і записати це в conventions.md теки клієнта - структура модулів і теми, назви, сервіси й хуки, конфіг, тести, перевірки, git (гілки, повідомлення комітів). Кожне правило з прикладом-шляхом. Лише за явною командою /dops:conventions, зазвичай у перший тиждень на проєкті або коли правила змінились.
argument-hint: '[область: backend | theme | git | tests | all]'
disable-model-invocation: true
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, AskUserQuestion
---

Аргументи: $ARGUMENTS

# Conventions

Мета: щоб код, який пише Claude, виглядав як код цієї команди. Описуй, як є, а не як краще: свої поради винось окремо.

## Звідки брати (лише читання)

1. **Явні правила:** `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `README*`, `docs/`, `.editorconfig`, `phpcs.xml*`, `phpstan.neon*`, `rector.php`, `.eslintrc*`, `.stylelintrc*`, `.prettierrc*`, конфіг CI (`.gitlab-ci.yml`, `.github/workflows/`, `bitbucket-pipelines.yml`), git hooks, `composer.json` scripts, `package.json` scripts.
2. **Сам код:** 3-5 кастомних модулів, які найчастіше змінювали за останні пів року (`git log --since=6.months --name-only -- <custom_commands_dir>`), і кастомна тема. Як там зроблено: структура тек, неймспейси, сервіси та DI, хуки (процедурні чи атрибути `#[Hook]`), плагіни, форми, конфіг-схеми, update hooks і post-update, кастомні drush-команди, Twig і бібліотеки, JS і стилі, переклади.
3. **Git:** назви гілок, формат повідомлень комітів (`git log --format=%s -300`), чи squash, як позначено тікет.
4. **Тести й перевірки:** які є (PHPUnit, DTT, Behat, Playwright, Cypress), де лежать, як запускаються, що ганяє CI.
5. **Деплой, якщо видно з репозиторію:** скрипти, `drush deploy` чи окремі кроки, config split. Те, що вже є в профілі, не дублюй.

## Як записати

`<client_dir>/conventions.md` (з профілю). Якщо `client_dir` немає, покажи результат у чаті й запропонуй `/dops:setup`.

- Розділи: Code layout · PHP and Drupal APIs · Theme and front end · Config and deploy · Tests and checks · Git · Exceptions.
- Кожне правило одним рядком, з прикладом-шляхом: «Services are injected, never `\Drupal::service()` in classes (`web/modules/custom/foo/src/Bar.php`)».
- Якщо практика неоднорідна, напиши, як роблять **зараз** (за найновішим кодом) і що старий код інакший.
- Чого не видно з коду (наприклад, хто рев'юїть) не вигадуй: питання наприкінці.
- Мої поради, якщо є, окремим розділом «Suggestions», щоб їх не сплутали з правилами.
- Обсяг до ~120 рядків і до ~6 КБ: це читає кожна сесія. Hook на старті вміщує conventions, people і glossary разом лише в ~9 КБ, а файл, що не влазить, сесія отримує тільки як шлях.

Якщо файл уже є, не переписуй його мовчки: покажи різницю і спитай. Мої правки в ньому головні.

## Правила

- Лише читання репозиторію. Нічого не запускай, крім git, пошуку та читання.
- Нічого клієнтського не пиши в toolkit.

## Результат

Шлях до файлу, 5-7 найважливіших правил і питання, на які треба відповісти мені чи команді.
