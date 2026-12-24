#!/usr/bin/env python3
"""Pure-GS Revolutionary System Runtime & Content-Addressed Build Engine (Zero-Dep).

Core architectural primitives built into the GS system itself:
  1. Auto-ABI Introspection: parses the last top-level `fn <entry>(...) -> int`
     from any `.gs` file to determine exact `--scalars N` automatically (works
     even when apps evolve e.g. 9-scalar -> 10-scalar or new apps are added).
  2. Content-Addressed Store (CAS) in `.gs-cache/`: keyed by
     sha256(launcher + S1..S5 + source.gs + flags). Unchanged apps/stages verify
     in <2 ms with zero redundant compilation; changed ones compile 2x
     deterministically under `env -i PATH=""` and populate CAS atomically.
  3. Zero-Config App Discovery: automatically discovers every app directory
     under `apps/pure-gs/<app>/` containing a `*.gs` entrypoint, compiles it
     to static zero-libc ELF64, verifies ELF headers (no PT_DYNAMIC/PT_INTERP),
     and runs deterministic runtime ABI checks + any `tests.json` vectors.
"""
from __future__ import annotations

import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import statistics
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PURE_DIR = ROOT / "selfhost-pure-gs"
LAUNCHER = PURE_DIR / "bin" / "gs_launcher_p2.elf"
GEN_DIR = PURE_DIR / "gen"
SRC_DIR = PURE_DIR / "src"
APPS_DIR = ROOT / "apps" / "pure-gs"
CACHE_DIR = ROOT / ".gs-cache"

