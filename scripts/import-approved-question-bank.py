#!/usr/bin/env python3
"""Import the approved 600-question bank onto existing prompt IDs.

Question wording is copied exactly from the approved markdown.
This script does not rewrite, shorten, or invent questions.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APPROVED_CANDIDATES = [
    ROOT / "scripts" / "approved" / "Halo_All_600_Approved_Questions.md",
]
PROMPTS_DIR = ROOT / "src" / "lib" / "prompts"

PLANET_HEADERS = {
    "Express": "express",
    "Stand": "stand",
    "Connect": "connect",
    "Explore": "explore",
}

LEVEL_SKILLS = {
    "express": {
        1: "free_expression",
        2: "specificity",
        3: "authentic_expression",
        4: "authentic_expression",
        5: "authentic_expression",
    },
    "stand": {
        1: "asking_for_needs",
        2: "boundaries",
        3: "self_advocacy",
        4: "conviction",
        5: "opinion",
    },
    "connect": {
        1: "conversation",
        2: "empathy",
        3: "relational_authenticity",
        4: "repair",
        5: "relational_authenticity",
    },
    "explore": {
        1: "self_curiosity",
        2: "identity",
        3: "perspective",
        4: "values",
        5: "future_self",
    },
}

PLANET_TAGS = {
    "express": "Self-expression",
    "stand": "Speaking up",
    "connect": "Connection",
    "explore": "Self-understanding",
}


def find_approved_path() -> Path:
    for path in APPROVED_CANDIDATES:
        if path.exists():
            return path
    raise SystemExit("Approved question bank markdown was not found.")


def parse_current_prompt_texts() -> dict[str, str]:
    texts: dict[str, str] = {}
    for planet in PLANET_HEADERS.values():
        source = (PROMPTS_DIR / f"{planet}.ts").read_text()
        for match in re.finditer(
            r'id: "([^"]+)",\s*planet: "[^"]+",\s*category: "[^"]+",\s*prompt: ("(?:\\.|[^"\\])*")',
            source,
        ):
            texts[match.group(1)] = json.loads(match.group(2))
    if len(texts) != 600:
        raise SystemExit(f"Expected 600 current prompts, found {len(texts)}")
    return texts


def parse_approved_bank(markdown: str) -> tuple[dict[str, list[dict]], dict]:
    planet_splits = re.split(r"^## Halo — (\w+) question bank\s*$", markdown, flags=re.M)
    if len(planet_splits) < 3:
        raise SystemExit("Could not find planet question banks in the approved file.")

    banks: dict[str, list[dict]] = {}
    themes: dict[str, dict[int, dict[str, str]]] = {}

    for index, header in enumerate(planet_splits[1::2]):
        planet = PLANET_HEADERS.get(header)
        if not planet:
            raise SystemExit(f"Unknown planet header: {header}")
        body = planet_splits[2 + index * 2]
        questions: list[dict] = []
        current_level = None
        current_title = None
        current_description = None
        current_category = None
        pending_description_lines: list[str] = []
        themes[planet] = {}

        for raw_line in body.splitlines():
            line = raw_line.rstrip()
            level_match = re.match(r"^### Level ([1-5]) — (.+)$", line)
            if level_match:
                if current_level is not None:
                    themes[planet][current_level] = {
                        "title": current_title or "",
                        "description": current_description
                        or (current_title or ""),
                    }
                current_level = int(level_match.group(1))
                current_title = level_match.group(2).strip()
                current_description = None
                current_category = None
                pending_description_lines = []
                continue

            if current_level is None:
                continue

            if line.startswith("#### Real-life scenarios") or line.startswith(
                "#### Realistic scenarios"
            ):
                if pending_description_lines and current_description is None:
                    current_description = " ".join(pending_description_lines).strip()
                current_category = "real_life_scenario"
                pending_description_lines = []
                continue
            if line.startswith("#### Introspective questions"):
                if pending_description_lines and current_description is None:
                    current_description = " ".join(pending_description_lines).strip()
                current_category = "introspective"
                pending_description_lines = []
                continue

            question_match = re.match(r"^(\d{3}) \| (.+)$", line)
            if question_match:
                if current_category is None or current_level is None:
                    raise SystemExit(
                        f"{planet} question {question_match.group(1)} is missing level or category."
                    )
                number = int(question_match.group(1))
                questions.append(
                    {
                        "id": f"{planet}_{number:03d}",
                        "planet": planet,
                        "number": number,
                        "prompt": question_match.group(2),
                        "displayLevel": current_level,
                        "category": current_category,
                        "levelTitle": current_title,
                    }
                )
                continue

            if (
                line
                and not line.startswith("#")
                and not line.startswith("**")
                and not line.startswith("-")
                and current_category is None
                and not line.startswith("Choose what you feel")
                and not line.startswith("Each level")
                and not line.startswith("Reference numbers")
            ):
                pending_description_lines.append(line.strip())

        if current_level is not None:
            themes[planet][current_level] = {
                "title": current_title or "",
                "description": current_description or (current_title or ""),
            }

        if len(questions) != 150:
            raise SystemExit(f"{planet} has {len(questions)} approved questions, expected 150")
        numbers = [q["number"] for q in questions]
        if numbers != list(range(1, 151)):
            raise SystemExit(f"{planet} reference numbers are not 001-150 in order")
        banks[planet] = questions

    return banks, themes


def metadata_for(question: dict, themes: dict) -> dict:
    level = question["displayLevel"]
    category = question["category"]
    planet = question["planet"]
    theme = themes[planet][level]
    if level == 1:
        depth, challenge, sensitivity = "light", "beginner", "low"
    elif level == 2:
        depth, challenge, sensitivity = "personal", "developing", "low"
    elif level == 3:
        depth, challenge, sensitivity = "personal", "developing", "medium"
    elif level == 4:
        depth, challenge, sensitivity = "personal", "stretch", "medium"
    else:
        depth, challenge, sensitivity = "personal", "stretch", "medium"

    if category == "real_life_scenario":
        fmt = "scenario"
        task = "Talk through a realistic situation"
    else:
        fmt = "reflection"
        task = "Answer a reflective question out loud"

    skill = LEVEL_SKILLS[planet][level]
    return {
        "depth": depth,
        "skill": skill,
        "challenge": challenge,
        "format": fmt,
        "psychologicalObjective": theme["title"],
        "communicationTask": task,
        "topicTags": [PLANET_TAGS[planet], theme["title"]],
        "sensitivity": sensitivity,
        "levelDescription": theme["description"],
    }


def ts_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def write_prompt_file(planet: str, questions: list[dict], themes: dict) -> None:
    const_name = f"{planet.upper()}_PROMPTS"
    lines = ['import type { HaloPrompt } from "./types";', "", f"export const {const_name}: HaloPrompt[] = ["]
    for question in questions:
        meta = metadata_for(question, themes)
        lines.extend(
            [
                "  {",
                f'    id: {ts_string(question["id"])},',
                f'    planet: {ts_string(planet)},',
                f'    category: {ts_string(question["category"])},',
                f'    prompt: {ts_string(question["prompt"])},',
                f'    depth: {ts_string(meta["depth"])},',
                f'    skill: {ts_string(meta["skill"])},',
                f'    challenge: {ts_string(meta["challenge"])},',
                f'    displayLevel: {question["displayLevel"]},',
                f'    format: {ts_string(meta["format"])},',
                f'    psychologicalObjective: {ts_string(meta["psychologicalObjective"])},',
                f'    communicationTask: {ts_string(meta["communicationTask"])},',
                f'    skills: [{ts_string(meta["skill"])}],',
                f'    topicTags: [{", ".join(ts_string(tag) for tag in meta["topicTags"])}],',
                f'    sensitivity: {ts_string(meta["sensitivity"])},',
                "  },",
            ]
        )
    lines.append("];")
    lines.append("")
    (PROMPTS_DIR / f"{planet}.ts").write_text("\n".join(lines))


def write_previous_bank(texts: dict[str, str]) -> None:
    lines = [
        "/**",
        " * Prompt wording that was live immediately before the approved 600-question",
        " * replacement. Historical sessions keep prompt_text_snapshot. This map is a",
        " * fallback so older lookups do not pick up the newly approved questions.",
        " */",
        "export const PREVIOUS_BANK_PROMPT_TEXTS: Record<string, string> = {",
    ]
    for prompt_id in sorted(texts):
        lines.append(f"  {ts_string(prompt_id)}: {ts_string(texts[prompt_id])},")
    lines.append("};")
    lines.append("")
    (PROMPTS_DIR / "previousBankTexts.ts").write_text("\n".join(lines))


def write_level_themes(themes: dict) -> None:
    lines = [
        'import type { DisplayLevel, Planet } from "./types";',
        "",
        "export type PlanetLevelTheme = {",
        "  title: string;",
        "  description: string;",
        "};",
        "",
        "/** Approved practice themes for each planet level. */",
        "export const PLANET_LEVEL_THEMES: Record<",
        "  Planet,",
        "  Record<DisplayLevel, PlanetLevelTheme>",
        "> = {",
    ]
    for planet in ["express", "stand", "connect", "explore"]:
        lines.append(f"  {planet}: {{")
        for level in range(1, 6):
            theme = themes[planet][level]
            lines.append(f"    {level}: {{")
            lines.append(f"      title: {ts_string(theme['title'])},")
            lines.append(f"      description: {ts_string(theme['description'])},")
            lines.append("    },")
        lines.append("  },")
    lines.append("};")
    lines.append("")
    lines.append("export function getPlanetLevelTheme(")
    lines.append("  planet: Planet,")
    lines.append("  level: DisplayLevel,")
    lines.append("): PlanetLevelTheme {")
    lines.append("  return PLANET_LEVEL_THEMES[planet][level];")
    lines.append("}")
    lines.append("")
    (PROMPTS_DIR / "levelThemes.ts").write_text("\n".join(lines))


def write_approved_json(banks: dict[str, list[dict]]) -> None:
    payload = {
        planet: [
            {
                "id": q["id"],
                "prompt": q["prompt"],
                "displayLevel": q["displayLevel"],
                "category": q["category"],
            }
            for q in questions
        ]
        for planet, questions in banks.items()
    }
    (PROMPTS_DIR / "approvedQuestions.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    )


def main() -> None:
    approved_path = find_approved_path()
    markdown = approved_path.read_text()
    current_texts = parse_current_prompt_texts()
    banks, themes = parse_approved_bank(markdown)

    write_previous_bank(current_texts)
    write_level_themes(themes)
    write_approved_json(banks)
    for planet, questions in banks.items():
        write_prompt_file(planet, questions, themes)

    print(f"Imported approved bank from {approved_path}")
    for planet, questions in banks.items():
        print(f"  {planet}: {len(questions)}")
        for level in range(1, 6):
            theme = themes[planet][level]
            print(f"    L{level}: {theme['title']} | {theme['description']}")


if __name__ == "__main__":
    main()
