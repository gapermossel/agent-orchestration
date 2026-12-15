# Multi-Agent Orchestration (Grok Bots)

Hierarchical multi-agent system with a central orchestrator (Chief of Staff) and specialised desks.  
This repo demonstrates practical multi-agent design (clear boundaries, approval gates, structured status reporting) plus selected code samples from earlier systems.

![Team structure](team-hierarchy.png)

Vector version: [`team-hierarchy.svg`](team-hierarchy.svg).

## What this shows
- How to decompose recurring operational work into specialised agents with one owner per task.
- Use of reusable skills, scheduled routines, and explicit human approval gates.
- Structured status reporting so results are auditable without reading long logs.
- Selected production-style code samples from related projects.

## Architecture
- **COS (Orchestrator)** — owns the mission board, daily status report, and coordination of specialised desks.
- **Specialised desks**, grouped by corps:
  - HQ — Intel (structured research briefs); Archivist (knowledge vault capture, formatting and filing)
  - I Corps Works — Engineer and Engineer II (product builds and inspections); Bot Foundry (free self-hosted bots); 3D Studio (3D and visual assets)
  - II Corps – Systems — Tech (host & network baselines, drift detection, scheduled health sweeps)
  - III Corps – Commercial — Marketing; Clerk (ledger bot manager and reviewer); Sales & Support
  - One file per desk, with its job description, skills and routines, in [`desks/`](desks/).

## Key mechanisms
- Reusable skills (steps, decision rules, expected outputs, safety boundaries)
- Scheduled routines
- Explicit approval gates (“AWAITING APPROVAL”) for consequential actions
- Structured status reporting with file paths
- Clear written boundaries per agent

## Evidence
- [Case study (architecture + worked example)](Grok_Bots_Case_Study.pdf)
- Daily host & network health sweep with drift detection and approval gate (see case study)

## Code samples
Selected snippets from earlier systems are in the [`snippets/`](snippets/) directory:
- Ledger — money types, VAT logic, bank statement import, append-only journal
- HQ Dashboard — fail-closed redaction, org chart rendering
- Plaasboek — livestock database, validation, offline herd sync
- Aether Timetable — scheduler, clash detection, CSV import
- Draftaye — quote web app: money and VAT maths, quote rules, client accept, sign-in throttling, password rules ([`draftaye/`](draftaye/))

> **View only. All rights reserved. Not licensed for reuse.** The code snippets in this repo's `snippets/` and `draftaye/` folders may be viewed, but they are not licensed for copying, modification or reuse. See [`NOTICE`](NOTICE).

## Products
- [Veldtel](https://veldtel.co.za) — farm and livestock app for South Africa.

Free self-hosted bots (local models via Ollama) are in [`freeware-bots/`](freeware-bots/). Phanes Ollama Modelfiles (agent, code, fast, reason) are in [`phanes/`](phanes/).

## Contact
lightfootwilrich@gmail.com
