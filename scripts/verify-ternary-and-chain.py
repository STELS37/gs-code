#!/usr/bin/env python3
"""Regression verifier for GS-COMPILER-TERNARY-AND-CHAIN-AUDIT-FIX.

Root cause in src/selfhost/record-emitter.gs:
  rs_tref() resolved trampoline chains (op=65 arg=0; op=4 jz target) with
  rs_hop4(g, rs_hop4(g, ref, count), count), which was hard-capped at 8 hops.
  Meanwhile jtdead unconditionally elided intermediate && false-push stubs.
  For any && chain with >= 10 terms (9+ hops) inside a ternary condition,
  the first term's branch jumped into the last term's conditional jump
  instruction instead of the false branch label, re-using stale CPU flags.

Fix:
  Replace the 8-hop cap in rs_tref() with early-exiting rs_hop256()
  (rs_hop4 -> rs_hop16 -> rs_hop64 -> rs_hop256, up to 256 hops).

This verifier builds Stage 4 (native-record-emitter-linux.elf) in an isolated
temp directory (never overwriting live selfhost-pure-gs/runtime/gs_driver_p3.elf
or selfhost-pure-gs/gen/*), confirms S4 fixpoint (gen2 == gen3), and validates
two independent contexts:
  1. games: SaveV1 -> SaveV2 state/save validation (10-term && chain in ?: with let branch)
  2. servers_and_db: server request header validation (16-term && chain in ?: with let branch)
"""
from __future__ import annotations

import hashlib
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMPILE_SH = ROOT / "scripts" / "gs-selfhost-compile.sh"
BASE_GEN = ROOT / "selfhost-pure-gs" / "gen"
S4_SRC = ROOT / "src" / "selfhost" / "record-emitter.gs"

GAME_GS = """\
fn g_set_err(buf: ints, code: int) -> ints =
  ints_set(ints_set(buf, 1, code), 24, 0);

fn g_next_seed(seed: int) -> int =
  let s = seed < 0 ? (0 - seed) : seed in
  let s2 = s % 1000003 in
  (s2 * 757 + 12347) % 1000003;

fn g_do_migrate_inline(buf: ints) -> ints =
  let magic = ints_get(buf, 48, 0) in
  let v1ver = ints_get(buf, 49, 0) in
  let v1tick = ints_get(buf, 50, -1) in
  let v1x = ints_get(buf, 51, -1) in
  let v1y = ints_get(buf, 52, -1) in
  let v1score = ints_get(buf, 53, -1) in
  (magic == 1446199601 && v1ver == 1 && v1tick >= 0 && v1tick <= 100000000 &&
   v1x >= 0 && v1x <= 1000 && v1y >= 0 && v1y <= 1000 && v1score >= 0 && v1score <= 100000000) ?
  (let seed = g_next_seed(v1tick + v1score + 42) in
   let tx = (seed % 900) + 50 in
   let ty = (g_next_seed(seed) % 900) + 50 in
   let b_ok = ints_set(buf, 1, 0) in
   let b_st = ints_set(b_ok, 2, 2) in
   let b_t = ints_set(b_st, 3, v1tick) in
   let b_x = ints_set(b_t, 6, v1x) in
   let b_y = ints_set(b_x, 7, v1y) in
   let b_tx = ints_set(b_y, 9, tx) in
   let b_ty = ints_set(b_tx, 10, ty) in
   let b_m1 = ints_set(b_ty, 54, 2) in
   ints_set(b_m1, 55, 1)) :
  g_set_err(buf, 5);

fn main(buf: ints) -> ints =
  g_do_migrate_inline(buf);
"""

SERVER_GS = """\
fn s_reject(buf: ints, code: int) -> ints =
  ints_set(ints_set(buf, 1, code), 32, 0);

fn s_validate_req(buf: ints) -> ints =
  let magic = ints_get(buf, 0, 0) in
  let ver = ints_get(buf, 1, 0) in
  let method = ints_get(buf, 2, 0) in
  let flags = ints_get(buf, 3, -1) in
  let tenant = ints_get(buf, 4, -1) in
  let route = ints_get(buf, 5, -1) in
  let plen = ints_get(buf, 6, -1) in
  let timeout = ints_get(buf, 7, -1) in
  let rate = ints_get(buf, 8, -1) in
  (magic == 1196643140 && ver == 2 && method >= 1 && method <= 4 &&
   flags >= 0 && flags <= 255 && tenant >= 1 && tenant <= 100000 &&
   route >= 0 && route <= 512 && plen >= 0 && plen <= 65536 &&
   timeout >= 1 && timeout <= 30000 && rate >= 1 && rate <= 10000) ?
  (let token = (tenant * 31 + route * 7 + plen) % 1000003 in
   let b1 = ints_set(buf, 1, 0) in
   let b2 = ints_set(b1, 32, 1) in
   let b3 = ints_set(b2, 33, token) in
   let b4 = ints_set(b3, 34, plen) in
   let b5 = ints_set(b4, 35, timeout) in
   ints_set(b5, 36, rate)) :
  s_reject(buf, 400);

fn main(buf: ints) -> ints =
  s_validate_req(buf);
"""


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run_compile(src: Path, out: Path, gen_dir: Path, extra_args: list[str]) -> None:
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin")}
    cmd = [str(COMPILE_SH), str(src), str(out), *extra_args, "--gen-dir", str(gen_dir)]
    res = subprocess.run(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"compile failed ({src.name}): rc={res.returncode} {res.stderr.strip()} {res.stdout.strip()}")


