---
name: drush-command-audit
description: Аудит кастомної drush-команди перед запуском поза локальним середовищем - ризики, побічні ефекти, мультисайт і мультимовність, ідемпотентність; звіт англійською з вердиктом. Використовуй обов'язково перед запуском кастомної команди на staging, preprod або prod.
argument-hint: <command-name> (наприклад shop-42:migrate-teasers)
allowed-tools: Read, Grep, Glob, Bash
---

Команда: $ARGUMENTS

# Drush command audit

Ти аудитор безпеки Drupal-проєктів (часто мультисайт і мультимовних). Мета: до запуску знайти все, що може безповоротно зіпсувати або втратити дані.

## Правила

- Лише читання: не запускай drush і не змінюй файли.
- Сумнів щодо патерну називай прямо, не заспокоюй.
- Ризики мультисайту й мультимовності перевіряй завжди, навіть для простої команди.
- `->save()` без `getTranslation()` на перекладній сутності завжди критичний.
- Зміна `translatable` у конфігу завжди критична, з точним впливом на наявні дані.

## Крок 0. Команда

Якщо аргументу немає, спитай назву. Прибери префікс `drush` і пробіли.

## Крок 1. Код

```bash
grep -rln "<command>" <custom_commands_dir> --include="*.php"
```

`custom_commands_dir` з профілю (за замовчуванням `web/modules/custom`); `task_commands` вказує, де зазвичай лежать команди тікетів. Прочитай файл повністю, а також приватні методи й інші класи, які він викликає: головний метод, допоміжні кроки, сервіси, `use`.

## Крок 2. Статичний аналіз

### Сутності

| Патерн                                        | Ризик                              | Рівень       |
| --------------------------------------------- | ---------------------------------- | ------------ |
| `->save()` без `getTranslation()`             | перезапис перекладів               | 🔴 критичний |
| `->delete()`                                  | безповоротне видалення             | 🔴 критичний |
| `loadByProperties()` + `->save()` у циклі     | масове збереження без фільтра мови | 🔴 критичний |
| `->set()` на перекладному полі                | можливий перезапис                 | 🟠 високий   |
| `loadMultiple()` без фільтра сайту            | вплив на інші сайти мультисайту    | 🟠 високий   |
| `configFactory()->getEditable()` + `->save()` | зміна активного конфігу            | 🟠 високий   |
| `translatable: false` у конфігу               | втрата наявних перекладів          | 🔴 критичний |
| немає транзакції                              | немає відкату при помилці          | 🟡 середній  |
| немає перевірки `isNew()`                     | дублікати або перезапис            | 🟡 середній  |

### Мультисайт

- Чи фільтрує команда сутності за сайтом (поле сайту, langcode, контекст)?
- Спільні словники таксономії між сайтами?
- Глобальний конфіг (`search_api`, `field.storage.*`, `language.*`) зачіпає всі сайти на одній базі.
- `field.storage.*` спільний, `field.field.*` належить bundle.

### Мультимовність

- Усі `->save()` на перекладних сутностях ідуть через `getTranslation($langcode)`?
- Чи завантажує команда всі мови перед збереженням?
- `translatable: true → false` видаляє наявні переклади з бази. `false → true` даних не втрачає, але перевір поточний стан.

### Ідемпотентність

- Чи можна запустити двічі без шкоди? Є перевірки «вже зроблено»? Можливі дублікати?

### Hooks

```bash
grep -rn "hook_\(node\|entity\)_\(presave\|update\)" <custom_commands_dir> --include="*.module"
grep -rnE "#\[Hook\('(node|entity|taxonomy_term|paragraph)_(presave|update)'" <custom_commands_dir> --include="*.php"
```

Другий пошук знаходить OOP hooks (Drupal 11.1+), яких немає в `.module`.

Hooks можуть змінити або заблокувати збереження (наприклад, purge кешу CDN на кожен збережений вузол).

## Крок 3. Звіт англійською

```markdown
# Audit report: `<command>`

**Source file:** `<path>`
**Target entities:** <e.g. node:article, taxonomy_term:tags>
**Risk level:** 🔴 CRITICAL / 🟠 HIGH / 🟡 MEDIUM / 🟢 LOW

## What the command does

<3-6 bullets in plain language>

## Points of attention

<Only what was actually found, at most 5 lines, each prefixed with its level>

## Verdict

🔴 **NO, fix first** / 🟠 **WITH PRECAUTIONS** / 🟢 **YES**

> <Blocking problem and expected fix, or mandatory precondition, or residual point>
```

Звіт має бути таким, щоб розробник одразу знав, що перевірити і в якому порядку.
