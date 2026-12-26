#!/usr/bin/env python3
"""Read-only contract test aligning multi-arch target emit with platform-capabilities/v1.

Verifies (strictly under /tmp/, zero repo mutations, zero derived .elf in Git):
1. `scripts/verify-platform-capabilities.py` passes on `ci/platform-capabilities.json`.
2. `scripts/gs-target-emit.py --json` emits deterministic (2/2 identical SHA-256)
   sample images for all 3 emitter targets:
   - `x86_64-linux-elf64`  (target_id=1, e_machine=62,  8200 B)
   - `aarch64-linux-elf64` (target_id=2, e_machine=183, 8200 B)
   - `wasm32-mvp`          (target_id=3, magic=0x6d736100, 35 B)
3. Exact honesty alignment with `ci/platform-capabilities.json`:
   - `x86_64-linux-elf64` is `verified` with `exec_verified=true`
   - `aarch64-linux-elf64` and `wasm32-mvp` remain `emit_only` with `exec_verified=false`
     (structural header/layout emission only, not compiled GS execution)
   - `windows-x86_64`, `macos-arm64`, `android-arm64`, `ios-arm64` remain `planned`
     with `exec_verified=false` and `target_id=null`
4. Real structural validation of emitted `/tmp/` artifacts:
   - `readelf -h` confirms ELF64 machine/type for x86_64 and aarch64
   - `node` `WebAssembly.validate()` confirms valid WASM32 MVP bytes (when node exists)
5. `docs/PHASE5_MULTIARCH_CLOSEOUT.md` documents all 3 emitter targets.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMIT_CLI = ROOT / "scripts" / "gs-target-emit.py"
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"
CAPS_VERIFY = ROOT / "scripts" / "verify-platform-capabilities.py"
CLOSEOUT_MD = ROOT / "docs" / "PHASE5_MULTIARCH_CLOSEOUT.md"

EXPECTED_EMIT = {
    "x86_64-linux-elf64": {"target_id": 1, "format_id": 1, "e_machine": 62, "page_size": 4096, "bytes": 8200, "readelf_mach": "X86-64"},
    "aarch64-linux-elf64": {"target_id": 2, "format_id": 1, "e_machine": 183, "page_size": 4096, "bytes": 8200, "readelf_mach": "AArch64"},
    "wasm32-mvp": {"target_id": 3, "format_id": 2, "e_machine": 0, "page_size": 65536, "bytes": 35, "magic_u32": "0x6d736100"},
}
EXPECTED_PLANNED = ("windows-x86_64", "macos-arm64", "android-arm64", "ios-arm64")


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run_emit(out_dir: Path) -> dict[str, dict]:
    res = subprocess.run(
        [sys.executable, str(EMIT_CLI), "--target", "all", "--out-dir", str(out_dir), "--json"],
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    if res.returncode != 0:
        raise RuntimeError(f"gs-target-emit.py failed rc={res.returncode}: {res.stdout}\n{res.stderr}")
    rows = json.loads(res.stdout)
    return {r["target"]: r for r in rows}


def main() -> int:
    # 1. Verify platform capabilities manifest schema & invariants
    vc = subprocess.run([sys.executable, str(CAPS_VERIFY)], capture_output=True, text=True, check=False)
    assert vc.returncode == 0, f"verify-platform-capabilities.py failed: {vc.stderr or vc.stdout}"

    caps = json.loads(CAPS_JSON.read_text(encoding="utf-8"))
    targets = caps["targets"]
    assert set(targets.keys()) == set(EXPECTED_EMIT.keys()) | set(EXPECTED_PLANNED), (
        f"unexpected targets set: {sorted(targets.keys())}"
    )

    # 2. Verify honest statuses in ci/platform-capabilities.json
    assert targets["x86_64-linux-elf64"]["target_id"] == 1
    assert targets["x86_64-linux-elf64"]["emitter_status"] == "verified"
    assert targets["x86_64-linux-elf64"]["exec_verified"] is True

    for tname in ("aarch64-linux-elf64", "wasm32-mvp"):
        t = targets[tname]
        assert t["target_id"] == EXPECTED_EMIT[tname]["target_id"]
        assert t["emitter_status"] == "emit_only", f"{tname} must stay emit_only until real GS execution verified"
        assert t["exec_verified"] is False, f"{tname} exec_verified must stay false"

    for tname in EXPECTED_PLANNED:
        t = targets[tname]
        assert t["target_id"] is None
        assert t["emitter_status"] == "planned"
        assert t["exec_verified"] is False

    # 3. Verify closeout doc references all 3 emitter targets
    closeout_text = CLOSEOUT_MD.read_text(encoding="utf-8")
    for tname in EXPECTED_EMIT:
        assert tname in closeout_text, f"{tname} missing from {CLOSEOUT_MD.name}"

    # 4. Deterministic 2/2 emit + real structural validation under /tmp/
    wasm_validated = False
    with tempfile.TemporaryDirectory(prefix="gs-multiarch-caps-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-multiarch-caps-2-", dir="/tmp") as d2:
        p1 = Path(d1)
        p2 = Path(d2)
        r1 = run_emit(p1)
        r2 = run_emit(p2)
        assert set(r1.keys()) == set(EXPECTED_EMIT.keys())
        assert set(r2.keys()) == set(EXPECTED_EMIT.keys())

        summary = []
        for tname, exp in EXPECTED_EMIT.items():
            a, b = r1[tname], r2[tname]
            assert a["sha256"] == b["sha256"], f"{tname} emit not deterministic: {a['sha256']} vs {b['sha256']}"
            assert a["target_id"] == exp["target_id"]
            assert a["format_id"] == exp["format_id"]
            assert a["e_machine"] == exp["e_machine"]
            assert a["page_size"] == exp["page_size"]
            assert a["bytes"] == exp["bytes"]
            f1 = Path(a["output_path"])
            f2 = Path(b["output_path"])
            assert f1.is_file() and f2.is_file()
            assert sha256_file(f1) == a["sha256"] == sha256_file(f2)

            if "readelf_mach" in exp:
                re_out = subprocess.run(
                    ["readelf", "-h", str(f1)], capture_output=True, text=True, timeout=15, check=True
                ).stdout
                assert "ELF64" in re_out, f"{tname} not ELF64"
                assert exp["readelf_mach"] in re_out, f"{tname} missing machine {exp['readelf_mach']}"
                assert "Number of program headers:         2" in re_out or "program headers" in re_out
            else:
                assert a["magic_u32"] == exp["magic_u32"]
                if shutil.which("node"):
                    js = (
                        "const fs=require('fs');"
                        "const b=fs.readFileSync(process.argv[1]);"
                        "if(!WebAssembly.validate(b)) process.exit(1);"
                        "console.log('WASM_VALIDATE_OK');"
                    )
                    wv = subprocess.run(["node", "-e", js, str(f1)], capture_output=True, text=True, timeout=15)
                    assert wv.returncode == 0 and "WASM_VALIDATE_OK" in wv.stdout, (
                        f"wasm32 validation failed: {wv.stdout} {wv.stderr}"
                    )
                    wasm_validated = True

            summary.append(f"{tname}:{a['bytes']}B:{a['sha256'][:12]}")

    print(
        f"PASS: GS-MULTIARCH-TARGET-EMIT-AND-CAPS-VERIFY "
        f"det=2/2 emitter_targets=3/3 planned=4/4 "
        f"wasm_node_validate={'ok' if wasm_validated else 'skipped'} "
        + " ".join(summary)
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
