#!/usr/bin/env python3
"""Differential parity & fail-closed suite for native_bench_ratio_checker.elf."""
import json
import os
import statistics
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_bench_ratio_checker.elf")
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
BENCH_JSON = os.path.join(REPO, "integration/native-program-object-reuse/benchmark-final.json")


def run_elf(args, stdin_bytes=None):
    return subprocess.run(
        [ELF] + args,
        input=stdin_bytes,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )


def main():
    passed = 0
    total = 0

    def check(name, cond, detail=""):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {name} {detail}", file=sys.stderr)

    # 1. Real benchmark-final.json parity (all 30 cases, 15 paired samples each)
    with open(BENCH_JSON, "r", encoding="utf-8") as f:
        report = json.load(f)
    check("real:sample_cfg", report["configuration"]["samples"] == 15)
    check("real:result_cnt", len(report["results"]) == 30)

    real_ok = 0
    for row in report["results"]:
        bt = row["samples"]["times"]["baseline"]
        ct = row["samples"]["times"]["candidate"]
        tsv = "".join(f"{b}\t{c}\n" for b, c in zip(bt, ct)).encode("utf-8")
        exp_med = row["pairedMedianRatio"]
        r = run_elf(
            ["--paired-speedup", "-", "--expect-samples", "15",
             "--assert-median", f"{exp_med:.12f}", "--tol", "1e-6"],
            stdin_bytes=tsv,
        )
        if r.returncode == 0:
            got = json.loads(r.stdout)
            if got["samples"] == 15 and abs(got["median"] - exp_med) <= 1e-6:
                real_ok += 1
            else:
                print(f"FAIL real {row['workload']}/{row['case']}: got={got} exp={exp_med}", file=sys.stderr)
        else:
            print(f"FAIL real {row['workload']}/{row['case']}: rc={r.returncode} err={r.stderr!r}", file=sys.stderr)
    check("real:all_30_cases_parity", real_ok == 30, f"ok={real_ok}/30")

    # 2. Even-count paired median
    even_tsv = b"10\t5\n12\t3\n8\t8\n6\t2\n"  # ratios: 2, 4, 1, 3 -> sorted 1,2,3,4 -> med 2.5
    r = run_elf(["--paired-speedup", "-", "--expect-samples", "4", "--assert-median", "2.5"], stdin_bytes=even_tsv)
    check("even:rc", r.returncode == 0, f"err={r.stderr!r}")
    got = json.loads(r.stdout)
    check("even:stats", abs(got["median"] - 2.5) < 1e-9 and abs(got["min"] - 1.0) < 1e-9 and abs(got["max"] - 4.0) < 1e-9)

    # 3. Single-value --median mode
    vals = [1.5e-2, 0.04, 2.5e1, 3.0]
    med_in = "".join(f"{v}\n" for v in vals).encode("utf-8")
    r = run_elf(["--median", "-", "--expect-samples", "4", "--assert-median", str(statistics.median(vals))], stdin_bytes=med_in)
    check("median:rc", r.returncode == 0, f"err={r.stderr!r}")
    check("median:val", abs(json.loads(r.stdout)["median"] - statistics.median(vals)) < 1e-6)

    # 4. File input mode
    with tempfile.NamedTemporaryFile(suffix=".tsv", delete=False) as tf:
        tf.write(even_tsv)
        tpath = tf.name
    try:
        r = run_elf(["--paired-speedup", tpath, "--expect-samples", "4"])
        check("file:rc", r.returncode == 0 and abs(json.loads(r.stdout)["median"] - 2.5) < 1e-9)
    finally:
        os.unlink(tpath)

    # 5. Fail-closed negative tests
    check("neg:no_args", run_elf([]).returncode == 1)
    check("neg:bad_mode", run_elf(["--bogus", "-"]).returncode == 1)
    check("neg:missing_file", run_elf(["--median", "/nonexistent/bench.tsv"]).returncode == 1)
    check("neg:malformed_pair", run_elf(["--paired-speedup", "-"], stdin_bytes=b"10.0\n").returncode == 2)
    check("neg:zero_candidate", run_elf(["--paired-speedup", "-"], stdin_bytes=b"10.0\t0\n").returncode == 2)
    check("neg:neg_baseline", run_elf(["--paired-speedup", "-"], stdin_bytes=b"-1.0\t2.0\n").returncode == 2)
    check("neg:nan_input", run_elf(["--median", "-"], stdin_bytes=b"NaN\n").returncode == 2)
    check("neg:empty", run_elf(["--median", "-"], stdin_bytes=b"").returncode == 3)
    check("neg:sample_mismatch", run_elf(["--paired-speedup", "-", "--expect-samples", "99"], stdin_bytes=even_tsv).returncode == 4)
    check("neg:median_mismatch", run_elf(["--paired-speedup", "-", "--assert-median", "99.0"], stdin_bytes=even_tsv).returncode == 5)

    print(f"BENCH_PARITY {passed}/{total} PASS")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
