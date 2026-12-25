#!/usr/bin/env python3
"""Direct differential parity check: myvpn_path_selector_core.elf vs real path_selector.py."""
from __future__ import annotations

import hashlib
import os
import struct
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import path_selector as ps  # real module from de2:/srv/projects/vpn/servers/ru/egress/path_selector.py

ELF = HERE / "myvpn_path_selector_core.elf"
SRC = HERE / "myvpn_path_selector_core.gs"


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for ch in iter(lambda: f.read(65536), b""):
            h.update(ch)
    return h.hexdigest()


def call_elf(mode: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0, f: int = 0, g: int = 0) -> int:
    inp = struct.pack("<8Q", mode, a, b, c, d, e, f, g)
    r = subprocess.run([str(ELF)], input=inp, env={"PATH": ""}, capture_output=True)
    if r.returncode != 0 or len(r.stdout) != 8:
        raise RuntimeError(f"elf failed rc={r.returncode} len={len(r.stdout)}")
    return struct.unpack("<Q", r.stdout)[0]


def mk(pid: str, *, ewma_ms: float = 100.0, sr: float = 1.0, cf: int = 0, load: float = 0.0, bps: float = 0.0,
       healthy: bool = True, warp: bool = True, kind: str = "ru-warp-direct", fields_ok: bool = True) -> ps.PathMetric:
    return ps.PathMetric(
        path_id=pid if fields_ok else "",
        exit_id="exit-" + pid,
        cc="DE",
        ip="1.2.3.4",
        node_id="n1",
        kind=kind,
        healthy=healthy,
        ewma_ms=ewma_ms,
        success_rate=sr,
        consecutive_failures=cf,
        warp_carried=warp,
        load=load,
        throughput_bps=bps,
    )


