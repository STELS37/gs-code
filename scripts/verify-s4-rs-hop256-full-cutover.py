#!/usr/bin/env python3
"""Unified isolated dry-run cutover & instant-rollback harness for S4 rs_hop256.

Verifies the full readiness contour of S4 gen2 (0e22e5e2...) as a drop-in
architectural replacement for live native-record-emitter-linux.elf (6d7918c6...)
WITHOUT touching any live binary in selfhost-pure-gs/.

Stages verified inside an ephemeral /tmp/ contour:
  1. Live baseline invariants (driver dd7b224a..., live S4 6d7918c6..., SHA256SUMS 6/6).
  2. Owner-window guard (--apply without --confirm-owner-window must fail).
  3. Isolated cutover --apply --confirm-owner-window (gen1->gen2->gen3 fixpoint,
     --verify-stack --json, --fixed-point --json, atomic swap, SHA256SUMS).
  4. 6/6 production apps (greenchat, office-managers-os, myvpn, slteshka, ledger,
     tender): byte-identical ELF size+sha256 and zero/nz output parity vs 6d7918c6...
  5. Direct 10-term && game_session.gs persistent 1,200-tick check
     (det_rebuild=2/2, missed_16_7ms=0, final_hash=990247305).
  6. Instant --rollback from git ref inside isolated mirror (exact 6d7918c6...
     and SHA256SUMS restoration + timing).
  7. Post-swap failure auto-rollback drill (corrupted post-swap check must fail
     and automatically restore 6d7918c6... and SHA256SUMS byte-for-byte).
  8. Post-run live invariants re-verification.

Strictly NOT named scripts/test-*.py. Zero new .c, zero .bak*, zero worktrees.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import struct
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE_GEN = ROOT / "selfhost-pure-gs" / "gen"
LIVE_S4 = LIVE_GEN / "native-record-emitter-linux.elf"
LIVE_SHA_FILE = LIVE_GEN / "SHA256SUMS"
DRIVER_BIN = ROOT / "selfhost-pure-gs" / "bin" / "gs_driver_p3.elf"
DRIVER_RT = ROOT / "selfhost-pure-gs" / "runtime" / "gs_driver_p3.elf"
CUTOVER_SH = ROOT / "scripts" / "cutover-s4-rs-hop256.sh"
GS_BUILD = ROOT / "scripts" / "pure-gs" / "gs_build.elf"
SEM_LOWER = ROOT / "scripts" / "pure-gs" / "gs_semantic_lower_cli.elf"
SESSION_VERIFIER = ROOT / "scripts" / "verify-game-session-1200-direct.py"

EXPECTED_DRIVER_SHA = "dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7"
EXPECTED_BASE_S4_SHA = "6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b"
EXPECTED_NEW_S4_SHA = "0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b"
EXPECTED_NEW_S4_BYTES = 82239

PROD_APPS = (
    ("greenchat", 16),
    ("office-managers-os", 8),
    ("myvpn", 15),
    ("slteshka", 15),
    ("ledger", 15),
    ("tender", 6),
)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd: list[str], *, cwd: Path | None = None, env: dict[str, str] | None = None,
        input_bytes: bytes | None = None, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        cwd=str(cwd or ROOT),
        env=env,
        input=input_bytes,
        capture_output=True,
        check=check,
    )


def assert_live_invariants() -> None:
    assert sha256_file(DRIVER_BIN) == EXPECTED_DRIVER_SHA, "driver bin sha drift"
    assert sha256_file(DRIVER_RT) == EXPECTED_DRIVER_SHA, "driver rt sha drift"
    assert sha256_file(LIVE_S4) == EXPECTED_BASE_S4_SHA, "live S4 sha drift (must remain untouched)"
    run(["sha256sum", "-c", "SHA256SUMS"], cwd=LIVE_GEN)


def build_isolated_mirror(mirror: Path, *, init_git: bool = False) -> Path:
    (mirror / "selfhost-pure-gs").mkdir(parents=True, exist_ok=True)
    (mirror / "scripts").mkdir(parents=True, exist_ok=True)
    gen_dst = mirror / "selfhost-pure-gs" / "gen"
    shutil.copytree(LIVE_GEN, gen_dst)
    cutover_dst = mirror / "scripts" / "cutover-s4-rs-hop256.sh"
    shutil.copy2(CUTOVER_SH, cutover_dst)
    cutover_dst.chmod(0o755)
    for rel in (
        "src",
        "std",
        "scripts/gs-selfhost-compile.sh",
        "selfhost-pure-gs/bin",
        "selfhost-pure-gs/runtime",
    ):
        os.symlink(str(ROOT / rel), str(mirror / rel))
    if init_git:
        run(["git", "init", "-q"], cwd=mirror)
        run(["git", "config", "user.name", "gs-harness"], cwd=mirror)
        run(["git", "config", "user.email", "harness@local"], cwd=mirror)
        run(["git", "add", "selfhost-pure-gs/gen/native-record-emitter-linux.elf"], cwd=mirror)
        run(["git", "commit", "-q", "-m", "baseline"], cwd=mirror)
    return gen_dst


def lower_app(app: str, work: Path) -> Path:
    src = ROOT / "apps" / "pure-gs" / app / "main.gs"
    snap = work / f"{app}.snap.gs"
    text = src.read_text(encoding="utf-8")
    if any(line.startswith("import ") for line in text.splitlines()):
        deps_out = run([str(GS_BUILD), "--list-deps", str(src)]).stdout.decode("utf-8")
        dep_files = [Path(d.strip()) for d in deps_out.splitlines() if d.strip()]
        dep_files.append(src)
        parts: list[str] = []
        for df in dep_files:
            for line in df.read_text(encoding="utf-8").splitlines():
                if not line.lstrip().startswith("import "):
                    parts.append(line)
        snap.write_text("\n".join(parts) + "\n", encoding="utf-8")
    else:
        snap.write_text(text, encoding="utf-8")

    has_sem = any(
        line.lstrip().startswith(("enum ", "machine ", "topology ", "law ", "node("))
        for line in snap.read_text(encoding="utf-8").splitlines()
    )
    if has_sem and SEM_LOWER.exists() and os.access(SEM_LOWER, os.X_OK):
        lowered = work / f"{app}.sem.gs"
        run([str(SEM_LOWER), str(snap), str(lowered)])
        lowered.replace(snap)
    return snap


def first_i64(raw: bytes) -> int:
    assert len(raw) >= 8, f"short output ({len(raw)} bytes)"
    return struct.unpack("<q", raw[:8])[0]


def verify_six_prod_apps(new_gen: Path, work: Path) -> dict[str, dict]:
    results: dict[str, dict] = {}
    for app, scalars in PROD_APPS:
        snap = lower_app(app, work)
        base_elf = work / f"{app}.base.elf"
        new_elf = work / f"{app}.new.elf"

        for gen_dir, out_elf in ((LIVE_GEN, base_elf), (new_gen, new_elf)):
            env = {"PATH": "", "GS_SELFHOST_GEN_DIR": str(gen_dir)}
            run(
                [
                    str(DRIVER_BIN), "--det-compile", str(snap), str(out_elf),
                    "--ordinal", "-1", "--regions", "0",
                    "--scalars", str(scalars), "--bool-mask", "0", "--scalar-result",
                ],
                env=env,
            )

        b_sha = sha256_file(base_elf)
        n_sha = sha256_file(new_elf)
        b_sz = base_elf.stat().st_size
        n_sz = new_elf.stat().st_size
        assert b_sz == n_sz and b_sha == n_sha, (
            f"app {app} mismatch: base=({b_sz},{b_sha[:12]}) new=({n_sz},{n_sha[:12]})"
        )

        zero_in = b"\x00" * (8 * scalars)
        nz_in = b"".join(struct.pack("<Q", i) for i in range(1, scalars + 1))
        bz = first_i64(run([str(base_elf)], env={"PATH": ""}, input_bytes=zero_in).stdout)
        nz_base = first_i64(run([str(base_elf)], env={"PATH": ""}, input_bytes=nz_in).stdout)
        nz_new_z = first_i64(run([str(new_elf)], env={"PATH": ""}, input_bytes=zero_in).stdout)
        nz_new_nz = first_i64(run([str(new_elf)], env={"PATH": ""}, input_bytes=nz_in).stdout)
        assert bz == nz_new_z and nz_base == nz_new_nz, f"app {app} output drift"

        results[app] = {
            "bytes": n_sz,
            "sha256_12": n_sha[:12],
            "delta_bytes": n_sz - b_sz,
            "same_bin": True,
            "zero": bz,
            "nz": nz_base,
        }
    return results


def verify_auto_rollback(tmp_root: Path, base_sums_bytes: bytes) -> dict:
    mirror = tmp_root / "autorollback-mirror"
    gen_dst = build_isolated_mirror(mirror)
    cutover = mirror / "scripts" / "cutover-s4-rs-hop256.sh"
    # Inject a post-swap failure right after SWAPPED=1 by corrupting SHA256SUMS verification.
    src = cutover.read_text(encoding="utf-8")
    needle = '  env -i PATH="" GS_SELFHOST_GEN_DIR="$GEN_DIR" "$DRIVER_BIN" --verify-stack --json >/dev/null || die "post-swap --verify-stack failed"'
    assert needle in src, "expected post-swap verify line not found"
    src = src.replace(needle, '  die "injected post-swap failure for auto-rollback drill"', 1)
    cutover.write_text(src, encoding="utf-8")
    cutover.chmod(0o755)

    pr = run([str(cutover), "--apply", "--confirm-owner-window"], cwd=mirror, check=False)
    assert pr.returncode != 0, "injected failure unexpectedly passed"
    restored_sha = sha256_file(gen_dst / "native-record-emitter-linux.elf")
    restored_sums = (gen_dst / "SHA256SUMS").read_bytes()
    assert restored_sha == EXPECTED_BASE_S4_SHA, f"auto-rollback bad sha: {restored_sha}"
    assert restored_sums == base_sums_bytes, "auto-rollback SHA256SUMS mismatch"
    assert b"CUTOVER_AUTO_ROLLBACK" in pr.stderr, "missing CUTOVER_AUTO_ROLLBACK marker"
    return {"passed": True, "restored_s4_sha": restored_sha[:12], "sha256sums_exact": True}


def main() -> None:
    assert_live_invariants()
    base_sums_bytes = LIVE_SHA_FILE.read_bytes()

    with tempfile.TemporaryDirectory(prefix="gs-s4-full-cutover-") as td:
        tmp = Path(td)
        mirror = tmp / "mirror"
        app_work = tmp / "apps"
        app_work.mkdir(parents=True, exist_ok=True)
        iso_gen = build_isolated_mirror(mirror, init_git=True)
        iso_cutover = mirror / "scripts" / "cutover-s4-rs-hop256.sh"

        # 2. Owner-window guard must reject --apply without --confirm-owner-window.
        guard = run([str(iso_cutover), "--apply"], cwd=mirror, check=False)
        assert guard.returncode != 0, "owner-window guard failed to reject bare --apply"

        # 3. Full isolated cutover --apply --confirm-owner-window.
        t0 = time.perf_counter()
        ap = run([str(iso_cutover), "--apply", "--confirm-owner-window"], cwd=mirror)
        apply_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        assert b"CUTOVER_APPLY=PASS" in ap.stdout, "missing CUTOVER_APPLY=PASS"
        swapped_s4 = iso_gen / "native-record-emitter-linux.elf"
        assert sha256_file(swapped_s4) == EXPECTED_NEW_S4_SHA
        assert swapped_s4.stat().st_size == EXPECTED_NEW_S4_BYTES
        run(["sha256sum", "-c", "SHA256SUMS"], cwd=iso_gen)

        # 4. 6/6 production apps exact binary & output parity against swapped isolated gen.
        apps_report = verify_six_prod_apps(iso_gen, app_work)

        # 5. Direct 10-term && game_session.gs 1,200-tick check.
        sess_pr = run(["python3", str(SESSION_VERIFIER)], cwd=ROOT)
        sess_line = sess_pr.stdout.decode("utf-8").strip().splitlines()[-1]
        assert sess_line.startswith("GAME_SESSION_1200_DIRECT_PASS "), f"unexpected session line: {sess_line}"
        sess_metrics = json.loads(sess_line.split(" ", 1)[1])
        assert sess_metrics["missed_16_7ms"] == 0
        assert sess_metrics["final_hash"] == 990247305
        assert sess_metrics["det_rebuild"] == "2/2"

        # 6. Instant --rollback inside isolated mirror.
        t1 = time.perf_counter()
        rb = run([str(iso_cutover), "--rollback"], cwd=mirror)
        rollback_ms = round((time.perf_counter() - t1) * 1000.0, 2)
        assert b"CUTOVER_ROLLBACK=PASS" in rb.stdout, "missing CUTOVER_ROLLBACK=PASS"
        assert sha256_file(swapped_s4) == EXPECTED_BASE_S4_SHA
        assert (iso_gen / "SHA256SUMS").read_bytes() == base_sums_bytes

        # 7. Auto-rollback drill on injected post-swap failure.
        auto_rb = verify_auto_rollback(tmp, base_sums_bytes)

    # 8. Final check: live tree completely untouched.
    assert_live_invariants()

    summary = {
        "driver_sha12": EXPECTED_DRIVER_SHA[:12],
        "base_s4_sha12": EXPECTED_BASE_S4_SHA[:12],
        "target_s4_sha12": EXPECTED_NEW_S4_SHA[:12],
        "target_s4_bytes": EXPECTED_NEW_S4_BYTES,
        "apply_ms": apply_ms,
        "rollback_ms": rollback_ms,
        "auto_rollback": auto_rb,
        "apps_parity": f"{len(apps_report)}/{len(PROD_APPS)}",
        "apps": apps_report,
        "game_session": {
            "missed_16_7ms": sess_metrics["missed_16_7ms"],
            "final_hash": sess_metrics["final_hash"],
            "total_ms": sess_metrics["total_ms"],
            "p99_ms": sess_metrics["p99_ms"],
            "max_ms": sess_metrics["max_ms"],
        },
        "live_modified": False,
    }
    print("S4_RS_HOP256_FULL_CUTOVER_PASS " + json.dumps(summary, sort_keys=True))


if __name__ == "__main__":
    main()
