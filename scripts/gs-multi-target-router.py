#!/usr/bin/env python3
"""Unified Multi-Target Capability Router for GS (Gap #4).

Routes a single .gs source across:
  - x86_64-linux-elf64  (scripts/gs-selfhost-compile.sh)
  - aarch64-linux-elf64 (scripts/gs-target-emit.py)
  - wasm32-mvp          (scripts/gs-target-emit.py)

Enforces fail-closed capability matrix validation against
ci/platform-capabilities.json BEFORE invoking any code generator.
If the target is unknown/planned or any requested/detected capability is
unsupported on the target, exits with code 3 and reports the exact reason.

All compiled artifacts reside under /tmp/. Zero new .c, zero .bak*.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"
PASSPORT_JSONL = ROOT / "gs.projects.jsonl"
PASSPORT_VALIDATOR = ROOT / "scripts" / "verify-gs-projects-passport.py"
COMPILE_X86 = ROOT / "scripts" / "gs-selfhost-compile.sh"
TARGET_EMIT = ROOT / "scripts" / "gs-target-emit.py"

PASSPORT_CAP_MAP: dict[str, str] = {
    "compute": "effects",
    "clock": "timers_time",
    "fs_ro": "storage",
    "storage_cas": "storage",
    "net_tcp": "network",
    "frame_budget_ms": "graphics",
    "audio": "audio",
}

ALIASES: dict[str, str] = {
    "x86_64": "x86_64-linux-elf64",
    "x86_64-linux": "x86_64-linux-elf64",
    "x86_64-linux-elf64": "x86_64-linux-elf64",
    "aarch64": "aarch64-linux-elf64",
    "aarch64-linux": "aarch64-linux-elf64",
    "aarch64-linux-elf64": "aarch64-linux-elf64",
    "wasm32": "wasm32-mvp",
    "wasm32-mvp": "wasm32-mvp",
    "wasm32-wasi": "wasm32-mvp",
    "windows-x86_64": "windows-x86_64",
    "macos-arm64": "macos-arm64",
    "android-arm64": "android-arm64",
    "ios-arm64": "ios-arm64",
}

# Conservative static effect/capability inference from source tokens.
AUTO_CAP_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("network", re.compile(r"\b(gs_http_|gs_ws_|gs_tcp_|gs_tls_|net_unix|epoll_wait)\b")),
    ("storage", re.compile(r"\b(fs_read|fs_write|gs_file_open|gs_mmap_kv|gs_syscall_open)\b")),
    ("timers_time", re.compile(r"\b(clock_gettime|gs_clock_ns|gs_timer_)\b")),
    ("graphics", re.compile(r"\b(gs_draw_|gs_png_encode|gs_raster_)\b")),
    ("audio", re.compile(r"\b(gs_audio_|gs_pcm_write)\b")),
)

ACCEPTED_STATUSES = {"supported", "partial"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_under_tmp(path: Path) -> Path:
    resolved = path.resolve()
    tmp_root = Path("/tmp").resolve()
    if resolved != tmp_root and tmp_root not in resolved.parents:
        raise ValueError(f"FAIL-CLOSED: output path must reside under /tmp/: {resolved}")
    return resolved


def load_caps() -> dict[str, Any]:
    return json.loads(CAPS_JSON.read_text(encoding="utf-8"))


def detect_required_caps(src_text: str, explicit_caps: list[str]) -> list[str]:
    ordered: list[str] = []
    for c in explicit_caps:
        if c not in ordered:
            ordered.append(c)
    for cap, pat in AUTO_CAP_PATTERNS:
        if pat.search(src_text) and cap not in ordered:
            ordered.append(cap)
    return ordered


def fail_closed(reason: str, payload: dict[str, Any], as_json: bool) -> int:
    payload = {"ok": False, "error": reason, **payload}
    if as_json:
        print(json.dumps(payload, indent=2, sort_keys=True))
    else:
        print(f"ROUTER_FAIL_CLOSED: {reason}", file=sys.stderr)
    return 3


def main() -> int:
    ap = argparse.ArgumentParser(description="GS Multi-Target Capability Router")
    ap.add_argument("--project", default="", help="Project id from gs.projects.jsonl (auto-fills source/entry/caps)")
    ap.add_argument("--input", default="", help="Path to .gs source file (optional when --project is set)")
    ap.add_argument("--target", required=True, help="Target: x86_64-linux|aarch64-linux|wasm32")
    ap.add_argument("--entry", default="", help="Entry function name (default: last fn)")
    ap.add_argument("--args", default="", help="Comma-separated integer args for aarch64 entry")
    ap.add_argument("--scalars", type=int, default=0, help="Scalar arg count for x86_64-linux")
    ap.add_argument("--out", required=True, help="Output artifact path (must be under /tmp/)")
    ap.add_argument("--require-cap", action="append", default=[], help="Required capability (repeatable)")
    ap.add_argument("--check-only", action="store_true", help="Validate capability matrix without codegen")
    ap.add_argument("--json", action="store_true", help="Emit JSON result")
    args = ap.parse_args()

    canonical = ALIASES.get(args.target)
    if canonical is None:
        return fail_closed(
            f"unknown target '{args.target}'",
            {"requested_target": args.target, "known_targets": sorted(ALIASES.keys())},
            args.json,
        )

    passport_caps: list[str] = []
    if args.project:
        pv = subprocess.run(
            ["python3", str(PASSPORT_VALIDATOR), "--check-target", args.project, canonical, "--json"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
        )
        try:
            pdata = json.loads(pv.stdout)
        except json.JSONDecodeError:
            return fail_closed(
                f"passport validator returned invalid output for project '{args.project}'",
                {"project": args.project, "target": canonical},
                args.json,
            )
        if pv.returncode != 0 or not pdata.get("ok"):
            errs = pdata.get("errors") or []
            first = errs[0] if errs else {"code": pdata.get("code", "PASSPORT_DENIED"), "detail": pdata.get("error", "")}
            return fail_closed(
                f"passport denied project='{args.project}' target='{canonical}' [{first.get('code')}]: {first.get('detail')}",
                {"project": args.project, "target": canonical, "passport_errors": errs or [first]},
                args.json,
            )
        if not args.input and pdata.get("source"):
            args.input = str(ROOT / pdata["source"])
        if not args.entry and pdata.get("entry_fn"):
            args.entry = str(pdata["entry_fn"])
        for c in pdata.get("capabilities") or []:
            mapped = PASSPORT_CAP_MAP.get(c, c)
            if mapped not in passport_caps:
                passport_caps.append(mapped)

    if not args.input:
        return fail_closed("missing --input (and no --project provided)", {}, args.json)

    src_path = Path(args.input)
    if not src_path.is_file():
        return fail_closed(f"missing input source: {src_path}", {"input": str(src_path)}, args.json)

    caps_doc = load_caps()
    targets_meta = caps_doc.get("targets", {})
    caps_meta = caps_doc.get("capabilities", {})

    t_info = targets_meta.get(canonical)
    if not t_info:
        return fail_closed(
            f"target '{canonical}' missing from ci/platform-capabilities.json",
            {"target": canonical},
            args.json,
        )
    emitter_status = t_info.get("emitter_status", "planned")
    if emitter_status == "planned":
        return fail_closed(
            f"target '{canonical}' emitter_status='planned' (no backend available yet)",
            {"target": canonical, "emitter_status": emitter_status},
            args.json,
        )

    src_text = src_path.read_text(encoding="utf-8")
    req_caps = detect_required_caps(src_text, list(args.require_cap) + passport_caps)

    # Fail-closed capability matrix check BEFORE codegen.
    for cap in req_caps:
        cap_info = caps_meta.get(cap)
        if cap_info is None:
            return fail_closed(
                f"unknown capability '{cap}' requested for target '{canonical}'",
                {"target": canonical, "capability": cap, "status": "unknown"},
                args.json,
            )
        status = cap_info.get("support", {}).get(canonical, "planned")
        if status not in ACCEPTED_STATUSES:
            return fail_closed(
                f"capability '{cap}' has status='{status}' on target '{canonical}' (fail-closed before codegen)",
                {
                    "target": canonical,
                    "capability": cap,
                    "status": status,
                    "required_statuses": sorted(ACCEPTED_STATUSES),
                },
                args.json,
            )

    if args.check_only:
        out = {
            "ok": True,
            "target": canonical,
            "emitter_status": emitter_status,
            "required_caps": req_caps,
            "check_only": True,
        }
        print(json.dumps(out, sort_keys=True) if args.json else f"ROUTER_CHECK_OK target={canonical} caps={req_caps}")
        return 0

    out_path = ensure_under_tmp(Path(args.out))
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if canonical == "x86_64-linux-elf64":
        scalars = args.scalars
        if scalars == 0 and args.args.strip():
            scalars = len([a for a in args.args.split(",") if a.strip()])
        cmd = [
            str(COMPILE_X86), str(src_path), str(out_path),
            "--ordinal", "-1", "--regions", "0", "--scalars", str(scalars), "--scalar-result",
        ]
        pr = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True)
        if pr.returncode != 0:
            return fail_closed(
                f"x86_64 codegen failed (rc={pr.returncode}): {pr.stderr.strip() or pr.stdout.strip()}",
                {"target": canonical},
                args.json,
            )
    else:
        out_dir = out_path.parent
        cmd = [
            "python3", str(TARGET_EMIT),
            "--target", canonical,
            "--input", str(src_path),
            "--out-dir", str(out_dir),
            "--json",
        ]
        if args.entry:
            cmd.extend(["--entry", args.entry])
        if canonical == "aarch64-linux-elf64" and args.args.strip():
            cmd.extend(["--args", args.args.strip()])
        pr = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True)
        if pr.returncode != 0:
            return fail_closed(
                f"{canonical} codegen failed (rc={pr.returncode}): {pr.stderr.strip() or pr.stdout.strip()}",
                {"target": canonical},
                args.json,
            )
        emitted = json.loads(pr.stdout)
        emitted_path = Path(emitted[0]["output_path"]) if isinstance(emitted, list) else Path(emitted["output_path"])
        if emitted_path.resolve() != out_path.resolve():
            out_path.write_bytes(emitted_path.read_bytes())
            if canonical == "aarch64-linux-elf64":
                out_path.chmod(0o755)

    res = {
        "ok": True,
        "target": canonical,
        "emitter_status": emitter_status,
        "required_caps": req_caps,
        "output_path": str(out_path),
        "bytes": out_path.stat().st_size,
        "sha256": sha256_file(out_path),
    }
    if args.json:
        print(json.dumps(res, sort_keys=True))
    else:
        print(
            f"ROUTER_OK target={canonical} bytes={res['bytes']} "
            f"sha256_12={res['sha256'][:12]} path={res['output_path']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
