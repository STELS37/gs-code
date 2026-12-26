#!/usr/bin/env python3
"""Regression guard for slteshka_security_engine_v102.gs exponential fanout.

Verifies:
  1. Every slt_v86_post..slt_v102_post function binds `let prev = slt_v{N-1}_post(...) in`
     and calls `slt_v{N-1}_post(` EXACTLY ONCE (preventing 2^17 eager-ternary fanout).
  2. Early guard `r != 3000051 ? r :` avoids unnecessary nested checks on non-base results.
  3. Negative input sentinel guards v22_word, v24_word, v26_word -> 99000.
  4. Enforce bit distinguishes 5160100 vs 5160101 in slt_v102_post.
  5. Entry point calls slt_v102_strip_v22(v22_word).
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "integration" / "slteshka" / "slteshka_security_engine_v102.gs"


def _fn_body(text: str, name: str) -> str:
    m = re.search(rf"fn {re.escape(name)}\([^)]*\)\s*->\s*int\s*=\s*(.*?);\s*(?:\n|$)", text, re.S)
    assert m, f"FAIL missing function: {name}"
    return m.group(1)


def main() -> int:
    assert SRC.is_file(), f"FAIL missing source: {SRC}"
    src = SRC.read_text(encoding="utf-8")

    # 1. No exponential eager-ternary fanout in slt_v86_post..slt_v102_post
    for ver in range(86, 103):
        fn_name = f"slt_v{ver}_post"
        prev_fn = f"slt_v{ver - 1}_post"
        body = _fn_body(src, fn_name)
        assert f"let prev = {prev_fn}(" in body, f"FAIL {fn_name}: missing `let prev = {prev_fn}(` binding"
        call_count = body.count(f"{prev_fn}(")
        assert call_count == 1, f"FAIL {fn_name}: {prev_fn}( called {call_count} times (expected 1; exponential fanout risk)"

    # 2. Early guard in slt_v102_post must return `r`, not `prev`
    v102_post = _fn_body(src, "slt_v102_post")
    assert "r != 3000051 ? r :" in v102_post, "FAIL slt_v102_post: early guard must return r"

    # 3. Enforce bit distinction in slt_v102_post
    assert "(b >= 2 ? (e == 1 ? 5160100 : 5160101) : (e == 1 ? 5150100 : 5150101))" in v102_post, (
        "FAIL slt_v102_post: enforce bit mapping mutated"
    )

    # 4. Negative input sentinel & strip_v22 in entry point
    entry = _fn_body(src, "slteshka_security_engine_v102")
    assert "(v22_word < 0 || v24_word < 0 || v26_word < 0) ? 99000 :" in entry, (
        "FAIL slt_v102_neg_sentinel: must guard v22, v24, v26 < 0 -> 99000"
    )
    assert "slt_v102_strip_v22(v22_word)," in entry, "FAIL slt_v102_strip_v22: entry must strip v22_word"

    print("SLTESHA_SEC_GUARD_PASS versions=v86..v102 fanout=1x")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