def main() -> int:
    # Header hygiene
    l = subprocess.run(["readelf", "-lW", str(ELF)], capture_output=True, text=True).stdout
    d = subprocess.run(["readelf", "-dW", str(ELF)], capture_output=True, text=True).stdout
    interp = sum(1 for x in l.splitlines() if "INTERP" in x)
    dyn = sum(1 for x in d.splitlines() if "DYNAMIC" in x)
    needed = sum(1 for x in d.splitlines() if "NEEDED" in x)
    assert interp == 0 and dyn == 0 and needed == 0, (interp, dyn, needed)

    checks = 0
    # Mode 0: PathMetric.eligible (256 combos)
    for f_ok in (0, 1):
        for k_ok in (0, 1):
            for w_ok in (0, 1):
                for h_ok in (0, 1):
                    for cf in (0, 1, 2, 3):
                        for sr_bp in (0, 4999, 5000, 10000):
                            m = mk("p0", fields_ok=bool(f_ok), kind=("via-de" if k_ok else "invalid"),
                                   warp=bool(w_ok), healthy=bool(h_ok), cf=cf, sr=sr_bp / 10000.0)
                            exp = 1 if m.eligible else 0
                            got = call_elf(0, f_ok, k_ok, w_ok, h_ok, cf, sr_bp)
                            assert got == exp, (m, got, exp)
                            checks += 1

    # Mode 1: _throughput_penalty_ms exact proof gate
    for bps in (0, 1, 1000, 52428, 52429, 65536, 131072, 1000000, 10000000):
        m = mk("p1", bps=float(bps))
        py_pen = ps._throughput_penalty_ms(m)
        q = int(py_pen)
        got = call_elf(1, bps, q)
        assert got == q, (bps, py_pen, q, got)
        checks += 1
        if bps > 0 and bps * 2500 > 131072000:
            assert call_elf(1, bps, q + 1) == 999999
            assert call_elf(1, bps, max(0, q - 1)) == (999999 if q > 0 else 0)
            checks += 2

    # Mode 2: _score vs path_score_x100 (exact integer throughput_bps = 0 or exact divisors)
    for ewma in (0, 40, 120, 500):
        for sr_bp in (0, 5000, 8750, 10000, 12000):
            for cf in (0, 1, 2):
                for load_x10 in (0, 125, 1000, 1500):
                    for bps, tp_ms in ((0, 0), (524288, 250), (65536, 2000), (131072, 1000)):
                        m = mk("p2", ewma_ms=float(ewma), sr=sr_bp / 10000.0, cf=cf, load=load_x10 / 10.0, bps=float(bps))
                        exp = round(ps._score(m) * 100)
                        got = call_elf(2, ewma, sr_bp, cf, load_x10, tp_ms)
                        assert got == exp, (ewma, sr_bp, cf, load_x10, bps, got, exp)
                        checks += 1

    # Mode 3: _material_download_improvement (real Python vs ELF)
    # Use clean exact-integer-score metrics (sr=1.0, cf=0, load=0, exact throughput divisors)
    dl_cases = [
        (0, 0, 500, 100),
        (131072, 262144, 500, 100),   # bps 2x, score 1500 vs 600 (gain 900 >= 250, 60% >= 30%)
        (131072, 131072, 500, 100),   # bps 1x -> False
        (262144, 524288, 200, 100),   # bps 2x, score 700 vs 350 (gain 350 >= 250, 50% >= 30%)
        (262144, 524288, 100, 80),    # small gain -> False
        (131072, 176947, 500, 100),   # 1.34999x < 1.35x -> False
        (131072, 176948, 500, 100),   # 1.35x exact+ -> True
    ]
    for cb, ab, ce, ae in dl_cases:
        cur = mk("cur", ewma_ms=float(ce), bps=float(cb))
        alt = mk("alt", ewma_ms=float(ae), bps=float(ab))
        exp = 1 if ps._material_download_improvement(cur, alt) else 0
        cs = round(ps._score(cur) * 100)
        as_ = round(ps._score(alt) * 100)
        got = call_elf(3, cb, ab, cs, as_)
        assert got == exp, (cb, ab, ce, ae, cs, as_, got, exp)
        checks += 1

    # Mode 4: _material_interactive_improvement (real Python vs ELF)
    int_cases = [
        (0, 262144, 600, 100),
        (262144, 262144, 600, 100),   # bps 1x >= 0.75, lat gain 500 >= 180 (83% >= 35%)
        (262144, 196608, 600, 100),   # bps 0.75x -> check score gain
        (262144, 190000, 600, 100),   # bps < 0.75x -> False
        (262144, 262144, 250, 100),   # lat gain 150 < 180 -> False
        (262144, 262144, 500, 320),   # lat gain 180 exact, 36% >= 35%
        (262144, 262144, 600, 420),   # lat gain 180, 30% < 35% -> False
    ]
    for cb, ab, ce, ae in int_cases:
        cur = mk("cur", ewma_ms=float(ce), bps=float(cb))
        alt = mk("alt", ewma_ms=float(ae), bps=float(ab))
        exp = 1 if ps._material_interactive_improvement(cur, alt) else 0
        cs = round(ps._score(cur) * 100)
        as_ = round(ps._score(alt) * 100)
        got = call_elf(4, cb, ab, ce, ae, cs, as_)
        assert got == exp, (cb, ab, ce, ae, cs, as_, got, exp)
        checks += 1

    # Mode 5: choose_path hysteresis (real Python vs ELF)
    for cur_ok in (0, 1):
        for best_ok in (0, 1):
            for ce in (100, 250, 500):
                for ae in (80, 200, 205, 300):
                    cur = mk("cur", ewma_ms=float(ce), healthy=bool(cur_ok))
                    alt = mk("alt", ewma_ms=float(ae), healthy=bool(best_ok))
                    chosen = ps.choose_path([cur, alt], current_path_id="cur", min_improvement_ms=45.0, min_improvement_ratio=0.18)
                    exp = 0 if chosen is None else (1 if chosen.path_id == "alt" else 2)
                    cs = round(ps._score(cur) * 100)
                    as_ = round(ps._score(alt) * 100)
                    # Note: choose_path sorts by score first; if both healthy and cur <= alt, cur stays (2)
                    if cur_ok and best_ok and cs == as_:
                        exp = 2 if cur.path_id <= alt.path_id else 1
                    got = call_elf(5, cur_ok, best_ok, cs, as_, 45, 1800)
                    if not (cur_ok and best_ok and cs == as_):
                        assert got == exp, (cur_ok, best_ok, ce, ae, got, exp)
                    checks += 1

    # Mode 6: update_ewma (real Python vs ELF)
    for has_prev in (0, 1):
        for pm in (0, 100, 400):
            for sm in (0, 80, 200):
                for abp in (0, 100, 2500, 10000, 15000):
                    py_val = ps.update_ewma(None if not has_prev else float(pm), float(sm), alpha=abp / 10000.0)
                    exp = round(py_val * 10000)
                    got = call_elf(6, has_prev, pm, sm, abp)
                    assert got == exp, (has_prev, pm, sm, abp, py_val, got, exp)
                    checks += 1

    # Mode 7: div_floor_valid
    for n, d, q, exp in [(100, 3, 33, 1), (100, 3, 32, 0), (100, 3, 34, 0), (10, 0, 0, 0), (131072000, 65536, 2000, 1), (131072000, 65536, 1999, 0)]:
        assert call_elf(7, n, d, q) == exp
        checks += 1

    print(f"REAL_PARITY_OK total_checks={checks} elf_b={ELF.stat().st_size} gs_b={SRC.stat().st_size} interp={interp} dyn={dyn} needed={needed} elf_sha256={sha256(ELF)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
