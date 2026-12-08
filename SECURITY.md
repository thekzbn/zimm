# Security Policy

## Supported versions

Zimm is not deployed yet. Security fixes go into the `main` branch.

## Reporting a vulnerability

Please do not report security problems in public GitHub issues.

Report them privately through [GitHub Security Advisories](https://github.com/thekzbn/zimm/security/advisories/new). If that does not work for you, email `thekzbn@proton.me` or use the contact form at [https://thekzbn.name.ng](https://thekzbn.name.ng).

Include:

1. What the problem is and what someone could do with it.
2. Steps to reproduce, or a minimal proof of concept.
3. A suggested fix, if you have one.

I aim to acknowledge reports within 48 hours and to send an assessment within 5 business days. Once a fix ships, I publish an advisory crediting you, unless you would rather stay anonymous.

## Scope

Zimm is a competitive game, so anything that lets a player gain rating unfairly counts as a security problem, not just a bug:

- Bypassing server verification of match states, moves or results.
- Learning a puzzle's solution or an opponent's progress before you should.
- Manipulating Elo updates, the reserve pool tax or difficulty spike compensation.
- Evading or poisoning the fair-play checks described in [docs/FAIR_PLAY_AND_INTEGRITY.md](docs/FAIR_PLAY_AND_INTEGRITY.md).
- Exposing player data beyond the minimal match telemetry, or keeping it past the 30-day retention window.
