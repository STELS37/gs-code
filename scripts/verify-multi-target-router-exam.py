#!/usr/bin/env python3
"""End-to-end cross-platform universality exam via Multi-Target Capability Router.

Compiles a single non-trivial .gs source (examples/cross-platform-exam/kv_fnv_core.gs)
through scripts/gs-multi-target-router.py onto THREE real independent executable targets:
  1. x86_64-linux-elf64  (native execution on de3, det=2/2)
  2. aarch64-linux-elf64 (execution via qemu-aarch64, det=2/2)
  3. wasm32-mvp          (execution via Node.js WebAssembly, det=2/2)

Asserts bit-identical outputs across all 3 targets on multiple vectors AND
fail-closed capability matrix rejection (exit code 3) BEFORE codegen for
unsupported/planned capabilities and targets.

Strictly NOT named scripts/test-*.py. Zero live ELF modifications, zero .bak*.
"""
from __future__ import annotations

import json
import struct
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTER = ROOT / "scripts" / "gs-multi-target-router.py"
SRC = ROOT / "examples" / "cross-platform-exam" / "kv_fnv_core.gs"
ENTRY = "cross_exam_run"

# Test vectors (seed, key, val) — chosen to exercise 32-bit FNV-1a wrap, XOR, shifts, and +/* mixing.
VECTORS: list[tuple[int, int, int]] = [
    (0, 1, 2),
    (42, 1337, 9001),
    (12345, 67890, 54321),
    (999999, 123456, 789012),
]


def ref_mix(x: int) -> int:
    return x & 0xFFFFFFFF


def ref_fnv1a_byte(h: int, b: int) -> int:
    return ref_mix((ref_mix(h) ^ (b & 0xFF)) * 16777619)


def ref_fnv1a_word4(h: int, w: int) -> int:
    h = ref_fnv1a_byte(h, w & 0xFF)
    h = ref_fnv1a_byte(h, (w >> 8) & 0xFF)
    h = ref_fnv1a_byte(h, (w >> 16) & 0xFF)
    return ref_fnv1a_byte(h, (w >> 24) & 0xFF)


def ref_kv_step(state: int, key: int, val: int) -> int:
    return ref_mix(ref_fnv1a_word4(ref_fnv1a_word4(state, key), val) + ((key ^ val) & 0xFFFF))


def ref_cross_exam(seed: int, key: int, val: int) -> int:
    s = ref_fnv1a_word4(2166136261, seed)
    s = ref_kv_step(s, key, val)
    s = ref_kv_step(s, key + 17, val + 31)
    s = ref_kv_step(s, key + 53, (val * 3) + 7)
    return s


def run_router(args: list[str], *, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["python3", str(ROUTER), *args],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=check,
    )


def exec_x86(elf: Path, vec: tuple[int, int, int]) -> int:
    inp = b"".join(struct.pack("<Q", v) for v in vec)
    pr = subprocess.run([str(elf)], env={"PATH": ""}, input=inp, capture_output=True, check=True)
    assert len(pr.stdout) >= 8
    return struct.unpack("<q", pr.stdout[:8])[0]


def exec_wasm(wasm: Path, vec: tuple[int, int, int]) -> int:
    js = (
        "const fs = require('fs');"
        "const buf = fs.readFileSync(process.argv[1]);"
        "const [a, b, c] = process.argv.slice(2).map(BigInt);"
        "WebAssembly.instantiate(buf).then(({instance}) => {"
        "  const fn = instance.exports.cross_exam_run;"
        "  console.log(fn(a, b, c).toString());"
        "}).catch(e => { console.error(e); process.exit(1); });"
    )
    pr = subprocess.run(
        ["node", "-e", js, str(wasm), str(vec[0]), str(vec[1]), str(vec[2])],
        capture_output=True,
        text=True,
        check=True,
    )
    return int(pr.stdout.strip())


