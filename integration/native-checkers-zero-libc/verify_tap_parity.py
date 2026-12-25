#!/usr/bin/env python3
"""Differential parity & fail-closed suite for native_tap_evidence_checker.elf."""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_tap_evidence_checker.elf")
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))

KEYS = ["tests", "pass", "fail", "cancelled", "skipped", "todo"]


def ref_tap(raw: bytes, check_sigterm: bool = False):
    text = raw.decode("utf-8")
    counts = {}
    for k in KEYS:
        m = re.findall(r"^# " + k + r" (\d+)$", text, flags=re.M)
        if len(m) != 1:
            return None, 2
        counts[k] = int(m[0])
    dm = re.search(r"^# duration_ms ([\d.]+)$", text, flags=re.M)
    if not dm:
        return None, 3
    fails = re.findall(r"^not ok \d+ - (.+)$", text, flags=re.M)
    if len(fails) != counts["fail"]:
        return None, 4
    if check_sigterm:
        for name in fails:
            blk = next(
                (v for v in re.split(r"(?=^not ok )", text, flags=re.M)
                 if v.startswith("not ok ") and v.split("\n")[0].endswith(name)),
                None,
            )
            if not blk or "signal: 'SIGTERM'" not in blk.split("  ...")[0]:
                return None, 6
    return {
        "status": "PASS",
        "tests": counts["tests"],
        "pass": counts["pass"],
        "fail": counts["fail"],
        "cancelled": counts["cancelled"],
        "skipped": counts["skipped"],
        "todo": counts["todo"],
        "duration_ms": dm.group(1),
        "failures": len(fails),
        "sha256": hashlib.sha256(raw).hexdigest(),
    }, 0


