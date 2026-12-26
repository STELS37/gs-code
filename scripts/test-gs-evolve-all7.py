#!/usr/bin/env python3
"""E2E passport-driven evolution contract across all 6 prod apps + universal-game-exam (7/7).

Proves:
  1. scripts/gs-evolve.py reads & validates gs.projects.jsonl (state_schema, migration, exam,
     targets, capabilities) with fail-closed rc=2 on unknown app, unsupported target, emit_only
     target (without --allow-emit-only), and missing capability.
  2. scripts/gs evolve --apply and scripts/gs evolve-apply route cleanly to scripts/gs-evolve.py
     without breaking read-only scripts/gs evolve.
  3. ONE unified engine executes stage -> exam -> CoW migration -> CAS activate -> fault-injection
     auto-rollback -> explicit rollback -> verify-chain (clean rc=0 & tampered rc=2) across all 7 apps:
     greenchat, ledger, myvpn, slteshka, tender, office-managers-os, universal-game-exam.
"""
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

REPO = pathlib.Path(__file__).resolve().parent.parent
EVOLVE = REPO / "scripts" / "gs-evolve.py"
GS_CLI = REPO / "scripts" / "gs"
PASSPORT = REPO / "gs.projects.jsonl"
PURE_GS_MANIFEST = REPO / "apps" / "pure-gs" / "manifest.json"
PROD_APPS = ["greenchat", "ledger", "myvpn", "slteshka", "tender", "office-managers-os"]
ALL_APPS = PROD_APPS + ["universal-game-exam"]


def sha256_file(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def run_cmd(cmd, expect_rc=0):
    proc = subprocess.run(cmd, capture_output=True, text=True, cwd=str(REPO))
    if proc.returncode != expect_rc:
        raise AssertionError(
            f"cmd {cmd[:4]} returned {proc.returncode}, expected {expect_rc}\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    return proc


def read_receipts(state_dir: pathlib.Path):
    p = state_dir / "receipts.jsonl"
    return [json.loads(ln) for ln in p.read_text(encoding="utf-8").splitlines() if ln.strip()]


def load_manifest_shas():
    mf = json.loads(PURE_GS_MANIFEST.read_text(encoding="utf-8"))
    out = {}
    for a in mf["apps"]:
        aid = a.get("id") or a.get("name")
        out[aid] = a["source_sha256"]
    sums = {}
    for ln in (REPO / "examples/universal-game-exam/SHA256SUMS").read_text(encoding="utf-8").splitlines():
        parts = ln.split()
        if len(parts) == 2:
            sums[parts[1]] = parts[0]
    out["universal-game-exam"] = sums["game_core.gs"]
    return out


def check_fail_closed_passport():
    # Unknown app
    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "no-such-app-xyz"], expect_rc=2)
    # Unsupported target
    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--target", "riscv64-none"], expect_rc=2)
    # emit_only target without override
    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--target", "wasm32-mvp"], expect_rc=2)
    # emit_only target WITH override succeeds
    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--target", "wasm32-mvp", "--allow-emit-only"], expect_rc=0)
    # Missing capability
    run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", "greenchat", "--require-cap", "net_raw"], expect_rc=2)
    # scripts/gs router checks (both --apply and evolve-apply)
    p1 = run_cmd(["sh", str(GS_CLI), "evolve", "--apply", "inspect-passport", "--app", "greenchat"], expect_rc=0)
    p2 = run_cmd(["sh", str(GS_CLI), "evolve-apply", "inspect-passport", "--app", "universal-game-exam"], expect_rc=0)
    assert json.loads(p1.stdout)["passport"]["id"] == "greenchat"
    assert json.loads(p2.stdout)["passport"]["id"] == "universal-game-exam"