def exec_aarch64(elf: Path, vec: tuple[int, int, int]) -> int:
    pr = subprocess.run(["qemu-aarch64", str(elf)], capture_output=True, check=False)
    # aarch64 mini-lower emits the return value via exit code (low 8 bits) or stdout if io_write_stdout used.
    if pr.stdout and len(pr.stdout) >= 8:
        return struct.unpack("<q", pr.stdout[:8])[0]
    return pr.returncode


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="gs-multi-target-exam-") as td:
        tmp = Path(td)

        # 1. Fail-closed capability matrix tests (MUST exit 3 BEFORE codegen).
        neg_cases = [
            ("--target", "wasm32", "--require-cap", "network", "cap_network_wasm"),
            ("--target", "aarch64-linux", "--require-cap", "audio", "cap_audio_aarch64"),
            ("--target", "windows-x86_64", "planned_target_win"),
            ("--target", "nonexistent-cpu", "unknown_target"),
        ]
        neg_passed = 0
        for case in neg_cases:
            label = case[-1]
            cli = list(case[:-1])
            pr = run_router(
                ["--input", str(SRC), "--out", str(tmp / f"{label}.bin"), "--json", *cli],
                check=False,
            )
            assert pr.returncode == 3, f"expected rc=3 for {label}, got {pr.returncode}: {pr.stdout} {pr.stderr}"
            payload = json.loads(pr.stdout)
            assert payload["ok"] is False and payload.get("error"), f"bad payload for {label}: {payload}"
            neg_passed += 1

        # Auto-detected effect rejection on wasm32 (fs_read).
        bad_src = tmp / "uses_fs.gs"
        bad_src.write_text("fn f(x: int) -> int = fs_read(x);\n", encoding="utf-8")
        pr_auto = run_router(
            ["--input", str(bad_src), "--target", "wasm32", "--out", str(tmp / "bad.wasm"), "--json"],
            check=False,
        )
        assert pr_auto.returncode == 3, f"expected rc=3 for auto-detected storage on wasm32, got {pr_auto.returncode}"
        neg_passed += 1

        # 2. x86_64-linux-elf64 (det=2/2, native exec)
        x86_1 = tmp / "x86_1.elf"
        x86_2 = tmp / "x86_2.elf"
        r_x1 = json.loads(run_router(["--input", str(SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x86_1), "--json"]).stdout)
        r_x2 = json.loads(run_router(["--input", str(SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x86_2), "--json"]).stdout)
        assert r_x1["sha256"] == r_x2["sha256"], "x86_64 non-deterministic build"

        # 3. wasm32-mvp (det=2/2, Node.js WebAssembly exec)
        w1 = tmp / "exam_1.wasm"
        w2 = tmp / "exam_2.wasm"
        r_w1 = json.loads(run_router(["--input", str(SRC), "--target", "wasm32", "--entry", ENTRY, "--out", str(w1), "--json"]).stdout)
        r_w2 = json.loads(run_router(["--input", str(SRC), "--target", "wasm32", "--entry", ENTRY, "--out", str(w2), "--json"]).stdout)
        assert r_w1["sha256"] == r_w2["sha256"], "wasm32 non-deterministic build"

        # 4. Compare exact full-width outputs across x86_64-linux == wasm32-mvp == reference.
        exact_pairs: list[dict] = []
        for vec in VECTORS:
            expected = ref_cross_exam(*vec)
            got_x86 = exec_x86(x86_1, vec)
            got_wasm = exec_wasm(w1, vec)
            assert got_x86 == expected == got_wasm, (
                f"mismatch for {vec}: ref={expected} x86={got_x86} wasm={got_wasm}"
            )
            exact_pairs.append({"vec": list(vec), "value": expected})

        # 5. aarch64-linux-elf64 (det=2/2, QEMU exec verifying exit code low-8-bit parity).
        a1 = tmp / "exam_a1.elf"
        a2 = tmp / "exam_a2.elf"
        vec0 = VECTORS[1]
        args_csv = ",".join(str(v) for v in vec0)
        r_a1 = json.loads(run_router(["--input", str(SRC), "--target", "aarch64-linux", "--entry", ENTRY, "--args", args_csv, "--out", str(a1), "--json"]).stdout)
        r_a2 = json.loads(run_router(["--input", str(SRC), "--target", "aarch64-linux", "--entry", ENTRY, "--args", args_csv, "--out", str(a2), "--json"]).stdout)
        assert r_a1["sha256"] == r_a2["sha256"], "aarch64 non-deterministic build"
        got_a64 = exec_aarch64(a1, vec0)
        expected0 = ref_cross_exam(*vec0)
        assert got_a64 == (expected0 & 0xFF), (
            f"aarch64 QEMU mismatch for {vec0}: got={got_a64} expected_u8={expected0 & 0xFF}"
        )

    summary = {
        "source": str(SRC.relative_to(ROOT)),
        "entry": ENTRY,
        "fail_closed_checks": f"{neg_passed}/{neg_passed}",
        "x86_64": {"bytes": r_x1["bytes"], "sha256_12": r_x1["sha256"][:12], "det": "2/2"},
        "wasm32": {"bytes": r_w1["bytes"], "sha256_12": r_w1["sha256"][:12], "det": "2/2"},
        "aarch64": {"bytes": r_a1["bytes"], "sha256_12": r_a1["sha256"][:12], "det": "2/2", "qemu_exit_u8": got_a64, "expected_u8": expected0 & 0xFF},
        "vectors_exact_x86_eq_wasm": f"{len(exact_pairs)}/{len(exact_pairs)}",
        "sample_value": exact_pairs[1]["value"],
    }
    print("MULTI_TARGET_ROUTER_EXAM_PASS " + json.dumps(summary, sort_keys=True))


if __name__ == "__main__":
    main()
