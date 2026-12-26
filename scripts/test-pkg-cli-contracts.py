#!/usr/bin/env python3
"""Fail-closed contract tests for integration/pkg-cli-gs/gs_pkg_cli.gs.

Verifies:
  1. Source-level fail-closed security and ABI contracts across work, evolution,
     evolution_store, migration-plan, migration-file, migration-verify, path
     traversal rejection (has_dotdot), nofollow file reads, JSON validation,
     and directory entry counting.
  2. Live CLI fail-closed behavior of integration/pkg-cli-gs/gs_pkg_cli.elf
     when present (zero-libc env -i PATH="").
"""
from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "integration" / "pkg-cli-gs" / "gs_pkg_cli.gs"
ELF = ROOT / "integration" / "pkg-cli-gs" / "gs_pkg_cli.elf"


def _fn_body(text: str, name: str) -> str:
    m = re.search(rf"fn {re.escape(name)}\([^)]*\)\s*->\s*int\s*=\s*(.*?);\s*(?:\n|$)", text, re.S)
    assert m, f"FAIL missing function: {name}"
    return m.group(1)


def main() -> int:
    assert SRC.is_file(), f"FAIL missing source: {SRC}"
    src = SRC.read_text(encoding="utf-8")

    # 1. has_dotdot rejects empty path (returns 1)
    dd = _fn_body(src, "has_dotdot")
    assert "buf_byte(b, off) == 0 ? 1 :" in dd, "FAIL has_dotdot_empty: empty path must fail closed (1)"

    # 2. read_file_nofollow rejects dotdot (-22) and preserves negative open fd
    rfn = _fn_body(src, "read_file_nofollow")
    assert "has_dotdot(b, path) != 0 ? (0 - 22) :" in rfn, "FAIL read_file_nofollow_dotdot: must return -22"
    assert "fd < 0 ? fd :" in rfn, "FAIL read_file_nofollow_open_neg: must propagate negative fd"

    # 3. validate_json_object checks opening '{' (123) and strict ok flag (== 1)
    vjo = _fn_body(src, "validate_json_object")
    assert "(p >= blen || buf_byte(z3, buf + p) != 123) ? 0 :" in vjo, "FAIL validate_json_brace: must require '{'"
    assert "rd64(k8, 157372) == 1 ?" in vjo, "FAIL validate_json_ok_flag: must require ok == 1"

    # 4. is_json_container rejects empty buffer and unknown leading bytes
    ijc = _fn_body(src, "is_json_container")
    assert "n <= 0 ? 0 :" in ijc, "FAIL is_json_container_empty: n <= 0 must return 0"
    assert "c == 123 ? validate_json_object(z3, start_off, n) : (c == 91 ? 1 : 0)" in ijc, (
        "FAIL is_json_container_arr: must return 0 for non-object/non-array"
    )

    # 5. Directory traversal skips both '.' and '..' and fails closed on open error (-1)
    sdir = _fn_body(src, "step_ev_dir_inner")
    assert "(is_dot == 1 || is_dotdot == 1) ? z0 : wr64(z0, 198072, rd64(z0, 198072) + 1)" in sdir, (
        "FAIL dir_skip_dot: must skip both . and .."
    )
    cdir = _fn_body(src, "count_dir_entries")
    assert "dfd < 0 ? (0 - 1) :" in cdir, "FAIL dir_open_fail: must return -1 on open failure"

    # 6. wrk_cmd_with_req fail-closed contracts (delegated from cmd_work)
    cw = _fn_body(src, "wrk_cmd_with_req")
    assert "argc != 4 ? (put_e(b, 172080, 67) != 999999999 ? 1 : 1) :" in cw, (
        "FAIL work_argc4_guard: missing payload arg must exit 1"
    )
    assert "validate_json_object(b, 0, sz) == 0 ?" in cw, "FAIL work_json_validate: must reject invalid JSON"
    assert "pr == 3 ? (put_e(b, 200000, 88) != 999999999 ? 1 : 1) :" in cw, (
        "FAIL work_key_required: must reject invalid schema/key"
    )

    # 7. cmd_evolution_store fail-closed contracts
    ce = _fn_body(src, "cmd_evolution_store")
    assert "is_ev_known_op(b) == 0 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) :" in ce, (
        "FAIL evo_known_op_guard: unknown op must exit 1"
    )
    assert "has_dotdot(b, 150528) != 0 ? (put_e(b, 203224, 47) != 999999999 ? 1 : 1) :" in ce, (
        "FAIL evo_dotdot_guard: dotdot store path must exit 1"
    )
    assert "argc > 5 ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) :" in ce, (
        "FAIL evo_query_argc_cap: query op must cap argc <= 5"
    )
    assert "(is_ev_req1_op(b) == 1 && argc < 5) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) :" in ce, (
        "FAIL evo_req1_guard: req1 op must require argc >= 5"
    )
    assert "(st_eq(b, 151552, 202160) == 1 && argc != 6) ? (put_e(b, 172376, 761) != 999999999 ? 1 : 1) :" in ce, (
        "FAIL evo_pair_argc_guard: pair op must require argc == 6"
    )

    # 8. cmd_migration_plan & cmd_migration_verify fail-closed contracts
    cmp_body = _fn_body(src, "cmd_migration_plan")
    assert "(validate_json_object(b, 0, sz) == 0 || find_sub(b, 0, sz, 202232, 18) == 0) ?" in cmp_body, (
        "FAIL mig_plan_validate: must validate JSON object AND required marker"
    )
    cmv = _fn_body(src, "cmd_migration_verify")
    assert "is_json_container(b, 262144, csz) == 0 ?" in cmv, (
        "FAIL mig_verify_container: must validate JSON container"
    )
    assert "p != 999999999 ? 3 : 3" in cmv, (
        "FAIL mig_verify_fail_rc: must return fail-closed rc=3"
    )

    # 9. Optional live ELF sanity (under clean minimal env)
    if ELF.is_file() and os.access(ELF, os.X_OK):
        p = subprocess.run([str(ELF), "work", "bogus"], env={"PATH": ""}, capture_output=True, text=True, timeout=10)
        assert p.returncode == 1, f"FAIL live work bogus expected rc=1 got {p.returncode}"
        p2 = subprocess.run([str(ELF), "evolution", "unknown-op", "/tmp"], env={"PATH": ""}, capture_output=True, text=True, timeout=10)
        assert p2.returncode == 1, f"FAIL live evolution unknown-op expected rc=1 got {p2.returncode}"
        p3 = subprocess.run([str(ELF), "migration-verify"], env={"PATH": ""}, capture_output=True, text=True, timeout=10)
        assert p3.returncode == 1, f"FAIL live migration-verify no-args expected rc=1 got {p3.returncode}"

    print("PKG_CLI_CONTRACTS_PASS checks=9/9")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