def evolve_one_app(app_id: str, expected_sha: str, tmp: pathlib.Path):
    pinfo = json.loads(
        run_cmd([sys.executable, str(EVOLVE), "inspect-passport", "--app", app_id, "--target", "x86_64-linux-elf64"]).stdout
    )["passport"]
    src_path = REPO / pinfo["source"]
    assert src_path.is_file(), f"missing source for {app_id}: {src_path}"
    actual_sha = sha256_file(src_path)
    assert actual_sha == expected_sha, f"sha mismatch for {app_id}: {actual_sha} != {expected_sha}"

    app_tmp = tmp / app_id
    state_dir = app_tmp / "state"
    data_dir = app_tmp / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    link_path = app_tmp / f"{app_id}_current.gs"
    v1_art = app_tmp / f"{app_id}_v1.gs"
    v2_art = app_tmp / f"{app_id}_v2.gs"
    v3_bad = app_tmp / f"{app_id}_v3_bad.gs"
    for dst in (v1_art, v2_art, v3_bad):
        shutil.copy2(src_path, dst)

    db_path = data_dir / "state.json"
    db_path.write_text(json.dumps({"app": app_id, "schema": 1, "invariant": 1000}, sort_keys=True), encoding="utf-8")

    exam_py = app_tmp / "exam.py"
    exam_py.write_text(
        "import hashlib, json, pathlib, sys\n"
        f"assert hashlib.sha256(pathlib.Path(sys.argv[1]).read_bytes()).hexdigest() == {expected_sha!r}\n"
        "d = json.loads(pathlib.Path(sys.argv[2]).read_text())\n"
        "assert d['invariant'] == 1000\n",
        encoding="utf-8",
    )
    mig_py = app_tmp / "mig.py"
    mig_py.write_text(
        "import json, os, pathlib, sys\n"
        "p = pathlib.Path(sys.argv[1])\n"
        "d = json.loads(p.read_text())\n"
        "assert d['invariant'] == 1000\n"
        "d['schema'] = 2\n"
        "tmp_p = p.with_suffix('.cow')\n"
        "tmp_p.write_text(json.dumps(d, sort_keys=True))\n"
        "os.replace(tmp_p, p)\n",
        encoding="utf-8",
    )

    # 1) v1 (--from-passport)
    run_cmd([
        sys.executable, str(EVOLVE), "evolve",
        "--app", app_id, "--from-passport", "--target", "x86_64-linux-elf64",
        "--state-dir", str(state_dir), "--link-path", str(link_path),
        "--artifact", str(v1_art), "--version", "v1",
        "--idempotency-key", f"{app_id}-v1", "--proof", actual_sha,
        "--exam-cmd", sys.executable, "--exam-cmd", str(exam_py), "--exam-cmd", str(v1_art), "--exam-cmd", str(db_path),
    ])
    assert "v1" in os.readlink(link_path)

    # 2) v1 -> v2 with CoW migration
    run_cmd([
        sys.executable, str(EVOLVE), "evolve",
        "--app", app_id, "--from-passport", "--target", "x86_64-linux-elf64",
        "--state-dir", str(state_dir), "--link-path", str(link_path),
        "--artifact", str(v2_art), "--version", "v2",
        "--idempotency-key", f"{app_id}-v2", "--proof", actual_sha,
        "--exam-cmd", sys.executable, "--exam-cmd", str(exam_py), "--exam-cmd", str(v2_art), "--exam-cmd", str(db_path),
        "--migrate-cmd", sys.executable, "--migrate-cmd", str(mig_py), "--migrate-cmd", str(db_path),
    ])
    assert "v2" in os.readlink(link_path)
    assert json.loads(db_path.read_text(encoding="utf-8"))["schema"] == 2
    r_v2 = read_receipts(state_dir)[-1]
    assert r_v2["passport_schema"] == "gs-project-passport/v1"
    assert r_v2["state_schema_version"] == pinfo["state_schema"]["version"]
    assert r_v2["migration_policy"] == pinfo["migration"]["policy"]
    assert r_v2["target"] == "x86_64-linux-elf64"

    # 3) Fault-injection v2 -> v3-bad -> auto-rollback to v2
    run_cmd([
        sys.executable, str(EVOLVE), "evolve",
        "--app", app_id, "--from-passport", "--target", "x86_64-linux-elf64",
        "--state-dir", str(state_dir), "--link-path", str(link_path),
        "--artifact", str(v3_bad), "--version", "v3-bad",
        "--idempotency-key", f"{app_id}-v3-bad", "--proof", actual_sha,
        "--exam-cmd", sys.executable, "--exam-cmd", str(exam_py), "--exam-cmd", str(v3_bad), "--exam-cmd", str(db_path),
        "--confirm-cmd", sys.executable, "--confirm-cmd=-c", "--confirm-cmd", "import sys; sys.exit(42)",
    ], expect_rc=1)
    assert "v2" in os.readlink(link_path), f"{app_id}: auto-rollback failed"

    # 4) Explicit rollback v2 -> v1
    run_cmd([
        sys.executable, str(EVOLVE), "rollback",
        "--app", app_id, "--state-dir", str(state_dir), "--link-path", str(link_path),
        "--rollback-of", f"{app_id}-v2", "--idempotency-key", f"{app_id}-rb-v1",
        "--source", pinfo["source"], "--proof", actual_sha,
    ])
    assert "v1" in os.readlink(link_path), f"{app_id}: explicit rollback failed"

    # 5) verify-chain clean & tampered
    run_cmd([sys.executable, str(EVOLVE), "verify-chain", "--state-dir", str(state_dir)], expect_rc=0)
    tdir = app_tmp / "state_tampered"
    shutil.copytree(state_dir, tdir)
    rp = tdir / "receipts.jsonl"
    rp.write_text(rp.read_text(encoding="utf-8").replace(app_id, app_id + "-X", 1), encoding="utf-8")
    run_cmd([sys.executable, str(EVOLVE), "verify-chain", "--state-dir", str(tdir)], expect_rc=2)

    return {
        "app": app_id,
        "state_schema": pinfo["state_schema"]["version"],
        "migration_policy": pinfo["migration"]["policy"],
        "sha256": actual_sha[:12],
        "receipts": len(read_receipts(state_dir)),
    }


def main() -> int:
    check_fail_closed_passport()
    expected_shas = load_manifest_shas()
    results = []
    with tempfile.TemporaryDirectory(prefix="gs_evolve_all7_") as td:
        tmp = pathlib.Path(td)
        for app_id in ALL_APPS:
            results.append(evolve_one_app(app_id, expected_shas[app_id], tmp))
    print(json.dumps({"apps": results, "fail_closed_passport": "5/5 OK", "cli_router": "OK"}, ensure_ascii=False))
    print(f"GS_EVOLVE_ALL7=PASS apps={len(results)}/7 passport=fail_closed tamper=rc2")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
