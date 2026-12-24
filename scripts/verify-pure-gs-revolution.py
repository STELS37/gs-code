#!/usr/bin/env python3
"""Canonical zero-dependency Pure-GS Revolution verifier (CAS + Auto-ABI)."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "selfhost-pure-gs"))

from gs_system import verify_all  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser(description="Verify Pure-GS stack and all discovered apps")
    ap.add_argument("--no-cas", action="store_true", help="Force full cold rebuild (bypass .gs-cache)")
    args = ap.parse_args()
    verify_all(use_cas=not args.no_cas)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
