---
name: ticket-diagram
description: Намалювати, що змінює тікет, маленькими Mermaid-діаграмами в теці задачі клієнта (<KEY>-flow.md), відрендерити в PNG і перевірити вигляд. Викликається з dops:task-report для документа тікета; також коли прошу схему, діаграму чи візуалізацію тікета, бага або аналізу («зроби схему», «діаграма», «візуалізуй»).
argument-hint: <ticket-id> [doc|chat]
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
---

Аргументи: $ARGUMENTS

# Ticket diagram (Mermaid)

Діаграма має доносити думку без стеження за стрілками: один читач, одна ідея на діаграму, висновок написаний над нею.

## Крок 0. Тікет, читач, мова

- Ключ з аргументів, інакше з гілки, останніх комітів чи розмови (`ticket_key_pattern` профілю).
- Режим `doc` (виклик із `dops:task-report`): читач — команда в чаті, тож діаграма англійською, жодних назв коду, полів чи функцій у вузлах.
- Режим `chat` (я попросив діаграму напряму): мовою мого повідомлення.
- Режим не вказано: `doc`, коли працює `dops:task-report`, інакше `chat`.

## Крок 1. Чи варто малювати

Малюй, коли в тікеті є потік, рішення, два випадки з різною поведінкою або дані, що переходять між кроками (форма → збереження → лист, back office, експорт). Не малюй для чистої стилізації, зміни тексту чи перекладу або перемикача конфігу в один рядок: скажи «no diagram: <reason>» і зупинись. Діаграма, яку одне речення каже так само, це шум.

## Крок 2. Зміст

- **Одне речення-висновок** (root cause або результат) над діаграмами.
- Багфікс: дві діаграми, **Now** і **After the fix**. Нова функція: **Before** і **After** або одна **How it works**, якщо раніше нічого не було.
- Одна swimlane (subgraph) на кожного актора чи випадок, що поводиться інакше (приватна особа / компанія, анонім / залогінений, один сайт / інші сайти). Lane з проблемою зверху.
- У кожній lane до ~5 вузлів і щонайбільше один ромб рішення. Більше — розбий діаграму.
- Вузли називай тим, що відбувається для читача («Address not asked»), а не кодом (`recipient_is_buyer = 1`). Назви коду йдуть у список для розробників унизу md.

## Крок 3. Файл

`<client_dir>/tasks/<KEY>/<KEY>-flow.md` (`client_dir` з `.claude/dops/project.md`; теку створи). Якщо `client_dir` немає, спитай, куди писати; у репозиторій проєкту не клади. Перезаписуй лише файл, який зробив цей skill; інший спершу спитай.

````markdown
# <KEY>: <short subject>

**In short:** <conclusion sentence>

## Now

```mermaid
flowchart LR
    subgraph OK["<case that works>"]
        direction LR
        ...
    end

    subgraph BAD["<case with the problem>"]
        direction LR
        ...
    end

    classDef bad fill:#fde2e2,stroke:#c0392b,color:#000
    classDef good fill:#e3f4e1,stroke:#2e7d32,color:#000
    class ... bad
    class ... good
```

<one line: the concrete example from the ticket, if any>

## After the fix

```mermaid
flowchart LR
    ...
    classDef new fill:#fff3c4,stroke:#b8860b,color:#000
    classDef good fill:#e3f4e1,stroke:#2e7d32,color:#000
```

<one line: what is new (yellow) and what stays as it is (green)>

## Code (developers)

- <what>: `<path>`
````

Правила:

- `flowchart LR`, `direction LR` у кожному subgraph. Mermaid ставить **останній** оголошений subgraph зверху, тож lane з проблемою оголошуй останньою.
- Підписи короткі, `<br/>` для переносу, у подвійних лапках. Ромби `{"...?"}` з підписаними виходами (`-- "yes" -->`).
- Колір лише зі змістом: червоний `bad` — проблема, зелений `good` — працює або без змін, жовтий `new` — що додає фікс. Решта за замовчуванням.
- Без пунктирних «fix»-стрілок через усю діаграму і без плаваючих вузлів-нотаток: нотатка — один рядок тексту під діаграмою.
- У режимі `chat` заголовки мовою розмови (наприклад, Суть / Зараз / Після фіксу / Де в коді).

## Крок 4. Рендер і перевірка

1. Збери сторінку рендеру (вона вантажить Mermaid 11 з jsDelivr):
   `python3 -I ${CLAUDE_SKILL_DIR}/render_mermaid.py <client_dir>/tasks/<KEY>/<KEY>-flow.md`
   Скрипт друкує шлях до HTML (`.render/` поруч із md) і заголовок кожного блоку.
2. Зніми кожен блок у видимому браузері Playwright (MCP `browser_run_code*` або скрипт), у новому context:

   ```js
   async (page) => {
     const ctx = await page
       .context()
       .browser()
       .newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
     const p = await ctx.newPage();
     await p.goto('file://<html path>');
     await p.waitForFunction(() => window.__ok, null, { timeout: 30000 });
     const errs = await p.evaluate(() => window.__errs);
     if (!errs.length) {
       await p.locator('#d0 svg').screenshot({ path: '<task dir>/<KEY>-now.png' });
       await p.locator('#d1 svg').screenshot({ path: '<task dir>/<KEY>-after-fix.png' });
     }
     await ctx.close();
     return errs;
   };
   ```

   Назви PNG: `<KEY>-now.png` / `<KEY>-after-fix.png`, `<KEY>-before.png` / `<KEY>-after.png` або `<KEY>-flow.png` для однієї діаграми.

3. Будь-яка помилка в `__errs` — синтаксис Mermaid: виправ md і рендери знову.
4. Відкрий кожен PNG (Read) і шукай: lane з проблемою не зверху, обрізаний або погано перенесений текст, lane без причини ширша за інші, перехресні стрілки, колір на вузлах без змісту, вузол, який треба пояснювати. Виправ і перерендери, не більше двох разів.
5. Видали `.render/` після завершення.

## Крок 5. Передача

- Режим `chat`: шлях до md (прев'ю Mermaid у редакторі, якщо є) і шляхи до PNG, один рядок про значення кольорів.
- Режим `doc`: поверни назви PNG у `dops:task-report`; він згадає їх у повідомленні й перелічить разом зі скріншотами для вкладення.
