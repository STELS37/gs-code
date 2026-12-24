#!/usr/bin/env python3
"""Event-driven, zero-waste Pure-GS Revolution promoter (Auto-ABI + CAS + flock).

Designed to be triggered directly by Linux kernel inotify (systemd.path) with
ZERO polling timers and ZERO idle CPU. Safe under concurrent agent bursts via
non-blocking/serialized flock:
  1. Auto-discovers newest verified (SHA256SUMS OK) stack*-rc and all pure-GS
     apps in /tmp/gs-revolution/.
  2. Auto-detects each app's exact scalar ABI directly from its `.gs` source
     (supports seamless ABI evolution e.g. 9-scalar -> 10-scalar).
  3. Syncs ONLY changed files into selfhost-pure-gs/ and apps/pure-gs/.
  4. Runs CAS-accelerated parallel verification (unchanged apps verify in <2ms).
  5. Commits ONLY canonical pure-GS paths onto main and pushes to origin/main.
"""
from __future__ import annotations

import argparse
import fcntl
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "selfhost-pure-gs"))

from gs_system import detect_entry_abi, verify_all  # noqa: E402

REV_ROOT = Path("/tmp/gs-revolution")
PURE_DIR = ROOT / "selfhost-pure-gs"
APPS_DIR = ROOT / "apps" / "pure-gs"
MANIFEST_PATH = APPS_DIR / "manifest.json"
README_PATH = APPS_DIR / "README.md"
LOCK_PATH = Path("/tmp/gs-revolution-autopromote.lock")

STAGE_SOURCES = [
    "source-inventory-builder.gs",
    "source-inventory-resolver.gs",
    "record-projector.gs",
    "record-emitter.gs",
    "record-elf-linker.gs",
    "unicode-nfc.gs",
]

STAGE_BINS = [
    "native-source-inventory-builder-linux.elf",
    "native-source-inventory-resolver-linux.elf",
    "native-record-projector-linux.elf",
    "native-record-emitter-linux.elf",
    "native-record-elf-linker-linux.elf",
    "native-record-instruction-atlas.s32",
]

APP_SPECS = [
    {
        "name": "greenchat",
        "title": "GreenChat",
        "dir_glob": "gc-release-pack-v*",
        "gs_glob": "greenchat_unified_core_v*.gs",
        "scope": "Unified messaging & governance core (auto-ABI raw i64)",
    },
    {
        "name": "office-managers-os",
        "title": "Office Managers OS",
        "dir_glob": "om-gs-migration-v*",
        "gs_glob": "om_gs_governance_v*.gs",
        "scope": "Multi-domain governance engine (auto-ABI raw i64)",
    },
    {
        "name": "myvpn",
        "title": "MyVPN",
        "dir_glob": "myvpn-gs-migration-v*",
        "gs_glob": "mvpn_unified_migration_v*.gs",
        "scope": "VPN routing, relay_mask & QUIC/HTTP3 guards (auto-ABI raw i64)",
    },
    {
        "name": "slteshka",
        "title": "Slteshka",
        "dir_glob": "slteshka-gs-migration-v*",
        "gs_glob": "slteshka_security_engine_v*.gs",
        "scope": "Multi-domain security & quorum policy engine (auto-ABI raw i64)",
    },
    {
        "name": "ledger",
        "title": "AI Collective Ledger",
        "dir_glob": "ledger-v*",
        "gs_glob": "ledger_gs_verifier_v*.gs",
        "scope": "Ledger/DAG invariant & protocol verifier (auto-ABI raw i64)",
    },
    {
        "name": "tender",
        "title": "Tender Specialist",
        "dir_glob": "tender-gs-engine-v*",
        "gs_glob": "tender_validation_engine_v*.gs",
        "scope": "Extended-category tender validation engine (auto-ABI raw i64)",
    },
]


def ver_key(path: Path) -> tuple[int, str]:
    nums = [int(x) for x in re.findall(r"\d+", path.name)]
    return (nums[-1] if nums else -1, path.name)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sha256sums_ok(directory: Path) -> bool:
    sums = directory / "SHA256SUMS"
    if not sums.is_file():
        return False
    r = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=directory, capture_output=True, text=True)
    return r.returncode == 0