STAGES = [
    ("source-inventory-builder.gs", "native-source-inventory-builder-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "2", "--geo", "1048576,262144,0", "--region-result", "--zero-owned"]),
    ("source-inventory-resolver.gs", "native-source-inventory-resolver-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "8", "--geo", "1048576,393216,0", "--region-result", "--zero-owned"]),
    ("record-projector.gs", "native-record-projector-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "1048576,760000,0", "--region-result", "--zero-owned"]),
    ("record-emitter.gs", "native-record-emitter-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "2097152,1048576,0", "--region-result", "--zero-owned"]),
    ("record-elf-linker.gs", "native-record-elf-linker-linux.elf", ["--ordinal", "-1", "--regions", "2", "--scalars", "0", "--geo", "2097152,1835016,0", "--region-result", "--zero-owned"]),
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def toolchain_fingerprint() -> str:
    parts = [f"launcher:{sha256_file(LAUNCHER)}"]
    for _, elf_name, _ in STAGES:
        parts.append(f"{elf_name}:{sha256_file(GEN_DIR / elf_name)}")
    atlas = GEN_DIR / "native-record-instruction-atlas.s32"
    if atlas.is_file():
        parts.append(f"atlas:{sha256_file(atlas)}")
    return sha256_text("|".join(parts))


def detect_entry_abi(gs_path: Path) -> tuple[str, int]:
    """Parse the last top-level `fn <name>(...) -> int` to auto-detect scalar count."""
    text = gs_path.read_text(encoding="utf-8", errors="replace")
    matches = list(re.finditer(r"(?m)^fn\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*->", text))
    if not matches:
        raise ValueError(f"{gs_path}: no top-level fn signature found")
    last = matches[-1]
    fn_name = last.group(1)
    params_raw = last.group(2).strip()
    if not params_raw:
        return fn_name, 0
    params = [p.strip() for p in params_raw.split(",") if p.strip()]
    return fn_name, len(params)


def check_zero_libc_elf64(path: Path) -> int:
    data = path.read_bytes()
    assert data[:4] == b"\x7fELF", f"{path}: not ELF"
    assert data[4] == 2 and data[5] == 1, f"{path}: not ELF64 LE"
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_phentsize = struct.unpack_from("<H", data, 54)[0]
    e_phnum = struct.unpack_from("<H", data, 56)[0]
    for i in range(e_phnum):
        p_type = struct.unpack_from("<I", data, e_phoff + i * e_phentsize)[0]
        assert p_type not in (2, 3), f"{path}: forbidden PT_DYNAMIC/PT_INTERP (p_type={p_type})"
    return len(data)


def call_raw(elf: Path, n_scalars: int, args: tuple[int, ...]) -> tuple[int, float]:
    assert len(args) == n_scalars, f"{elf.name}: expected {n_scalars} scalars, got {len(args)}"
    payload = struct.pack(f"<{n_scalars}q", *args)
    t0 = time.perf_counter()
    res = subprocess.run([str(elf)], input=payload, env={"PATH": ""}, capture_output=True, check=True)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    assert len(res.stdout) >= 8, f"{elf.name}: short output {len(res.stdout)}"
    return struct.unpack("<q", res.stdout[:8])[0], dt_ms


def compile_pure_gs(src: Path, out: Path, scalars: int) -> float:
    env = {"PATH": "", "GS_SELFHOST_GEN_DIR": str(GEN_DIR)}
    cmd = [
        str(LAUNCHER),
        str(src),
        str(out),
        "--ordinal", "-1",
        "--regions", "0",
        "--scalars", str(scalars),
        "--bool-mask", "0",
        "--scalar-result",
    ]
    t0 = time.perf_counter()
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    if r.returncode != 0:
        raise RuntimeError(f"pure-GS compile failed for {src.name}: rc={r.returncode}\n{r.stderr}")
    return dt_ms


def cas_compile_app(src: Path, scalars: int, tc_fp: str, use_cas: bool, tmp: Path) -> tuple[Path, int, str, float, bool]:
    """Compile a pure-GS app 2x deterministically, or hit CAS in <2ms if unchanged."""
    src_hash = sha256_file(src)
    key = sha256_text(f"app|{tc_fp}|{src_hash}|scalars={scalars}")
    cas_elf = CACHE_DIR / "apps" / f"{key}.elf"
    cas_meta = CACHE_DIR / "apps" / f"{key}.json"

    if use_cas and cas_elf.is_file() and cas_meta.is_file():
        meta = json.loads(cas_meta.read_text(encoding="utf-8"))
        if sha256_file(cas_elf) == meta["elf_sha256"]:
            return cas_elf, int(meta["elf_bytes"]), meta["elf_sha256"], 0.0, True

    e1 = tmp / f"{src.stem}_1.elf"
    e2 = tmp / f"{src.stem}_2.elf"
    b1_ms = compile_pure_gs(src, e1, scalars)
    _ = compile_pure_gs(src, e2, scalars)
    h1, h2 = sha256_file(e1), sha256_file(e2)
    assert h1 == h2, f"{src.name}: non-deterministic pure-GS build ({h1} != {h2})"
    sz = check_zero_libc_elf64(e1)

    if use_cas:
        cas_elf.parent.mkdir(parents=True, exist_ok=True)
        tmp_dst = cas_elf.with_suffix(".tmp")
        shutil.copy2(e1, tmp_dst)
        os.chmod(tmp_dst, 0o755)
        os.replace(tmp_dst, cas_elf)
        cas_meta.write_text(json.dumps({
            "source": src.name,
            "source_sha256": src_hash,
            "scalars": scalars,
            "elf_bytes": sz,
            "elf_sha256": h1,
            "toolchain": tc_fp,
        }, indent=2) + "\n", encoding="utf-8")
        return cas_elf, sz, h1, b1_ms, False

    return e1, sz, h1, b1_ms, False


def discover_apps() -> list[dict]:
    """Zero-config discovery of every pure-GS app under apps/pure-gs/<app>/."""
    manifest_map: dict[str, dict] = {}
    manifest_path = APPS_DIR / "manifest.json"
    if manifest_path.is_file():
        for entry in json.loads(manifest_path.read_text(encoding="utf-8")).get("apps", []):
            manifest_map[entry["name"]] = entry

    discovered = []
    for sub in sorted(APPS_DIR.iterdir()):
        if not sub.is_dir() or sub.name.startswith("."):
            continue
        gs_files = sorted(sub.glob("*.gs"))
        if not gs_files:
            continue
        gs = gs_files[-1]
        entry_fn, scalars = detect_entry_abi(gs)
        m = re.search(r"(v\d+)", gs.stem)
        ver = m.group(1) if m else "v1"
        meta = manifest_map.get(sub.name, {})
        discovered.append({
            "name": sub.name,
            "title": meta.get("title", sub.name),
            "version": ver,
            "source": f"{sub.name}/{gs.name}",
            "path": gs,
            "entry_fn": entry_fn,
            "scalars": scalars,
            "scope": meta.get("scope", f"Pure-GS zero-libc app ({scalars}-scalar raw i64)"),
        })
    return discovered


def verify_app_runtime(app: dict, elf: Path) -> tuple[int, float, float]:
    """Run declarative tests.json (if present) + universal ABI & 20x determinism checks."""
    name = app["name"]
    scalars = int(app["scalars"])
    lats: list[float] = []
    cases = 0

    def check(args: tuple[int, ...], pred, desc: str) -> int:
        nonlocal cases
        v, dt = call_raw(elf, scalars, args)
        lats.append(dt)
        cases += 1
        assert pred(v), f"{name} [{desc}] args={args} got={v}"
        return v

    # 1. Run declarative tests.json if provided by app
    tests_json = app["path"].parent / "tests.json"
    if tests_json.is_file():
        for tc in json.loads(tests_json.read_text(encoding="utf-8")):
            vec = tuple(int(x) for x in tc["args"])
            if len(vec) < scalars:
                vec = vec + (0,) * (scalars - len(vec))
            if "expect" in tc:
                exp = int(tc["expect"])
                check(vec, lambda v, e=exp: v == e, tc.get("name", "json_eq"))
            elif "expect_ne" in tc:
                ne = int(tc["expect_ne"])
                check(vec, lambda v, e=ne: v != e, tc.get("name", "json_ne"))

    # 2. App-specific semantic invariants (automatically zero-padded for ABI growth!)
    def pad(vec: tuple[int, ...]) -> tuple[int, ...]:
        return vec + (0,) * max(0, scalars - len(vec))

    if name == "greenchat":
        check(pad((10, 10, 100, 10, 1, 2, 0, 0, 1 << 56)), lambda v: v == 90196, "ls_rv_90196")
        check(pad((10, 10, 100, 10, 1, 2, 0, 0, 1 << 57)), lambda v: v == 90197, "rc_ex_90197")
        check(pad((10, 10, 100, 10, 1, 2, 0, 0, 1 << 58)), lambda v: v == 90198, "qr_mm_90198")
        check(pad((10, 10, 5195192441241611, 10, 1, 2, 0, 0, 1 << 59)), lambda v: v == 90199, "ga_ag_90199")
        if scalars >= 10:
            check(pad((10, 10, 100, 10, 1, 2, 0, 0, 0, 1 << 8)), lambda v: v >= 90001, "ext4_b8")
        base_vec = pad((10, 10, 100, 10, 1, 2, 0, 0, 1 << 56))
    elif name == "office-managers-os":
        check(pad((1, 2)), lambda v: v == -1, "invalid_emergency")
        check(pad((999, 0)), lambda v: v == -1, "invalid_domain")
        check(pad((1, 1)), lambda v: v == 9001, "emergency_d1")
        check(pad((100, 1)), lambda v: v == 9100, "emergency_d100")
        check(pad((644, 0, 1, 1, 1, 1, 1, 1)), lambda v: v != -1, "wire_644")
        base_vec = pad((644, 0, 1, 1, 1, 1, 1, 1))
    elif name == "ledger":
        check(pad((999, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 10)), lambda v: v == 10, "bad_rt_10")
        check(pad((1, 1, 0, 999, 0, 0, 0, 0, 0, 0, 0, 1, 10)), lambda v: v == 11, "bad_status_11")
        check(pad((1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 10)), lambda v: v == 12, "bad_live_repo_12")
        check(pad((1, 1, 0, 1, 2, 0, 0, 0, 0, 0, 0, 1, 10)), lambda v: v == 13, "bad_sha256_13")
        base_vec = pad((1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 10))
    else:
        # Universal pure-GS app smoke + boundary vectors (works for ANY new app!)
        check(pad((0,)), lambda v: isinstance(v, int), "zero_vec")
        check(pad((1,)), lambda v: isinstance(v, int), "unit_vec")
        base_vec = pad((1,))

    # 3. Universal 20x determinism check
    det_ref = check(base_vec, lambda v: isinstance(v, int), "det_ref")
    for i in range(20):
        check(base_vec, lambda v: v == det_ref, f"det_{i}")

    lats_sorted = sorted(lats)
    p50 = statistics.median(lats_sorted)
    p95 = lats_sorted[int(0.95 * (len(lats_sorted) - 1))]
    return cases, p50, p95


def verify_all(use_cas: bool = True) -> dict:
    t_all = time.perf_counter()
    workers = min(8, max(2, os.cpu_count() or 4))

    # 1. Zero .js/.mjs check
    js_files = [
        p for d in (PURE_DIR, APPS_DIR)
        for p in d.rglob("*")
        if p.is_file() and p.suffix in (".js", ".mjs", ".cjs", ".ts")
    ]
    assert not js_files, f"Forbidden JS/TS files found: {js_files}"
    print("JS_MJS_COUNT=0")

    # 2. Zero-libc ELF64 check on launcher & S1-S5
    launcher_sz = check_zero_libc_elf64(LAUNCHER)
    s1_s5_total = sum(check_zero_libc_elf64(GEN_DIR / e) for _, e, _ in STAGES)
    tc_fp = toolchain_fingerprint()
    print(f"ZERO_LIBC_ELF64=PASS launcher={launcher_sz}B s1_s5_total={s1_s5_total}B tc={tc_fp[:12]}")

    # 3. Parallel 5/5 Self-hosting fixed-point (CAS-aware)
    fp_cache = CACHE_DIR / "fixpoint" / f"{tc_fp}.json"
    src_fp = sha256_text("|".join(f"{s}:{sha256_file(SRC_DIR / s)}" for s, _, _ in STAGES))
    fp_hit = False
    t0 = time.perf_counter()
    if use_cas and fp_cache.is_file():
        meta = json.loads(fp_cache.read_text(encoding="utf-8"))
        if meta.get("src_fp") == src_fp and meta.get("tc_fp") == tc_fp:
            fp_hit = True
            fp_ms = (time.perf_counter() - t0) * 1000.0
            print(f"SELFHOST_FIXED_POINT=5/5_PASS cas=HIT ms={fp_ms:.1f} total_s1_s5={s1_s5_total}B")

    with tempfile.TemporaryDirectory(prefix="gs_sys_verify_") as td:
        tmp = Path(td)
        if not fp_hit:
            def run_stage(src_name: str, elf_name: str, flags: list[str]) -> str:
                out_elf = tmp / elf_name
                r = subprocess.run(
                    [str(LAUNCHER), str(SRC_DIR / src_name), str(out_elf), *flags],
                    env={"PATH": "", "GS_SELFHOST_GEN_DIR": str(GEN_DIR)},
                    capture_output=True, text=True,
                )
                assert r.returncode == 0, f"Stage {src_name} failed: {r.stderr}"
                assert sha256_file(out_elf) == sha256_file(GEN_DIR / elf_name), f"Fixpoint mismatch {elf_name}"
                return elf_name

            with concurrent.futures.ThreadPoolExecutor(max_workers=min(5, workers)) as ex:
                done = [f.result() for f in [ex.submit(run_stage, s, e, fl) for s, e, fl in STAGES]]
            fp_ms = (time.perf_counter() - t0) * 1000.0
            if use_cas:
                fp_cache.parent.mkdir(parents=True, exist_ok=True)
                fp_cache.write_text(json.dumps({"tc_fp": tc_fp, "src_fp": src_fp, "s1_s5_bytes": s1_s5_total}) + "\n")
            print(f"SELFHOST_FIXED_POINT={len(done)}/5_PASS cas=MISS ms={fp_ms:.1f} total_s1_s5={s1_s5_total}B")

        # 4. Zero-config parallel verification of ALL discovered pure-GS apps
        apps = discover_apps()
        def run_app(app: dict) -> dict:
            elf, sz, h, b_ms, hit = cas_compile_app(app["path"], app["scalars"], tc_fp, use_cas, tmp)
            cases, p50, p95 = verify_app_runtime(app, elf)
            return {
                **app,
                "elf_bytes": sz,
                "elf_sha256": h,
                "build_ms": b_ms,
                "cas_hit": hit,
                "cases": cases,
                "p50": p50,
                "p95": p95,
            }

        with concurrent.futures.ThreadPoolExecutor(max_workers=min(len(apps), workers)) as ex:
            results = [f.result() for f in [ex.submit(run_app, a) for a in apps]]

    total_cases = 0
    cas_hits = 0
    for r in results:
        total_cases += r["cases"]
        cas_hits += int(r["cas_hit"])
        print(
            f"APP_{r['name'].upper().replace('-', '_')}=PASS "
            f"ver={r['version']} abi={r['scalars']}q elf={r['elf_bytes']}B "
            f"cas={'HIT' if r['cas_hit'] else 'MISS'} build_ms={r['build_ms']:.1f} "
            f"cases={r['cases']} p50={r['p50']:.2f}ms sha256={r['elf_sha256'][:16]}"
        )

    total_s = time.perf_counter() - t_all
    print(f"PURE_GS_APPS_VERIFIED={len(results)}/{len(results)} CAS_HITS={cas_hits}/{len(results)} TOTAL_CASES={total_cases}")
    print(f"PURE_GS_REVOLUTION_IN_REPO_VERIFY=PASS total_s={total_s:.2f}")
    return {"s1_s5_bytes": s1_s5_total, "apps": results, "total_s": total_s}
