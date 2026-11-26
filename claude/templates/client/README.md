# <Client>: workspace

Private. Not the client's repository and not the toolkit: everything here is
about this client and stays on my machine (its own git, no remote unless I
decide otherwise). Claude reads it through the dops profile of each project
(`client_dir`).

| File             | What                                                    | Who keeps it                  |
| ---------------- | ------------------------------------------------------- | ----------------------------- |
| `people.md`      | Who is who, who decides what, how to talk to them       | me; Claude proposes additions |
| `glossary.md`    | Client's words, product names, abbreviations            | me and Claude                 |
| `decisions.md`   | Decisions that outlive one ticket, with date and source | me and Claude                 |
| `conventions.md` | How code is written here (`/dops:conventions`)          | Claude drafts, I correct      |
| `tasks/<KEY>/`   | One folder per ticket (`dops:brief`)                    | Claude drafts, I correct      |

Projects (sites) of this client: list them here with the path to their code.
