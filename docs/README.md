# Docs

Docs for people: what Meridian is built from, and why.

| Where | What | Read it when |
|---|---|---|
| [`architecture-decisions.md`](architecture-decisions.md) | ADRs: every technical decision, its reasons and consequences, plus open questions | Before changing architecture. Update it in the same change when a decision changes. |
| [`runbooks/deploy.md`](runbooks/deploy.md) | Installing and updating Meridian on the NAS: datasets, `meridian.env`, the TrueNAS app, redeploy and rollback | First install, every update, changing a secret |
| [`runbooks/google-sign-in.md`](runbooks/google-sign-in.md) | Google OAuth client setup, switching the local stack from fake to real Google, production settings | Setting up sign-in locally or on the server |
| [`../CLAUDE.md`](../CLAUDE.md) | Short project overview and hard rules, always loaded by Claude Code | Onboarding |
| [`../.claude/skills/`](../.claude/skills/) | How code is structured: `backend-*` and `frontend-*` skills, loaded by Claude when a task needs them, and readable by people too | Before writing code in a service or in the web app |
| [`../openspec/`](../openspec/) | Feature specs and changes; `config.yaml` tells OpenSpec which skills and rules apply | Before building a feature |

Rule of thumb: **why** goes in `docs/`, **how** goes in a skill, **what the product does** goes in `openspec/`. Don't copy the same rule into two places; link to it.

More runbooks later (deploy, restore a backup, replay a Kafka topic, reset a consumer group) once the stack runs on TrueNAS.
