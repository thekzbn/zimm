# Contributing to Zimm

Thank you for your interest in contributing to **Zimm**! Zimm is an open-source competitive Sudoku platform licensed under the **GNU Affero General Public License version 3 (AGPLv3)**.

---

## 1. Core Contributor Principles

1. **Mandatory Documentation Rule:**
   > Every change updates the documentation it affects: the README, technical references, setup steps, the changelog and these agent instructions. If a change has no documentation impact, say so in the pull request and explain why. Do not make filler documentation edits to satisfy this rule.

   Player-facing changes also get an entry under `Unreleased` in [CHANGELOG.md](CHANGELOG.md).
2. **Zero God Files:**
   Keep modules cohesive, with each file owning a clear responsibility. Unrelated domains (puzzle generation, rating math, board state, persistence, UI, localization) must never collapse into single oversized files.
3. **Engine Terminology Isolation:**
   The puzzle engine is `tiMely` (exact casing: lowercase `t`, lowercase `i`, uppercase `M`, lowercase `ely`). The rating engine is `Endgame`. These are strictly internal engineering terms. Never expose either name in player-facing UI or user copy.

---

## 2. Local Development Setup

Prerequisites: Node.js (v20+) or Bun (v1.1+).

```bash
# Clone the repository
git clone https://github.com/thekzbn/zimm.git
cd zimm

# Install dependencies
bun install
# or: npm install

# Start local development server
bun dev
# or: npm run dev

# Run automated tests (Vitest)
bun run test
# or: npm test

# Run production build check
bun run build
# or: npm run build
```

---

## 3. Pull Request and Commit Format

All contributions are delivered through pull requests from a feature branch (`type/scope-summary`). Never commit directly to the default branch. Pull requests use the template in `.github/pull_request_template.md`.

Every commit and pull request uses this format:

```text
<type>(<scope>): <short outcome summary>

Why this change was made:
<One or two paragraphs: the problem, root cause or request, and what the change achieves for the user or the project.>

Changes made:
<One sentence on the approach.>
- <What changed and why> ([+] path/to/added-file)
- <What changed and why> ([:] path/to/changed-file)
- <What changed and why> ([-] path/to/removed-file)
```

`[+]` marks an added file, `[:]` a changed file and `[-]` a removed file. Each item says what changed and why, not just the path.

Types: `feat` (new capability), `fix` (bug fix), `docs` (documentation only), `style` (visual or formatting changes with no behaviour change), `refactor` (code changes with no behaviour change), `test` (tests only), `ci` (workflows and automation), `chore` (tooling and maintenance).

Pull requests use the same headings, plus a **Verification** section that lists exactly what was run and what was checked by hand.

Write docs, commits and pull requests following [WRITING.md](WRITING.md).

---

## 4. Community and Maintainer Contact

For questions and community discussions (report security problems as described in [SECURITY.md](SECURITY.md)):
- Email: `thekzbn@proton.me`
- Web: [https://thekzbn.name.ng](https://thekzbn.name.ng)