def copy_if_changed(src: Path, dst: Path, mode: int | None = None) -> bool:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.is_file() and sha256_file(src) == sha256_file(dst):
        return False
    shutil.copy2(src, dst)
    if mode is not None:
        os.chmod(dst, mode)
    return True


def find_latest_verified_stack() -> Path:
    candidates = sorted(REV_ROOT.glob("stack*-rc"), key=ver_key, reverse=True)
    for d in candidates:
        if (
            (d / "bin" / "gs_launcher_p2.elf").is_file()
            and (d / "gen4").is_dir()
            and (d / "repo" / "src" / "selfhost").is_dir()
            and all((d / "gen4" / b).is_file() for b in STAGE_BINS)
            and all((d / "repo" / "src" / "selfhost" / s).is_file() for s in STAGE_SOURCES)
            and sha256sums_ok(d)
        ):
            return d
    raise RuntimeError("No verified stack*-rc found in /tmp/gs-revolution")


def find_latest_verified_app(spec: dict) -> tuple[Path, Path, str]:
    candidates = sorted(REV_ROOT.glob(spec["dir_glob"]), key=ver_key, reverse=True)
    for d in candidates:
        if not sha256sums_ok(d):
            continue
        gs_files = sorted(d.glob(spec["gs_glob"]), key=ver_key, reverse=True)
        if gs_files:
            gs = gs_files[0]
            m = re.search(r"(v\d+)", gs.stem)
            ver = m.group(1) if m else d.name
            return d, gs, ver
    raise RuntimeError(f"No verified release found for {spec['name']}")


