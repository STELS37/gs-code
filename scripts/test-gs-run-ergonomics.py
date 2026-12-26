#!/usr/bin/env python3
"""Regression & ergonomics test for scripts/gs-run.sh (EXP1 ABI Fix #1).

Builds temporary .gs / .elf fixtures in /tmp/ and removes them in finally:.
Verifies:
  1. Backwards-compatible plain decimal i64 CLI output.
  2. --json single-result structured output.
  3. --fields multi-field out_op sweep (plain k=v and --json) in 1 CLI call.
  4. Direct .elf invocation with decimal args via gs-run.sh --json.
  5. Preserved binary i64 LE stdin/stdout ABI (no regressions).
  6. Actionable one-line stderr hints (never silent rc=2) on invalid/empty args.
"""
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
GS_RUN = os.path.join(ROOT, "scripts", "gs-run.sh")
DRIVER = next(
    (
        p
        for p in (
            os.path.join(ROOT, ".gs-cache", "cas", "gs_driver_p3.elf"),
            os.path.join(ROOT, "selfhost-pure-gs", "bin", "gs_driver_p3.elf"),
            os.path.join(ROOT, "bootstrap", "gs-seed.x86_64.elf"),
        )
        if os.path.isfile(p) and os.access(p, os.X_OK)
    ),
    os.path.join(ROOT, "bootstrap", "gs-seed.x86_64.elf"),
)

TASK_A_GS = """fn task_a_invoice(qty: int, unit_price: int, disc_bp: int, tax_bp: int, credit_limit: int, out_op: int) -> int =
  ((qty <= 0) || (unit_price <= 0) || (disc_bp < 0) || (tax_bp < 0) || (tax_bp > 3000) || (credit_limit < 0)) ?
    ((out_op == 0) ? 101 : 0) :
  (disc_bp > 3000) ?
    ((out_op == 0) ? 103 : 0) :
  let subtotal = qty * unit_price in
  let disc_amt = (subtotal * disc_bp) / 10000 in
  let taxable = subtotal - disc_amt in
  let tax = (taxable * tax_bp) / 10000 in
  let total = taxable + tax in
  (total > credit_limit) ?
    ((out_op == 0) ? 102 : ((out_op == 1) ? total : ((out_op == 2) ? credit_limit : ((out_op == 3) ? tax : disc_amt)))) :
  let rem = credit_limit - total in
  (out_op == 0) ? 0 :
  (out_op == 1) ? total :
  (out_op == 2) ? rem :
  (out_op == 3) ? tax :
  (out_op == 4) ? disc_amt : 101;
"""

TASK_B_GS = """fn task_b_policy(epoch: int, tx_amount: int, tx_type: int, cutoff_epoch: int, out_op: int) -> int =
  ((tx_amount <= 0) || ((tx_type != 0) && (tx_type != 1)) || (cutoff_epoch <= 0)) ? -1 :
  (epoch < cutoff_epoch) ?
    let raw_v1 = (tx_amount * 200) / 10000 in
    let fee_v1 = (raw_v1 > 500) ? 500 : raw_v1 in
    (out_op == 0) ? fee_v1 : ((out_op == 1) ? (tx_amount + fee_v1) : 1) :
  let tier1 = (tx_amount > 50000) ? 50000 : tx_amount in
  let tier2 = (tx_amount > 50000) ? (tx_amount - 50000) : 0 in
  let base_v2 = (tier1 * 300) / 10000 + (tier2 * 150) / 10000 in
  let min_v2 = (base_v2 < 100) ? 100 : base_v2 in
  let cap_v2 = (min_v2 > 2500) ? 2500 : min_v2 in
  let surcharge = (tx_type == 1) ? 50 : 0 in
  let fee_v2 = cap_v2 + surcharge in
  (out_op == 0) ? fee_v2 : ((out_op == 1) ? (tx_amount + fee_v2) : 2);
"""

PROBE_GS = "fn f(a: int, b: int) -> int = a + b;\n"


def run_cmd(args, stdin_bytes=None):
    t0 = time.perf_counter()
    p = subprocess.run(args, input=stdin_bytes, capture_output=True)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    return p.returncode, p.stdout, p.stderr, dt_ms


