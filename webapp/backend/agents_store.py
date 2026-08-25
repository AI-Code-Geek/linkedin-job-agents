"""Parse the roster of agents/skills/commands straight from .claude/, so the Agents & Skills
panel never carries a second, hand-maintained copy of what Claude Code already declares.
"""
from __future__ import annotations

from pathlib import Path

from models import AgentCard

CLAUDE_DIR = Path(__file__).resolve().parents[2] / ".claude"

# Maps a command's filename stem to the run kind the dashboard already knows how to launch.
COMMAND_RUN_KIND = {
    "find-jobs": "search",
    "apply-jobs": "apply",
}


def _read_frontmatter(path: Path) -> dict:
    """Parse the flat `key: value` frontmatter these files use.

    Not a full YAML parser on purpose: these descriptions contain colons and quoted phrases
    (`Use for Step 3: "apply to jobs"`) that trip a strict YAML scalar parser, so each top-level
    line is split on its *first* colon instead — correct for the flat, single-line
    name/description pairs every agent/skill/command file actually uses.
    """
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end == -1:
        return {}
    block = text[3:end]

    data: dict[str, str] = {}
    key = None
    for line in block.splitlines():
        if not line.strip():
            continue
        if line[:1].isspace():
            # Continuation of the previous key's (wrapped) value.
            if key is not None:
                data[key] += " " + line.strip()
            continue
        if ":" not in line:
            continue
        k, _, v = line.partition(":")
        key = k.strip()
        data[key] = v.strip()
    return data


def _agents() -> list[AgentCard]:
    agents_dir = CLAUDE_DIR / "agents"
    cards = []
    for path in sorted(agents_dir.glob("*.md")):
        fm = _read_frontmatter(path)
        name = fm.get("name", path.stem)
        description = fm.get("description", "")
        cards.append(AgentCard(kind="agent", name=name, description=description))
    return cards


def _skills() -> list[AgentCard]:
    skills_dir = CLAUDE_DIR / "skills"
    cards = []
    for skill_md in sorted(skills_dir.glob("*/SKILL.md")):
        fm = _read_frontmatter(skill_md)
        name = fm.get("name", skill_md.parent.name)
        description = fm.get("description", "")
        cards.append(AgentCard(kind="skill", name=name, description=description))
    return cards


def _commands() -> list[AgentCard]:
    commands_dir = CLAUDE_DIR / "commands"
    cards = []
    for path in sorted(commands_dir.glob("*.md")):
        fm = _read_frontmatter(path)
        stem = path.stem
        description = fm.get("description", "")
        cards.append(
            AgentCard(
                kind="command",
                name=f"/{stem}",
                description=description,
                runnable_as=COMMAND_RUN_KIND.get(stem),
            )
        )
    return cards


def list_agent_roster() -> list[AgentCard]:
    return _agents() + _skills() + _commands()