def run_elf64(elf: Path, slots: list[int]) -> list[int]:
    assert len(slots) == 64
    inp = struct.pack("<II64i", 64, 0, *slots)
    res = subprocess.run([str(elf)], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={}, check=True)
    assert len(res.stdout) == 256, f"expected 256B, got {len(res.stdout)}B"
    return list(struct.unpack("<64i", res.stdout))


def main() -> int:
    with tempfile.TemporaryDirectory(prefix="gs_ternary_and_chain_") as td:
        work = Path(td)
        gen1 = work / "gen1"
        gen2 = work / "gen2"
        gen3 = work / "gen3"
        shutil.copytree(BASE_GEN, gen1)

        s4_args = [
            "--ordinal", "-1",
            "--regions", "2",
            "--scalars", "0",
            "--geo", "2097152,1048576,0",
            "--region-result",
            "--zero-owned",
        ]
        # Bootstrap gen1 (old S4) -> gen2 (fixed S4) -> gen3 (fixpoint check)
        run_compile(S4_SRC, gen1 / "native-record-emitter-linux.elf", BASE_GEN, s4_args)
        shutil.copytree(gen1, gen2)
        run_compile(S4_SRC, gen2 / "native-record-emitter-linux.elf", gen1, s4_args)
        shutil.copytree(gen2, gen3)
        run_compile(S4_SRC, gen3 / "native-record-emitter-linux.elf", gen2, s4_args)

        h2 = sha256_file(gen2 / "native-record-emitter-linux.elf")
        h3 = sha256_file(gen3 / "native-record-emitter-linux.elf")
        assert h2 == h3, f"S4 fixpoint mismatch: gen2={h2} gen3={h3}"

        elf_args = ["--ordinal", "-1", "--regions", "1", "--scalars", "0", "--geo", "64,0,0,0,0,0,0,0", "--region-result"]

        # Context 1: games (SaveV1 -> V2 validation, 10-term && chain)
        game_gs = work / "game_save.gs"
        game_elf = work / "game_save.elf"
        game_gs.write_text(GAME_GS, encoding="utf-8")
        run_compile(game_gs, game_elf, gen2, elf_args)

        def mk_game(magic=1446199601, ver=1, tick=10, x=100, y=200, score=50):
            a = [0] * 64
            a[48], a[49], a[50], a[51], a[52], a[53] = magic, ver, tick, x, y, score
            return a

        game_cases = [
            ("valid", mk_game(), 0, 2),
            ("magic_999", mk_game(magic=999), 5, 0),
            ("magic_0", mk_game(magic=0), 5, 0),
            ("magic_neg", mk_game(magic=-1), 5, 0),
            ("ver_2", mk_game(ver=2), 5, 0),
            ("tick_neg", mk_game(tick=-1), 5, 0),
            ("tick_over", mk_game(tick=100000001), 5, 0),
            ("x_neg", mk_game(x=-1), 5, 0),
            ("x_over", mk_game(x=1001), 5, 0),
            ("y_over", mk_game(y=1001), 5, 0),
            ("score_neg", mk_game(score=-5), 5, 0),
            ("score_over", mk_game(score=100000001), 5, 0),
        ]
        for label, slots, exp_err, exp_m1 in game_cases:
            out = run_elf64(game_elf, slots)
            assert (out[1], out[54]) == (exp_err, exp_m1), f"games:{label} got={(out[1], out[54])} exp={(exp_err, exp_m1)}"

        # Context 2: servers_and_db (request header validation, 16-term && chain)
        srv_gs = work / "srv_req.gs"
        srv_elf = work / "srv_req.elf"
        srv_gs.write_text(SERVER_GS, encoding="utf-8")
        run_compile(srv_gs, srv_elf, gen2, elf_args)

        def mk_srv(magic=1196643140, ver=2, method=1, flags=0, tenant=42, route=7, plen=128, timeout=5000, rate=100):
            a = [0] * 64
            a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8] = (
                magic, ver, method, flags, tenant, route, plen, timeout, rate
            )
            return a

        srv_cases = [
            ("valid", mk_srv(), 0, 1),
            ("magic_999", mk_srv(magic=999), 400, 0),
            ("magic_0", mk_srv(magic=0), 400, 0),
            ("ver_1", mk_srv(ver=1), 400, 0),
            ("method_0", mk_srv(method=0), 400, 0),
            ("method_5", mk_srv(method=5), 400, 0),
            ("flags_neg", mk_srv(flags=-1), 400, 0),
            ("flags_over", mk_srv(flags=256), 400, 0),
            ("tenant_0", mk_srv(tenant=0), 400, 0),
            ("tenant_over", mk_srv(tenant=100001), 400, 0),
            ("route_neg", mk_srv(route=-1), 400, 0),
            ("route_over", mk_srv(route=513), 400, 0),
            ("plen_neg", mk_srv(plen=-1), 400, 0),
            ("plen_over", mk_srv(plen=65537), 400, 0),
            ("timeout_0", mk_srv(timeout=0), 400, 0),
            ("timeout_over", mk_srv(timeout=30001), 400, 0),
            ("rate_0", mk_srv(rate=0), 400, 0),
            ("rate_over", mk_srv(rate=10001), 400, 0),
        ]
        for label, slots, exp_err, exp_ok in srv_cases:
            out = run_elf64(srv_elf, slots)
            assert (out[1], out[32]) == (exp_err, exp_ok), f"srv:{label} got={(out[1], out[32])} exp={(exp_err, exp_ok)}"

        print(
            f"TERNARY_AND_CHAIN_PASS s4_sha256={h2} fixpoint=2/2 "
            f"games={len(game_cases)}/{len(game_cases)} servers_and_db={len(srv_cases)}/{len(srv_cases)}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