def main():
    tmp = tempfile.mkdtemp(prefix="gs_run_erg_")
    passed = 0
    try:
        ta_path = os.path.join(tmp, "task_a_invoice.gs")
        tb_path = os.path.join(tmp, "task_b_policy.gs")
        pr_path = os.path.join(tmp, "cli_arg_probe.gs")
        pr_elf = os.path.join(tmp, "cli_arg_probe.elf")
        for p, content in [(ta_path, TASK_A_GS), (tb_path, TASK_B_GS), (pr_path, PROBE_GS)]:
            with open(p, "w", encoding="utf-8") as fh:
                fh.write(content)

        # 1. Plain backwards-compatible single-scalar call
        rc, out, err, _ = run_cmd(["sh", GS_RUN, ta_path, "2", "500", "1000", "1000", "2000", "0"])
        assert rc == 0 and out.decode().strip() == "0", (rc, out, err)
        passed += 1

        # 2. --json single-scalar call
        rc, out, err, _ = run_cmd(["sh", GS_RUN, "--json", ta_path, "2", "500", "1000", "1000", "2000", "1"])
        assert rc == 0, (rc, out, err)
        j = json.loads(out.decode())
        assert j["abi_scalars"] == 6 and j["result"] == 990 and j["rc"] == 0, j
        passed += 1

        # 3. --fields text mode (5 fields in 1 CLI call, matching task_a_invoice out_op=0..4)
        rc, out, err, _ = run_cmd([
            "sh", GS_RUN,
            "--fields", "status,total,remaining_credit,tax,discount_amt",
            ta_path, "2", "500", "1000", "1000", "2000",
        ])
        assert rc == 0, (rc, out, err)
        kv = dict(line.split("=", 1) for line in out.decode().strip().splitlines())
        expected_a = {"status": "0", "total": "990", "remaining_credit": "1010", "tax": "90", "discount_amt": "100"}
        assert kv == expected_a, (kv, expected_a)
        passed += 1

        # 4. --json --fields Task A
        rc, out, err, _ = run_cmd([
            "sh", GS_RUN, "--json",
            "--fields", "status,total,remaining_credit,tax,discount_amt",
            ta_path, "2", "500", "1000", "1000", "2000",
        ])
        assert rc == 0, (rc, out, err)
        ja = json.loads(out.decode())
        assert ja["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, ja
        passed += 1

        # 5. --json --fields Task B (v2 post-cutoff + v1 pre-cutoff)
        rc, out, err, _ = run_cmd([
            "sh", GS_RUN, "--json",
            "--fields", "fee,grand_total,policy_ver",
            tb_path, "20261205", "10000", "1", "20261201",
        ])
        assert rc == 0, (rc, out, err)
        jb2 = json.loads(out.decode())
        assert jb2["fields"] == {"fee": 350, "grand_total": 10350, "policy_ver": 2}, jb2
        rc, out, err, _ = run_cmd([
            "sh", GS_RUN, "--json",
            "--fields", "fee,grand_total,policy_ver",
            tb_path, "20261130", "10000", "0", "20261201",
        ])
        assert rc == 0, (rc, out, err)
        jb1 = json.loads(out.decode())
        assert jb1["fields"] == {"fee": 200, "grand_total": 10200, "policy_ver": 1}, jb1
        passed += 1

        # 6. Binary i64 LE ABI preservation on direct ELF + decimal wrapper on ELF
        rc, out, err, _ = run_cmd([DRIVER, "--det-compile", pr_path, pr_elf, "--ordinal", "-1", "--regions", "0", "--scalars", "2", "--bool-mask", "0", "--scalar-result"])
        assert rc == 0 and os.path.isfile(pr_elf), (rc, out, err)
        os.chmod(pr_elf, 0o755)
        rc, out, err, _ = run_cmd([pr_elf], stdin_bytes=struct.pack("<qq", 7, 3))
        assert rc == 0 and struct.unpack("<q", out)[0] == 10, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", GS_RUN, "--json", pr_elf, "7", "3"])
        assert rc == 0 and json.loads(out.decode())["result"] == 10, (rc, out, err)
        passed += 1

        # 7. Actionable one-line stderr hints (never silent rc=2)
        rc, out, err, _ = run_cmd(["sh", GS_RUN])
        assert rc == 2 and b"Usage:" in err and b"i64 LE" in err, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", GS_RUN, "--bogus-flag"])
        assert rc == 2 and b"unknown option" in err and b"i64 LE" in err, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", GS_RUN, ta_path, "not_an_int"])
        assert rc == 2 and b"invalid decimal i64" in err and b"i64 LE" in err, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", GS_RUN, "--fields", "", ta_path])
        assert rc == 2 and b"--fields requires" in err, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", GS_RUN, "--fields", "a,,b", ta_path, "2", "500", "1000", "1000", "2000"])
        assert rc == 2 and b"empty field name" in err, (rc, out, err)
        rc, out, err, _ = run_cmd(["sh", GS_RUN, "--help"])
        assert rc == 0 and b"Usage:" in out, (rc, out, err)
        passed += 1

        # 8. Zero-arg hint on multi-scalar target preserves rc=0 and emits HINT on stderr
        rc, out, err, _ = run_cmd(["sh", GS_RUN, pr_path])
        assert rc == 0 and out.decode().strip() == "0" and b"HINT:" in err, (rc, out, err)
        passed += 1

        # 9. Multi-line 4-class GS_ERR diagnostic contract under env -i PATH=""
        diag_cases = [
            ("syntax_error",     "E_S1_PARSE",         3, "fn ok1(x:int) -> int = x + 1;\nfn ok2(x:int) -> int = x + 2;\nfn bad(x:int) -> int = (x + 1;\n"),
            ("unknown_import",   "E_IMPORT_UNKNOWN",   3, "// header 1\n// header 2\nimport std/does_not_exist_xyz\nfn f(x:int) -> int = x;\n"),
            ("undefined_symbol", "E_UNDEFINED_SYMBOL", 3, "fn ok1(x:int) -> int = x + 1;\nfn ok2(x:int) -> int = x + 2;\nfn bad(x:int) -> int = nope_undef_sym(x);\n"),
            ("effect_violation", "E_EFFECT_VIOLATION", 3, "fn ok1(x:int) -> int = x + 1;\nfn ok2(x:int) -> int = x + 2;\nfn bad(x:int) -> int = __syscall1(60, x);\n"),
        ]
        for dname, exp_code, exp_line, body in diag_cases:
            dfp = os.path.join(tmp, f"diag_{dname}.gs")
            dep = os.path.join(tmp, f"diag_{dname}.elf")
            with open(dfp, "w") as df:
                df.write(body)
            dp = subprocess.run(
                [DRIVER, "--det-compile", dfp, dep, "--no-isolate", "--regions", "0", "--scalars", "0"],
                env={"PATH": ""}, capture_output=True, text=True,
            )
            combined = (dp.stderr or "") + "\n" + (dp.stdout or "")
            marker = f"GS_ERR|{exp_code}|{dfp}:{exp_line}:"
            assert dp.returncode != 0 and marker in combined, (dname, dp.returncode, marker, combined)
        passed += 1

        # 10. Multi-file / deep-line GS_ERR diagnostics + representative Pillar-5 compile parity
        deep_syn_body = "".join(f"fn ok_{i}(x:int) -> int = x + {i};\n" for i in range(1, 16)) + "fn bad_deep(x:int) -> int = (x + 1;\n"
        helper_body = "fn p5_helper(x:int) -> int = x + 42;\n"
        entry_undef_body = "import ./p5_helper.gs\nfn ok_e(x:int) -> int = p5_helper(x);\nfn bad_e(x:int) -> int = nope_missing_p5_sym(x);\n"
        eff_body = "fn e1(x:int) -> int = x + 1;\nfn e2(x:int) -> int = x + 2;\nfn e3(x:int) -> int = x + 3;\nfn e4(x:int) -> int = x + 4;\nfn bad_eff(x:int) -> int = __syscall1(60, x);\n"
        helper_fp = os.path.join(tmp, "p5_helper.gs")
        with open(helper_fp, "w") as hf:
            hf.write(helper_body)
        mf_cases = [
            ("deep_syn",       "E_S1_PARSE",         16, deep_syn_body),
            ("p5_entry_undef", "E_UNDEFINED_SYMBOL",  3, entry_undef_body),
            ("p5_eff",         "E_EFFECT_VIOLATION",  5, eff_body),
        ]
        for mname, exp_code, exp_line, body in mf_cases:
            mfp = os.path.join(tmp, f"{mname}.gs")
            mep = os.path.join(tmp, f"{mname}.elf")
            with open(mfp, "w") as mf:
                mf.write(body)
            mp = subprocess.run(
                [DRIVER, "--det-compile", mfp, mep, "--no-isolate", "--regions", "0", "--scalars", "0"],
                env={"PATH": ""}, capture_output=True, text=True,
            )
            combined = (mp.stderr or "") + "\n" + (mp.stdout or "")
            marker = f"GS_ERR|{exp_code}|{mfp}:{exp_line}:"
            assert mp.returncode != 0 and marker in combined, (mname, mp.returncode, marker, combined)
        myvpn_src = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "apps", "pure-gs", "myvpn", "main.gs")
        myvpn_e1 = os.path.join(tmp, "myvpn_1.elf")
        myvpn_e2 = os.path.join(tmp, "myvpn_2.elf")
        for out_elf in (myvpn_e1, myvpn_e2):
            cp = subprocess.run(
                [DRIVER, "--det-compile", myvpn_src, out_elf, "--no-isolate", "--regions", "0", "--scalars", "0"],
                env={"PATH": ""}, capture_output=True, text=True,
            )
            assert cp.returncode == 0 and os.path.isfile(out_elf), (cp.returncode, cp.stdout, cp.stderr)
        with open(myvpn_e1, "rb") as f1, open(myvpn_e2, "rb") as f2:
            b1, b2 = f1.read(), f2.read()
        assert b1 == b2 and len(b1) > 0, (len(b1), len(b2))
        passed += 1

        # Check #11: Direct sh scripts/gs-run.sh <app> cold/warm parity across 7/7 Pillar-5 apps (Landlock ABI=6)
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        gs_run_sh = os.path.join(repo_root, "scripts", "gs-run.sh")
        p5_apps = ["edge-proxy", "greenchat", "ledger", "myvpn", "office-managers-os", "slteshka", "tender"]
        cold_out = {}
        for app in p5_apps:
            rp = subprocess.run(["sh", gs_run_sh, app], cwd=repo_root, capture_output=True, text=True)
            assert rp.returncode == 0, (app, "cold", rp.returncode, rp.stdout, rp.stderr)
            cold_out[app] = (rp.returncode, rp.stdout)
        for app in p5_apps:
            rp = subprocess.run(["sh", gs_run_sh, app], cwd=repo_root, capture_output=True, text=True)
            assert rp.returncode == 0 and (rp.returncode, rp.stdout) == cold_out[app], (
                app, "warm_parity", (rp.returncode, rp.stdout), cold_out[app], rp.stderr
            )
        passed += 1

        # Check #12: Full 7/7 Pillar-5 apps 2-run deterministic zero_libc=1 compile parity under env -i PATH=""
        import concurrent.futures
        def _det_pair(app):
            asrc = os.path.join(repo_root, "apps", "pure-gs", app, "main.gs")
            ae1, ae2 = os.path.join(tmp, f"p5_{app}_1.elf"), os.path.join(tmp, f"p5_{app}_2.elf")
            r1 = subprocess.run([DRIVER, "--det-compile", asrc, ae1, "--no-isolate", "--regions", "0", "--scalars", "0"], env={"PATH": ""}, capture_output=True, text=True)
            r2 = subprocess.run([DRIVER, "--det-compile", asrc, ae2, "--no-isolate", "--regions", "0", "--scalars", "0"], env={"PATH": ""}, capture_output=True, text=True)
            assert r1.returncode == 0 and r2.returncode == 0, (app, r1.returncode, r2.returncode, r1.stderr, r2.stderr)
            j1, j2 = json.loads(r1.stdout.strip()), json.loads(r2.stdout.strip())
            assert j1.get("status") == "PASS" and j1.get("det") == 1 and j1.get("zero_libc") == 1, (app, j1)
            assert j2.get("status") == "PASS" and j2.get("det") == 1 and j2.get("zero_libc") == 1, (app, j2)
            assert j1.get("sha256") and j1.get("sha256") == j2.get("sha256"), (app, j1, j2)
            with open(ae1, "rb") as f1, open(ae2, "rb") as f2:
                assert f1.read() == f2.read(), app
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
            list(ex.map(_det_pair, p5_apps))
        passed += 1

        # Check #13: Adversarial GS_ERR edge cases (empty, invalid UTF-8/NUL, missing import, circular import)
        adv_cases = [
            ("empty", {"adv_empty.gs": ""}, "adv_empty.gs", "E_S1_PARSE"),
            ("bad_utf8_nul", {"adv_utf8.gs": b"fn f(x:int) -> int = x;\n\x00\xff\xfe\n"}, "adv_utf8.gs", "E_S1_PARSE"),
            ("missing_import", {"adv_miss.gs": "import ./no_such_adv_helper.gs\nfn f(x:int) -> int = x;\n"}, "adv_miss.gs", "E_IMPORT_MISSING"),
            ("circular_import", {
                "adv_ca.gs": "import ./adv_cb.gs\nfn fa(x:int) -> int = fb(x);\n",
                "adv_cb.gs": "import ./adv_ca.gs\nfn fb(x:int) -> int = fa(x);\n",
            }, "adv_ca.gs", "E_IMPORT_CYCLE"),
        ]
        for aname, afiles, aentry, acode in adv_cases:
            for rel, data in afiles.items():
                with open(os.path.join(tmp, rel), "wb" if isinstance(data, (bytes, bytearray)) else "w") as af:
                    af.write(data)
            ap = subprocess.run(
                [DRIVER, "--det-compile", os.path.join(tmp, aentry), os.path.join(tmp, f"{aname}.elf"), "--no-isolate", "--regions", "0", "--scalars", "0"],
                env={"PATH": ""}, capture_output=True,
            )
            acomb = ap.stderr.decode("utf-8", "replace") + "\n" + ap.stdout.decode("utf-8", "replace")
            assert ap.returncode != 0 and f"GS_ERR|{acode}|" in acomb, (aname, ap.returncode, acode, acomb)
        passed += 1

        # Check #14: GS_ERR determinism across 2 repeated failing compiles under env -i PATH=""
        def _gs_err_line(fp, out_p):
            p_res = subprocess.run([DRIVER, "--det-compile", fp, out_p, "--no-isolate", "--regions", "0", "--scalars", "0"], env={"PATH": ""}, capture_output=True, text=True)
            assert p_res.returncode != 0, (fp, p_res.returncode)
            lines = [ln.strip() for ln in ((p_res.stderr or "") + "\n" + (p_res.stdout or "")).splitlines() if ln.strip().startswith("GS_ERR|")]
            assert lines, (fp, p_res.stderr, p_res.stdout)
            return lines[0]
        for dfn, body in [
            ("det_syn.gs", "fn a(x:int) -> int = x + 1;\nfn b(x:int) -> int = (x + 2;\n"),
            ("det_undef.gs", "fn a(x:int) -> int = x + 1;\nfn b(x:int) -> int = missing_det_fn(x);\n"),
        ]:
            dfp = os.path.join(tmp, dfn)
            with open(dfp, "w") as df:
                df.write(body)
            l1 = _gs_err_line(dfp, os.path.join(tmp, dfn + ".1.elf"))
            l2 = _gs_err_line(dfp, os.path.join(tmp, dfn + ".2.elf"))
            assert l1 == l2, (dfn, l1, l2)
        passed += 1

        # Check #15: Deep-line (>20) exact syntax & undefined-symbol line reporting (never :1:1)
        deep_cases = [
            ("deep25_syn.gs",   25, "E_S1_PARSE",         "".join(f"fn ok_{i}(x:int) -> int = x + {i};\n" for i in range(1, 25)) + "fn bad25(x:int) -> int = (x + 1;\n"),
            ("deep28_undef.gs", 28, "E_UNDEFINED_SYMBOL", "".join(f"fn ok_{i}(x:int) -> int = x + {i};\n" for i in range(1, 28)) + "fn bad28(x:int) -> int = nope_deep28_fn(x);\n"),
        ]
        for dfn, exp_ln, exp_code, body in deep_cases:
            dfp = os.path.join(tmp, dfn)
            with open(dfp, "w") as df:
                df.write(body)
            gl = _gs_err_line(dfp, os.path.join(tmp, dfn + ".elf"))
            assert gl.startswith(f"GS_ERR|{exp_code}|{dfp}:{exp_ln}:"), (dfn, exp_ln, exp_code, gl)
        passed += 1

        # Check #16: Native zero-Python scripts/gs activate -> idempotent replay -> tamper reject -> rollback -> verify-receipts
        gs_cli = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs")
        cas_dir, cons_dir = os.path.join(tmp, "cas_act"), os.path.join(tmp, "cons_act")
        os.makedirs(cas_dir, exist_ok=True); os.makedirs(cons_dir, exist_ok=True)
        import hashlib
        b7, b8, bb = b"rev7-elf", b"rev8-elf", b"tampered"
        h7, h8, hb = hashlib.sha256(b7).hexdigest(), hashlib.sha256(b8).hexdigest(), hashlib.sha256(bb).hexdigest()
        ev = hashlib.sha256(b"ev_act").hexdigest()
        open(os.path.join(cas_dir, h7), "wb").write(b7); open(os.path.join(cas_dir, h8), "wb").write(b8)
        no_py_env = {"PATH": "/usr/local/bin:/usr/bin:/bin"}
        c1 = subprocess.run(["sh", gs_cli, "activate", h7, cons_dir, ev, "req-007", "--cas-dir", cas_dir], env=no_py_env, capture_output=True, text=True)
        assert c1.returncode == 0 and "GS_ACTIVATE=OK" in c1.stdout, (c1.returncode, c1.stdout, c1.stderr)
        c2 = subprocess.run(["sh", gs_cli, "activate", h8, cons_dir, ev, "req-008", "--cas-dir", cas_dir], env=no_py_env, capture_output=True, text=True)
        assert c2.returncode == 0 and "GS_ACTIVATE=OK" in c2.stdout, (c2.returncode, c2.stdout, c2.stderr)
        c3 = subprocess.run(["sh", gs_cli, "activate", h8, cons_dir, ev, "req-008", "--cas-dir", cas_dir], env=no_py_env, capture_output=True, text=True)
        assert c3.returncode == 0 and "GS_ACTIVATE=IDEMPOTENT" in c3.stdout, (c3.returncode, c3.stdout, c3.stderr)
        c4 = subprocess.run(["sh", gs_cli, "activate", hb, cons_dir, ev, "req-bad", "--cas-dir", cas_dir], env=no_py_env, capture_output=True, text=True)
        assert c4.returncode != 0
        c5 = subprocess.run(["sh", gs_cli, "rollback", cons_dir], env=no_py_env, capture_output=True, text=True)
        assert c5.returncode == 0 and "GS_ROLLBACK=OK" in c5.stdout, (c5.returncode, c5.stdout, c5.stderr)
        c6 = subprocess.run(["sh", gs_cli, "verify-receipts", cons_dir], env=no_py_env, capture_output=True, text=True)
        assert c6.returncode == 0 and "GS_VERIFY_RECEIPTS=PASS" in c6.stdout and "lines=3" in c6.stdout, (c6.returncode, c6.stdout, c6.stderr)
        passed += 1

        # Check #17: Strict 7-ELF bootstrap-only guard (ELF_OUTSIDE_BOOTSTRAP=0, total_bytes < 1 MiB)
        canon_elfs = sorted([
            "bootstrap/gs-seed.x86_64.elf",
            "bootstrap/stages/gs_launcher_p2.elf",
            "bootstrap/stages/native-record-elf-linker-linux.elf",
            "bootstrap/stages/native-record-emitter-linux.elf",
            "bootstrap/stages/native-record-projector-linux.elf",
            "bootstrap/stages/native-source-inventory-builder-linux.elf",
            "bootstrap/stages/native-source-inventory-resolver-linux.elf",
        ])
        gl_res = subprocess.run(["git", "ls-files", "*.elf"], cwd=repo_root, capture_output=True, text=True)
        assert gl_res.returncode == 0, (gl_res.returncode, gl_res.stderr)
        tracked_elfs = sorted([x.strip() for x in gl_res.stdout.splitlines() if x.strip()])
        assert tracked_elfs == canon_elfs, ("ELF_OUTSIDE_BOOTSTRAP", set(tracked_elfs) - set(canon_elfs), set(canon_elfs) - set(tracked_elfs))
        total_elf_bytes = sum(os.path.getsize(os.path.join(repo_root, e)) for e in tracked_elfs)
        assert total_elf_bytes < 1048576, total_elf_bytes
        passed += 1

        # Check #18: Multi-file Pillar-5 GS_ERR column/hint format & 2-run deterministic stderr parity
        p5h_fp = os.path.join(tmp, "p5_err_helper.gs")
        open(p5h_fp, "w").write("fn p5_h(x:int) -> int = x + 7;\n")
        for mfn, mcode, mbody in [
            ("p5_mf_syn.gs", "E_S1_PARSE", "import ./p5_err_helper.gs\nfn ok(x:int) -> int = p5_h(x);\nfn bad(x:int) -> int = (x + 1;\n"),
            ("p5_mf_undef.gs", "E_UNDEFINED_SYMBOL", "import ./p5_err_helper.gs\nfn ok(x:int) -> int = p5_h(x);\nfn bad(x:int) -> int = nope_p5_mf_sym(x);\n"),
        ]:
            mfp = os.path.join(tmp, mfn)
            open(mfp, "w").write(mbody)
            errs = []
            for ri in (1, 2):
                mr = subprocess.run([DRIVER, "--det-compile", mfp, os.path.join(tmp, f"{mfn}.{ri}.elf"), "--no-isolate", "--regions", "0", "--scalars", "0"], env={"PATH": ""}, capture_output=True, text=True)
                assert mr.returncode != 0, (mfn, ri, mr.returncode)
                gline = [ln.strip() for ln in ((mr.stderr or "") + "\n" + (mr.stdout or "")).splitlines() if ln.strip().startswith("GS_ERR|")]
                assert gline, (mfn, ri, mr.stderr, mr.stdout)
                parts = gline[0].split("|")
                assert len(parts) == 4 and parts[1] == mcode and parts[3], (mfn, gline[0])
                loc_parts = parts[2].rsplit(":", 2)
                assert len(loc_parts) == 3 and loc_parts[1].isdigit() and int(loc_parts[1]) >= 1 and loc_parts[2].isdigit() and int(loc_parts[2]) >= 1, (mfn, gline[0])
                errs.append(gline[0])
            assert errs[0] == errs[1], (mfn, errs)
        passed += 1

        # Check #19: Compact fail-closed docs/BACKEND_CAPABILITIES.md contract (3 targets)
        bc_path = os.path.join(repo_root, "docs", "BACKEND_CAPABILITIES.md")
        assert os.path.isfile(bc_path), bc_path
        bc_txt = open(bc_path, "r", encoding="utf-8").read()
        assert len(bc_txt.encode("utf-8")) < 16384 and len(bc_txt.splitlines()) < 100, (len(bc_txt), len(bc_txt.splitlines()))
        for tok in ("x86_64-linux", "aarch64-linux", "wasm32", "fail-closed"):
            assert (tok in bc_txt.lower() if tok == "fail-closed" else tok in bc_txt), tok
        passed += 1

        # Check #20: Deterministic bootstrap/gs-seed.x86_64.elf supply-chain-verify --json (2 runs, env -i PATH=/usr/bin:/bin)
        sc_env = {"PATH": "/usr/bin:/bin"}
        sc1 = subprocess.run([DRIVER, "supply-chain-verify", "--json"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        sc2 = subprocess.run([DRIVER, "supply-chain-verify", "--json"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        assert sc1.returncode == 0 and sc2.returncode == 0, (sc1.returncode, sc2.returncode, sc1.stderr, sc2.stderr)
        assert sc1.stdout == sc2.stdout and sc1.stderr == sc2.stderr, (sc1.stdout, sc2.stdout)
        scj = json.loads(sc1.stdout.strip())
        assert scj.get("status") == "PASS" and scj.get("elf_ok") == 7 and scj.get("elf_expected") == 7, scj
        assert int(scj.get("total_bytes", 9999999)) < 1048576 and scj.get("zero_libc") is True, scj
        passed += 1

        # Check #21: sh scripts/gs supply-chain-verify --json matches native gs-seed byte-for-byte
        gs_sc = subprocess.run(["sh", os.path.join(repo_root, "scripts", "gs"), "supply-chain-verify", "--json"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        assert gs_sc.returncode == 0, (gs_sc.returncode, gs_sc.stderr, gs_sc.stdout)
        assert gs_sc.stdout == sc1.stdout and gs_sc.stderr == sc1.stderr, (gs_sc.stdout, sc1.stdout, gs_sc.stderr, sc1.stderr)
        passed += 1

        # Check #22: std/game_loop_contract.gs 2-run deterministic zero-libc ELF compile + sh scripts/gs run --json parity
        gl_src = os.path.join(repo_root, "std", "game_loop_contract.gs")
        assert os.path.isfile(gl_src), gl_src
        gl_shas = []
        for ri in (1, 2):
            gl_out = os.path.join(tmp, f"game_loop_{ri}.elf")
            gl_c = subprocess.run([DRIVER, "--det-compile", gl_src, gl_out, "--no-isolate", "--regions", "0", "--scalars", "0"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
            assert gl_c.returncode == 0, (ri, gl_c.returncode, gl_c.stderr, gl_c.stdout)
            gl_j = json.loads(gl_c.stdout.strip().splitlines()[-1])
            assert gl_j.get("status") == "PASS" and gl_j.get("det") == 1 and gl_j.get("zero_libc") == 1, gl_j
            gl_shas.append(gl_j["sha256"])
        assert gl_shas[0] == gl_shas[1], gl_shas
        gl_r = subprocess.run(["sh", os.path.join(repo_root, "scripts", "gs"), "run", "--json", "std/game_loop_contract.gs"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        assert gl_r.returncode == 0, (gl_r.returncode, gl_r.stderr, gl_r.stdout)
        gl_rj = json.loads(gl_r.stdout.strip().splitlines()[-1])
        assert gl_rj.get("result") == 0 and gl_rj.get("rc") == 0, gl_rj
        passed += 1

        # Check #23: zero python executable refs in scripts/gs + fail-closed non-zero on invalid supply-chain-verify flag / unknown cache-stats & cache-gc
        gs_lines = open(os.path.join(repo_root, "scripts", "gs"), "r", encoding="utf-8").read().splitlines()
        py_hits = [ln for ln in gs_lines if "python" in ln.lower() and "(0 python)" not in ln.lower() and not ln.lstrip().startswith("#")]
        assert not py_hits, py_hits
        cs_ok = subprocess.run(["sh", os.path.join(repo_root, "scripts", "gs"), "cache-stats", "--json"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        assert cs_ok.returncode == 0 and json.loads(cs_ok.stdout.strip()).get("status") == "OK", (cs_ok.returncode, cs_ok.stdout, cs_ok.stderr)
        cg_ok = subprocess.run(["sh", os.path.join(repo_root, "scripts", "gs"), "cache-gc", "--dry-run", "--json"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        assert cg_ok.returncode == 0 and json.loads(cg_ok.stdout.strip()).get("status") == "OK", (cg_ok.returncode, cg_ok.stdout, cg_ok.stderr)
        for bad_args in (["supply-chain-verify", "--bogus-flag-xyz"], ["bogus-cmd-xyz"]):
            br = subprocess.run(["sh", os.path.join(repo_root, "scripts", "gs")] + bad_args, cwd=repo_root, env=sc_env, capture_output=True, text=True)
            assert br.returncode != 0, (bad_args, br.returncode, br.stdout, br.stderr)
        passed += 1

        # Check #24: native doctor --json + supply-chain-verify --json --strict-headroom parity (env -i PATH="")
        empty_env = {"PATH": ""}
        dr = subprocess.run([DRIVER, "doctor", "--json"], cwd=repo_root, env=empty_env, capture_output=True, text=True)
        assert dr.returncode == 0, (dr.returncode, dr.stderr, dr.stdout)
        dj = json.loads(dr.stdout.strip())
        assert dj.get("status") == "PASS" and dj.get("elf_ok") == 7 and dj.get("elf_expected") == 7 and dj.get("zero_libc") is True, dj
        assert dj.get("stages_ok") == 5 and dj.get("supply_chain") == "PASS" and int(dj.get("total_bytes", 9999999)) < 1048576, dj
        sh_s = subprocess.run([DRIVER, "supply-chain-verify", "--json", "--strict-headroom"], cwd=repo_root, env=empty_env, capture_output=True, text=True)
        assert sh_s.returncode == 0, (sh_s.returncode, sh_s.stderr, sh_s.stdout)
        sh_j = json.loads(sh_s.stdout.strip())
        assert sh_j.get("status") == "PASS" and sh_j.get("elf_ok") == 7 and sh_j.get("headroom_warn") is False and sh_j.get("zero_libc") is True, sh_j
        sh_w = subprocess.run(["sh", os.path.join(repo_root, "scripts", "gs"), "supply-chain-verify", "--json", "--strict-headroom"], cwd=repo_root, env=sc_env, capture_output=True, text=True)
        assert sh_w.returncode == 0 and sh_w.stdout == sh_s.stdout and sh_w.stderr == sh_s.stderr, (sh_w.returncode, sh_w.stdout, sh_s.stdout)
        passed += 1

        # Check #25 & #26: parallel 2-run deterministic compiles for phase24_http_kv_gate.gs (248/248) & verify_dns_tls_gate.gs (env -i PATH="")
        from concurrent.futures import ThreadPoolExecutor as _TPE
        p24_src = os.path.join(repo_root, "std", "phase24_http_kv_gate.gs")
        dt_src = os.path.join(repo_root, "std", "verify_dns_tls_gate.gs")
        t13_src = os.path.join(repo_root, "selfhost-pure-gs", "integrations", "tls13-core-pure-gs", "tls13_core_p25al_gate.gs")
        gl_src2 = os.path.join(repo_root, "std", "game_loop_contract.gs")
        om_src = os.path.join(repo_root, "integration", "office-math-membership-gate", "office_membership_dep_gate.gs")
        sc_src = os.path.join(repo_root, "std", "schema_engine.gs")
        ev_src = os.path.join(repo_root, "integration", "evolution-core", "gs_evolve_contract.gs")
        assert os.path.isfile(p24_src) and os.path.isfile(dt_src) and os.path.isfile(t13_src) and os.path.isfile(gl_src2) and os.path.isfile(om_src) and os.path.isfile(sc_src) and os.path.isfile(ev_src)
        ev_drv = os.path.join(tmp, "ev_drv.gs")
        ev_body = open(ev_src, "r", encoding="utf-8").read()
        open(ev_drv, "w", encoding="utf-8").write(ev_body + "\nfn main(mode:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int, a8:int, a9:int, a10:int) -> int = evolve_contract_eval(mode, a0, a1, a2, a3, a4, a5, a6, a7, a8, a9, a10);\n")
        def _det_job(spec):
            key, src, extra, outp = spec
            if key == "sc":
                sc_env = {"PATH": "", "GS_LAUNCHER_PATH": os.path.join(repo_root, "bootstrap", "stages", "gs_launcher_p2.elf"), "GS_SELFHOST_GEN_DIR": os.path.join(repo_root, "bootstrap", "stages")}
                pc = subprocess.run([DRIVER, "--det-compile", src, outp] + extra, cwd=repo_root, env=sc_env, capture_output=True, text=True)
            else:
                pc = subprocess.run([DRIVER, "--det-compile", src, outp, "--no-isolate"] + extra, cwd=repo_root, env=empty_env, capture_output=True, text=True)
            assert pc.returncode == 0, (key, pc.returncode, pc.stderr, pc.stdout)
            pj = json.loads(pc.stdout.strip().splitlines()[-1])
            assert pj.get("status") == "PASS" and pj.get("det") == 1 and pj.get("zero_libc") == 1, (key, pj)
            return key, pj["sha256"], outp
        jobs = [
            ("p24_1", p24_src, ["--regions", "1", "--scalars", "0", "--geo", "8192,0,0", "--region-result"], os.path.join(tmp, "p24_1.elf")),
            ("p24_2", p24_src, ["--regions", "1", "--scalars", "0", "--geo", "8192,0,0", "--region-result"], os.path.join(tmp, "p24_2.elf")),
            ("dt_1", dt_src, ["--regions", "0", "--scalars", "0"], os.path.join(tmp, "dt_1.elf")),
            ("dt_2", dt_src, ["--regions", "0", "--scalars", "0"], os.path.join(tmp, "dt_2.elf")),
            ("t13", t13_src, ["--regions", "1", "--scalars", "0", "--geo", "10240,0,0", "--region-result"], os.path.join(tmp, "t13_ad.elf")),
            ("gl6", gl_src2, ["--regions", "0", "--scalars", "1"], os.path.join(tmp, "gl6.elf")),
            ("om31", om_src, ["--regions", "0", "--scalars", "12"], os.path.join(tmp, "om31.elf")),
            ("sc", sc_src, [], os.path.join(tmp, "schema_engine.elf")),
            ("ev", ev_drv, ["--regions", "0", "--scalars", "12"], os.path.join(tmp, "ev_drv.elf")),
        ]
        with _TPE(max_workers=9) as _ex25:
            jres = {k: (sha, outp) for k, sha, outp in _ex25.map(_det_job, jobs)}
        assert jres["p24_1"][0] == jres["p24_2"][0], jres
        assert jres["dt_1"][0] == jres["dt_2"][0], jres
        p24_elf = jres["p24_1"][1]
        os.chmod(p24_elf, 0o755)
        n_w = 8192
        pr = subprocess.run([p24_elf], input=struct.pack("<Q", n_w) + bytes(n_w * 4), env={}, capture_output=True, check=True)
        assert len(pr.stdout) == n_w * 4, len(pr.stdout)
        pt = struct.unpack_from(f"<{n_w}i", pr.stdout, 0)[7936:7944]
        assert pt[0] == 1 and pt[1] == pt[2] and pt[2] >= 248 and pt[3] == 0 and pt[4] == 1 and pt[5] == 1 and pt[6] == 1 and pt[7] == 1345467463, pt
        passed += 1
        dt_elf = jres["dt_1"][1]
        os.chmod(dt_elf, 0o755)
        dr2 = subprocess.run([dt_elf], input=bytes(8), env={}, capture_output=True)
        assert dr2.returncode == 0, (dr2.returncode, dr2.stderr)
        passed += 1

        # Check #27: receipts-verify-all --json & pins-list --json on isolated empty/tampered dirs (env -i PATH="")
        rcpt_empty = os.path.join(tmp, "rcpt_empty")
        rcpt_bad = os.path.join(tmp, "rcpt_bad")
        os.makedirs(rcpt_empty, exist_ok=True)
        os.makedirs(rcpt_bad, exist_ok=True)
        open(os.path.join(rcpt_bad, "receipts.jsonl"), "w", encoding="utf-8").write("not-valid-json\n")
        rva_ok = subprocess.run([DRIVER, "receipts-verify-all", rcpt_empty, "--json"], cwd=rcpt_empty, env=empty_env, capture_output=True, text=True)
        assert rva_ok.returncode == 0, (rva_ok.returncode, rva_ok.stdout, rva_ok.stderr)
        rvaj = json.loads(rva_ok.stdout.strip())
        assert rvaj.get("status") == "PASS" and rvaj.get("total") == 0 and rvaj.get("pass") == 0 and rvaj.get("fail") == 0, rvaj
        pl_ok = subprocess.run([DRIVER, "pins-list", "--json"], cwd=rcpt_empty, env=empty_env, capture_output=True, text=True)
        assert pl_ok.returncode == 0, (pl_ok.returncode, pl_ok.stdout, pl_ok.stderr)
        plj = json.loads(pl_ok.stdout.strip())
        assert plj.get("status") == "OK" and plj.get("total") == 0 and plj.get("live") == 0 and plj.get("missing") == 0, plj
        rva_bad = subprocess.run([DRIVER, "receipts-verify-all", rcpt_bad, "--json"], cwd=rcpt_bad, env=empty_env, capture_output=True, text=True)
        assert rva_bad.returncode != 0, (rva_bad.returncode, rva_bad.stdout, rva_bad.stderr)
        rvab = json.loads(rva_bad.stdout.strip())
        assert rvab.get("status") == "FAIL" and rvab.get("code") == "RECEIPTS_VERIFY_ALL_FAIL" and rvab.get("total") == 1 and rvab.get("fail") == 1, rvab
        passed += 1

        # Check #28: supply-chain-verify --verify-runtime --json (env -i PATH="")
        vr = subprocess.run([DRIVER, "supply-chain-verify", "--verify-runtime", "--json"], cwd=repo_root, env=empty_env, capture_output=True, text=True)
        assert vr.returncode == 0, (vr.returncode, vr.stdout, vr.stderr)
        vrj = json.loads(vr.stdout.strip())
        assert vrj.get("status") == "PASS" and vrj.get("elf_ok") == 7 and vrj.get("elf_expected") == 7, vrj
        assert vrj.get("runtime_ok", 0) >= 39 and vrj.get("runtime_fail") == 0, vrj
        assert vrj.get("headroom_warn") is False and vrj.get("zero_libc") is True, vrj
        passed += 1

        # Check #29: std/phase24_http_kv_gate.gs MP-KV12 >=288/288 PASS (reusing parallel #25 runtime tuple pt)
        assert pt[0] == 1 and pt[1] == pt[2] and pt[2] >= 288 and pt[7] == 1345467463, pt
        passed += 1

        # Check #30: v25 doctor --verify-runtime --json (pos 39/39 + isolated 1-file tamper 38/1 DOCTOR_RUNTIME_SUMS_FAIL)
        dv_pos = subprocess.run([DRIVER, "doctor", "--verify-runtime", "--json", repo_root], cwd=repo_root, env=empty_env, capture_output=True, text=True)
        assert dv_pos.returncode == 0, (dv_pos.returncode, dv_pos.stdout, dv_pos.stderr)
        dvp = json.loads(dv_pos.stdout.strip())
        assert dvp.get("status") == "PASS" and dvp.get("runtime_ok", 0) >= 39 and dvp.get("runtime_fail") == 0 and dvp.get("zero_libc") is True, dvp
        t_doc = os.path.join(tmp, "doc_rt_tamper")
        os.makedirs(os.path.join(t_doc, "selfhost-pure-gs"), exist_ok=True)
        shutil.copytree(os.path.join(repo_root, "bootstrap"), os.path.join(t_doc, "bootstrap"))
        shutil.copytree(os.path.join(repo_root, "selfhost-pure-gs/runtime"), os.path.join(t_doc, "selfhost-pure-gs/runtime"))
        shutil.copytree(os.path.join(repo_root, "selfhost-pure-gs/src"), os.path.join(t_doc, "selfhost-pure-gs/src"))
        with open(os.path.join(t_doc, "selfhost-pure-gs/runtime/build_and_test.sh"), "a") as tf:
            tf.write("\n# tamper\n")
        dv_neg = subprocess.run([DRIVER, "doctor", "--verify-runtime", "--json", t_doc], cwd=repo_root, env=empty_env, capture_output=True, text=True)
        assert dv_neg.returncode == 1, (dv_neg.returncode, dv_neg.stdout, dv_neg.stderr)
        dvn = json.loads(dv_neg.stdout.strip())
        assert dvn.get("status") == "FAIL" and dvn.get("code") == "DOCTOR_RUNTIME_SUMS_FAIL" and dvn.get("runtime_fail") == 1 and dvn.get("runtime_ok") == dvp.get("runtime_ok") - 1, dvn
        passed += 1

        # Check #31: std/phase24_http_kv_gate.gs MP-KV13 >=308/308 PASS (reusing parallel #25 runtime tuple pt)
        assert pt[0] == 1 and pt[1] == pt[2] and pt[2] >= 308 and pt[7] == 1345467463, pt
        passed += 1

        # Check #32: std/game_loop_contract.gs v8 compact (<70KB) op=0..13 parity (env -i PATH="")
        assert os.path.getsize(gl_src2) < 71680, os.path.getsize(gl_src2)
        gl6_elf = jres["gl6"][1]
        os.chmod(gl6_elf, 0o755)
        g_exp = {0: 0, 5: 67370213, 6: 123, 9: 8799817, 10: 411, 11: 1001, 12: 10}
        for gop in range(14):
            gr = subprocess.run([gl6_elf], input=struct.pack("<q", gop), env=empty_env, capture_output=True, check=True)
            assert len(gr.stdout) == 8, (gop, gr.stdout)
            gv = struct.unpack("<q", gr.stdout)[0]
            if gop in g_exp:
                assert gv == g_exp[gop], (gop, gv)
            elif gop == 13:
                assert gv > 0, (gop, gv)
        passed += 1

        # Check #33: tls13_core_p25al_gate.gs >=728/728 PASS magic=0x54313367 fixed-tail s[9216..] (env -i PATH="")
        t13_elf = jres["t13"][1]
        os.chmod(t13_elf, 0o755)
        nt = 10240
        tr = subprocess.run([t13_elf], input=struct.pack("<Q", nt) + bytes(nt * 4), env=empty_env, capture_output=True, check=True)
        assert len(tr.stdout) == nt * 4, len(tr.stdout)
        t_all = struct.unpack_from(f"<{nt}i", tr.stdout, 0)
        ts = t_all[7936:7944]
        assert ts[0] == 1 and ts[1] == ts[2] and ts[2] >= 728 and ts[3] == 0 and ts[7] == 0x54313367, ts
        assert all(v == 1 for v in t_all[9216:9232]), t_all[9216:9232]
        passed += 1

        # Check #34: std/verify_dns_tls_gate.gs >=606 checks (reusing #26 parallel compile + rc=0 run)
        import re as _re
        dt_txt = open(dt_src, "r", encoding="utf-8").read()
        dm = _re.search(r"let\s+expected\s*=\s*(\d+)", dt_txt)
        assert dm and int(dm.group(1)) >= 606 and dr2.returncode == 0, dm
        passed += 1

        # Check #35: office_membership_dep_gate.gs mode=31 (om_mp2aa_guard) positive baseline (env -i PATH="")
        om_elf = jres["om31"][1]
        os.chmod(om_elf, 0o755)
        om_in = struct.pack("<12q", 31, 100, 200, 25, 100, 125, 51220, 5, 4, 40, 15740938, 99991)
        om_r = subprocess.run([om_elf], input=om_in, env=empty_env, capture_output=True, check=True)
        assert len(om_r.stdout) == 8 and struct.unpack("<q", om_r.stdout)[0] == 0, om_r.stdout
        passed += 1

        # Check #36: std/schema_engine.gs --selftest 20/20 smoke (env -i PATH="")
        sc_elf = jres["sc"][1]
        os.chmod(sc_elf, 0o755)
        sc_r = subprocess.run([sc_elf, "--selftest"], input=bytes(8), env=empty_env, capture_output=True, check=True)
        assert sc_r.returncode == 0 and b"SCHEMA_TEST 20/20" in sc_r.stdout, (sc_r.returncode, sc_r.stdout)
        passed += 1

        # Check #37: office_membership_dep_gate.gs mode=34 (om_mp2ae_guard) positive+negative baseline (env -i PATH="")
        om34_pos = struct.pack("<12q", 34, 2, 85, 30, 70, 450, 5, 16, 90, 42, 16, 10)
        om34_pr = subprocess.run([om_elf], input=om34_pos, env=empty_env, capture_output=True, check=True)
        assert len(om34_pr.stdout) == 8 and struct.unpack("<q", om34_pr.stdout)[0] == 0, om34_pr.stdout
        om34_neg = struct.pack("<12q", 34, 2, 65, 30, 70, 450, 5, 16, 90, 42, 16, 10)
        om34_nr = subprocess.run([om_elf], input=om34_neg, env=empty_env, capture_output=True, check=True)
        assert len(om34_nr.stdout) == 8 and struct.unpack("<q", om34_nr.stdout)[0] == 133, om34_nr.stdout
        passed += 1

        # Check #38: integration/evolution-core/gs_evolve_contract.gs guards (DET=1, zero_libc=1, hot_ns==0)
        ev_elf = jres["ev"][1]
        os.chmod(ev_elf, 0o755)
        for ev_args, ev_exp in (
            ((0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0), 0),
            ((1, 0, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0), 0),
            ((1, 0, 1, 0, 0, 1, 1, 5, 1, 2, 1, 0), 206),
            ((2, 0, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0), 0),
            ((2, 0, 1, 2, 1, 1, 1, 0, 0, 0, 0, 0), 206),
            ((2, 0, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0), 207),
        ):
            ev_r = subprocess.run([ev_elf], input=struct.pack("<12q", *ev_args), env=empty_env, capture_output=True, check=True)
            assert len(ev_r.stdout) == 8 and struct.unpack("<q", ev_r.stdout)[0] == ev_exp, (ev_args, ev_exp, ev_r.stdout)
        passed += 1

        # Check #39: office_membership_dep_gate.gs mode=36 (om_selftest_mp2ag) positive+negative baseline (env -i PATH="")
        om36_pos = struct.pack("<12q", 36, 10, 11, 50, 120, 81940, 100, 80, 2, 256, 64, 4096)
        om36_pr = subprocess.run([om_elf], input=om36_pos, env=empty_env, capture_output=True, check=True)
        assert len(om36_pr.stdout) == 8 and struct.unpack("<q", om36_pr.stdout)[0] == 0, om36_pr.stdout
        om36_neg = struct.pack("<12q", 36, 10, 10, 50, 120, 81940, 100, 80, 2, 256, 64, 4096)
        om36_nr = subprocess.run([om_elf], input=om36_neg, env=empty_env, capture_output=True, check=True)
        assert len(om36_nr.stdout) == 8 and struct.unpack("<q", om36_nr.stdout)[0] == 139, om36_nr.stdout
        passed += 1

        print(f"GS_RUN_ERGONOMICS=PASS checks={passed}/39 doctor_verify_runtime_json=PASS diag_exact_4class=4/4 multi_file_p5=PASS pillar5_gs_run=7/7 pillar5_det_7of7=PASS adv_gs_err_4=PASS native_activate_chain=PASS gs_err_det=PASS deep_line_gt20=PASS elf7_guard=PASS p5_helper_err_fmt=PASS backend_caps_doc=PASS supply_chain_det=PASS gs_supply_chain_parity=PASS game_loop_contract=PASS gs_fail_closed_zero_py=PASS doctor_json_strict_headroom=PASS phase24_http_kv_248=PASS verify_dns_tls_gate=PASS receipts_pins_json=PASS verify_runtime_json=PASS phase24_http_kv_288=PASS phase24_http_kv_308=PASS game_exam_v8_phys=PASS tls13_p25al_728=PASS dns_x509_606=PASS mp2aa_811_smoke=PASS schema_engine_smoke=PASS mp2ae_mode34_smoke=PASS evolve_contract_24=PASS mp2ag_mode36_smoke=PASS task_a_calls=1/5_fields task_b_calls=1/3_fields")
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# --- merged scripts/test-phase3-gs-cli-wiring.py (--selftest-phase3-cli-wiring) ---
if '--selftest-phase3-cli-wiring' in __import__('sys').argv[1:]:
    import sys as _sys
    _old_argv = _sys.argv[:]
    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != '--selftest-phase3-cli-wiring']
    _ns = {'__name__': '__main__', '__file__': 'scripts/test-gs-run-ergonomics.py'}
    try:
        exec(compile('#!/usr/bin/env python3\n"""End-to-end smoke test for Phase 3 CLI wiring in scripts/gs.\n\nExercises:\n  scripts/gs sym-patch -> scripts/gs sym-query -> scripts/gs sym-replay --rebuild-refs\non an isolated temporary .gs-store/ in /tmp/ (removed in finally:), plus\nfail-closed negative checks matching std/symbol_store.gs error codes.\n"""\n\nimport json\nimport os\nimport shutil\nimport subprocess\nimport sys\nimport tempfile\n\nROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\nGS_CLI = os.path.join(ROOT, "scripts", "gs")\n\nERR_OK = 0\nERR_BAD_KIND = 301\nERR_BAD_ARITY = 303\nERR_STALE_CAS = 304\nERR_EFFECT_WIDEN = 308\nERR_BAD_CLI = 310\nERR_BAD_LOCK_ORDER = 312\nERR_TXLOG_REPLAY = 313\n\n\ndef run_gs(*args):\n    proc = subprocess.run(\n        [GS_CLI, *args],\n        cwd=ROOT,\n        stdout=subprocess.PIPE,\n        stderr=subprocess.PIPE,\n        text=True,\n    )\n    out = proc.stdout.strip()\n    err = proc.stderr.strip()\n    data = None\n    if out:\n        try:\n            data = json.loads(out)\n        except json.JSONDecodeError:\n            data = None\n    err_data = None\n    if err:\n        try:\n            err_data = json.loads(err)\n        except json.JSONDecodeError:\n            err_data = None\n    return proc.returncode, data, err_data, out, err\n\n\ndef main():\n    passed = 0\n    failed = 0\n\n    def check(name, cond, detail=""):\n        nonlocal passed, failed\n        if cond:\n            passed += 1\n        else:\n            failed += 1\n            print(f"FAIL: {name} ({detail})", file=sys.stderr)\n\n    tmp = tempfile.mkdtemp(prefix="gs_p3_cli_wiring_")\n    store = os.path.join(tmp, ".gs-store")\n    try:\n        # 1. help output exposes sym-query, sym-patch, sym-replay\n        rc, _, _, out, err = run_gs("help")\n        check("help_exposes_sym_cmds", rc == 0 and all(k in out for k in ("sym-query", "sym-patch", "sym-replay")), f"rc={rc}")\n\n        # 2. sym-query --root on missing store fails closed with ERR_BAD_CLI (310, rc=54)\n        rc, _, ed, out, err = run_gs("sym-query", "--store", store, "--root")\n        check(\n            "query_missing_store_fail_closed",\n            rc == (ERR_BAD_CLI % 256) and ed is not None and ed.get("error") == ERR_BAD_CLI,\n            f"rc={rc} out={out} err={err}",\n        )\n\n        # 3. sym-patch symbol 42 (shard 42) initializes store\n        rc, p1, ed, out, err = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "42",\n            "--kind", "1",\n            "--name-hash", "1001",\n            "--arity", "2",\n            "--eff-mask", "3",\n            "--body-hash", "2001",\n            "--tx-hash", "9001",\n        )\n        check(\n            "patch_sym42_ok",\n            rc == ERR_OK and p1 is not None and p1.get("status") == "ok" and p1.get("idempotent") is False and p1.get("shard_id") == 42 and p1.get("seq") == 1,\n            f"rc={rc} out={out} err={err}",\n        )\n        sym42_h1 = p1["sym_hash"] if p1 else 0\n        root1 = p1["root"] if p1 else 0\n        shard_root1 = p1["shard_root"] if p1 else 0\n\n        # 4. sym-query symbol 42\n        rc, q1, ed, out, err = run_gs("sym-query", "--store", store, "--sym-id", "42")\n        q1_root_ok = (\n            (q1.get("root") == root1)\n            if (p1 is not None and p1.get("commit_path") != "shard_head")\n            else (q1.get("shard_root") == shard_root1)\n        ) if q1 is not None else False\n        check(\n            "query_sym42_after_patch",\n            rc == ERR_OK and q1 is not None and q1.get("symbol", {}).get("sym_hash") == sym42_h1 and q1_root_ok,\n            f"rc={rc} out={out} err={err}",\n        )\n\n        # 5. idempotent re-patch\n        rc, p1_idem, ed, out, err = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "42",\n            "--kind", "1",\n            "--name-hash", "1001",\n            "--arity", "2",\n            "--eff-mask", "3",\n            "--body-hash", "2001",\n            "--tx-hash", "9001",\n        )\n        check(\n            "patch_sym42_idempotent",\n            rc == ERR_OK and p1_idem is not None and p1_idem.get("idempotent") is True and p1_idem.get("root") == root1,\n            f"rc={rc} out={out} err={err}",\n        )\n\n        # 6. update sym 42 with valid base-sym-hash & narrowed effect mask\n        rc, p2, ed, out, err = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "42",\n            "--kind", "1",\n            "--name-hash", "1001",\n            "--arity", "2",\n            "--eff-mask", "1",\n            "--prev-eff-mask", "3",\n            "--body-hash", "2002",\n            "--base-sym-hash", str(sym42_h1),\n            "--tx-hash", "9002",\n        )\n        p2_adv_ok = (\n            (\n                p2.get("commit_path") == "shard_head"\n                and p2.get("epoch_pending") is True\n                and p2.get("shard_root") != shard_root1\n            )\n            if (p2 is not None and p2.get("root") is None)\n            else (p2 is not None and p2.get("root") != root1)\n        )\n        check(\n            "patch_sym42_update_ok",\n            rc == ERR_OK and p2 is not None and p2.get("idempotent") is False and p2.get("seq") == 2 and p2_adv_ok,\n            f"rc={rc} out={out} err={err}",\n        )\n        sym42_h2 = p2["sym_hash"] if p2 else 0\n\n        # 7. patch sym 100 (shard 36) with ascending shard lock order 36,42\n        rc, p3, ed, out, err = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "100",\n            "--kind", "2",\n            "--name-hash", "1002",\n            "--arity", "1",\n            "--eff-mask", "1",\n            "--body-hash", "2003",\n            "--tx-hash", "9003",\n            "--shard-locks", "36,42",\n        )\n        check(\n            "patch_sym100_lock_order_ok",\n            rc == ERR_OK and p3 is not None and p3.get("shard_id") == 36 and p3.get("seq") == 1,\n            f"rc={rc} out={out} err={err}",\n        )\n        root_final = p3["root"] if p3 else 0\n\n        # 8. drop refs/main and recover via sym-replay --rebuild-refs\n        refs_main = os.path.join(store, "refs", "main")\n        if os.path.exists(refs_main):\n            os.remove(refs_main)\n        rc, rep, ed, out, err = run_gs("sym-replay", "--store", store, "--rebuild-refs")\n        check(\n            "replay_rebuild_refs_ok",\n            rc == ERR_OK and rep is not None and rep.get("root") == root_final and rep.get("replayed_records") == 3,\n            f"rc={rc} out={out} err={err}",\n        )\n\n        # 9. verify sym-query --sym-id and --root after replay\n        rc, q_after, ed, out, err = run_gs("sym-query", "--store", store, "--sym-id", "42")\n        check(\n            "query_sym42_after_replay",\n            rc == ERR_OK and q_after is not None and q_after.get("symbol", {}).get("sym_hash") == sym42_h2 and q_after.get("root") == root_final,\n            f"rc={rc} out={out} err={err}",\n        )\n        rc, qr_after, ed, out, err = run_gs("sym-query", "--store", store, "--root")\n        check(\n            "query_root_after_replay",\n            rc == ERR_OK and qr_after is not None and qr_after.get("root") == root_final,\n            f"rc={rc} out={out} err={err}",\n        )\n\n        # 10. fail-closed negative checks (POSIX exit code is error % 256; JSON carries exact code)\n        rc, _, ed, _, _ = run_gs("sym-replay", "--store", os.path.join(tmp, "missing-store"))\n        check("neg_missing_store_replay", rc == (ERR_BAD_CLI % 256) and ed is not None and ed.get("error") == ERR_BAD_CLI, f"rc={rc} ed={ed}")\n\n        rc, _, ed, _, _ = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "7", "--kind", "99", "--name-hash", "1", "--arity", "1", "--eff-mask", "1", "--body-hash", "1",\n        )\n        check("neg_bad_kind", rc == (ERR_BAD_KIND % 256) and ed is not None and ed.get("error") == ERR_BAD_KIND, f"rc={rc} ed={ed}")\n\n        rc, _, ed, _, _ = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "7", "--kind", "1", "--name-hash", "1", "--arity", "99", "--eff-mask", "1", "--body-hash", "1",\n        )\n        check("neg_bad_arity", rc == (ERR_BAD_ARITY % 256) and ed is not None and ed.get("error") == ERR_BAD_ARITY, f"rc={rc} ed={ed}")\n\n        rc, _, ed, _, _ = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "7", "--kind", "1", "--name-hash", "1", "--arity", "1", "--eff-mask", "1", "--body-hash", "1",\n            "--expected-root", "999999",\n        )\n        check("neg_stale_cas_root", rc == (ERR_STALE_CAS % 256) and ed is not None and ed.get("error") == ERR_STALE_CAS, f"rc={rc} ed={ed}")\n\n        rc, _, ed, _, _ = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "42", "--kind", "1", "--name-hash", "1001", "--arity", "2", "--eff-mask", "7", "--prev-eff-mask", "1",\n            "--body-hash", "2009", "--base-sym-hash", str(sym42_h2),\n        )\n        check("neg_effect_widen", rc == (ERR_EFFECT_WIDEN % 256) and ed is not None and ed.get("error") == ERR_EFFECT_WIDEN, f"rc={rc} ed={ed}")\n\n        rc, _, ed, _, _ = run_gs(\n            "sym-patch", "--store", store,\n            "--sym-id", "100", "--kind", "2", "--name-hash", "1002", "--arity", "1", "--eff-mask", "1", "--body-hash", "2004",\n            "--shard-locks", "42,10",\n        )\n        check("neg_bad_lock_order", rc == (ERR_BAD_LOCK_ORDER % 256) and ed is not None and ed.get("error") == ERR_BAD_LOCK_ORDER, f"rc={rc} ed={ed}")\n\n        # 11. corrupt txlog -> sym-replay fails closed with ERR_TXLOG_REPLAY (313, rc=57)\n        shard_tx_dir = os.path.join(store, "txlog", "shard-2a")\n        tx_files = sorted(f for f in os.listdir(shard_tx_dir) if f.endswith(".tx"))\n        with open(os.path.join(shard_tx_dir, tx_files[-1]), "wb") as f:\n            f.write(b"{truncated")\n        rc, _, ed, _, _ = run_gs("sym-replay", "--store", store)\n        check("neg_corrupt_txlog_replay", rc == (ERR_TXLOG_REPLAY % 256) and ed is not None and ed.get("error") == ERR_TXLOG_REPLAY, f"rc={rc} ed={ed}")\n    finally:\n        shutil.rmtree(tmp, ignore_errors=True)\n\n    total = passed + failed\n    print(f"TEST_PHASE3_GS_CLI_WIRING PASS={passed}/{total} FAIL={failed}")\n    return 0 if failed == 0 else 1\n\n\n# --- merged scripts/test-gs-run-tcfp-cache.py (--selftest-tcfp-cache) ---\nif \'--selftest-tcfp-cache\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-tcfp-cache\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-phase3-gs-cli-wiring.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""Correctness, invalidation, fail-closed corruption, and --batch tests for scripts/gs-run.sh TC_FP cache."""\\nimport json\\nimport os\\nimport shutil\\nimport subprocess\\nimport sys\\nimport tempfile\\nimport time\\nfrom pathlib import Path\\n\\nREPO = Path(__file__).resolve().parents[1]\\nGS_RUN_SRC = REPO / "scripts" / "gs-run.sh"\\n\\nPROBE_GS = "fn add2(a: int, b: int) -> int = a + b;\\\\n"\\nTASK_A_GS = """fn task_a_invoice(qty: int, unit_price: int, discount_bp: int, tax_bp: int, credit_limit: int, out_op: int) -> int =\\n  ((qty < 0) || (unit_price < 0) || (discount_bp < 0) || (discount_bp > 10000) || (tax_bp < 0) || (tax_bp > 5000) || (credit_limit < 0)) ?\\n    ((out_op == 0) ? 101 : 0) :\\n  let subtotal = qty * unit_price in\\n  let disc_amt = (subtotal * discount_bp) / 10000 in\\n  let net = subtotal - disc_amt in\\n  let tax = (net * tax_bp) / 10000 in\\n  let total = net + tax in\\n  (total > credit_limit) ?\\n    ((out_op == 0) ? 102 : ((out_op == 1) ? total : ((out_op == 2) ? credit_limit : ((out_op == 3) ? tax : disc_amt)))) :\\n  let rem = credit_limit - total in\\n  (out_op == 0) ? 0 :\\n  (out_op == 1) ? total :\\n  (out_op == 2) ? rem :\\n  (out_op == 3) ? tax :\\n  (out_op == 4) ? disc_amt : 101;\\n"""\\n\\n\\ndef run_cmd(args, env=None, stdin_bytes=None):\\n    t0 = time.perf_counter()\\n    p = subprocess.run(args, env=env, input=stdin_bytes, capture_output=True)\\n    return p.returncode, p.stdout, p.stderr, (time.perf_counter() - t0) * 1000.0\\n\\n\\ndef build_isolated_root(tmp: Path) -> Path:\\n    root = tmp / "repo"\\n    for d in ("scripts", "bootstrap/stages", "apps/pure-gs", ".gs-cache"): (root / d).mkdir(parents=True)\\n    shutil.copy2(GS_RUN_SRC, root / "scripts/gs-run.sh")\\n    os.chmod(root / "scripts/gs-run.sh", 0o755)\\n    shutil.copy2(REPO / "bootstrap/gs-seed.x86_64.elf", root / "bootstrap/gs-seed.x86_64.elf")\\n    for f in (REPO / "bootstrap/stages").iterdir():\\n        if f.is_file(): shutil.copy2(f, root / "bootstrap/stages" / f.name)\\n    return root\\n\\n\\ndef read_cache_fp(cache_file: Path) -> str:\\n    lines = cache_file.read_text(encoding="utf-8").splitlines()\\n    assert len(lines) >= 2, f"cache too short: {lines}"\\n    assert lines[0].startswith("v1 "), f"bad header: {lines[0]}"\\n    return lines[0][3:].strip()\\n\\n\\ndef main() -> int:\\n    tmp = Path(tempfile.mkdtemp(prefix="gs_tcfp_test_"))\\n    passed = 0\\n    try:\\n        root = build_isolated_root(tmp)\\n        gs_run = str(root / "scripts" / "gs-run.sh")\\n        cache_file = root / ".gs-cache" / "tc_fp.cache"\\n        probe = tmp / "probe.gs"\\n        probe.write_text(PROBE_GS, encoding="utf-8")\\n        task_a = tmp / "task_a.gs"\\n        task_a.write_text(TASK_A_GS, encoding="utf-8")\\n        atlas = root / "bootstrap" / "stages" / "native-record-instruction-atlas.s32"\\n        orig_atlas = atlas.read_bytes()\\n        orig_stat = atlas.stat()\\n\\n        # 1. Cold run populates tc_fp.cache\\n        rc, out, err, cold_ms = run_cmd(["sh", gs_run, str(probe), "7", "5"])\\n        assert rc == 0 and out.decode().strip() == "12", (rc, out, err)\\n        assert cache_file.exists(), "tc_fp.cache was not created"\\n        fp0 = read_cache_fp(cache_file)\\n        assert len(fp0) == 64 and all(c in "0123456789abcdef" for c in fp0), fp0\\n        passed += 1\\n\\n        # 2. Warm run hits cache and is dramatically faster than cold SHA-256\\n        rc, out, err, warm_ms = run_cmd(["sh", gs_run, str(probe), "10", "20"])\\n        assert rc == 0 and out.decode().strip() == "30", (rc, out, err)\\n        assert read_cache_fp(cache_file) == fp0\\n        assert warm_ms < cold_ms, f"expected warm ({warm_ms:.1f}ms) < cold ({cold_ms:.1f}ms)"\\n        passed += 1\\n\\n        # 3. Byte + mtime change invalidates cache immediately\\n        mut = bytearray(orig_atlas)\\n        mut[0] ^= 0xFF\\n        atlas.write_bytes(bytes(mut))\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns + 1_000_000_000))\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])\\n        assert rc == 0, (rc, out, err)\\n        fp1 = read_cache_fp(cache_file)\\n        assert fp1 != fp0, f"cache failed to invalidate on byte+mtime change: {fp1} == {fp0}"\\n        passed += 1\\n\\n        # 4. Restore byte & mtime -> returns to fp0\\n        atlas.write_bytes(orig_atlas)\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])\\n        assert rc == 0, (rc, out, err)\\n        fp_restored = read_cache_fp(cache_file)\\n        assert fp_restored == fp0, f"expected restored fp0={fp0}, got {fp_restored}"\\n        passed += 1\\n\\n        # 5. Size change WITH EXACT SAME mtime_ns invalidates cache immediately\\n        atlas.write_bytes(orig_atlas + b"\\\\x00")\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--list"])\\n        assert rc == 0, (rc, out, err)\\n        fp2 = read_cache_fp(cache_file)\\n        assert fp2 != fp0, f"cache failed to invalidate on size-only change: {fp2} == {fp0}"\\n        passed += 1\\n\\n        # 6. Same-size + same-mtime 1-byte tamper: --verify-toolchain FAILS CLOSED\\n        atlas.write_bytes(orig_atlas)\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        # Seed clean cache first\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--verify-toolchain", "--list"])\\n        assert rc == 0, (rc, out, err)\\n        assert read_cache_fp(cache_file) == fp0\\n        # Now flip 1 byte and restore exact mtime_ns\\n        tampered = bytearray(orig_atlas)\\n        tampered[4] ^= 0x01\\n        atlas.write_bytes(bytes(tampered))\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--verify-toolchain", "--list"])\\n        assert rc != 0 and b"mismatch" in err, (rc, out, err)\\n        # Restore atlas\\n        atlas.write_bytes(orig_atlas)\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        passed += 1\\n\\n        # 7. Corrupt cache cases ALL fail closed\\n        for label, content in [\\n            ("empty", ""),\\n            ("bad_version", "v2 " + fp0 + "\\\\nfoo|1|2\\\\n"),\\n            ("short_hex", "v1 deadbeef\\\\nfoo|1|2\\\\n"),\\n            ("non_hex", "v1 " + ("z" * 64) + "\\\\nfoo|1|2\\\\n"),\\n            ("missing_manifest", "v1 " + fp0 + "\\\\n"),\\n        ]:\\n            cache_file.write_text(content, encoding="utf-8")\\n            rc, out, err, _ = run_cmd(["sh", gs_run, str(probe), "1", "2"])\\n            assert rc != 0 and b"corrupt TC_FP cache" in err, (label, rc, out, err)\\n            if label == "bad_version":\\n                assert b"corrupt TC_FP cache format" in err, (label, rc, out, err)\\n        # Remove corrupt cache and ensure clean recovery\\n        cache_file.unlink()\\n        rc, out, err, _ = run_cmd(["sh", gs_run, str(probe), "3", "4"])\\n        assert rc == 0 and out.decode().strip() == "7", (rc, out, err)\\n        assert read_cache_fp(cache_file) == fp0\\n        passed += 1\\n\\n        # 8. --batch mode: plain, --json, --fields, comment/blank skip, error paths\\n        rc, out, err, _ = run_cmd(\\n            ["sh", gs_run, "--batch", str(probe)],\\n            stdin_bytes=b"# header\\\\n\\\\n7 3\\\\n10 20\\\\n100 23\\\\n",\\n        )\\n        assert rc == 0 and out.decode().strip().splitlines() == ["10", "30", "123"], (rc, out, err)\\n        rc, out, err, _ = run_cmd(\\n            ["sh", gs_run, "--json", "--batch", str(probe)],\\n            stdin_bytes=b"7 3\\\\n10 20\\\\n",\\n        )\\n        assert rc == 0, (rc, out, err)\\n        rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]\\n        assert [r["result"] for r in rows] == [10, 30] and all(r["rc"] == 0 for r in rows), rows\\n        rc, out, err, _ = run_cmd(\\n            ["sh", gs_run, "--json", "--batch", "--fields", "status,total,remaining_credit,tax,discount_amt", str(task_a)],\\n            stdin_bytes=b"2 500 1000 1000 2000\\\\n",\\n        )\\n        assert rc == 0, (rc, out, err)\\n        row_a = json.loads(out.decode().strip())\\n        assert row_a["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, row_a\\n        # Invalid batch input fails closed rc=2\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--batch", str(probe)], stdin_bytes=b"7 nope\\\\n")\\n        assert rc == 2 and b"invalid decimal i64" in err, (rc, out, err)\\n        rc, out, err, _ = run_cmd(["sh", gs_run, "--batch", str(probe), "1", "2"])\\n        assert rc == 2 and b"do not pass positional args" in err, (rc, out, err)\\n        rc, out, err, _ = run_cmd(\\n            ["sh", gs_run, "--batch", "--fields", "status,,total", str(task_a)],\\n            stdin_bytes=b"2 500 1000 1000 2000\\\\n",\\n        )\\n        assert rc == 2 and b"empty field name" in err, (rc, out, err)\\n        passed += 1\\n\\n        # 9. Explicit --no-sandbox opt-out matches default Landlock output\\n        rc, out_ns, err_ns, _ = run_cmd(["sh", gs_run, "--no-sandbox", str(probe), "7", "3"])\\n        assert rc == 0 and out_ns.strip() == b"10", f"no-sandbox failed: rc={rc} out={out_ns!r} err={err_ns!r}"\\n        passed += 1\\n\\n        # 10. Negative test: missing SEED_BIN fails closed (does not silently drop to unsandboxed)\\n        seed_path = root / "bootstrap" / "gs-seed.x86_64.elf"\\n        seed_saved = tmp / "gs-seed.saved.elf"\\n        shutil.move(str(seed_path), str(seed_saved))\\n        try:\\n            rc, out_m, err_m, _ = run_cmd(["sh", gs_run, str(probe), "7", "3"])\\n            assert rc == 2, f"missing SEED_BIN should fail rc=2, got rc={rc} out={out_m!r} err={err_m!r}"\\n            assert b"missing or not executable" in err_m and b"--no-sandbox" in err_m, f"unexpected stderr: {err_m!r}"\\n            passed += 1\\n\\n            # 11. Negative/tamper test: stale pre-Landlock SEED_BIN fails closed with actionable guidance\\n            seed_path.write_text("#!/bin/sh\\\\necho \\\'ERR: unknown flag: --sandbox-landlock (try --help)\\\' >&2\\\\nexit 2\\\\n", encoding="utf-8")\\n            os.chmod(seed_path, 0o755)\\n            rc, out_s, err_s, _ = run_cmd(["sh", gs_run, str(probe), "7", "3"])\\n            assert rc == 2, f"stale SEED_BIN should fail rc=2, got rc={rc} out={out_s!r} err={err_s!r}"\\n            assert b"stale/pre-Landlock" in err_s and b"--no-sandbox" in err_s, f"unexpected stderr: {err_s!r}"\\n            passed += 1\\n        finally:\\n            if seed_path.exists() or seed_path.is_symlink():\\n                seed_path.unlink()\\n            shutil.move(str(seed_saved), str(seed_path))\\n\\n        print(f"GS_RUN_TCFP_CACHE_TESTS=PASS checks={passed}/11 cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} speedup={cold_ms/max(warm_ms,0.01):.2f}x")\\n        return 0\\n    finally:\\n        shutil.rmtree(tmp, ignore_errors=True)\\n\\n\\nif __name__ == "__main__":\\n    sys.exit(main())\\n\', \'scripts/test-gs-run-tcfp-cache.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\n# --- merged scripts/test-gs-cli-batch-adoption.py (--selftest-cli-batch-adoption) ---\nif \'--selftest-cli-batch-adoption\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-cli-batch-adoption\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-phase3-gs-cli-wiring.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""End-to-end integration tests verifying ./scripts/gs run forwards TC_FP cache, --batch, --json, and --fields with parity + fail-closed errors."""\\n# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---\\ndef _gs_maybe_dispatch_embedded() -> None:\\n    import base64 as _b64, sys as _sys\\n    _EMBS = {\\n        \\\'--pkg-cli\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJGYWlsLWNsb3NlZCBjb250cmFjdCB0ZXN0cyBmb3IgaW50ZWdyYXRpb24vcGtnLWNsaS1ncy9nc19wa2dfY2xpLmdzLgoKVmVyaWZpZXM6CiAgMS4gU291cmNlLWxldmVsIGZhaWwtY2xvc2VkIHNlY3VyaXR5IGFuZCBBQkkgY29udHJhY3RzIGFjcm9zcyB3b3JrLCBldm9sdXRpb24sCiAgICAgZXZvbHV0aW9uX3N0b3JlLCBtaWdyYXRpb24tcGxhbiwgbWlncmF0aW9uLWZpbGUsIG1pZ3JhdGlvbi12ZXJpZnksIHBhdGgKICAgICB0cmF2ZXJzYWwgcmVqZWN0aW9uIChoYXNfZG90ZG90KSwgbm9mb2xsb3cgZmlsZSByZWFkcywgSlNPTiB2YWxpZGF0aW9uLAogICAgIGFuZCBkaXJlY3RvcnkgZW50cnkgY291bnRpbmcuCiAgMi4gTGl2ZSBDTEkgZmFpbC1jbG9zZWQgYmVoYXZpb3Igb2YgaW50ZWdyYXRpb24vcGtnLWNsaS1ncy9nc19wa2dfY2xpLmVsZgogICAgIHdoZW4gcHJlc2VudCAoemVyby1saWJjIGVudiAtaSBQQVRIPSIiKS4KIiIiCmZyb20gX19mdXR1cmVfXyBpbXBvcnQgYW5ub3RhdGlvbnMKCmltcG9ydCBvcwppbXBvcnQgcmUKaW1wb3J0IHN1YnByb2Nlc3MKaW1wb3J0IHN5cwpmcm9tIHBhdGhsaWIgaW1wb3J0IFBhdGgKClJPT1QgPSBQYXRoKF9fZmlsZV9fKS5yZXNvbHZlKCkucGFyZW50LnBhcmVudApTUkMgPSBST09UIC8gImludGVncmF0aW9uIiAvICJwa2ctY2xpLWdzIiAvICJnc19wa2dfY2xpLmdzIgpFTEYgPSBST09UIC8gImludGVncmF0aW9uIiAvICJwa2ctY2xpLWdzIiAvICJnc19wa2dfY2xpLmVsZiIKCgpkZWYgX2ZuX2JvZHkodGV4dDogc3RyLCBuYW1lOiBzdHIpIC0+IHN0cjoKICAgIG0gPSByZS5zZWFyY2gocmYiZm4ge3JlLmVzY2FwZShuYW1lKX1cKFteKV0qXClccyotPlxzKmludFxzKj1ccyooLio/KTtccyooPzpcbnwkKSIsIHRleHQsIHJlLlMpCiAgICBhc3NlcnQgbSwgZiJGQUlMIG1pc3NpbmcgZnVuY3Rpb246IHtuYW1lfSIKICAgIHJldHVybiBtLmdyb3VwKDEpCgoKZGVmIG1haW4oKSAtPiBpbnQ6CiAgICBhc3NlcnQgU1JDLmlzX2ZpbGUoKSwgZiJGQUlMIG1pc3Npbmcgc291cmNlOiB7U1JDfSIKICAgIHNyYyA9IFNSQy5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikKCiAgICAjIDEuIGhhc19kb3Rkb3QgcmVqZWN0cyBlbXB0eSBwYXRoIChyZXR1cm5zIDEpCiAgICBkZCA9IF9mbl9ib2R5KHNyYywgImhhc19kb3Rkb3QiKQogICAgYXNzZXJ0ICJidWZfYnl0ZShiLCBvZmYpID09IDAgPyAxIDoiIGluIGRkLCAiRkFJTCBoYXNfZG90ZG90X2VtcHR5OiBlbXB0eSBwYXRoIG11c3QgZmFpbCBjbG9zZWQgKDEpIgoKICAgICMgMi4gcmVhZF9maWxlX25vZm9sbG93IHJlamVjdHMgZG90ZG90ICgtMjIpIGFuZCBwcmVzZXJ2ZXMgbmVnYXRpdmUgb3BlbiBmZAogICAgcmZuID0gX2ZuX2JvZHkoc3JjLCAicmVhZF9maWxlX25vZm9sbG93IikKICAgIGFzc2VydCAiaGFzX2RvdGRvdChiLCBwYXRoKSAhPSAwID8gKDAgLSAyMikgOiIgaW4gcmZuLCAiRkFJTCByZWFkX2ZpbGVfbm9mb2xsb3dfZG90ZG90OiBtdXN0IHJldHVybiAtMjIiCiAgICBhc3NlcnQgImZkIDwgMCA/IGZkIDoiIGluIHJmbiwgIkZBSUwgcmVhZF9maWxlX25vZm9sbG93X29wZW5fbmVnOiBtdXN0IHByb3BhZ2F0ZSBuZWdhdGl2ZSBmZCIKCiAgICAjIDMuIHZhbGlkYXRlX2pzb25fb2JqZWN0IGNoZWNrcyBvcGVuaW5nICd7JyAoMTIzKSBhbmQgc3RyaWN0IG9rIGZsYWcgKD09IDEpCiAgICB2am8gPSBfZm5fYm9keShzcmMsICJ2YWxpZGF0ZV9qc29uX29iamVjdCIpCiAgICBhc3NlcnQgIihwID49IGJsZW4gfHwgYnVmX2J5dGUoejMsIGJ1ZiArIHApICE9IDEyMykgPyAwIDoiIGluIHZqbywgIkZBSUwgdmFsaWRhdGVfanNvbl9icmFjZTogbXVzdCByZXF1aXJlICd7JyIKICAgIGFzc2VydCAicmQ2NChrOCwgMTU3MzcyKSA9PSAxID8iIGluIHZqbywgIkZBSUwgdmFsaWRhdGVfanNvbl9va19mbGFnOiBtdXN0IHJlcXVpcmUgb2sgPT0gMSIKCiAgICAjIDQuIGlzX2pzb25fY29udGFpbmVyIHJlamVjdHMgZW1wdHkgYnVmZmVyIGFuZCB1bmtub3duIGxlYWRpbmcgYnl0ZXMKICAgIGlqYyA9IF9mbl9ib2R5KHNyYywgImlzX2pzb25fY29udGFpbmVyIikKICAgIGFzc2VydCAibiA8PSAwID8gMCA6IiBpbiBpamMsICJGQUlMIGlzX2pzb25fY29udGFpbmVyX2VtcHR5OiBuIDw9IDAgbXVzdCByZXR1cm4gMCIKICAgIGFzc2VydCAiYyA9PSAxMjMgPyB2YWxpZGF0ZV9qc29uX29iamVjdCh6Mywgc3RhcnRfb2ZmLCBuKSA6IChjID09IDkxID8gMSA6IDApIiBpbiBpamMsICgKICAgICAgICAiRkFJTCBpc19qc29uX2NvbnRhaW5lcl9hcnI6IG11c3QgcmV0dXJuIDAgZm9yIG5vbi1vYmplY3Qvbm9uLWFycmF5IgogICAgKQoKICAgICMgNS4gRGlyZWN0b3J5IHRyYXZlcnNhbCBza2lwcyBib3RoICcuJyBhbmQgJy4uJyBhbmQgZmFpbHMgY2xvc2VkIG9uIG9wZW4gZXJyb3IgKC0xKQogICAgc2RpciA9IF9mbl9ib2R5KHNyYywgInN0ZXBfZXZfZGlyX2lubmVyIikKICAgIGFzc2VydCAiKGlzX2RvdCA9PSAxIHx8IGlzX2RvdGRvdCA9PSAxKSA/IHowIDogd3I2NCh6MCwgMTk4MDcyLCByZDY0KHowLCAxOTgwNzIpICsgMSkiIGluIHNkaXIsICgKICAgICAgICAiRkFJTCBkaXJfc2tpcF9kb3Q6IG11c3Qgc2tpcCBib3RoIC4gYW5kIC4uIgogICAgKQogICAgY2RpciA9IF9mbl9ib2R5KHNyYywgImNvdW50X2Rpcl9lbnRyaWVzIikKICAgIGFzc2VydCAiZGZkIDwgMCA/ICgwIC0gMSkgOiIgaW4gY2RpciwgIkZBSUwgZGlyX29wZW5fZmFpbDogbXVzdCByZXR1cm4gLTEgb24gb3BlbiBmYWlsdXJlIgoKICAgICMgNi4gd3JrX2NtZF93aXRoX3JlcSBmYWlsLWNsb3NlZCBjb250cmFjdHMgKGRlbGVnYXRlZCBmcm9tIGNtZF93b3JrKQogICAgY3cgPSBfZm5fYm9keShzcmMsICJ3cmtfY21kX3dpdGhfcmVxIikKICAgIGFzc2VydCAiYXJnYyAhPSA0ID8gKHB1dF9lKGIsIDE3MjA4MCwgNjcpICE9IDk5OTk5OTk5OSA/IDEgOiAxKSA6IiBpbiBjdywgKAogICAgICAgICJGQUlMIHdvcmtfYXJnYzRfZ3VhcmQ6IG1pc3NpbmcgcGF5bG9hZCBhcmcgbXVzdCBleGl0IDEiCiAgICApCiAgICBhc3NlcnQgInZhbGlkYXRlX2pzb25fb2JqZWN0KGIsIDAsIHN6KSA9PSAwID8iIGluIGN3LCAiRkFJTCB3b3JrX2pzb25fdmFsaWRhdGU6IG11c3QgcmVqZWN0IGludmFsaWQgSlNPTiIKICAgIGFzc2VydCAicHIgPT0gMyA/IChwdXRfZShiLCAyMDAwMDAsIDg4KSAhPSA5OTk5OTk5OTkgPyAxIDogMSkgOiIgaW4gY3csICgKICAgICAgICAiRkFJTCB3b3JrX2tleV9yZXF1aXJlZDogbXVzdCByZWplY3QgaW52YWxpZCBzY2hlbWEva2V5IgogICAgKQoKICAgICMgNy4gY21kX2V2b2x1dGlvbl9zdG9yZSBmYWlsLWNsb3NlZCBjb250cmFjdHMKICAgIGNlID0gX2ZuX2JvZHkoc3JjLCAiY21kX2V2b2x1dGlvbl9zdG9yZSIpCiAgICBhc3NlcnQgImlzX2V2X2tub3duX29wKGIpID09IDAgPyAocHV0X2UoYiwgMTcyMzc2LCA3NjEpICE9IDk5OTk5OTk5OSA/IDEgOiAxKSA6IiBpbiBjZSwgKAogICAgICAgICJGQUlMIGV2b19rbm93bl9vcF9ndWFyZDogdW5rbm93biBvcCBtdXN0IGV4aXQgMSIKICAgICkKICAgIGFzc2VydCAiaGFzX2RvdGRvdChiLCAxNTA1MjgpICE9IDAgPyAocHV0X2UoYiwgMjAzMjI0LCA0NykgIT0gOTk5OTk5OTk5ID8gMSA6IDEpIDoiIGluIGNlLCAoCiAgICAgICAgIkZBSUwgZXZvX2RvdGRvdF9ndWFyZDogZG90ZG90IHN0b3JlIHBhdGggbXVzdCBleGl0IDEiCiAgICApCiAgICBhc3NlcnQgImFyZ2MgPiA1ID8gKHB1dF9lKGIsIDE3MjM3NiwgNzYxKSAhPSA5OTk5OTk5OTkgPyAxIDogMSkgOiIgaW4gY2UsICgKICAgICAgICAiRkFJTCBldm9fcXVlcnlfYXJnY19jYXA6IHF1ZXJ5IG9wIG11c3QgY2FwIGFyZ2MgPD0gNSIKICAgICkKICAgIGFzc2VydCAiKGlzX2V2X3JlcTFfb3AoYikgPT0gMSAmJiBhcmdjIDwgNSkgPyAocHV0X2UoYiwgMTcyMzc2LCA3NjEpICE9IDk5OTk5OTk5OSA/IDEgOiAxKSA6IiBpbiBjZSwgKAogICAgICAgICJGQUlMIGV2b19yZXExX2d1YXJkOiByZXExIG9wIG11c3QgcmVxdWlyZSBhcmdjID49IDUiCiAgICApCiAgICBhc3NlcnQgIihzdF9lcShiLCAxNTE1NTIsIDIwMjE2MCkgPT0gMSAmJiBhcmdjICE9IDYpID8gKHB1dF9lKGIsIDE3MjM3NiwgNzYxKSAhPSA5OTk5OTk5OTkgPyAxIDogMSkgOiIgaW4gY2UsICgKICAgICAgICAiRkFJTCBldm9fcGFpcl9hcmdjX2d1YXJkOiBwYWlyIG9wIG11c3QgcmVxdWlyZSBhcmdjID09IDYiCiAgICApCgogICAgIyA4LiBjbWRfbWlncmF0aW9uX3BsYW4gJiBjbWRfbWlncmF0aW9uX3ZlcmlmeSBmYWlsLWNsb3NlZCBjb250cmFjdHMKICAgIGNtcF9ib2R5ID0gX2ZuX2JvZHkoc3JjLCAiY21kX21pZ3JhdGlvbl9wbGFuIikKICAgIGFzc2VydCAiKHZhbGlkYXRlX2pzb25fb2JqZWN0KGIsIDAsIHN6KSA9PSAwIHx8IGZpbmRfc3ViKGIsIDAsIHN6LCAyMDIyMzIsIDE4KSA9PSAwKSA/IiBpbiBjbXBfYm9keSwgKAogICAgICAgICJGQUlMIG1pZ19wbGFuX3ZhbGlkYXRlOiBtdXN0IHZhbGlkYXRlIEpTT04gb2JqZWN0IEFORCByZXF1aXJlZCBtYXJrZXIiCiAgICApCiAgICBjbXYgPSBfZm5fYm9keShzcmMsICJjbWRfbWlncmF0aW9uX3ZlcmlmeSIpCiAgICBhc3NlcnQgImlzX2pzb25fY29udGFpbmVyKGIsIDI2MjE0NCwgY3N6KSA9PSAwID8iIGluIGNtdiwgKAogICAgICAgICJGQUlMIG1pZ192ZXJpZnlfY29udGFpbmVyOiBtdXN0IHZhbGlkYXRlIEpTT04gY29udGFpbmVyIgogICAgKQogICAgYXNzZXJ0ICJwICE9IDk5OTk5OTk5OSA/IDMgOiAzIiBpbiBjbXYsICgKICAgICAgICAiRkFJTCBtaWdfdmVyaWZ5X2ZhaWxfcmM6IG11c3QgcmV0dXJuIGZhaWwtY2xvc2VkIHJjPTMiCiAgICApCgogICAgIyA5LiBPcHRpb25hbCBsaXZlIEVMRiBzYW5pdHkgKHVuZGVyIGNsZWFuIG1pbmltYWwgZW52KQogICAgaWYgRUxGLmlzX2ZpbGUoKSBhbmQgb3MuYWNjZXNzKEVMRiwgb3MuWF9PSyk6CiAgICAgICAgcCA9IHN1YnByb2Nlc3MucnVuKFtzdHIoRUxGKSwgIndvcmsiLCAiYm9ndXMiXSwgZW52PXsiUEFUSCI6ICIifSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgIGFzc2VydCBwLnJldHVybmNvZGUgPT0gMSwgZiJGQUlMIGxpdmUgd29yayBib2d1cyBleHBlY3RlZCByYz0xIGdvdCB7cC5yZXR1cm5jb2RlfSIKICAgICAgICBwMiA9IHN1YnByb2Nlc3MucnVuKFtzdHIoRUxGKSwgImV2b2x1dGlvbiIsICJ1bmtub3duLW9wIiwgIi90bXAiXSwgZW52PXsiUEFUSCI6ICIifSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgIGFzc2VydCBwMi5yZXR1cm5jb2RlID09IDEsIGYiRkFJTCBsaXZlIGV2b2x1dGlvbiB1bmtub3duLW9wIGV4cGVjdGVkIHJjPTEgZ290IHtwMi5yZXR1cm5jb2RlfSIKICAgICAgICBwMyA9IHN1YnByb2Nlc3MucnVuKFtzdHIoRUxGKSwgIm1pZ3JhdGlvbi12ZXJpZnkiXSwgZW52PXsiUEFUSCI6ICIifSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgIGFzc2VydCBwMy5yZXR1cm5jb2RlID09IDEsIGYiRkFJTCBsaXZlIG1pZ3JhdGlvbi12ZXJpZnkgbm8tYXJncyBleHBlY3RlZCByYz0xIGdvdCB7cDMucmV0dXJuY29kZX0iCgogICAgcHJpbnQoIlBLR19DTElfQ09OVFJBQ1RTX1BBU1MgY2hlY2tzPTkvOSIpCiAgICByZXR1cm4gMAoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICByYWlzZSBTeXN0ZW1FeGl0KG1haW4oKSkK\\\',\\n    }\\n    for _flg in list(_EMBS.keys()):\\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\\\'utf-8\\\')\\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\\n            _ns = {\\\'__name__\\\': \\\'__main__\\\', \\\'__file__\\\': __file__, \\\'__package__\\\': None}\\n            exec(compile(_code, _sys.argv[0] + \\\'::\\\' + _flg, \\\'exec\\\'), _ns)\\n            _sys.exit(0)\\n_gs_maybe_dispatch_embedded()\\n# --- End unified runner dispatch ---\\nimport json\\nimport struct\\nimport os\\nimport shutil\\nimport subprocess\\nimport sys\\nimport tempfile\\nimport time\\nfrom pathlib import Path\\n\\nREPO = Path(__file__).resolve().parents[1]\\nSTAGE = Path(os.environ.get("GS_CLI_STAGE", str(REPO)))\\n\\nPROBE_GS = "fn add2(a: int, b: int) -> int = a + b;\\\\n"\\nTASK_A_GS = """fn task_a_invoice(qty: int, unit_price: int, discount_bp: int, tax_bp: int, credit_limit: int, out_op: int) -> int =\\n  ((qty < 0) || (unit_price < 0) || (discount_bp < 0) || (discount_bp > 10000) || (tax_bp < 0) || (tax_bp > 5000) || (credit_limit < 0)) ?\\n    ((out_op == 0) ? 101 : 0) :\\n  let subtotal = qty * unit_price in\\n  let disc_amt = (subtotal * discount_bp) / 10000 in\\n  let net = subtotal - disc_amt in\\n  let tax = (net * tax_bp) / 10000 in\\n  let total = net + tax in\\n  (total > credit_limit) ?\\n    ((out_op == 0) ? 102 : ((out_op == 1) ? total : ((out_op == 2) ? credit_limit : ((out_op == 3) ? tax : disc_amt)))) :\\n  let rem = credit_limit - total in\\n  (out_op == 0) ? 0 :\\n  (out_op == 1) ? total :\\n  (out_op == 2) ? rem :\\n  (out_op == 3) ? tax :\\n  (out_op == 4) ? disc_amt : 101;\\n"""\\n\\n\\ndef run_cmd(args, env=None, stdin_bytes=None):\\n    t0 = time.perf_counter()\\n    p = subprocess.run(args, env=env, input=stdin_bytes, capture_output=True)\\n    return p.returncode, p.stdout, p.stderr, (time.perf_counter() - t0) * 1000.0\\n\\n\\ndef build_isolated_root(tmp: Path) -> Path:\\n    root = tmp / "repo"\\n    (root / "scripts").mkdir(parents=True)\\n    (root / "bootstrap" / "stages").mkdir(parents=True)\\n    (root / "apps" / "pure-gs").mkdir(parents=True)\\n    (root / ".gs-cache").mkdir(parents=True)\\n    for name in ("gs", "gs-run.sh"):\\n        shutil.copy2(STAGE / "scripts" / name, root / "scripts" / name)\\n        os.chmod(root / "scripts" / name, 0o755)\\n    seed_src = REPO / "bootstrap" / "gs-seed.x86_64.elf"\\n    if seed_src.is_file():\\n        shutil.copy2(seed_src, root / "bootstrap" / "gs-seed.x86_64.elf")\\n    real_stages = REPO / "bootstrap" / "stages"\\n    for f in real_stages.iterdir():\\n        if f.is_file():\\n            shutil.copy2(f, root / "bootstrap" / "stages" / f.name)\\n    pure_bin_src = REPO / "selfhost-pure-gs" / "bin"\\n    pure_bin_dst = root / "selfhost-pure-gs" / "bin"\\n    pure_bin_dst.mkdir(parents=True, exist_ok=True)\\n    for bname in ("gs_pack_le.elf", "gs_od_read.elf"):\\n        bsrc = pure_bin_src / bname\\n        if bsrc.is_file():\\n            shutil.copy2(bsrc, pure_bin_dst / bname)\\n            os.chmod(pure_bin_dst / bname, 0o755)\\n    return root\\n\\n\\ndef read_cache_fp(cache_file: Path) -> str:\\n    lines = cache_file.read_text(encoding="utf-8").splitlines()\\n    assert len(lines) >= 2 and lines[0].startswith("v1 "), f"bad cache: {lines}"\\n    return lines[0][3:].strip()\\n\\n\\ndef main() -> int:\\n    tmp = Path(tempfile.mkdtemp(prefix="gs_cli_batch_test_"))\\n    passed = 0\\n    try:\\n        root = build_isolated_root(tmp)\\n        gs_cli = str(root / "scripts" / "gs")\\n        cache_file = root / ".gs-cache" / "tc_fp.cache"\\n        probe = tmp / "probe.gs"\\n        probe.write_text(PROBE_GS, encoding="utf-8")\\n        task_a = tmp / "task_a.gs"\\n        task_a.write_text(TASK_A_GS, encoding="utf-8")\\n        atlas = root / "bootstrap" / "stages" / "native-record-instruction-atlas.s32"\\n        orig_atlas = atlas.read_bytes()\\n        orig_stat = atlas.stat()\\n\\n        # 1. ./scripts/gs help & run --help document all batch/cache flags\\n        rc, out, err, _ = run_cmd([gs_cli, "help"])\\n        assert rc == 0, (rc, out, err)\\n        txt = out.decode("utf-8")\\n        for flag in ("--json", "--fields", "--batch", "--verify-toolchain", "--no-sandbox"):\\n            assert flag in txt, f"missing {flag} in gs help"\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--help"])\\n        assert rc == 0, (rc, out, err)\\n        rtxt = out.decode("utf-8")\\n        for flag in ("--json", "--fields", "--batch", "--verify-toolchain", "--no-sandbox"):\\n            assert flag in rtxt, f"missing {flag} in gs run --help"\\n        passed += 1\\n\\n        # 2. Cold -> warm TC_FP cache hit via ./scripts/gs run\\n        rc, out, err, cold_ms = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "7", "5"])\\n        assert rc == 0 and out.decode().strip() == "12", (rc, out, err)\\n        assert cache_file.exists(), "tc_fp.cache missing after cold gs run"\\n        fp0 = read_cache_fp(cache_file)\\n        assert len(fp0) == 64, fp0\\n        rc, out, err, warm_ms = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "10", "20"])\\n        assert rc == 0 and out.decode().strip() == "30", (rc, out, err)\\n        assert read_cache_fp(cache_file) == fp0\\n        assert warm_ms < cold_ms, f"expected warm ({warm_ms:.1f}ms) < cold ({cold_ms:.1f}ms)"\\n        passed += 1\\n\\n        # 3. Single-call vs --batch parity (plain and --json)\\n        inputs = [("7", "3"), ("10", "20"), ("100", "23"), ("0", "42")]\\n        expected = [10, 30, 123, 42]\\n        for (a, b), exp in zip(inputs, expected):\\n            rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", str(probe), a, b])\\n            assert rc == 0, (rc, out, err)\\n            obj = json.loads(out.decode().strip())\\n            assert obj["result"] == exp and obj["rc"] == 0, obj\\n        batch_stdin = ("# comment line\\\\n\\\\n" + "\\\\n".join(f"{a} {b}" for a, b in inputs) + "\\\\n").encode()\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=batch_stdin)\\n        assert rc == 0 and [int(x) for x in out.decode().strip().splitlines()] == expected, (rc, out, err)\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--batch", str(probe)], stdin_bytes=batch_stdin)\\n        assert rc == 0, (rc, out, err)\\n        rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]\\n        assert [r["result"] for r in rows] == expected and all(r["rc"] == 0 for r in rows), rows\\n        passed += 1\\n\\n        # 4. Single-call vs --batch --fields parity (plain and --json) on multi-field task_a.gs\\n        fields = "status,total,remaining_credit,tax,discount_amt"\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--fields", fields, str(task_a), "2", "500", "1000", "1000", "2000"])\\n        assert rc == 0, (rc, out, err)\\n        single_a = json.loads(out.decode().strip())\\n        assert single_a["fields"] == {"status": 0, "total": 990, "remaining_credit": 1010, "tax": 90, "discount_amt": 100}, single_a\\n        batch_a_in = b"2 500 1000 1000 2000\\\\n1 1000 0 0 500\\\\n"\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--json", "--batch", "--fields", fields, str(task_a)], stdin_bytes=batch_a_in)\\n        assert rc == 0, (rc, out, err)\\n        b_rows = [json.loads(ln) for ln in out.decode().strip().splitlines()]\\n        assert len(b_rows) == 2, b_rows\\n        assert b_rows[0]["fields"] == single_a["fields"], (b_rows[0], single_a)\\n        assert b_rows[1]["fields"]["status"] == 102 and b_rows[1]["fields"]["total"] == 1000, b_rows[1]\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", "--fields", fields, str(task_a)], stdin_bytes=b"2 500 1000 1000 2000\\\\n")\\n        assert rc == 0 and out.decode().strip() == "status=0 total=990 remaining_credit=1010 tax=90 discount_amt=100", (rc, out, err)\\n        passed += 1\\n\\n        # 5. Direct cached .elf execution parity (single and --batch)\\n        elfs = sorted((root / ".gs-cache").glob("sh_app_*.elf"))\\n        assert elfs, "expected cached ELF in .gs-cache"\\n        # Find probe ELF by verifying add2(11, 31) == 42\\n        probe_elf = None\\n        for e in elfs:\\n            rc, out, _, _ = run_cmd([gs_cli, "run", "--no-sandbox", str(e), "11", "31"])\\n            if rc == 0 and out.decode().strip() == "42":\\n                probe_elf = str(e)\\n                break\\n        assert probe_elf is not None, "could not locate compiled probe ELF"\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", probe_elf], stdin_bytes=b"11 31\\\\n2 3\\\\n")\\n        assert rc == 0 and out.decode().strip().splitlines() == ["42", "5"], (rc, out, err)\\n        passed += 1\\n\\n        # 6. Fail-closed CLI argument errors through ./scripts/gs run\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"7 bad\\\\n")\\n        assert rc == 2 and b"invalid decimal i64" in err, (rc, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe), "1", "2"])\\n        assert rc == 2 and b"do not pass positional args" in err, (rc, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--fields", "a,,b", str(task_a), "1", "2", "3", "4", "5"])\\n        assert rc == 2 and b"empty field name" in err, (rc, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--fields"])\\n        assert rc == 2, (rc, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--bogus-flag", str(probe)])\\n        assert rc == 2 and b"unknown option" in err, (rc, err)\\n        passed += 1\\n\\n        # 7. Fail-closed corrupt tc_fp.cache and --verify-toolchain tamper detection\\n        cache_file.write_text("v2 deadbeef\\\\nfoo|1|2\\\\n", encoding="utf-8")\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", str(probe), "1", "2"])\\n        assert rc != 0 and b"corrupt TC_FP cache" in err, (rc, err)\\n        cache_file.unlink()\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--verify-toolchain", str(probe), "1", "2"])\\n        assert rc == 0, (rc, err)\\n        tampered = bytearray(orig_atlas)\\n        tampered[4] ^= 0x01\\n        atlas.write_bytes(bytes(tampered))\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--verify-toolchain", str(probe), "1", "2"])\\n        assert rc != 0 and b"mismatch" in err, (rc, err)\\n        atlas.write_bytes(orig_atlas)\\n        os.utime(atlas, ns=(orig_stat.st_atime_ns, orig_stat.st_mtime_ns))\\n        passed += 1\\n\\n        # 8. Fail-closed when scripts/gs-run.sh is non-executable\\n        os.chmod(root / "scripts" / "gs-run.sh", 0o644)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--help"])\\n        assert rc == 1 and b"GS_UNIFIED_CLI=FAIL" in err, (rc, err)\\n        os.chmod(root / "scripts" / "gs-run.sh", 0o755)\\n        passed += 1\\n\\n        # 9. Signed i64 + u64 compatibility + overflow/underflow/empty fail-closed (gs_pack_le.elf + --batch)\\n        pack_le = str(root / "selfhost-pure-gs" / "bin" / "gs_pack_le.elf")\\n        for s_in, exp_i in [\\n            ("0", 0), ("-0", 0), ("1", 1), ("-1", -1), ("-5", -5),\\n            ("9223372036854775807", (1 << 63) - 1),\\n            ("-9223372036854775808", -(1 << 63)),\\n        ]:\\n            rc, out, err, _ = run_cmd([pack_le, "i64", s_in])\\n            assert rc == 0 and out == struct.pack("<q", exp_i), (s_in, rc, out, err)\\n        for bad in ["", "-", "+1", "1a", "9223372036854775808", "-9223372036854775809", "18446744073709551616"]:\\n            rc, out, _, _ = run_cmd([pack_le, "i64", bad])\\n            assert rc == 1 and out == b"", ("i64 overflow/invalid should fail", bad, rc, out)\\n        # Preserve u64 mode including legacy negative two\\\'s complement (-1) and UINT64_MAX\\n        for s_in, exp_u in [("0", 0), ("-1", (1 << 64) - 1), ("-5", (1 << 64) - 5), ("18446744073709551615", (1 << 64) - 1)]:\\n            rc, out, err, _ = run_cmd([pack_le, "u64", s_in])\\n            assert rc == 0 and out == struct.pack("<Q", exp_u), (s_in, rc, out, err)\\n        for bad in ["", "-", "18446744073709551616", "-9223372036854775809"]:\\n            rc, out, _, _ = run_cmd([pack_le, "u64", bad])\\n            assert rc == 1 and out == b"", ("u64 overflow/invalid should fail", bad, rc, out)\\n        # Signed i64 through gs_pack_le.elf | gs_od_read.elf round-trip (proves zero-libc binary codec parity)\\n        od_read = str(root / "selfhost-pure-gs" / "bin" / "gs_od_read.elf")\\n        for s_in in ["0", "-1", "-5", "9223372036854775807", "-9223372036854775808"]:\\n            rc, packed, err, _ = run_cmd([pack_le, "i64", s_in])\\n            assert rc == 0, (s_in, rc, err)\\n            rc, decoded, err, _ = run_cmd([od_read, "i64"], stdin_bytes=packed)\\n            assert rc == 0 and decoded.decode().strip() == s_in, (s_in, rc, decoded, err)\\n        # Signed i64 boundary + overflow fail-closed through ./scripts/gs run --no-sandbox --batch\\n        rc, out, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"0 0\\\\n1000000 23\\\\n")\\n        assert rc == 0 and out.decode().strip().splitlines() == ["0", "1000023"], (rc, out, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"-5 0\\\\n")\\n        assert rc != 0 and b"unpack_i64 received empty/short output" in err and b"parameter not set" not in err, (rc, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"9223372036854775808 0\\\\n")\\n        assert rc != 0 and b"out-of-range signed i64" in err, (rc, err)\\n        rc, _, err, _ = run_cmd([gs_cli, "run", "--no-sandbox", "--batch", str(probe)], stdin_bytes=b"-9223372036854775809 0\\\\n")\\n        assert rc != 0 and b"out-of-range signed i64" in err, (rc, err)\\n        passed += 1\\n\\n        print(f"GS_CLI_BATCH_ADOPTION_TESTS=PASS checks={passed}/9 cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} speedup={cold_ms/max(warm_ms,0.01):.2f}x")\\n        return 0\\n    finally:\\n        shutil.rmtree(tmp, ignore_errors=True)\\n\\n\\nif __name__ == "__main__":\\n    sys.exit(main())\\n\', \'scripts/test-gs-cli-batch-adoption.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\n# --- merged scripts/test-phase1-ir-cli.py (--selftest-phase1-ir-cli) ---\nif \'--selftest-phase1-ir-cli\' in __import__(\'sys\').argv[1:]:\n    import sys as _sys\n    _old_argv = _sys.argv[:]\n    _sys.argv = [_old_argv[0]] + [a for a in _old_argv[1:] if a != \'--selftest-phase1-ir-cli\']\n    _ns = {\'__name__\': \'__main__\', \'__file__\': \'scripts/test-phase3-gs-cli-wiring.py\'}\n    try:\n        exec(compile(\'#!/usr/bin/env python3\\n"""Phase 1 verifier for std/ir_core.gs and std/gs_cli_router.gs.\\n\\nCompiles both modules into temporary /tmp/gs_p1_*.elf binaries (deleted in finally:),\\nchecks DET=true, INTERP=0, DYN_SEC=0, NEEDED=0, zero duplicate function names across\\nstd/*.gs, <=6 parameters per function, and positive + fail-closed negative tests\\nunder `env -i PATH=""` (empty environment).\\n"""\\n\\n# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---\\ndef _gs_maybe_dispatch_embedded() -> None:\\n    import base64 as _b64, sys as _sys\\n    _EMBS = {\\n        \\\'--control-plane-impact\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFbmQtdG8tZW5kIHNtb2tlLCBjYWNoZSBiZW5jaG1hcmssIGRldGVybWluaXNtICYgZmFpbC1jbG9zZWQgdGVzdCBmb3IgR1MgQ29udHJvbC1QbGFuZSBDTEkuCgpWZXJpZmllczoKICAxLiBDb250ZW50LWFkZHJlc3NlZCBncmFwaCBjYWNoZSBjb2xkIHZzIHdhcm0gbGF0ZW5jeSBiZW5jaG1hcmsgKGRldD0yLzIgZ3JhcGhfaGFzaCkuCiAgMi4gTmVnYXRpdmUgY2FjaGUgdGFtcGVyIHRlc3QgKDEtYnl0ZSBmbGlwIC0+IGZhaWwtY2xvc2VkIHJjPTQsIENBQ0hFX1RBTVBFUkVEKS4KICAzLiBSZWFsIHN5bWJvbCBsb29rdXAgJiB0cmFuc2l0aXZlIGJsYXN0IHJhZGl1cyB2aWEgYHNjcmlwdHMvZ3MgcXVlcnkvaW1wYWN0IC0tc2VtYW50aWNgLgogIDQuIFNtYXJ0IGBzY3JpcHRzL2dzIHZlcmlmeSAtLWNoYW5nZWQtZmlsZXMgLS1kcnktcnVuYCAoZG9tYWlucywgbWFuZGF0b3J5X2NoZWNrcywgaW52YXJpYW50cykuCiAgNS4gUHJlLWJ1aWxkIGNhcGFiaWxpdHkgY29udHJhY3QgY2hlY2tzIHZpYSBgc2NyaXB0cy9ncyBidWlsZCAtLXRhcmdldCA8dD4gLS1wcm9qZWN0IDxpZD4gLS1kcnktcnVuYAogICAgICh2YWxpZCB4ODZfNjQgUEFTUywgcGxhbm5lZCB0YXJnZXQgcmM9MywgdW5zdXBwb3J0ZWQgY2FwIG9uIHdhc20zMiByYz0zLCB1bmtub3duIHByb2plY3QgcmM9MikuCiAgNi4gYHNjcmlwdHMvZ3MgZXZvbHZlYCAmIGBzY3JpcHRzL2dzIGhhbmRvZmYgLS1qc29uYCAoZGV0PTIvMikuCiAgNy4gRmFpbC1jbG9zZWQgQ0xJIHZhbGlkYXRpb24gKHVua25vd24gc3ltYm9sLCBtaXNzaW5nIHN0b3JlLCBtaXNzaW5nIGNvcnB1cywgYmFkIHZlcmIsIGJhZCB0YXJnZXQpLgoiIiIKCmZyb20gX19mdXR1cmVfXyBpbXBvcnQgYW5ub3RhdGlvbnMKCmltcG9ydCBqc29uCmltcG9ydCBzdWJwcm9jZXNzCmltcG9ydCBzeXMKaW1wb3J0IHRlbXBmaWxlCmltcG9ydCB0aW1lCmZyb20gcGF0aGxpYiBpbXBvcnQgUGF0aAoKUkVQT19ST09UID0gUGF0aChfX2ZpbGVfXykucmVzb2x2ZSgpLnBhcmVudC5wYXJlbnQKR1NfQ0xJID0gUkVQT19ST09UIC8gInNjcmlwdHMiIC8gImdzIgpSRUFMX1NZTUJPTCA9ICJoYXNoX3N5bWJvbCIKCgpkZWYgcnVuX2dzKCphcmdzOiBzdHIpIC0+IHN1YnByb2Nlc3MuQ29tcGxldGVkUHJvY2Vzc1tzdHJdOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtzdHIoR1NfQ0xJKSwgKmFyZ3NdLAogICAgICAgIGN3ZD1zdHIoUkVQT19ST09UKSwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIHRleHQ9VHJ1ZSwKICAgICAgICBjaGVjaz1GYWxzZSwKICAgICAgICB0aW1lb3V0PTMwLAogICAgKQoKCmRlZiBhc3NlcnRfdHJ1ZShjb25kOiBib29sLCBtc2c6IHN0cikgLT4gTm9uZToKICAgIGlmIG5vdCBjb25kOgogICAgICAgIHJhaXNlIEFzc2VydGlvbkVycm9yKG1zZykKCgpkZWYgbWFpbigpIC0+IGludDoKICAgIHdpdGggdGVtcGZpbGUuVGVtcG9yYXJ5RGlyZWN0b3J5KHByZWZpeD0iZ3NfaW1wYWN0X2NhY2hlX3Rlc3RfIikgYXMgdG1wX2RpcjoKICAgICAgICBjYWNoZV9hcmcgPSBbIi0tY2FjaGUtZGlyIiwgdG1wX2Rpcl0KCiAgICAgICAgIyAwLiBIZWxwIGxpc3RzIGNvbnRyb2wtcGxhbmUgdmVyYnMuCiAgICAgICAgcl9oZWxwID0gcnVuX2dzKCJoZWxwIikKICAgICAgICBhc3NlcnRfdHJ1ZShyX2hlbHAucmV0dXJuY29kZSA9PSAwLCBmImhlbHAgZmFpbGVkOiB7cl9oZWxwLnN0ZGVycn0iKQogICAgICAgIGZvciB2ZXJiIGluICgiZ3JhcGgiLCAidmVyaWZ5IiwgImV2b2x2ZSIsICJoYW5kb2ZmIik6CiAgICAgICAgICAgIGFzc2VydF90cnVlKHZlcmIgaW4gcl9oZWxwLnN0ZG91dCwgZiJ2ZXJiICd7dmVyYn0nIG1pc3NpbmcgZnJvbSBoZWxwIikKCiAgICAgICAgIyAxLiBDb2xkIHZzIFdhcm0gY2FjaGUgYmVuY2htYXJrICsgZGV0PTIvMi4KICAgICAgICB0MCA9IHRpbWUucGVyZl9jb3VudGVyKCkKICAgICAgICByX2NvbGQgPSBydW5fZ3MoImdyYXBoIiwgIi0tanNvbiIsICpjYWNoZV9hcmcpCiAgICAgICAgY29sZF9tcyA9ICh0aW1lLnBlcmZfY291bnRlcigpIC0gdDApICogMTAwMC4wCiAgICAgICAgYXNzZXJ0X3RydWUocl9jb2xkLnJldHVybmNvZGUgPT0gMCwgZiJncmFwaCBjb2xkIGZhaWxlZDoge3JfY29sZC5zdGRlcnJ9IikKICAgICAgICBnX2NvbGQgPSBqc29uLmxvYWRzKHJfY29sZC5zdGRvdXQpCiAgICAgICAgYXNzZXJ0X3RydWUoZ19jb2xkWyJjYWNoZV9zdGF0dXMiXSA9PSAibWlzcyIsIGYiZXhwZWN0ZWQgY29sZCBjYWNoZSBtaXNzLCBnb3Qge2dfY29sZFsnY2FjaGVfc3RhdHVzJ119IikKCiAgICAgICAgdDEgPSB0aW1lLnBlcmZfY291bnRlcigpCiAgICAgICAgcl93YXJtMSA9IHJ1bl9ncygiZ3JhcGgiLCAiLS1qc29uIiwgKmNhY2hlX2FyZykKICAgICAgICB3YXJtMV9tcyA9ICh0aW1lLnBlcmZfY291bnRlcigpIC0gdDEpICogMTAwMC4wCiAgICAgICAgYXNzZXJ0X3RydWUocl93YXJtMS5yZXR1cm5jb2RlID09IDAsIGYiZ3JhcGggd2FybTEgZmFpbGVkOiB7cl93YXJtMS5zdGRlcnJ9IikKICAgICAgICBnX3dhcm0xID0ganNvbi5sb2FkcyhyX3dhcm0xLnN0ZG91dCkKICAgICAgICBhc3NlcnRfdHJ1ZShnX3dhcm0xWyJjYWNoZV9zdGF0dXMiXSA9PSAiaGl0IiwgZiJleHBlY3RlZCB3YXJtIGNhY2hlIGhpdCwgZ290IHtnX3dhcm0xWydjYWNoZV9zdGF0dXMnXX0iKQogICAgICAgIGFzc2VydF90cnVlKGdfd2FybTFbImdyYXBoX2hhc2giXSA9PSBnX2NvbGRbImdyYXBoX2hhc2giXSwgImNvbGQgdnMgd2FybSBncmFwaF9oYXNoIG1pc21hdGNoIikKCiAgICAgICAgcl93YXJtMiA9IHJ1bl9ncygiZ3JhcGgiLCAiLS1qc29uIiwgKmNhY2hlX2FyZykKICAgICAgICBhc3NlcnRfdHJ1ZShyX3dhcm0yLnJldHVybmNvZGUgPT0gMCwgZiJncmFwaCB3YXJtMiBmYWlsZWQ6IHtyX3dhcm0yLnN0ZGVycn0iKQogICAgICAgIGFzc2VydF90cnVlKHJfd2FybTEuc3Rkb3V0ID09IHJfd2FybTIuc3Rkb3V0LCAid2FybSBncmFwaCBvdXRwdXQgbm90IGRldD0yLzIgYnl0ZS1pZGVudGljYWwiKQogICAgICAgIHNwZWVkdXAgPSBjb2xkX21zIC8gbWF4KHdhcm0xX21zLCAwLjAxKQoKICAgICAgICAjIDIuIFF1ZXJ5ICYgSW1wYWN0ICh3YXJtIGNhY2hlKS4KICAgICAgICByX3EgPSBydW5fZ3MoInF1ZXJ5IiwgIi0tc2VtYW50aWMiLCAiLS1qc29uIiwgUkVBTF9TWU1CT0wsICpjYWNoZV9hcmcpCiAgICAgICAgYXNzZXJ0X3RydWUocl9xLnJldHVybmNvZGUgPT0gMCwgZiJxdWVyeSBmYWlsZWQ6IHtyX3Euc3RkZXJyfSIpCiAgICAgICAgcSA9IGpzb24ubG9hZHMocl9xLnN0ZG91dCkKICAgICAgICBhc3NlcnRfdHJ1ZShxWyJvayJdIGlzIFRydWUgYW5kIHFbImNhY2hlX3N0YXR1cyJdID09ICJoaXQiLCAicXVlcnkgZXhwZWN0ZWQgY2FjaGUgaGl0IikKICAgICAgICBhc3NlcnRfdHJ1ZShsZW4ocVsiZGVmaW5pdGlvbnMiXSkgPj0gMSwgImV4cGVjdGVkID49MSBkZWZpbml0aW9ucyBmb3IgaGFzaF9zeW1ib2wiKQoKICAgICAgICByX2kxID0gcnVuX2dzKCJpbXBhY3QiLCAiLS1zZW1hbnRpYyIsICItLWpzb24iLCBSRUFMX1NZTUJPTCwgKmNhY2hlX2FyZykKICAgICAgICByX2kyID0gcnVuX2dzKCJpbXBhY3QiLCAiLS1zZW1hbnRpYyIsICItLWpzb24iLCBSRUFMX1NZTUJPTCwgKmNhY2hlX2FyZykKICAgICAgICBhc3NlcnRfdHJ1ZShyX2kxLnJldHVybmNvZGUgPT0gMCBhbmQgcl9pMi5yZXR1cm5jb2RlID09IDAsIGYiaW1wYWN0IGZhaWxlZDoge3JfaTEuc3RkZXJyfSIpCiAgICAgICAgYXNzZXJ0X3RydWUocl9pMS5zdGRvdXQgPT0gcl9pMi5zdGRvdXQsICJpbXBhY3Qgb3V0cHV0IG5vdCBkZXQ9Mi8yIGJ5dGUtaWRlbnRpY2FsIikKICAgICAgICBpbXAgPSBqc29uLmxvYWRzKHJfaTEuc3Rkb3V0KQogICAgICAgIGFzc2VydF90cnVlKGltcFsiY2FjaGVfc3RhdHVzIl0gPT0gImhpdCIsICJpbXBhY3QgZXhwZWN0ZWQgY2FjaGUgaGl0IikKICAgICAgICBhc3NlcnRfdHJ1ZShpbXBbImdyYXBoX2hhc2giXSA9PSBnX2NvbGRbImdyYXBoX2hhc2giXSwgImltcGFjdCBncmFwaF9oYXNoIG1pc21hdGNoIikKICAgICAgICBhc3NlcnRfdHJ1ZSgic3ltc3RvcmVfaW5jciIgaW4gaW1wWyJtdXRhdGlvbl9kb21haW5zIl0sIGYibWlzc2luZyBzeW1zdG9yZV9pbmNyIGluIHtpbXBbJ211dGF0aW9uX2RvbWFpbnMnXX0iKQogICAgICAgIGFzc2VydF90cnVlKGxlbihpbXBbImludmFyaWFudHMiXSkgPj0gMiwgZiJleHBlY3RlZCA+PTIgaW52YXJpYW50cywgZ290IHtpbXBbJ2ludmFyaWFudHMnXX0iKQoKICAgICAgICAjIDMuIE5lZ2F0aXZlIGNhY2hlIHRhbXBlciB0ZXN0IC0+IGZhaWwtY2xvc2VkIHJjPTQgQ0FDSEVfVEFNUEVSRUQuCiAgICAgICAgY2FjaGVfZmlsZSA9IFBhdGgodG1wX2RpcikgLyAiZ3JhcGgtdjEuanNvbiIKICAgICAgICByYXcgPSBjYWNoZV9maWxlLnJlYWRfdGV4dChlbmNvZGluZz0idXRmLTgiKQogICAgICAgIHRhbXBlcmVkID0gcmF3LnJlcGxhY2UoJyJzeW1ib2xfY291bnQiOicsICcic3ltYm9sX2NvdW50IjogJywgMSkKICAgICAgICBpZiB0YW1wZXJlZCA9PSByYXc6CiAgICAgICAgICAgIHRhbXBlcmVkID0gcmF3WzotMl0gKyAiWH0iCiAgICAgICAgZWxzZToKICAgICAgICAgICAgIyBNdXRhdGUgYSByZWFsIGludGVnZXIgaW5zaWRlIHRoZSBjYWNoZWQgZ3JhcGggcGF5bG9hZCBzbyBzaGEyNTYgZmFpbHMuCiAgICAgICAgICAgIHRhbXBlcmVkID0gcmF3LnJlcGxhY2UoZiciZmlsZV9jb3VudCI6e2dfY29sZFsiZmlsZV9jb3VudCJdfScsIGYnImZpbGVfY291bnQiOntnX2NvbGRbImZpbGVfY291bnQiXSArIDF9JywgMSkKICAgICAgICBjYWNoZV9maWxlLndyaXRlX3RleHQodGFtcGVyZWQsIGVuY29kaW5nPSJ1dGYtOCIpCiAgICAgICAgcl90YW1wZXIgPSBydW5fZ3MoImdyYXBoIiwgIi0tanNvbiIsICpjYWNoZV9hcmcpCiAgICAgICAgYXNzZXJ0X3RydWUocl90YW1wZXIucmV0dXJuY29kZSA9PSA0LCBmInRhbXBlcmVkIGNhY2hlIGV4cGVjdGVkIHJjPTQsIGdvdCByYz17cl90YW1wZXIucmV0dXJuY29kZX0iKQogICAgICAgIGFzc2VydF90cnVlKCJDQUNIRV9UQU1QRVJFRCIgaW4gcl90YW1wZXIuc3RkZXJyLCBmImV4cGVjdGVkIENBQ0hFX1RBTVBFUkVEIGluIHN0ZGVycjoge3JfdGFtcGVyLnN0ZGVycn0iKQoKICAgICAgICAjIFJlYnVpbGQgY2xlYW4gY2FjaGUgZm9yIHJlbWFpbmluZyBjaGVja3MuCiAgICAgICAgY2FjaGVfZmlsZS51bmxpbmsoKQogICAgICAgIGFzc2VydF90cnVlKHJ1bl9ncygiZ3JhcGgiLCAiLS1qc29uIiwgKmNhY2hlX2FyZykucmV0dXJuY29kZSA9PSAwLCAiY2FjaGUgcmVidWlsZCBmYWlsZWQiKQoKICAgICAgICAjIDQuIFNtYXJ0IGBncyB2ZXJpZnkgLS1jaGFuZ2VkLWZpbGVzIC0tZHJ5LXJ1bmAuCiAgICAgICAgcl92YyA9IHJ1bl9ncygKICAgICAgICAgICAgInZlcmlmeSIsCiAgICAgICAgICAgICItLWRyeS1ydW4iLAogICAgICAgICAgICAiLS1jaGFuZ2VkLWZpbGVzIiwKICAgICAgICAgICAgInRvb2xzL2dzLXN5bWJvbC1zdG9yZS9nc19zeW1zdG9yZV9lbmdpbmUuZ3MiLAogICAgICAgICAgICAqY2FjaGVfYXJnLAogICAgICAgICkKICAgICAgICBhc3NlcnRfdHJ1ZShyX3ZjLnJldHVybmNvZGUgPT0gMCwgZiJ2ZXJpZnkgLS1jaGFuZ2VkLWZpbGVzIGZhaWxlZDoge3JfdmMuc3RkZXJyfSIpCiAgICAgICAgdmMgPSBqc29uLmxvYWRzKHJfdmMuc3Rkb3V0KQogICAgICAgIGFzc2VydF90cnVlKHZjWyJvayJdIGlzIFRydWUgYW5kIHZjWyJtb2RlIl0gPT0gImRyeS1ydW4iLCAidmVyaWZ5IGNoYW5nZWQtZmlsZXMgbWlzbWF0Y2giKQogICAgICAgIGFzc2VydF90cnVlKCJzeW1zdG9yZV9pbmNyIiBpbiB2Y1siZG9tYWlucyJdLCBmImV4cGVjdGVkIHN5bXN0b3JlX2luY3IgaW4ge3ZjWydkb21haW5zJ119IikKICAgICAgICBhc3NlcnRfdHJ1ZSgiemVyby1saWJjLXB1cml0eSIgaW4gdmNbImludmFyaWFudHMiXSwgZiJleHBlY3RlZCB6ZXJvLWxpYmMtcHVyaXR5IGluIHt2Y1snaW52YXJpYW50cyddfSIpCiAgICAgICAgYXNzZXJ0X3RydWUobGVuKHZjWyJjb21tYW5kcyJdKSA+PSAyLCAiZXhwZWN0ZWQgY2F0YWxvZyArIG11dGF0aW9uIGNvbW1hbmRzIikKCiAgICAgICAgIyA1LiBQcmUtYnVpbGQgY2FwYWJpbGl0eSBjb250cmFjdCBjaGVja3MuCiAgICAgICAgcl9iX29rID0gcnVuX2dzKCJidWlsZCIsICItLXRhcmdldCIsICJ4ODZfNjQtbGludXgtZWxmNjQiLCAiLS1wcm9qZWN0IiwgImdyZWVuY2hhdCIsICItLWRyeS1ydW4iKQogICAgICAgIGFzc2VydF90cnVlKHJfYl9vay5yZXR1cm5jb2RlID09IDAsIGYidmFsaWQgYnVpbGQgY29udHJhY3QgZmFpbGVkOiB7cl9iX29rLnN0ZGVycn0iKQogICAgICAgIGJfb2sgPSBqc29uLmxvYWRzKHJfYl9vay5zdGRvdXQpCiAgICAgICAgYXNzZXJ0X3RydWUoYl9va1sib2siXSBpcyBUcnVlIGFuZCBiX29rWyJjb250cmFjdCJdWyJwcm9qZWN0Il0gPT0gImdyZWVuY2hhdCIsICJidWlsZCBjb250cmFjdCBtaXNtYXRjaCIpCgogICAgICAgIGNhcF9mY19jYXNlcyA9IFsKICAgICAgICAgICAgKCJidWlsZF9wbGFubmVkX3RhcmdldCIsICgiYnVpbGQiLCAiLS10YXJnZXQiLCAid2luZG93cy14ODZfNjQiLCAiLS1wcm9qZWN0IiwgImdyZWVuY2hhdCIsICItLWRyeS1ydW4iKSwgMyksCiAgICAgICAgICAgICgiYnVpbGRfdW5zdXBwb3J0ZWRfY2FwX3dhc20iLCAoImJ1aWxkIiwgIi0tdGFyZ2V0IiwgIndhc20zMi1tdnAiLCAiLS1wcm9qZWN0IiwgIm15dnBuIiwgIi0tZHJ5LXJ1biIpLCAzKSwKICAgICAgICAgICAgKCJidWlsZF91bmtub3duX3Byb2plY3QiLCAoImJ1aWxkIiwgIi0tdGFyZ2V0IiwgIng4Nl82NC1saW51eC1lbGY2NCIsICItLXByb2plY3QiLCAiX19ub19zdWNoX3Byb2pfOTk5X18iLCAiLS1kcnktcnVuIiksIDIpLAogICAgICAgIF0KICAgICAgICBmb3IgbGFiZWwsIGNtZCwgd2FudF9yYyBpbiBjYXBfZmNfY2FzZXM6CiAgICAgICAgICAgIHJlcyA9IHJ1bl9ncygqY21kKQogICAgICAgICAgICBhc3NlcnRfdHJ1ZShyZXMucmV0dXJuY29kZSA9PSB3YW50X3JjLCBmIntsYWJlbH06IGV4cGVjdGVkIHJjPXt3YW50X3JjfSwgZ290IHtyZXMucmV0dXJuY29kZX0gc3RkZXJyPXtyZXMuc3RkZXJyfSIpCgogICAgICAgICMgNi4gRXZvbHZlICYgSGFuZG9mZiBkZXQ9Mi8yLgogICAgICAgIHJfZSA9IHJ1bl9ncygiZXZvbHZlIiwgIi0tc3ltYm9sIiwgUkVBTF9TWU1CT0wsICpjYWNoZV9hcmcpCiAgICAgICAgYXNzZXJ0X3RydWUocl9lLnJldHVybmNvZGUgPT0gMCwgZiJldm9sdmUgZmFpbGVkOiB7cl9lLnN0ZGVycn0iKQogICAgICAgIGV2ID0ganNvbi5sb2FkcyhyX2Uuc3Rkb3V0KQogICAgICAgIGFzc2VydF90cnVlKGV2WyJyZWFkX29ubHkiXSBpcyBUcnVlIGFuZCAic2NyaXB0cy9ncy1sYW5kLWNhdGFsb2cuc2giIGluIGV2WyJsYW5kX2NvbW1hbmQiXSwgImV2b2x2ZSBtaXNtYXRjaCIpCgogICAgICAgIHJfaDEgPSBydW5fZ3MoImhhbmRvZmYiLCAiLS1qc29uIiwgKmNhY2hlX2FyZykKICAgICAgICByX2gyID0gcnVuX2dzKCJoYW5kb2ZmIiwgIi0tanNvbiIsICpjYWNoZV9hcmcpCiAgICAgICAgYXNzZXJ0X3RydWUocl9oMS5yZXR1cm5jb2RlID09IDAgYW5kIHJfaDEuc3Rkb3V0ID09IHJfaDIuc3Rkb3V0LCAiaGFuZG9mZiBub3QgZGV0PTIvMiIpCiAgICAgICAgaG8gPSBqc29uLmxvYWRzKHJfaDEuc3Rkb3V0KQogICAgICAgIGFzc2VydF90cnVlKGhvWyJzY2hlbWEiXSA9PSAiZ3MtaGFuZG9mZi92MSIsICJoYW5kb2ZmIHNjaGVtYSBtaXNtYXRjaCIpCgogICAgICAgICMgNy4gR2VuZXJhbCBmYWlsLWNsb3NlZCBjaGVja3MuCiAgICAgICAgZmNfY2FzZXMgPSBbCiAgICAgICAgICAgICgidW5rbm93bl9zeW1ib2xfaW1wYWN0IiwgKCJpbXBhY3QiLCAiLS1zZW1hbnRpYyIsICItLWpzb24iLCAiX19OT19TVUNIX0dTX1NZTUJPTF85OTlfXyIsICpjYWNoZV9hcmcpKSwKICAgICAgICAgICAgKCJ1bmtub3duX3N5bWJvbF9xdWVyeSIsICgicXVlcnkiLCAiLS1zZW1hbnRpYyIsICItLWpzb24iLCAiX19OT19TVUNIX0dTX1NZTUJPTF85OTlfXyIsICpjYWNoZV9hcmcpKSwKICAgICAgICAgICAgKCJtaXNzaW5nX3N0b3JlIiwgKCJncmFwaCIsICItLWpzb24iLCAiLS1zdG9yZSIsICIvdG1wL19fbWlzc2luZ19nc19zdG9yZV85OTlfXyIsICpjYWNoZV9hcmcpKSwKICAgICAgICAgICAgKCJtaXNzaW5nX2NvcnB1cyIsICgiZ3JhcGgiLCAiLS1qc29uIiwgIi0tY29ycHVzIiwgIi90bXAvX19taXNzaW5nX2dzX2NvcnB1c185OTlfXyIsICpjYWNoZV9hcmcpKSwKICAgICAgICAgICAgKCJiYWRfdmVyYiIsICgiX19ub19zdWNoX3ZlcmJfOTk5X18iLCkpLAogICAgICAgICAgICAoImJhZF9idWlsZF90YXJnZXQiLCAoImJ1aWxkIiwgIi0tdGFyZ2V0IiwgIm1pcHM2NC1pbnZhbGlkLXRhcmdldCIpKSwKICAgICAgICBdCiAgICAgICAgZm9yIGxhYmVsLCBjbWQgaW4gZmNfY2FzZXM6CiAgICAgICAgICAgIHJlcyA9IHJ1bl9ncygqY21kKQogICAgICAgICAgICBhc3NlcnRfdHJ1ZShyZXMucmV0dXJuY29kZSAhPSAwLCBmImZhaWwtY2xvc2VkICd7bGFiZWx9JyB1bmV4cGVjdGVkbHkgZXhpdGVkIDAiKQoKICAgICAgICB0b3RhbF9mYyA9IGxlbihmY19jYXNlcykgKyBsZW4oY2FwX2ZjX2Nhc2VzKSArIDEgICMgKzEgdGFtcGVyIHRlc3QKICAgICAgICBwcmludCgKICAgICAgICAgICAgIlBBU1M6IEdTLUNPTlRST0wtUExBTkUtSU1QQUNULUNBQ0hFLUFORC1TTUFSVC1WRVJJRlkgIgogICAgICAgICAgICBmImZpbGVzPXtnX2NvbGRbJ2ZpbGVfY291bnQnXX0gc3ltYm9scz17Z19jb2xkWydzeW1ib2xfY291bnQnXX0gIgogICAgICAgICAgICBmImNvbGRfbXM9e2NvbGRfbXM6LjFmfSB3YXJtX21zPXt3YXJtMV9tczouMWZ9IHNwZWVkdXA9e3NwZWVkdXA6LjJmfXggIgogICAgICAgICAgICBmImRldD0yLzIgY2FjaGVfdGFtcGVyPXJjNCBmYWlsX2Nsb3NlZD17dG90YWxfZmN9L3t0b3RhbF9mY30iCiAgICAgICAgKQogICAgcmV0dXJuIDAKCgppZiBfX25hbWVfXyA9PSAiX19tYWluX18iOgogICAgc3lzLmV4aXQobWFpbigpKQo=\\\',\\n        \\\'--evolve-e2e\\\': \\\'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFMkUgY29udHJhY3QgdGVzdCBmb3IgdW5pZmllZCBHUyBjb250aW51b3VzIGV2b2x1dGlvbiBlbmdpbmUgKHNjcmlwdHMvZ3MtZXZvbHZlLnB5KS4KClByb3ZlcyBPTkUgdW5pZmllZCBlbmdpbmUgYWNyb3NzIHR3byBkaXN0aW5jdCBhcHBsaWNhdGlvbiBjbGFzc2VzIGluIGlzb2xhdGVkIC90bXAgZGlyczoKICAxLiBHYW1lIHNlc3Npb24gKGV4YW1wbGVzL3VuaXZlcnNhbC1nYW1lLWV4YW0vZ2FtZV9zZXNzaW9uLmVsZikgdmlhIHBlcnNpc3RlbnQgRnJhbWUgQUJJIHYxCiAgICAgKDEsMjAwLXRpY2sgcmVwbGF5IHZlcmlmeWluZyBmaW5hbF9oYXNoPTk5MDI0NzMwNSwgc2NvcmU9MTIsIGNvbGxpc2lvbnM9MSwgcDk1X21zIDwgMTYuNywKICAgICB6ZXJvIGV4YW0gb3ZlcmhlYWQgaW5zaWRlIGZyYW1lIGxvb3AsIGlkZW1wb3RlbnQgcmVwbGF5KS4KICAyLiBPZmZpY2Uvc2VydmVyIGFwcCAoYXBwcy9wdXJlLWdzL29mZmljZS1tYW5hZ2Vycy1vcy9tYWluLmdzKSB3aXRoIG1hbmlmZXN0IFNIQS0yNTYgY2hlY2ssCiAgICAgdHJhbnNhY3Rpb25hbCBjb3B5LW9uLXdyaXRlIHN0YXRlIG1pZ3JhdGlvbiAoc2NoZW1hIDEtPjIsIGxlZGdlciBzdW0gaW52YXJpYW50KSwKICAgICBmYXVsdC1pbmplY3Rpb24gYXV0by1yb2xsYmFjayAodjIgLT4gdjMtYmFkIC0+IHYyKSwgYW5kIGV4cGxpY2l0IHJvbGxiYWNrICh2MiAtPiB2MSkuCiAgMy4gU0hBLTI1NiBoYXNoLWNoYWluZWQgcmVjZWlwdHMuanNvbmwgdGFtcGVyIGNoZWNrIChjbGVhbiByYz0wLCB0YW1wZXJlZCByYz0yKS4KIiIiCmltcG9ydCBoYXNobGliCmltcG9ydCBpbXBvcnRsaWIudXRpbAppbXBvcnQganNvbgppbXBvcnQgb3MKaW1wb3J0IHBhdGhsaWIKaW1wb3J0IHNodXRpbAppbXBvcnQgc3VicHJvY2VzcwppbXBvcnQgc3lzCmltcG9ydCB0ZW1wZmlsZQoKUkVQTyA9IHBhdGhsaWIuUGF0aChfX2ZpbGVfXykucmVzb2x2ZSgpLnBhcmVudC5wYXJlbnQKRVZPTFZFID0gUkVQTyAvICJzY3JpcHRzIiAvICJncy1ldm9sdmUucHkiCkdBTUVfVkVSSUZZID0gUkVQTyAvICJzY3JpcHRzIiAvICJ2ZXJpZnktdW5pdmVyc2FsLWdhbWUtc2Vzc2lvbi5weSIKR0FNRV9FTEYgPSBSRVBPIC8gImV4YW1wbGVzIiAvICJ1bml2ZXJzYWwtZ2FtZS1leGFtIiAvICJnYW1lX3Nlc3Npb24uZWxmIgpHQU1FX1NIQV9FWFBFQ1RFRCA9ICI1MDg3MjkyNTg1MmYyMjczNDgwOTZjMjIwM2MwMGExYmE0Njc3N2E5YzBjMWMzMGM4MTU4OGRiZmE5OTgwM2E4IgpPRkZJQ0VfTUFJTiA9IFJFUE8gLyAiYXBwcyIgLyAicHVyZS1ncyIgLyAib2ZmaWNlLW1hbmFnZXJzLW9zIiAvICJtYWluLmdzIgpQVVJFX0dTX01BTklGRVNUID0gUkVQTyAvICJhcHBzIiAvICJwdXJlLWdzIiAvICJtYW5pZmVzdC5qc29uIgpFWFBFQ1RFRF9HQU1FX0ZJTkFMX0hBU0ggPSA5OTAyNDczMDUKRVhQRUNURURfR0FNRV9TQ09SRSA9IDEyCkVYUEVDVEVEX0dBTUVfQ09MTElTSU9OUyA9IDEKRVhQRUNURURfVElDS1MgPSAxMjAwCgoKZGVmIHNoYTI1Nl9maWxlKHBhdGg6IHBhdGhsaWIuUGF0aCkgLT4gc3RyOgogICAgaCA9IGhhc2hsaWIuc2hhMjU2KCkKICAgIHdpdGggcGF0aC5vcGVuKCJyYiIpIGFzIGY6CiAgICAgICAgZm9yIGNodW5rIGluIGl0ZXIobGFtYmRhOiBmLnJlYWQoNjU1MzYpLCBiIiIpOgogICAgICAgICAgICBoLnVwZGF0ZShjaHVuaykKICAgIHJldHVybiBoLmhleGRpZ2VzdCgpCgoKZGVmIHJ1bl9ldm9sdmUoYXJncywgZXhwZWN0X3JjPTApOgogICAgcHJvYyA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFtzeXMuZXhlY3V0YWJsZSwgc3RyKEVWT0xWRSldICsgYXJncywKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIHRleHQ9VHJ1ZSwKICAgICAgICBjd2Q9c3RyKFJFUE8pLAogICAgKQogICAgaWYgcHJvYy5yZXR1cm5jb2RlICE9IGV4cGVjdF9yYzoKICAgICAgICByYWlzZSBBc3NlcnRpb25FcnJvcigKICAgICAgICAgICAgZiJncy1ldm9sdmUucHkge2FyZ3NbOjJdfSByZXR1cm5lZCB7cHJvYy5yZXR1cm5jb2RlfSwgZXhwZWN0ZWQge2V4cGVjdF9yY31cbiIKICAgICAgICAgICAgZiJTVERPVVQ6XG57cHJvYy5zdGRvdXR9XG5TVERFUlI6XG57cHJvYy5zdGRlcnJ9IgogICAgICAgICkKICAgIHJldHVybiBwcm9jCgoKZGVmIGxvYWRfZ2FtZV9oZWxwZXJzKCk6CiAgICBzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oInZlcmlmeV91bml2ZXJzYWxfZ2FtZV9zZXNzaW9uIiwgc3RyKEdBTUVfVkVSSUZZKSkKICAgIG1vZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKICAgIGFzc2VydCBzcGVjLmxvYWRlciBpcyBub3QgTm9uZQogICAgc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobW9kKQogICAgcmV0dXJuIG1vZAoKCmRlZiByZWFkX3JlY2VpcHRzKHN0YXRlX2RpcjogcGF0aGxpYi5QYXRoKToKICAgIHBhdGggPSBzdGF0ZV9kaXIgLyAicmVjZWlwdHMuanNvbmwiCiAgICBpZiBub3QgcGF0aC5leGlzdHMoKToKICAgICAgICByZXR1cm4gW10KICAgIHJldHVybiBbanNvbi5sb2FkcyhsaW5lKSBmb3IgbGluZSBpbiBwYXRoLnJlYWRfdGV4dChlbmNvZGluZz0idXRmLTgiKS5zcGxpdGxpbmVzKCkgaWYgbGluZS5zdHJpcCgpXQoKCmRlZiBnYW1lX2V4YW1faW5saW5lX2NvZGUoKSAtPiBzdHI6CiAgICByZXR1cm4gKAogICAgICAgICJpbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIHBhdGhsaWIsIHN5cywgdGltZVxuIgogICAgICAgIGYiZ3YgPSBwYXRobGliLlBhdGgoe3N0cihHQU1FX1ZFUklGWSkhcn0pXG4iCiAgICAgICAgImVsZiA9IHBhdGhsaWIuUGF0aChzeXMuYXJndlsxXSlcbiIKICAgICAgICAic3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCdndicsIHN0cihndikpXG4iCiAgICAgICAgIm1vZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYylcbiIKICAgICAgICAic3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobW9kKVxuIgogICAgICAgICJzdCA9IGxpc3QobW9kLmluaXRpYWxfc3RhdGUoKSlcbiIKICAgICAgICAiaW5wdXRzID0gbW9kLmJ1aWxkX2lucHV0X2xvZygxMjAwKVxuIgogICAgICAgICJhc3NlcnQgbGVuKGlucHV0cykgPT0gMTIwMCwgbGVuKGlucHV0cylcbiIKICAgICAgICAibGF0X21zID0gW11cbiIKICAgICAgICAid2l0aCBtb2QuUGVyc2lzdGVudFNlc3Npb24oZWxmKSBhcyBzZXNzOlxuIgogICAgICAgICIgICAgZm9yIGR0LCBteCwgbXksIGFjdCBpbiBpbnB1dHM6XG4iCiAgICAgICAgIiAgICAgICAgc3RbMF0gPSAwOyBzdFsxNl0gPSBkdDsgc3RbMTddID0gbXg7IHN0WzE4XSA9IG15OyBzdFsxOV0gPSBhY3RcbiIKICAgICAgICAiICAgICAgICByZXNwX2IsIGR0X21zID0gc2Vzcy5jYWxsKHN0KVxuIgogICAgICAgICIgICAgICAgIGxhdF9tcy5hcHBlbmQoZHRfbXMpXG4iCiAgICAgICAgIiAgICAgICAgc3QgPSBsaXN0KG1vZC51bnBhY2tfcmVzcChyZXNwX2IpKVxuIgogICAgICAgICJyYyA9IHNlc3MucHJvYy5yZXR1cm5jb2RlXG4iCiAgICAgICAgInN1bW1hcnkgPSBtb2Quc3VtbWFyaXplX21zKGxhdF9tcylcbiIKICAgICAgICAiYXNzZXJ0IHJjID09IDAsIGYnZW9mIHJjPXtyY30nXG4iCiAgICAgICAgImFzc2VydCBzdFsxNV0gPT0gOTkwMjQ3MzA1LCBmJ2ZpbmFsX2hhc2g9e3N0WzE1XX0nXG4iCiAgICAgICAgImFzc2VydCBzdW1tYXJ5WydwOTVfbXMnXSA8IDE2LjcsIGYncDk1X21zPXtzdW1tYXJ5fSdcbiIKICAgICAgICAicHJpbnQoanNvbi5kdW1wcyh7J3RpY2tzJzogbGVuKGlucHV0cyksICdmaW5hbF9oYXNoJzogc3RbMTVdLCAncmMnOiByYywgJ2xhdGVuY3knOiBzdW1tYXJ5fSkpXG4iCiAgICApCgoKZGVmIHRlc3RfZ2FtZV9zZXNzaW9uKHRtcDogcGF0aGxpYi5QYXRoKToKICAgIGFzc2VydCBHQU1FX0VMRi5leGlzdHMoKSwgZiJtaXNzaW5nIHtHQU1FX0VMRn0iCiAgICBhY3R1YWxfc2hhID0gc2hhMjU2X2ZpbGUoR0FNRV9FTEYpCiAgICBhc3NlcnQgYWN0dWFsX3NoYSA9PSBHQU1FX1NIQV9FWFBFQ1RFRCwgZiJnYW1lX3Nlc3Npb24uZWxmIHNoYSBtaXNtYXRjaDoge2FjdHVhbF9zaGF9IgoKICAgIHN0YXRlX2RpciA9IHRtcCAvICJnYW1lX3N0YXRlIgogICAgbGlua19wYXRoID0gdG1wIC8gImdhbWVfY3VycmVudC5lbGYiCiAgICB2MV9hcnQgPSB0bXAgLyAiZ2FtZV92MS5lbGYiCiAgICB2Ml9hcnQgPSB0bXAgLyAiZ2FtZV92Mi5lbGYiCiAgICBzaHV0aWwuY29weTIoR0FNRV9FTEYsIHYxX2FydCkKICAgIHNodXRpbC5jb3B5MihHQU1FX0VMRiwgdjJfYXJ0KQoKICAgIGV4YW1fc2NyaXB0ID0gdG1wIC8gImdhbWVfZXhhbS5weSIKICAgIGV4YW1fc2NyaXB0LndyaXRlX3RleHQoZ2FtZV9leGFtX2lubGluZV9jb2RlKCksIGVuY29kaW5nPSJ1dGYtOCIpCgogICAgIyBFdm9sdmUgdjEKICAgIHAxID0gcnVuX2V2b2x2ZShbCiAgICAgICAgImV2b2x2ZSIsCiAgICAgICAgIi0tYXBwIiwgInVuaXZlcnNhbC1nYW1lLXNlc3Npb24iLAogICAgICAgICItLXN0YXRlLWRpciIsIHN0cihzdGF0ZV9kaXIpLAogICAgICAgICItLWxpbmstcGF0aCIsIHN0cihsaW5rX3BhdGgpLAogICAgICAgICItLWFydGlmYWN0Iiwgc3RyKHYxX2FydCksCiAgICAgICAgIi0tdmVyc2lvbiIsICJ2MSIsCiAgICAgICAgIi0taWRlbXBvdGVuY3kta2V5IiwgImdhbWUtZXZvbHZlLXYxIiwKICAgICAgICAiLS1zb3VyY2UiLCAiZXhhbXBsZXMvdW5pdmVyc2FsLWdhbWUtZXhhbS9nYW1lX3Nlc3Npb24uZ3MiLAogICAgICAgICItLXByb29mIiwgYWN0dWFsX3NoYSwKICAgICAgICAiLS1leGFtLWNtZCIsIHN5cy5leGVjdXRhYmxlLCAiLS1leGFtLWNtZCIsIHN0cihleGFtX3NjcmlwdCksICItLWV4YW0tY21kIiwgc3RyKHYxX2FydCksCiAgICAgICAgIi0tY29uZmlybS1jbWQiLCBzeXMuZXhlY3V0YWJsZSwgIi0tY29uZmlybS1jbWQiLCBzdHIoZXhhbV9zY3JpcHQpLCAiLS1jb25maXJtLWNtZCIsIHN0cihsaW5rX3BhdGgpLAogICAgXSkKICAgIGFzc2VydCBsaW5rX3BhdGguaXNfc3ltbGluaygpLCAiZ2FtZSBsaW5rIG5vdCBjcmVhdGVkIgogICAgYXNzZXJ0ICcvdjEnIGluIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCkgb3Igb3MucmVhZGxpbmsobGlua19wYXRoKS5lbmRzd2l0aCgndjEnKSBvciAndjEnIGluIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCksIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCkKCiAgICAjIEV2b2x2ZSB2MSAtPiB2MgogICAgcDIgPSBydW5fZXZvbHZlKFsKICAgICAgICAiZXZvbHZlIiwKICAgICAgICAiLS1hcHAiLCAidW5pdmVyc2FsLWdhbWUtc2Vzc2lvbiIsCiAgICAgICAgIi0tc3RhdGUtZGlyIiwgc3RyKHN0YXRlX2RpciksCiAgICAgICAgIi0tbGluay1wYXRoIiwgc3RyKGxpbmtfcGF0aCksCiAgICAgICAgIi0tYXJ0aWZhY3QiLCBzdHIodjJfYXJ0KSwKICAgICAgICAiLS12ZXJzaW9uIiwgInYyIiwKICAgICAgICAiLS1pZGVtcG90ZW5jeS1rZXkiLCAiZ2FtZS1ldm9sdmUtdjIiLAogICAgICAgICItLXNvdXJjZSIsICJleGFtcGxlcy91bml2ZXJzYWwtZ2FtZS1leGFtL2dhbWVfc2Vzc2lvbi5ncyIsCiAgICAgICAgIi0tcHJvb2YiLCBhY3R1YWxfc2hhLAogICAgICAgICItLWV4YW0tY21kIiwgc3lzLmV4ZWN1dGFibGUsICItLWV4YW0tY21kIiwgc3RyKGV4YW1fc2NyaXB0KSwgIi0tZXhhbS1jbWQiLCBzdHIodjJfYXJ0KSwKICAgICAgICAiLS1jb25maXJtLWNtZCIsIHN5cy5leGVjdXRhYmxlLCAiLS1jb25maXJtLWNtZCIsIHN0cihleGFtX3NjcmlwdCksICItLWNvbmZpcm0tY21kIiwgc3RyKGxpbmtfcGF0aCksCiAgICBdKQogICAgYXNzZXJ0ICd2MicgaW4gb3MucmVhZGxpbmsobGlua19wYXRoKSwgb3MucmVhZGxpbmsobGlua19wYXRoKQoKICAgICMgSWRlbXBvdGVudCByZXBsYXkgb2YgdjI6IG11c3QgTk9UIGFwcGVuZCBkdXBsaWNhdGUgY2hhaW4gbGluZQogICAgYmVmb3JlX2xpbmVzID0gcmVhZF9yZWNlaXB0cyhzdGF0ZV9kaXIpCiAgICBwMl9yZXBsYXkgPSBydW5fZXZvbHZlKFsKICAgICAgICAiZXZvbHZlIiwKICAgICAgICAiLS1hcHAiLCAidW5pdmVyc2FsLWdhbWUtc2Vzc2lvbiIsCiAgICAgICAgIi0tc3RhdGUtZGlyIiwgc3RyKHN0YXRlX2RpciksCiAgICAgICAgIi0tbGluay1wYXRoIiwgc3RyKGxpbmtfcGF0aCksCiAgICAgICAgIi0tYXJ0aWZhY3QiLCBzdHIodjJfYXJ0KSwKICAgICAgICAiLS12ZXJzaW9uIiwgInYyIiwKICAgICAgICAiLS1pZGVtcG90ZW5jeS1rZXkiLCAiZ2FtZS1ldm9sdmUtdjIiLAogICAgICAgICItLXNvdXJjZSIsICJleGFtcGxlcy91bml2ZXJzYWwtZ2FtZS1leGFtL2dhbWVfc2Vzc2lvbi5ncyIsCiAgICAgICAgIi0tcHJvb2YiLCBhY3R1YWxfc2hhLAogICAgXSkKICAgIGFmdGVyX2xpbmVzID0gcmVhZF9yZWNlaXB0cyhzdGF0ZV9kaXIpCiAgICBhc3NlcnQgbGVuKGJlZm9yZV9saW5lcykgPT0gbGVuKGFmdGVyX2xpbmVzKSwgKAogICAgICAgIGYiaWRlbXBvdGVuY3kgcmVwbGF5IGFwcGVuZGVkIGR1cGxpY2F0ZSByZWNlaXB0OiB7bGVuKGJlZm9yZV9saW5lcyl9IC0+IHtsZW4oYWZ0ZXJfbGluZXMpfSIKICAgICkKCiAgICAjIFZlcmlmeSBjaGFpbiBjbGVhbgogICAgcnVuX2V2b2x2ZShbInZlcmlmeS1jaGFpbiIsICItLXN0YXRlLWRpciIsIHN0cihzdGF0ZV9kaXIpXSwgZXhwZWN0X3JjPTApCgogICAgIyBNZWFzdXJlIGRpcmVjdCByZXBsYXkgbWV0cmljcyBvbiBhY3RpdmUgbGluayBmb3IgcmVwb3J0aW5nCiAgICBtb2QgPSBsb2FkX2dhbWVfaGVscGVycygpCiAgICBpbXBvcnQgdGltZQogICAgc3QgPSBsaXN0KG1vZC5pbml0aWFsX3N0YXRlKCkpCiAgICBpbnB1dHMgPSBtb2QuYnVpbGRfaW5wdXRfbG9nKDEyMDApCiAgICBsYXRfbXMgPSBbXQogICAgd2l0aCBtb2QuUGVyc2lzdGVudFNlc3Npb24obGlua19wYXRoKSBhcyBzZXNzOgogICAgICAgIGZvciBkdCwgbXgsIG15LCBhY3QgaW4gaW5wdXRzOgogICAgICAgICAgICBzdFswXSA9IDA7IHN0WzE2XSA9IGR0OyBzdFsxN10gPSBteDsgc3RbMThdID0gbXk7IHN0WzE5XSA9IGFjdAogICAgICAgICAgICByZXNwX2IsIGR0X21zID0gc2Vzcy5jYWxsKHN0KQogICAgICAgICAgICBsYXRfbXMuYXBwZW5kKGR0X21zKQogICAgICAgICAgICBzdCA9IGxpc3QobW9kLnVucGFja19yZXNwKHJlc3BfYikpCiAgICByYyA9IHNlc3MucHJvYy5yZXR1cm5jb2RlCiAgICBhc3NlcnQgcmMgPT0gMAogICAgYXNzZXJ0IHN0WzE1XSA9PSBFWFBFQ1RFRF9HQU1FX0ZJTkFMX0hBU0gKICAgIGxhdCA9IG1vZC5zdW1tYXJpemVfbXMobGF0X21zKQogICAgYXNzZXJ0IGxhdFsicDk1X21zIl0gPCAxNi43CgogICAgcmV0dXJuIHsKICAgICAgICAiYXBwIjogInVuaXZlcnNhbC1nYW1lLXNlc3Npb24iLAogICAgICAgICJzaGEyNTYiOiBhY3R1YWxfc2hhWzoxNl0sCiAgICAgICAgInRpY2tzIjogbGVuKGlucHV0cyksCiAgICAgICAgImZpbmFsX2hhc2giOiBzdFsxNV0sCiAgICAgICAgInA1MF9tcyI6IHJvdW5kKGxhdFsicDUwX21zIl0sIDQpLAogICAgICAgICJwOTVfbXMiOiByb3VuZChsYXRbInA5NV9tcyJdLCA0KSwKICAgICAgICAibWF4X21zIjogcm91bmQobGF0WyJtYXhfbXMiXSwgNCksCiAgICAgICAgInJlY2VpcHRzIjogbGVuKGFmdGVyX2xpbmVzKSwKICAgICAgICAiaWRlbXBvdGVudF9yZXBsYXkiOiAiT0siLAogICAgfQoKCmRlZiB0ZXN0X29mZmljZV9hcHAodG1wOiBwYXRobGliLlBhdGgpOgogICAgbWFuaWZlc3QgPSBqc29uLmxvYWRzKFBVUkVfR1NfTUFOSUZFU1QucmVhZF90ZXh0KGVuY29kaW5nPSJ1dGYtOCIpKQogICAgb21fZW50cnkgPSBuZXh0KGEgZm9yIGEgaW4gbWFuaWZlc3RbImFwcHMiXSBpZiBhLmdldCgiaWQiKSA9PSAib2ZmaWNlLW1hbmFnZXJzLW9zIiBvciBhLmdldCgibmFtZSIpID09ICJvZmZpY2UtbWFuYWdlcnMtb3MiKQogICAgZXhwZWN0ZWRfc2hhID0gb21fZW50cnlbInNvdXJjZV9zaGEyNTYiXQogICAgYWN0dWFsX3NoYSA9IHNoYTI1Nl9maWxlKE9GRklDRV9NQUlOKQogICAgYXNzZXJ0IGFjdHVhbF9zaGEgPT0gZXhwZWN0ZWRfc2hhLCBmIm9mZmljZS1tYW5hZ2Vycy1vcyBzaGEgbWlzbWF0Y2g6IHthY3R1YWxfc2hhfSAhPSB7ZXhwZWN0ZWRfc2hhfSIKCiAgICBzdGF0ZV9kaXIgPSB0bXAgLyAib2ZmaWNlX3N0YXRlIgogICAgZGF0YV9kaXIgPSB0bXAgLyAib2ZmaWNlX2RhdGEiCiAgICBkYXRhX2Rpci5ta2RpcihwYXJlbnRzPVRydWUsIGV4aXN0X29rPVRydWUpCiAgICBsaW5rX3BhdGggPSB0bXAgLyAib2ZmaWNlX2N1cnJlbnQuZ3MiCiAgICB2MV9hcnQgPSB0bXAgLyAib2ZmaWNlX3YxLmdzIgogICAgdjJfYXJ0ID0gdG1wIC8gIm9mZmljZV92Mi5ncyIKICAgIHYzX2JhZCA9IHRtcCAvICJvZmZpY2VfdjNfYmFkLmdzIgogICAgc2h1dGlsLmNvcHkyKE9GRklDRV9NQUlOLCB2MV9hcnQpCiAgICBzaHV0aWwuY29weTIoT0ZGSUNFX01BSU4sIHYyX2FydCkKICAgIHNodXRpbC5jb3B5MihPRkZJQ0VfTUFJTiwgdjNfYmFkKQoKICAgICMgU2VlZCB2MSB0cmFuc2FjdGlvbmFsIHN0YXRlCiAgICBsaXZlX2RiID0gZGF0YV9kaXIgLyAibGVkZ2VyX3N0YXRlLmpzb24iCiAgICB2MV9zdGF0ZSA9IHsic2NoZW1hIjogMSwgImVudHJpZXMiOiBbeyJpZCI6ICJ0eC0xIiwgImFtb3VudCI6IDEwMH0sIHsiaWQiOiAidHgtMiIsICJhbW91bnQiOiAyNTB9XSwgInN1bSI6IDM1MH0KICAgIGxpdmVfZGIud3JpdGVfdGV4dChqc29uLmR1bXBzKHYxX3N0YXRlLCBzb3J0X2tleXM9VHJ1ZSksIGVuY29kaW5nPSJ1dGYtOCIpCgogICAgIyBDb3B5LW9uLXdyaXRlIG1pZ3JhdGlvbiBzY3JpcHQ6IHNjaGVtYSAxIC0+IDIgcHJlc2VydmluZyBsZWRnZXIgc3VtIGludmFyaWFudAogICAgbWlncmF0ZV9zY3JpcHQgPSB0bXAgLyAibWlncmF0ZV9jb3cucHkiCiAgICBtaWdyYXRlX3NjcmlwdC53cml0ZV90ZXh0KAogICAgICAgICJpbXBvcnQganNvbiwgb3MsIHBhdGhsaWIsIHN5c1xuIgogICAgICAgICJwID0gcGF0aGxpYi5QYXRoKHN5cy5hcmd2WzFdKVxuIgogICAgICAgICJ0YXJnZXRfc2NoZW1hID0gaW50KHN5cy5hcmd2WzJdKVxuIgogICAgICAgICJkYXRhID0ganNvbi5sb2FkcyhwLnJlYWRfdGV4dCgpKVxuIgogICAgICAgICJleHBlY3RlZF9zdW0gPSBzdW0oZVsnYW1vdW50J10gZm9yIGUgaW4gZGF0YVsnZW50cmllcyddKVxuIgogICAgICAgICJhc3NlcnQgZGF0YVsnc3VtJ10gPT0gZXhwZWN0ZWRfc3VtLCAncHJlLW1pZ3JhdGUgc3VtIG1pc21hdGNoJ1xuIgogICAgICAgICJkYXRhWydzY2hlbWEnXSA9IHRhcmdldF9zY2hlbWFcbiIKICAgICAgICAiZGF0YVsnbWlncmF0ZWRfZnJvbSddID0gdGFyZ2V0X3NjaGVtYSAtIDFcbiIKICAgICAgICAiYXNzZXJ0IHN1bShlWydhbW91bnQnXSBmb3IgZSBpbiBkYXRhWydlbnRyaWVzJ10pID09IGV4cGVjdGVkX3N1bVxuIgogICAgICAgICJ0bXBfcCA9IHAud2l0aF9zdWZmaXgoJy5qc29uLmNvd3RtcCcpXG4iCiAgICAgICAgInRtcF9wLndyaXRlX3RleHQoanNvbi5kdW1wcyhkYXRhLCBzb3J0X2tleXM9VHJ1ZSkpXG4iCiAgICAgICAgIm9zLnJlcGxhY2UodG1wX3AsIHApXG4iLAogICAgICAgIGVuY29kaW5nPSJ1dGYtOCIsCiAgICApCgogICAgZXhhbV9vZmZpY2UgPSB0bXAgLyAiZXhhbV9vZmZpY2UucHkiCiAgICBleGFtX29mZmljZS53cml0ZV90ZXh0KAogICAgICAgICJpbXBvcnQgaGFzaGxpYiwganNvbiwgcGF0aGxpYiwgc3lzXG4iCiAgICAgICAgImFydCA9IHBhdGhsaWIuUGF0aChzeXMuYXJndlsxXSlcbiIKICAgICAgICAiZGIgPSBwYXRobGliLlBhdGgoc3lzLmFyZ3ZbMl0pXG4iCiAgICAgICAgZiJhc3NlcnQgaGFzaGxpYi5zaGEyNTYoYXJ0LnJlYWRfYnl0ZXMoKSkuaGV4ZGlnZXN0KCkgPT0ge2V4cGVjdGVkX3NoYSFyfVxuIgogICAgICAgICJkYXRhID0ganNvbi5sb2FkcyhkYi5yZWFkX3RleHQoKSlcbiIKICAgICAgICAiYXNzZXJ0IHN1bShlWydhbW91bnQnXSBmb3IgZSBpbiBkYXRhWydlbnRyaWVzJ10pID09IGRhdGFbJ3N1bSddID09IDM1MFxuIiwKICAgICAgICBlbmNvZGluZz0idXRmLTgiLAogICAgKQoKICAgICMgRXZvbHZlIHYxCiAgICBydW5fZXZvbHZlKFsKICAgICAgICAiZXZvbHZlIiwKICAgICAgICAiLS1hcHAiLCAib2ZmaWNlLW1hbmFnZXJzLW9zIiwKICAgICAgICAiLS1zdGF0ZS1kaXIiLCBzdHIoc3RhdGVfZGlyKSwKICAgICAgICAiLS1saW5rLXBhdGgiLCBzdHIobGlua19wYXRoKSwKICAgICAgICAiLS1hcnRpZmFjdCIsIHN0cih2MV9hcnQpLAogICAgICAgICItLXZlcnNpb24iLCAidjEiLAogICAgICAgICItLWlkZW1wb3RlbmN5LWtleSIsICJvZmZpY2UtZXZvbHZlLXYxIiwKICAgICAgICAiLS1zb3VyY2UiLCAiYXBwcy9wdXJlLWdzL29mZmljZS1tYW5hZ2Vycy1vcy9tYWluLmdzIiwKICAgICAgICAiLS1wcm9vZiIsIGFjdHVhbF9zaGEsCiAgICAgICAgIi0tZXhhbS1jbWQiLCBzeXMuZXhlY3V0YWJsZSwgIi0tZXhhbS1jbWQiLCBzdHIoZXhhbV9vZmZpY2UpLCAiLS1leGFtLWNtZCIsIHN0cih2MV9hcnQpLCAiLS1leGFtLWNtZCIsIHN0cihsaXZlX2RiKSwKICAgIF0pCiAgICByX3YxID0gcmVhZF9yZWNlaXB0cyhzdGF0ZV9kaXIpWy0xXQogICAgYXNzZXJ0ICcvdjEnIGluIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCkgb3Igb3MucmVhZGxpbmsobGlua19wYXRoKS5lbmRzd2l0aCgndjEnKSBvciAndjEnIGluIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCksIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCkKCiAgICAjIEV2b2x2ZSB2MSAtPiB2MiB3aXRoIENvVyBtaWdyYXRpb24gc2NoZW1hIDEtPjIKICAgIHJ1bl9ldm9sdmUoWwogICAgICAgICJldm9sdmUiLAogICAgICAgICItLWFwcCIsICJvZmZpY2UtbWFuYWdlcnMtb3MiLAogICAgICAgICItLXN0YXRlLWRpciIsIHN0cihzdGF0ZV9kaXIpLAogICAgICAgICItLWxpbmstcGF0aCIsIHN0cihsaW5rX3BhdGgpLAogICAgICAgICItLWFydGlmYWN0Iiwgc3RyKHYyX2FydCksCiAgICAgICAgIi0tdmVyc2lvbiIsICJ2MiIsCiAgICAgICAgIi0taWRlbXBvdGVuY3kta2V5IiwgIm9mZmljZS1ldm9sdmUtdjIiLAogICAgICAgICItLXNvdXJjZSIsICJhcHBzL3B1cmUtZ3Mvb2ZmaWNlLW1hbmFnZXJzLW9zL21haW4uZ3MiLAogICAgICAgICItLXByb29mIiwgYWN0dWFsX3NoYSwKICAgICAgICAiLS1leGFtLWNtZCIsIHN5cy5leGVjdXRhYmxlLCAiLS1leGFtLWNtZCIsIHN0cihleGFtX29mZmljZSksICItLWV4YW0tY21kIiwgc3RyKHYyX2FydCksICItLWV4YW0tY21kIiwgc3RyKGxpdmVfZGIpLAogICAgICAgICItLW1pZ3JhdGUtY21kIiwgc3lzLmV4ZWN1dGFibGUsICItLW1pZ3JhdGUtY21kIiwgc3RyKG1pZ3JhdGVfc2NyaXB0KSwgIi0tbWlncmF0ZS1jbWQiLCBzdHIobGl2ZV9kYiksICItLW1pZ3JhdGUtY21kIiwgIjIiLAogICAgXSkKICAgIHJfdjIgPSByZWFkX3JlY2VpcHRzKHN0YXRlX2RpcilbLTFdCiAgICBhc3NlcnQgJ3YyJyBpbiBvcy5yZWFkbGluayhsaW5rX3BhdGgpLCBvcy5yZWFkbGluayhsaW5rX3BhdGgpCiAgICBkYl92MiA9IGpzb24ubG9hZHMobGl2ZV9kYi5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikpCiAgICBhc3NlcnQgZGJfdjJbInNjaGVtYSJdID09IDIgYW5kIGRiX3YyWyJzdW0iXSA9PSAzNTAKCiAgICAjIEZhdWx0LWluamVjdGlvbiBldm9sdmUgdjIgLT4gdjMtYmFkOiBmYWlsaW5nIGNvbmZpcm0tY21kIE1VU1QgYXV0by1yb2xsYmFjayB0byB2MgogICAgcnVuX2V2b2x2ZShbCiAgICAgICAgImV2b2x2ZSIsCiAgICAgICAgIi0tYXBwIiwgIm9mZmljZS1tYW5hZ2Vycy1vcyIsCiAgICAgICAgIi0tc3RhdGUtZGlyIiwgc3RyKHN0YXRlX2RpciksCiAgICAgICAgIi0tbGluay1wYXRoIiwgc3RyKGxpbmtfcGF0aCksCiAgICAgICAgIi0tYXJ0aWZhY3QiLCBzdHIodjNfYmFkKSwKICAgICAgICAiLS12ZXJzaW9uIiwgInYzLWJhZCIsCiAgICAgICAgIi0taWRlbXBvdGVuY3kta2V5IiwgIm9mZmljZS1ldm9sdmUtdjMtYmFkIiwKICAgICAgICAiLS1zb3VyY2UiLCAiYXBwcy9wdXJlLWdzL29mZmljZS1tYW5hZ2Vycy1vcy9tYWluLmdzIiwKICAgICAgICAiLS1wcm9vZiIsIGFjdHVhbF9zaGEsCiAgICAgICAgIi0tZXhhbS1jbWQiLCBzeXMuZXhlY3V0YWJsZSwgIi0tZXhhbS1jbWQiLCBzdHIoZXhhbV9vZmZpY2UpLCAiLS1leGFtLWNtZCIsIHN0cih2M19iYWQpLCAiLS1leGFtLWNtZCIsIHN0cihsaXZlX2RiKSwKICAgICAgICAiLS1jb25maXJtLWNtZCIsIHN5cy5leGVjdXRhYmxlLCAiLS1jb25maXJtLWNtZD0tYyIsICItLWNvbmZpcm0tY21kIiwgImltcG9ydCBzeXM7IHN5cy5leGl0KDQyKSIsCiAgICBdLCBleHBlY3RfcmM9MSkKICAgIGFzc2VydCAndjInIGluIG9zLnJlYWRsaW5rKGxpbmtfcGF0aCksIGYiYXV0by1yb2xsYmFjayBkaWQgbm90IHJlc3RvcmUgdjI6IHtvcy5yZWFkbGluayhsaW5rX3BhdGgpfSIKICAgIGRiX2FmdGVyX2ZhdWx0ID0ganNvbi5sb2FkcyhsaXZlX2RiLnJlYWRfdGV4dChlbmNvZGluZz0idXRmLTgiKSkKICAgIGFzc2VydCBkYl9hZnRlcl9mYXVsdFsic2NoZW1hIl0gPT0gMiBhbmQgZGJfYWZ0ZXJfZmF1bHRbInN1bSJdID09IDM1MAogICAgcmVjZWlwdHNfZmF1bHQgPSByZWFkX3JlY2VpcHRzKHN0YXRlX2RpcikKICAgIGFzc2VydCByZWNlaXB0c19mYXVsdFstMV0uZ2V0KCJldmVudCIpIGluICgiZXZvbHZlX3JvbGxlZF9iYWNrIiwgImF1dG9fcm9sbGVkX2JhY2siLCAicm9sbGJhY2siKSBvciAicm9sbGJhY2siIGluIGpzb24uZHVtcHMocmVjZWlwdHNfZmF1bHRbLTFdKS5sb3dlcigpLCAoCiAgICAgICAgZiJtaXNzaW5nIHJvbGxiYWNrIHJlY2VpcHQgYWZ0ZXIgZmF1bHQgaW5qZWN0aW9uOiB7cmVjZWlwdHNfZmF1bHRbLTFdfSIKICAgICkKCiAgICAjIEV4cGxpY2l0IHJvbGxiYWNrIHYyIC0+IHYxCiAgICBydW5fZXZvbHZlKFsKICAgICAgICAicm9sbGJhY2siLAogICAgICAgICItLWFwcCIsICJvZmZpY2UtbWFuYWdlcnMtb3MiLAogICAgICAgICItLXN0YXRlLWRpciIsIHN0cihzdGF0ZV9kaXIpLAogICAgICAgICItLWxpbmstcGF0aCIsIHN0cihsaW5rX3BhdGgpLAogICAgICAgICItLXJvbGxiYWNrLW9mIiwgcl92Mi5nZXQoImFjdGl2YXRpb25faWQiKSBvciByX3YyLmdldCgiaWRlbXBvdGVuY3lfa2V5Iikgb3IgIm9mZmljZS1ldm9sdmUtdjIiLAogICAgICAgICItLWlkZW1wb3RlbmN5LWtleSIsICJvZmZpY2Utcm9sbGJhY2stdG8tdjEiLAogICAgICAgICItLXNvdXJjZSIsICJhcHBzL3B1cmUtZ3Mvb2ZmaWNlLW1hbmFnZXJzLW9zL21haW4uZ3MiLAogICAgICAgICItLXByb29mIiwgYWN0dWFsX3NoYSwKICAgIF0pCiAgICBhc3NlcnQgJy92MScgaW4gb3MucmVhZGxpbmsobGlua19wYXRoKSBvciBvcy5yZWFkbGluayhsaW5rX3BhdGgpLmVuZHN3aXRoKCd2MScpIG9yICd2MScgaW4gb3MucmVhZGxpbmsobGlua19wYXRoKSwgZiJleHBsaWNpdCByb2xsYmFjayBkaWQgbm90IHJlc3RvcmUgdjE6IHtvcy5yZWFkbGluayhsaW5rX3BhdGgpfSIKCiAgICAjIFZlcmlmeSBjaGFpbiBjbGVhbgogICAgcnVuX2V2b2x2ZShbInZlcmlmeS1jaGFpbiIsICItLXN0YXRlLWRpciIsIHN0cihzdGF0ZV9kaXIpXSwgZXhwZWN0X3JjPTApCgogICAgIyBUYW1wZXIgY2hlY2s6IGZsaXAgb25lIGJ5dGUgaW4gcmVjZWlwdHMuanNvbmwgYW5kIGV4cGVjdCByYz0yCiAgICB0YW1wZXJfZGlyID0gdG1wIC8gIm9mZmljZV9zdGF0ZV90YW1wZXJlZCIKICAgIHNodXRpbC5jb3B5dHJlZShzdGF0ZV9kaXIsIHRhbXBlcl9kaXIpCiAgICBycGF0aCA9IHRhbXBlcl9kaXIgLyAicmVjZWlwdHMuanNvbmwiCiAgICByYXcgPSBycGF0aC5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikKICAgIHJwYXRoLndyaXRlX3RleHQocmF3LnJlcGxhY2UoIm9mZmljZS1tYW5hZ2Vycy1vcyIsICJvZmZpY2UtdGFtcGVyZWQtb3MiLCAxKSwgZW5jb2Rpbmc9InV0Zi04IikKICAgIHJ1bl9ldm9sdmUoWyJ2ZXJpZnktY2hhaW4iLCAiLS1zdGF0ZS1kaXIiLCBzdHIodGFtcGVyX2RpcildLCBleHBlY3RfcmM9MikKCiAgICByZXR1cm4gewogICAgICAgICJhcHAiOiAib2ZmaWNlLW1hbmFnZXJzLW9zIiwKICAgICAgICAic2hhMjU2IjogYWN0dWFsX3NoYVs6MTZdLAogICAgICAgICJtaWdyYXRlZF9zY2hlbWEiOiAiMS0+MiIsCiAgICAgICAgImxlZGdlcl9zdW0iOiBkYl92Mlsic3VtIl0sCiAgICAgICAgImF1dG9fcm9sbGJhY2siOiAidjMtYmFkLT52MiBPSyIsCiAgICAgICAgImV4cGxpY2l0X3JvbGxiYWNrIjogInYyLT52MSBPSyIsCiAgICAgICAgInRhbXBlcl9yYyI6IDIsCiAgICAgICAgInJlY2VpcHRzIjogbGVuKHJlYWRfcmVjZWlwdHMoc3RhdGVfZGlyKSksCiAgICB9CgoKZGVmIG1haW4oKSAtPiBpbnQ6CiAgICB3aXRoIHRlbXBmaWxlLlRlbXBvcmFyeURpcmVjdG9yeShwcmVmaXg9ImdzX2V2b2x2ZV9lMmVfIikgYXMgdGQ6CiAgICAgICAgdG1wID0gcGF0aGxpYi5QYXRoKHRkKQogICAgICAgIHJlc19nYW1lID0gdGVzdF9nYW1lX3Nlc3Npb24odG1wKQogICAgICAgIHJlc19vZmZpY2UgPSB0ZXN0X29mZmljZV9hcHAodG1wKQogICAgcHJpbnQoanNvbi5kdW1wcyh7ImdhbWUiOiByZXNfZ2FtZSwgIm9mZmljZSI6IHJlc19vZmZpY2V9LCBlbnN1cmVfYXNjaWk9RmFsc2UpKQogICAgcHJpbnQoIkdTX0VWT0xWRV9FMkU9UEFTUyBhcHBzPTIvMiB0YW1wZXI9cmMyIikKICAgIHJldHVybiAwCgoKaWYgX19uYW1lX18gPT0gIl9fbWFpbl9fIjoKICAgIHJhaXNlIFN5c3RlbUV4aXQobWFpbigpKQo=\\\',\\n    }\\n    for _flg in list(_EMBS.keys()):\\n        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:\\n            _code = _b64.b64decode(_EMBS[_flg]).decode(\\\'utf-8\\\')\\n            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]\\n            _ns = {\\\'__name__\\\': \\\'__main__\\\', \\\'__file__\\\': __file__, \\\'__package__\\\': None}\\n            exec(compile(_code, _sys.argv[0] + \\\'::\\\' + _flg, \\\'exec\\\'), _ns)\\n            _sys.exit(0)\\n_gs_maybe_dispatch_embedded()\\n# --- End unified runner dispatch ---\\nimport glob\\nimport hashlib\\nimport json\\nimport os\\nimport re\\nimport struct\\nimport subprocess\\nimport sys\\n\\nREPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))\\nDRIVER = next(\\n    (\\n        c for c in (\\n            os.path.join(REPO, ".gs-cache", "cas", "gs_driver_p3.elf"),\\n            os.path.join(REPO, "selfhost-pure-gs", "bin", "gs_driver_p3.elf"),\\n        )\\n        if os.path.isfile(c) and os.access(c, os.X_OK)\\n    ),\\n    os.path.join(REPO, "scripts", "gs-selfhost-compile.sh"),\\n)\\nMODULES = [\\n    ("ir_core", "std/ir_core.gs"),\\n    ("gs_cli_router", "std/gs_cli_router.gs"),\\n]\\n\\nFN_RE = re.compile(r"(?m)^\\\\s*fn\\\\s+([A-Za-z_][A-Za-z0-9_]*)\\\\s*\\\\(([^)]*)\\\\)")\\n\\n\\ndef parse_fns(path):\\n    with open(path, "r", encoding="utf-8", errors="ignore") as f:\\n        text = f.read()\\n    out = []\\n    for name, params in FN_RE.findall(text):\\n        p = [x.strip() for x in params.split(",") if x.strip()]\\n        out.append((name, len(p)))\\n    return out\\n\\n\\ndef check_std_names_and_arity(target_paths):\\n    other_names = set()\\n    target_set = {os.path.abspath(p) for p in target_paths}\\n    for p in sorted(glob.glob(os.path.join(REPO, "std", "*.gs"))):\\n        if os.path.abspath(p) in target_set:\\n            continue\\n        for name, _ in parse_fns(p):\\n            if name != "main":\\n                other_names.add(name)\\n\\n    seen_in_targets = set()\\n    stats = {}\\n    for p in target_paths:\\n        fns = parse_fns(p)\\n        dups = []\\n        over6 = []\\n        max_arity = 0\\n        for name, arity in fns:\\n            if arity > max_arity:\\n                max_arity = arity\\n            if arity > 6:\\n                over6.append((name, arity))\\n            if name == "main":\\n                continue\\n            if name in other_names or name in seen_in_targets:\\n                dups.append(name)\\n            seen_in_targets.add(name)\\n        if dups:\\n            raise AssertionError(f"Duplicate fn names in {p}: {dups}")\\n        if over6:\\n            raise AssertionError(f"Functions >6 args in {p}: {over6}")\\n        stats[os.path.relpath(p, REPO)] = {\\n            "fn_count": len(fns),\\n            "dup_count": 0,\\n            "max_arity": max_arity,\\n        }\\n    return stats\\n\\n\\ndef inspect_elf_static(elf_path):\\n    """Return (interp_count, dyn_sec_count, needed_count) via ELF64 header parsing."""\\n    with open(elf_path, "rb") as f:\\n        data = f.read()\\n    if data[:4] != b"\\\\x7fELF" or data[4] != 2:\\n        raise AssertionError(f"Not an ELF64 binary: {elf_path}")\\n    e_phoff = struct.unpack_from("<Q", data, 32)[0]\\n    e_shoff = struct.unpack_from("<Q", data, 40)[0]\\n    e_phentsize, e_phnum, e_shentsize, e_shnum = struct.unpack_from("<HHHH", data, 54)\\n    PT_INTERP = 3\\n    PT_DYNAMIC = 2\\n    SHT_DYNAMIC = 6\\n    DT_NEEDED = 1\\n\\n    interp = 0\\n    dyn_ph = 0\\n    for i in range(e_phnum):\\n        off = e_phoff + i * e_phentsize\\n        p_type = struct.unpack_from("<I", data, off)[0]\\n        if p_type == PT_INTERP:\\n            interp += 1\\n        elif p_type == PT_DYNAMIC:\\n            dyn_ph += 1\\n\\n    dyn_sec = 0\\n    needed = 0\\n    for i in range(e_shnum):\\n        off = e_shoff + i * e_shentsize\\n        sh_type = struct.unpack_from("<I", data, off + 4)[0]\\n        if sh_type == SHT_DYNAMIC:\\n            dyn_sec += 1\\n            sh_offset = struct.unpack_from("<Q", data, off + 24)[0]\\n            sh_size = struct.unpack_from("<Q", data, off + 32)[0]\\n            for d_off in range(sh_offset, sh_offset + sh_size, 16):\\n                d_tag = struct.unpack_from("<q", data, d_off)[0]\\n                if d_tag == DT_NEEDED:\\n                    needed += 1\\n                elif d_tag == 0:\\n                    break\\n    return interp, max(dyn_sec, dyn_ph), needed\\n\\n\\ndef det_compile(src_rel, out_path):\\n    if DRIVER.endswith(".sh"):\\n        cmd = [\\n            "bash",\\n            DRIVER,\\n            src_rel,\\n            out_path,\\n            "--no-isolate",\\n            "--regions",\\n            "0",\\n            "--scalars",\\n            "0",\\n        ]\\n    else:\\n        cmd = [\\n            DRIVER,\\n            "--det-compile",\\n            src_rel,\\n            out_path,\\n            "--no-isolate",\\n            "--regions",\\n            "0",\\n            "--scalars",\\n            "0",\\n        ]\\n    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=30)\\n    if r.returncode != 0:\\n        raise AssertionError(\\n            f"Compile failed for {src_rel} (rc={r.returncode}): {r.stdout} {r.stderr}"\\n        )\\n    with open(out_path, "rb") as f:\\n        b = f.read()\\n    return len(b), hashlib.sha256(b).hexdigest()\\n\\n\\ndef run_isolated(elf_path, expected_val):\\n    r = subprocess.run(\\n        [elf_path],\\n        input=struct.pack("<q", 0),\\n        env={},\\n        capture_output=True,\\n        timeout=10,\\n    )\\n    if r.returncode != 0:\\n        raise AssertionError(\\n            f"Unexpected process rc for {elf_path}: got {r.returncode}, stderr={r.stderr!r}"\\n        )\\n    if len(r.stdout) != 8:\\n        raise AssertionError(\\n            f"Expected 8-byte i64 stdout from {elf_path}, got {len(r.stdout)} bytes: {r.stdout!r}"\\n        )\\n    val = struct.unpack("<q", r.stdout)[0]\\n    if val != expected_val:\\n        raise AssertionError(\\n            f"Unexpected return value for {elf_path}: got {val}, expected {expected_val}"\\n        )\\n    return val\\n\\n\\ndef main():\\n    tmp_files = []\\n    try:\\n        target_paths = [os.path.join(REPO, rel) for _, rel in MODULES]\\n        arity_stats = check_std_names_and_arity(target_paths)\\n\\n        mod_results = {}\\n        for mod_name, rel in MODULES:\\n            out1 = f"/tmp/gs_p1_{mod_name}_1.elf"\\n            out2 = f"/tmp/gs_p1_{mod_name}_2.elf"\\n            tmp_files.extend([out1, out2])\\n            size1, sha1 = det_compile(rel, out1)\\n            size2, sha2 = det_compile(rel, out2)\\n            if sha1 != sha2 or size1 != size2:\\n                raise AssertionError(f"Non-deterministic build for {rel}: {sha1} != {sha2}")\\n            interp, dyn_sec, needed = inspect_elf_static(out1)\\n            if interp != 0 or dyn_sec != 0 or needed != 0:\\n                raise AssertionError(\\n                    f"Non-zero dynamic metadata for {rel}: "\\n                    f"INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}"\\n                )\\n            rc = run_isolated(out1, 0)\\n            mod_results[rel] = {\\n                "bytes": size1,\\n                "sha256": sha1,\\n                "det": True,\\n                "interp": interp,\\n                "dyn_sec": dyn_sec,\\n                "needed": needed,\\n                "selftest_rc": rc,\\n                **arity_stats[rel],\\n            }\\n\\n        # External fail-closed negative tests (mutated main() in /tmp only)\\n        neg_cases = [\\n            ("ir_unknown_kind", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",\\n             "fn main(x:int) -> int = ir_valid_node(99 + (x & 0), 1, 2);", 101),\\n            ("ir_ssa_dup_def", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",\\n             "fn main(x:int) -> int = ir_ssa_check_def(1 + (x & 0), 1, 0, 4);", 104),\\n            ("ir_region_limit", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",\\n             "fn main(x:int) -> int = ir_region_check(256 + (x & 0), 1024, 16, 0);", 107),\\n            ("ir_seccomp_widen", "std/ir_core.gs", "fn main(x:int) -> int = ir_core_selftest(x);",\\n             "fn main(x:int) -> int = ir_seccomp_check_narrow(1 + (x & 0), 17);", 111),\\n            ("cli_unknown_cmd", "std/gs_cli_router.gs", "fn main(x:int) -> int = gs_cli_router_selftest(x);",\\n             "fn main(x:int) -> int = gs_cli_route(99 + (x & 0), 2, 0, 1, 0);", 201),\\n            ("cli_danger_no_verify", "std/gs_cli_router.gs", "fn main(x:int) -> int = gs_cli_router_selftest(x);",\\n             "fn main(x:int) -> int = gs_cli_route(gs_cli_cmd_build() + (x & 0), 2, gs_cli_flag_no_verify(), 1, 0);", 203),\\n            ("cli_danger_allow_libc", "std/gs_cli_router.gs", "fn main(x:int) -> int = gs_cli_router_selftest(x);",\\n             "fn main(x:int) -> int = gs_cli_route(gs_cli_cmd_build() + (x & 0), 2, gs_cli_flag_allow_libc(), 1, 0);", 203),\\n        ]\\n        neg_results = {}\\n        for case_name, rel, old_line, new_line, exp_rc in neg_cases:\\n            src_text = open(os.path.join(REPO, rel), "r", encoding="utf-8").read()\\n            if old_line not in src_text:\\n                raise AssertionError(f"Anchor missing in {rel}: {old_line}")\\n            tmp_gs = f"/tmp/gs_p1_neg_{case_name}.gs"\\n            tmp_elf = f"/tmp/gs_p1_neg_{case_name}.elf"\\n            tmp_files.extend([tmp_gs, tmp_elf])\\n            with open(tmp_gs, "w", encoding="utf-8") as f:\\n                f.write(src_text.replace(old_line, new_line, 1))\\n            det_compile(tmp_gs, tmp_elf)\\n            got_rc = run_isolated(tmp_elf, exp_rc)\\n            neg_results[case_name] = {"rc": got_rc, "expected": exp_rc}\\n\\n        print(json.dumps({\\n            "status": "PASS",\\n            "modules": mod_results,\\n            "negative_tests": neg_results,\\n            "negative_pass": len(neg_results),\\n            "elf_in_git": 0,\\n        }, indent=2))\\n    finally:\\n        for p in tmp_files:\\n            if os.path.exists(p):\\n                os.remove(p)\\n\\n\\nif __name__ == "__main__":\\n    main()\\n\', \'scripts/test-phase1-ir-cli.py\', \'exec\'), _ns)\n    finally:\n        _sys.argv = _old_argv\n    raise SystemExit(0)\n\nif __name__ == "__main__":\n    sys.exit(main())\n', 'scripts/test-phase3-gs-cli-wiring.py', 'exec'), _ns)
    finally:
        _sys.argv = _old_argv
    raise SystemExit(0)

if __name__ == "__main__":
    sys.exit(main())
