#!/usr/bin/env python3
"""Append the user's Deadfall prompts and commit only PROMPT_HISTORY.md."""

from collections import Counter
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[1]
HISTORY = ROOT / "PROMPT_HISTORY.md"
MARKER = re.compile(r"^<!-- codex-prompt(?:-omitted)? ([a-f0-9]{64}) -->$", re.M)
HEADING = re.compile(r"^## Prompt (\d+)$", re.M)
METADATA = re.compile(
    r"<(environment_context|user_shell_command)>.*?</\1>\s*", re.S
)
SECRETS = [
    (r"-----BEGIN [^\n]*PRIVATE KEY-----.*?-----END [^\n]*PRIVATE KEY-----", re.S),
    (r"-----BEGIN PGP PRIVATE KEY BLOCK-----.*?-----END PGP PRIVATE KEY BLOCK-----", re.S),
    (r"\b(?:gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}|sk-[\w-]{20,}|"
     r"(?:AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[\w-]{15,}|AIza[\w-]{35})\b", 0),
    (r"(?<=\bBearer )[A-Za-z0-9_./+=-]{12,}", re.I),
    (r"\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}\b", 0),
    (r"(?<=://)[^\s/@:]+:[^\s/@]+(?=@)", 0),
]
ASSIGNMENT = re.compile(
    r'(?i)(?P<key>\b(?:password|passwd|secret|[\w-]*api[_-]?key|'
    r'[\w-]*access[_-]?token|token)(?:\s*[:=]\s*|\s+is\s+))'
    r'(?:"[^"\n]+"|\x27[^\x27\n]+\x27|[^\s,;}]{6,})'
)


def git(*args):
    return subprocess.run(
        ["git", "-C", str(ROOT), *args],
        check=False, capture_output=True, text=True,
    )


def clean(text):
    return METADATA.sub("", text).strip()


def redact_personal_info(text):
    text = re.sub(r"""/(?:Users|home)/[^/\s<>"'`]+""", "~", text)
    text = re.sub(r"""[A-Za-z]:\\Users\\[^\\/\s<>"\x27`]+""", "~", text, flags=re.I)
    text = re.sub(r"(?<=git@github\.com:)[\w.-]+(?=/)", "[REDACTED_OWNER]", text, flags=re.I)
    text = re.sub(r"(?<=github\.com/)[\w.-]+(?=/)", "[REDACTED_OWNER]", text, flags=re.I)
    return re.sub(r"(?<=://)[\w-]+(?=\.github\.io(?:/|\b))", "[REDACTED_OWNER]", text, flags=re.I)


def redact(prompt):
    prompt = redact_personal_info(prompt)
    for pattern, flags in SECRETS:
        prompt = re.sub(pattern, "[REDACTED]", prompt, flags=flags)
    return ASSIGNMENT.sub(r"\g<key>[REDACTED]", prompt)


def prompt_key(session, turn, text, occurrence=1):
    return hashlib.sha256(
        "\0".join((session, turn, text, str(occurrence))).encode()
    ).hexdigest()


def transcript_records(path, session):
    """Read user input only. The event schema for live prompts is independent."""
    if not path or not Path(path).is_file():
        return []
    records = []
    repeated = Counter()
    turn = ""
    with Path(path).open(encoding="utf-8") as transcript:
        for line in transcript:
            try:
                entry = json.loads(line)
            except json.JSONDecodeError:
                # The client can be in the middle of appending the last line.
                continue
            payload = entry.get("payload", {})
            if entry.get("type") == "turn_context":
                turn = payload.get("turn_id") or ""
            if entry.get("type") != "response_item" or payload.get("role") != "user":
                continue
            text = clean("\n".join(
                part.get("text", "") for part in payload.get("content", [])
                if part.get("type") == "input_text"
            ))
            if text:
                repeated[turn, text] += 1
                records.append((prompt_key(session, turn, text, repeated[turn, text]), text))
    return records


def is_git_command(text):
    return bool(re.fullmatch(r"\s*(?:push|commit)(?:\s+(?:and\s+)?(?:push|commit))*[.!]?\s*", text, re.I))


def section(number, key, text):
    quote = "\n".join(f"> {line}" if line else ">" for line in redact(text).splitlines())
    return f"## Prompt {number}\n\n<!-- codex-prompt {key} -->\n\n{quote}\n"


def replace_history(text):
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=ROOT, delete=False) as tmp:
        path = Path(tmp.name)
        tmp.write(text)
    try:
        path.chmod(HISTORY.stat().st_mode & 0o777)
        path.replace(HISTORY)
    finally:
        path.unlink(missing_ok=True)


def record(records):
    if not records:
        return 0
    git_dir = git("rev-parse", "--absolute-git-dir")
    if git_dir.returncode:
        raise RuntimeError("Deadfall's Git directory is unavailable")
    with (Path(git_dir.stdout.strip()) / "deadfall-prompt.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if HISTORY.is_symlink():
            raise RuntimeError("Prompt history is a symlink")
        original = HISTORY.read_text(encoding="utf-8")
        existing = set(MARKER.findall(original))
        number = max((int(n) for n in HEADING.findall(original)), default=0)
        added = []
        for key, text in records:
            if key in existing or is_git_command(text):
                continue
            existing.add(key)
            number += 1
            added.append(section(number, key, text))
        if not added:
            return 0
        if (git("diff", "--quiet", "--", HISTORY.name).returncode or
                git("diff", "--cached", "--quiet", "--", HISTORY.name).returncode):
            raise RuntimeError("PROMPT_HISTORY.md already has uncommitted changes")
        updated = original.rstrip() + "\n\n" + "\n".join(added)
        replace_history(updated)
        result = git("commit", "--only", "-m", "Record Deadfall prompts", "--", HISTORY.name)
        if result.returncode:
            if HISTORY.read_text(encoding="utf-8") == updated:
                replace_history(original)
            raise RuntimeError("Git could not commit the prompt history")
        return len(added)


def current_transcript():
    session = os.environ.get("CODEX_THREAD_ID", "")
    if not re.fullmatch(r"[a-fA-F0-9-]{36}", session):
        raise RuntimeError("No local Codex thread ID is available")
    home = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")
    matches = list((home / "sessions").rglob(f"rollout-*{session}.jsonl"))
    if len(matches) != 1:
        raise RuntimeError("Could not identify this Codex thread's local transcript")
    return matches[0], session


def run():
    if sys.argv[1:] == ["--sync-current"]:
        path, session = current_transcript()
        print(f"Recorded {record(transcript_records(path, session))} prompt(s).")
        return
    event = json.load(sys.stdin)
    name = event.get("hook_event_name")
    if name not in ("UserPromptSubmit", "Stop"):
        return
    session = event.get("session_id")
    if not session:
        return
    records = transcript_records(event.get("transcript_path"), session)
    if name == "UserPromptSubmit":
        text = clean(event.get("prompt") or "")
        if text:
            records.append((prompt_key(session, event.get("turn_id") or "", text), text))
    record(records)


if __name__ == "__main__":
    try:
        run()
    except (OSError, ValueError, RuntimeError) as error:
        message = str(error) if isinstance(error, RuntimeError) else "Check the session log and Git working tree"
        if len(sys.argv) > 1:
            sys.exit(message)
        print(json.dumps({"systemMessage": f"Deadfall prompt history: {message}."}))
