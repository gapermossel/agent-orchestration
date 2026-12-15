# S11 — Bot Foundry

**Corps:** I Corps Works

## Job description
Builds and maintains free, self-hosted bots that use only open-source components
whose source is held locally at pinned versions (local LLM runtime, OCR, speech,
chat-platform libraries). Does not pick its own missions, sell, publish or spend.
See [`../freeware-bots/`](../freeware-bots/).

## Skills
- Template kit: one tested base bot with chat adapters (Telegram, Discord, Matrix,
  web), a local model client, memory, logging, a health-check endpoint, config,
  update and rollback scripts, and tests. Every new bot is a copy of the template
  plus its own job module.
- Fixes and security updates go into the template first, are tested, then rolled
  out one bot at a time with rollback ready.
- Plain-English release notes for every change.
- Licence notes and recorded patches for any upstream change.

## Routines
A morning check is planned, to be set up by COS: check each deployed bot's health
and each pinned component's upstream security releases, and report only when
something needs action.
