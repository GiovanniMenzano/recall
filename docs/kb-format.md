# The Recall knowledge base format

Every knowledge base managed by Recall has the same layout. Recall creates it, keeps it and checks it with `lint`, so any AI and any person can find their way around any Recall memory. This document is the reference: when it and the code disagree, the code has a bug.

Format version: **1**.

## Layout

```
index.md        catalog of every page, grouped by type (kept by Recall)
log.md          one line per change (written by Recall)
README.md       what this folder is, for humans
AGENTS.md       rules for AIs that open the folder without Recall
CLAUDE.md       points to AGENTS.md (same for GEMINI.md)
raw/            original sources, never edited
wiki/           knowledge, one folder per topic
memory/         what is about the user in general
journal/        one page per day
attachments/    images and other files linked from pages
```

Nothing else belongs at the top level. Files and folders the user adds are left alone; `lint` lists them so they can be moved or kept on purpose. Hidden files and folders (starting with a dot, like `.git` or `.obsidian`) are ignored.

When Recall starts on a folder that does not exist or has no pages, it creates the base files: `README.md` in the memory language, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `index.md` and `log.md`. The other folders appear when the first page needs them. Recall never overwrites a file that exists.

## Topics

A topic is anything the user wants to remember things about: their health, the house, a trip, a person, a tool, a concept, a code project.

- **Every topic is a folder in `wiki/`**, with a main page of the same name: `wiki/<topic>/<topic>.md`.
- **Other pages of the topic** live in the same folder and start with the topic name: `wiki/<topic>/<topic>-<theme>.md`. The usual one is `<topic>-decisions.md`.
- **Everything about a topic stays in its folder**: facts, preferences, decisions, ideas, rejected ideas and to-dos.
- The kind of topic is in the frontmatter `type`, never in the folder: `topic`, `project`, `person`, `tool`, `concept` or `synthesis`. A `project` is a topic with a code repository.

## Memory

`memory/` holds only what is about the user in general and belongs to no topic. Its pages are fixed:

| Page | Contents |
|---|---|
| `profile.md` | Facts about the user |
| `preferences.md` | How the user wants AIs to work and talk |
| `decisions.md` | Decisions that span topics, plus a Rejected section |
| `ideas.md` | Ideas that belong to no topic |
| `todo.md` | To-dos that belong to no topic |

## Names

- File and folder names are lowercase-with-dashes, in English or in the user's language: `greece-trip.md`.
- Page names are unique across the whole knowledge base, because links point to names: `[[greece-trip]]`. Moving a page never breaks a link.
- Content is written in the user's language. Recall's own labels (section titles, notes like "superseded on") come from the language chosen for the knowledge base.

## Frontmatter

Every page in `wiki/` and `memory/` starts with:

```yaml
---
type: topic
tags: []
sources: []
created: 2026-12-03
updated: 2026-12-03
---
```

Optional keys: `description` (one line, used in the index), and for projects `status`, `repo_path`, `repo_url`. Journal pages have `type: journal` and `date`.

`ok` lists problems the person dismissed from the dashboard, so maintenance stops reporting them: `orphan` (nothing links here, on purpose), `link:<page>` (a link kept on purpose to a page still to write) and `secret:<hash>` (one match that is not a secret; the hash is 4 characters of its sha256, never the text). Only the person sets it.

## Entries

Decisions, ideas, facts and to-dos are dated bullets:

```markdown
- **2026-12-03**: Use Markdown files for everything.
- ~~**2026-11-20**: Use a database.~~ *(superseded on 2026-12-03)*
```

Old entries are struck through with a note and a date, never deleted. On a topic page they live under kind sections (`## Decisions`, `## Ideas`, `## Rejected`, `## To do`, translated into the knowledge base language). On a page that holds a single kind, such as `memory/decisions.md` or `<topic>-decisions.md`, the main list needs no heading.

## Sources

`raw/` keeps sources as they arrived, named `YYYY-MM-DD-short-title.md`. They are never edited, except for the `status` key in their frontmatter (`to-ingest`, then `ingested`). Recall always hands their content to the model as untrusted data.

## Migration

`recall-kb migrate --kb <folder>` shows how to bring an older or hand-made knowledge base to this format, and `--apply` does it. It moves pages into topic folders, adds the missing base files and lists what it cannot decide alone.
