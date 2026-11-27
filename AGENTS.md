# Deadfall prompt history

The user wants their Deadfall prompts recorded in `PROMPT_HISTORY.md` and committed as work proceeds. The repo-local Codex hooks handle this when trusted. If the hooks are unavailable, run `python3 tools/record-prompt.py --sync-current` from this repo before finishing a Deadfall turn. The sync command reads the current local Codex thread, skips duplicates, redacts recognizable credentials, and commits only the prompt file.

To activate the hooks, open the `deadfall` repository itself as a trusted Codex project. In the CLI, start a session with `codex -C /path/to/deadfall`. Then review and trust the two hooks from `.codex/hooks.json` using **Review hooks** in the desktop app or `/hooks` in the CLI. Prompt recording creates local Git commits. GitHub Pages publishes the contents of `dist/`.
