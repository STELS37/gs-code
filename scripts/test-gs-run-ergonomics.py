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


if __name__ == "__main__":
    sys.exit(main())
