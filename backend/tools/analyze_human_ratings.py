#!/usr/bin/env python3
"""Summarize agreement between evaluator scores and independent human ratings.

Input CSV columns: answer_id, competency, human_rater_id, human_rating,
evaluator_rating, transcript_quality, evidence_span. Ratings are integers 1–5.
Blank human ratings are excluded (for example, a reviewer marked not observed).
This reports agreement/error, not validated hiring accuracy.
"""

from __future__ import annotations

import argparse
import csv
import math
import sys
from collections import defaultdict
from pathlib import Path


REQUIRED = {
    "answer_id", "competency", "human_rater_id", "human_rating",
    "evaluator_rating", "transcript_quality", "evidence_span",
}
SCALE = range(1, 6)


def weighted_kappa(pairs: list[tuple[int, int]]) -> float | None:
    """Quadratic weighted Cohen kappa for two sets of paired ordinal ratings."""
    if not pairs:
        return None
    observed = [[0] * 5 for _ in SCALE]
    human_counts = [0] * 5
    other_counts = [0] * 5
    for left, right in pairs:
        observed[left - 1][right - 1] += 1
        human_counts[left - 1] += 1
        other_counts[right - 1] += 1
    n = len(pairs)
    observed_disagreement = 0.0
    expected_disagreement = 0.0
    for i in range(5):
        for j in range(5):
            weight = ((i - j) / 4) ** 2
            observed_disagreement += weight * observed[i][j] / n
            expected_disagreement += weight * human_counts[i] * other_counts[j] / (n * n)
    if expected_disagreement == 0:
        return 1.0 if observed_disagreement == 0 else None
    return 1 - observed_disagreement / expected_disagreement


def summarize(pairs: list[tuple[int, int]]) -> dict[str, float | int | None]:
    if not pairs:
        return {"n": 0, "exact": None, "within_one": None, "mae": None, "weighted_kappa": None}
    errors = [abs(left - right) for left, right in pairs]
    return {
        "n": len(pairs),
        "exact": sum(error == 0 for error in errors) / len(errors),
        "within_one": sum(error <= 1 for error in errors) / len(errors),
        "mae": sum(errors) / len(errors),
        "weighted_kappa": weighted_kappa(pairs),
    }


def load_rows(path: Path) -> list[dict[str, str]]:
    with path.open("r", newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        missing = REQUIRED - set(reader.fieldnames or [])
        if missing:
            raise ValueError("Missing CSV columns: " + ", ".join(sorted(missing)))
        rows = []
        for line_number, row in enumerate(reader, start=2):
            answer = (row.get("answer_id") or "").strip()
            competency = (row.get("competency") or "").strip()
            rater = (row.get("human_rater_id") or "").strip()
            if not answer or not competency or not rater:
                raise ValueError(f"Row {line_number}: answer_id, competency, and human_rater_id are required")
            try:
                evaluator = int(row["evaluator_rating"])
                human_text = (row.get("human_rating") or "").strip()
                human = int(human_text) if human_text else None
            except ValueError as error:
                raise ValueError(f"Row {line_number}: ratings must be integers from 1 to 5") from error
            if evaluator not in SCALE or (human is not None and human not in SCALE):
                raise ValueError(f"Row {line_number}: ratings must be between 1 and 5")
            if human is not None:
                rows.append({
                    "answer": answer,
                    "competency": competency,
                    "rater": rater,
                    "human": human,
                    "evaluator": evaluator,
                })
        return rows


def report(rows: list[dict[str, str | int]]) -> None:
    grouped: dict[str, list[dict[str, str | int]]] = defaultdict(list)
    for row in rows:
        grouped[str(row["competency"])].append(row)
    grouped["OVERALL"] = rows

    print("Agreement with evaluator ratings (descriptive; not hiring accuracy)")
    print("Competency | N | Exact | Within 1 | MAE | Quadratic weighted kappa")
    for competency, values in grouped.items():
        by_answer: dict[str, list[dict[str, str | int]]] = defaultdict(list)
        for row in values:
            by_answer[str(row["answer"])].append(row)
        # Require a single stable evaluator rating for every answer/competency.
        pairs = []
        for answer, answer_rows in by_answer.items():
            system_ratings = {int(row["evaluator"]) for row in answer_rows}
            if len(system_ratings) != 1:
                raise ValueError(f"Conflicting evaluator ratings for {answer} / {competency}")
            pairs.extend((int(row["evaluator"]), int(row["human"])) for row in answer_rows)
        result = summarize(pairs)
        fmt = lambda value: "NA" if value is None or (isinstance(value, float) and math.isnan(value)) else f"{value:.3f}"
        print(f"{competency} | {result['n']} | {fmt(result['exact'])} | {fmt(result['within_one'])} | {fmt(result['mae'])} | {fmt(result['weighted_kappa'])}")

    answer_ratings: dict[tuple[str, str], dict[str, int]] = defaultdict(dict)
    for row in rows:
        key = (str(row["answer"]), str(row["competency"]))
        rater = str(row["rater"])
        if rater in answer_ratings[key]:
            raise ValueError(f"Duplicate rating for {key[0]} / {key[1]} / {rater}")
        answer_ratings[key][rater] = int(row["human"])
    human_pairs = []
    for raters in answer_ratings.values():
        values = list(raters.values())
        for index, first in enumerate(values):
            human_pairs.extend((first, second) for second in values[index + 1:])
    if human_pairs:
        result = summarize(human_pairs)
        print(f"Human-human pairs | {result['n']} | {result['exact']:.3f} | {result['within_one']:.3f} | {result['mae']:.3f} | {result['weighted_kappa'] if result['weighted_kappa'] is not None else 'NA'}")
    else:
        print("Human-human pairs | 0 | NA | NA | NA | NA")
    print("Report counts and uncertainty; kappa may be unstable with small or imbalanced samples.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    args = parser.parse_args()
    try:
        rows = load_rows(args.csv_file)
        if not rows:
            raise ValueError("No nonblank human ratings found")
        report(rows)
    except (OSError, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
