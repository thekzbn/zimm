# AGENTS.md

Instructions for AI agents and contributors working on **Zimm**. `CLAUDE.md` imports this file, so edit this one only.

## What this project is

Zimm is a competitive, open-source Sudoku platform where players solve different puzzles matched by verified difficulty, so results reflect solving ability rather than memorisation. It has solo, live head-to-head and async head-to-head modes.

## Documentation rule

Every change updates the documentation it affects: the README, technical references, setup steps, the changelog and these agent instructions. If a change has no documentation impact, say so in the pull request and explain why. Do not make filler documentation edits to satisfy this rule.

Update technical references, source maps, line ranges, test guides, configuration documentation and user guides whenever implementation details change.

## Commit and pull request format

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

## Writing rules

Follow [WRITING.md](WRITING.md) for all prose: docs, commit messages and pull requests. Player-facing copy also follows the design rules below. Never use em dashes.

## Architectural Principles and Quality Bar

- **Zero God Files:** Keep modules focused, cohesive, and clearly bounded. Unrelated product domains (puzzle generation, rating math, game orchestration, persistence, user interface, localization) must never collapse into single oversized files. Split files before they accumulate multiple responsibilities.
- **Engine Terminology Isolation:** The puzzle engine is named `tiMely` (exact casing: only the `M` is uppercase). The rating engine is named `Endgame`. These are internal engineering names. They must **never** appear in player-facing UI, in-game help, onboarding, notifications, or user copy. Never prompt or link players to GitHub documentation to learn about them.
- **Server Verification & Integrity:** Match states, valid moves, and performance outcomes must be server-verified. Gameplay event recording must be minimal and purposeful (puzzle assignment, timestamps, placements, mistakes, hints).
- **Inter Font Setup:** In HTML documents, preconnect to `https://rsms.me/` and load `https://rsms.me/inter/inter.css`. Set `:root` font to `Inter, sans-serif` with `font-feature-settings: 'liga' 1, 'calt' 1`, and use `InterVariable` when variable fonts are supported.
- **The `numb` Theme Palette:** The palette name is `numb` (all lowercase). Primary brand colors:
  - Brown Derby: `#4a1815`
  - Falu Red: `#821917`
  - Tamarillo: `#a61b19`
  - Zeus: `#211914`
  Both light and dark modes are compulsory with verified contrast ratios. Any additional neutral colors must be documented.
- **Pencil Notes:** Every square has independent scratch candidate digits that can be added, toggled, edited and cleared. Notes are strictly isolated from committed moves, mistakes, hints and ratings.
- **Hints:** At most 3 per head-to-head match, staged as Nudge, Technique, Placement. Each hint applies a perceptible difficulty-adjusted performance penalty before the Elo calculation.
- **Localization:** Launch locales are English (`en`) and Yoruba (`yo`). All interface text, system messages, and help content must be localized with accurate Yoruba orthography and tone marks. Keep glossary terms aligned.
- **Licensing:** The project is licensed under the GNU Affero General Public License version 3 (AGPLv3).

## Design and Interface Guidelines (Think Skill)

Before changing or adding to the interface:
- Consider interface, motion, and copy choices in the context of Zimm.
- Avoid defaults, preserve intentional design, and make choices that serve a clear user need.
- No label, badge, or eyebrow above a heading. Put useful context in the heading or supporting text instead.
- Do not add a marquee.
- Do not use generic marketing slogans or AI clichés.
- Ensure full keyboard accessibility (arrow navigation, number keys, note toggle, delete/erase) and screen-reader accessibility.
- Preserve loading, empty, error, and completed states.

## How to verify a change

```bash
bun run test    # or: npm test (Vitest; plain `bun test` uses Bun's own runner)
bun run build   # or: npm run build
```

Run both before opening a pull request. Keep the code maps in the technical references (exact file paths and line ranges) in step with the code.

## Repository and release safety

- Work on a branch and deliver through a pull request. Do not commit directly to `main`.
- Do not force-push or rewrite history that has already been pushed.
- Do not change repository visibility or create duplicate repositories.
- Do not deploy, publish a release or announce a launch without the owner's explicit approval.
- Repository visibility is separate from app deployment. The app is not deployed; see the README for the current status.