def run_elf(path_or_dash, extra_args=None, stdin_bytes=None):
    cmd = [ELF, path_or_dash] + (extra_args or [])
    return subprocess.run(
        cmd,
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

    # 1. Real repository TAP evidence files
    real_cases = [
        (
            "integration/native-program-object-reuse/final-adjacent-tests.tap",
            ["--expect-pass", "167", "--expect-fail", "0", "--expect-zero-cancel", "--expect-zero-skip"],
        ),
        (
            "integration/native-program-object-reuse/shared-adjacent-tests.tap",
            ["--expect-pass", "167", "--expect-fail", "0", "--expect-zero-cancel", "--expect-zero-skip"],
        ),
        (
            "integration/native-program-object-reuse/weak-lifetime-tests.tap",
            ["--expect-pass", "6", "--expect-fail", "0", "--expect-zero-skip"],
        ),
        (
            "integration/native-program-object-reuse/full-tests.tap",
            ["--expect-fail", "2", "--check-sigterm"],
        ),
    ]
    for rel, flags in real_cases:
        fpath = os.path.join(REPO, rel)
        if not os.path.exists(fpath):
            continue
        raw = open(fpath, "rb").read()
        exp, exp_rc = ref_tap(raw, check_sigterm="--check-sigterm" in flags)
        res = run_elf(fpath, flags)
        check(f"real:{rel}:rc", res.returncode == exp_rc, f"got={res.returncode} exp={exp_rc} err={res.stderr!r}")
        if exp_rc == 0:
            got = json.loads(res.stdout.decode("utf-8"))
            check(f"real:{rel}:json", got == exp, f"got={got} exp={exp}")

    # 2. Stdin parity + synthetic positive & fail-closed negative cases
    ok_tap = (
        "TAP version 13\n"
        "ok 1 - alpha\n"
        "ok 2 - beta\n"
        "1..2\n"
        "# tests 2\n# suites 0\n# pass 2\n# fail 0\n"
        "# cancelled 0\n# skipped 0\n# todo 0\n"
        "# duration_ms 12.345\n"
    ).encode("utf-8")
    exp, _ = ref_tap(ok_tap)
    r = run_elf("-", ["--expect-pass", "2", "--expect-fail", "0", "--expect-zero-skip", "--expect-zero-cancel", "--expect-zero-todo"], stdin_bytes=ok_tap)
    check("stdin:ok:rc", r.returncode == 0, f"err={r.stderr!r}")
    check("stdin:ok:json", json.loads(r.stdout.decode("utf-8")) == exp)

    # Duplicate summary key
    dup_tap = ok_tap + b"# pass 2\n"
    r = run_elf("-", stdin_bytes=dup_tap)
    check("neg:dup_summary", r.returncode == 2, f"got={r.returncode}")

    # Missing summary key
    miss_tap = ok_tap.replace(b"# todo 0\n", b"")
    r = run_elf("-", stdin_bytes=miss_tap)
    check("neg:missing_summary", r.returncode == 2, f"got={r.returncode}")

    # Missing duration_ms
    nodur_tap = ok_tap.replace(b"# duration_ms 12.345\n", b"")
    r = run_elf("-", stdin_bytes=nodur_tap)
    check("neg:missing_duration", r.returncode == 3, f"got={r.returncode}")

    # Failure count mismatch
    mismatch_tap = ok_tap.replace(b"# fail 0\n", b"# fail 1\n")
    r = run_elf("-", stdin_bytes=mismatch_tap)
    check("neg:fail_mismatch", r.returncode == 4, f"got={r.returncode}")

    # Expectation mismatches
    r = run_elf("-", ["--expect-pass", "99"], stdin_bytes=ok_tap)
    check("neg:expect_pass", r.returncode == 5, f"got={r.returncode}")
    r = run_elf("-", ["--expect-fail", "1"], stdin_bytes=ok_tap)
    check("neg:expect_fail", r.returncode == 5, f"got={r.returncode}")

    skip_tap = ok_tap.replace(b"# skipped 0\n", b"# skipped 1\n")
    r = run_elf("-", ["--expect-zero-skip"], stdin_bytes=skip_tap)
    check("neg:zero_skip", r.returncode == 5, f"got={r.returncode}")

    cancel_tap = ok_tap.replace(b"# cancelled 0\n", b"# cancelled 1\n")
    r = run_elf("-", ["--expect-zero-cancel"], stdin_bytes=cancel_tap)
    check("neg:zero_cancel", r.returncode == 5, f"got={r.returncode}")

    todo_tap = ok_tap.replace(b"# todo 0\n", b"# todo 1\n")
    r = run_elf("-", ["--expect-zero-todo"], stdin_bytes=todo_tap)
    check("neg:zero_todo", r.returncode == 5, f"got={r.returncode}")

    # SIGTERM negative (assertion failure without SIGTERM)
    bad_sig_tap = (
        "TAP version 13\n"
        "not ok 1 - oops\n"
        "  ---\n"
        "  failureType: 'testCodeFailure'\n"
        "  ...\n"
        "# tests 1\n# pass 0\n# fail 1\n"
        "# cancelled 0\n# skipped 0\n# todo 0\n"
        "# duration_ms 1.5\n"
    ).encode("utf-8")
    r = run_elf("-", ["--check-sigterm"], stdin_bytes=bad_sig_tap)
    check("neg:sigterm_missing", r.returncode == 6, f"got={r.returncode}")

    # SIGTERM positive
    ok_sig_tap = bad_sig_tap.replace(b"failureType: 'testCodeFailure'", b"signal: 'SIGTERM'")
    exp_s, _ = ref_tap(ok_sig_tap, check_sigterm=True)
    r = run_elf("-", ["--expect-fail", "1", "--check-sigterm"], stdin_bytes=ok_sig_tap)
    check("pos:sigterm:rc", r.returncode == 0, f"err={r.stderr!r}")
    check("pos:sigterm:json", json.loads(r.stdout.decode("utf-8")) == exp_s)

    # Usage / missing file / empty input
    r = subprocess.run([ELF], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    check("neg:no_args", r.returncode == 1)
    r = run_elf("/nonexistent/path.tap")
    check("neg:missing_file", r.returncode == 1)
    r = run_elf("-", stdin_bytes=b"")
    check("neg:empty_stdin", r.returncode == 1)

    with tempfile.NamedTemporaryFile(suffix=".tap", delete=False) as tf:
        tf.write(ok_tap)
        tpath = tf.name
    try:
        r = run_elf(tpath, ["--sha256"])
        check("tmpfile:rc", r.returncode == 0)
        check("tmpfile:sha256", json.loads(r.stdout.decode("utf-8"))["sha256"] == hashlib.sha256(ok_tap).hexdigest())
    finally:
        os.unlink(tpath)

    print(f"TAP_PARITY {passed}/{total} PASS")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