def run_promote(args: argparse.Namespace) -> int:
    stack_dir = find_latest_verified_stack()
    stack_name = stack_dir.name.replace("-rc", "")
    s1_s5_bytes = sum((stack_dir / "gen4" / b).stat().st_size for b in STAGE_BINS if b.endswith(".elf"))

    discovered_apps = []
    for spec in APP_SPECS:
        app_dir, gs_file, ver = find_latest_verified_app(spec)
        entry_fn, scalars = detect_entry_abi(gs_file)
        discovered_apps.append((spec, app_dir, gs_file, ver, entry_fn, scalars))

    print(f"DISCOVERED_STACK={stack_name} s1_s5={s1_s5_bytes}B")
    for spec, _, gs_file, ver, entry_fn, scalars in discovered_apps:
        print(f"DISCOVERED_APP={spec['name']} ver={ver} abi={scalars}q entry={entry_fn} bytes={gs_file.stat().st_size}")

    if args.dry_run:
        return 0

    changed = False
    changed |= copy_if_changed(stack_dir / "bin" / "gs_launcher_p2.elf", PURE_DIR / "bin" / "gs_launcher_p2.elf", 0o755)
    for b in STAGE_BINS:
        mode = 0o755 if b.endswith(".elf") else 0o644
        changed |= copy_if_changed(stack_dir / "gen4" / b, PURE_DIR / "gen" / b, mode)
    for s in STAGE_SOURCES:
        changed |= copy_if_changed(stack_dir / "repo" / "src" / "selfhost" / s, PURE_DIR / "src" / s, 0o644)

    manifest_apps = []
    for spec, _, gs_file, ver, entry_fn, scalars in discovered_apps:
        dst_dir = APPS_DIR / spec["name"]
        dst_dir.mkdir(parents=True, exist_ok=True)
        dst_gs = dst_dir / gs_file.name
        for old in dst_dir.glob("*.gs"):
            if old.name != gs_file.name:
                old.unlink()
                changed = True
        changed |= copy_if_changed(gs_file, dst_gs, 0o644)
        if spec["name"] == "greenchat":
            rb = dst_dir / "RUNBOOK.md"
            if rb.is_file():
                old_txt = rb.read_text(encoding="utf-8")
                new_txt = re.sub(r"greenchat_unified_core_v\d+\.gs", gs_file.name, old_txt)
                if new_txt != old_txt:
                    rb.write_text(new_txt, encoding="utf-8")
                    changed = True
        manifest_apps.append({
            "name": spec["name"],
            "title": spec["title"],
            "version": ver,
            "entry_fn": entry_fn,
            "scalars": scalars,
            "source": f"{spec['name']}/{gs_file.name}",
            "source_bytes": dst_gs.stat().st_size,
            "source_sha256": sha256_file(dst_gs),
            "scope": spec["scope"],
        })

    manifest_obj = {
        "schemaVersion": "pure-gs-revolution-v2",
        "eventDriven": "systemd.path(inotify)+CAS+auto-ABI",
        "stack": stack_name,
        "s1_s5_bytes": s1_s5_bytes,
        "launcher_bytes": (PURE_DIR / "bin" / "gs_launcher_p2.elf").stat().st_size,
        "apps": manifest_apps,
    }
    manifest_text = json.dumps(manifest_obj, indent=2) + "\n"
    if not MANIFEST_PATH.is_file() or MANIFEST_PATH.read_text(encoding="utf-8") != manifest_text:
        MANIFEST_PATH.write_text(manifest_text, encoding="utf-8")
        changed = True

    rows = "\n".join(
        f"| **{a['title']} {a['version']}** | `{a['source']}` | {a['scalars']}-scalar (`{a['entry_fn']}`) | {a['scope']} |"
        for a in manifest_apps
    )
    readme_text = f"""# Canonical Pure-GS Zero-Dependency System (`apps/pure-gs/`)

Event-driven, content-addressed, auto-ABI Pure-GS system (`{stack_name}`, {s1_s5_bytes:,} B S1–S5, 5/5 self-hosting fixed-point under `env -i PATH=""`, **0 `.js`/`.mjs`, 0 Node.js, 0 libc, 0 polling timers**).

Any new app placed under `apps/pure-gs/<name>/<app>.gs` is automatically discovered, ABI-introspected from its `.gs` source, compiled 2× deterministically with CAS caching (`.gs-cache/`), and verified.

| App | Source | Auto-ABI | Scope |
|---|---|---|---|
{rows}

## System Commands

```bash
# Instant CAS-accelerated parallel verification (zero wasted rebuilds)
python3 scripts/verify-pure-gs-revolution.py

# Full cold verification (bypass CAS)
python3 scripts/verify-pure-gs-revolution.py --no-cas

# Event-driven promotion (also triggered automatically by Linux inotify systemd.path)
python3 scripts/promote-pure-gs-revolution.py --commit --push
```
"""
    if not README_PATH.is_file() or README_PATH.read_text(encoding="utf-8") != readme_text:
        README_PATH.write_text(readme_text, encoding="utf-8")
        changed = True

    # Fast exit if nothing changed and no uncommitted pure-GS infra files
    canonical_paths = [
        "selfhost-pure-gs",
        "apps/pure-gs",
        "scripts/verify-pure-gs-revolution.py",
        "scripts/promote-pure-gs-revolution.py",
        ".github/workflows/pure-gs-revolution.yml",
        ".gitignore",
    ]
    existing = [p for p in canonical_paths if (ROOT / p).exists()]
    if not changed and not args.force:
        st = subprocess.check_output(["git", "status", "--porcelain", "--", *existing], cwd=ROOT, text=True).strip()
        if not st:
            print("NOOP_ALREADY_CURRENT=true")
            return 0

    # Verify with CAS (instant for unchanged apps, full 2x deterministic for changed)
    verify_all(use_cas=not args.no_cas)

    if args.commit or args.push:
        subprocess.run(["git", "add", "-A", *existing], cwd=ROOT, check=True)
        diff_rc = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT).returncode
        if diff_rc == 0:
            print("NOOP_ALREADY_CURRENT=true")
            return 0
        summary = ", ".join(f"{a['name']}={a['version']}({a['scalars']}q)" for a in manifest_apps)
        msg = f"feat(pure-gs): event-driven promote {stack_name} ({s1_s5_bytes}B) + {len(manifest_apps)} apps ({summary})"
        subprocess.run(["git", "commit", "-m", msg], cwd=ROOT, check=True)
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
        print(f"PROMOTED_COMMIT={head}")
        if args.push:
            subprocess.run(["git", "push", "origin", "main"], cwd=ROOT, check=True)
            print("PROMOTED_PUSH=origin/main_OK")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Event-driven zero-waste Pure-GS promoter")
    ap.add_argument("--commit", action="store_true")
    ap.add_argument("--push", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--no-cas", action="store_true")
    args = ap.parse_args()

    LOCK_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOCK_PATH.open("w") as lf:
        try:
            fcntl.flock(lf.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("PROMOTE_LOCKED_BY_ACTIVE_RUN=skip")
            return 0
        return run_promote(args)


if __name__ == "__main__":
    raise SystemExit(main())
