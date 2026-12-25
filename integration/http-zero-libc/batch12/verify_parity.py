#!/usr/bin/env python3
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch12_validators.elf")
EMPTY_ENV = {"PATH": ""}

def run(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=EMPTY_ENV, capture_output=True, text=True)

def expect_eq(name, args, expected):
    r = run(args)
    if r.returncode != 0 or r.stdout.strip() != str(expected):
        print(f"FAIL {name}: rc={r.returncode} stdout={r.stdout!r} stderr={r.stderr!r} expected={expected!r}")
        sys.exit(1)

def expect_fail(name, args, rc=2):
    r = run(args)
    if r.returncode != rc:
        print(f"FAIL {name}: rc={r.returncode} expected_rc={rc} stdout={r.stdout!r} stderr={r.stderr!r}")
        sys.exit(1)

def main():
    # 1. economic-policy.gs parity
    ep_cases = [
        (["ep-env", 0, 0, 1, 500], "80"),
        (["ep-env", 0, 1, 1, 250], "250"),
        (["ep-env", 0, 1, 1, 10000], "80"),
        (["ep-env", 1, 1, 1, 10], "0"),
        (["ep-env", 2, 0, 0, 0], "5000"),
        (["ep-env", 3, 1, 1, 450], "450"),
        (["ep-env", 6, 0, 0, 0], "0"),
        (["ep-env", 7, 1, 1, 10001], "300"),
        (["ep-markup", " 2500 "], "2500"),
        (["ep-markup", "10001"], "5000"),
        (["ep-markup", "abc"], "5000"),
        (["ep-markup", ""], "5000"),
        (["ep-markup", "00001"], "1"),
        (["ep-par", 1, 2], "0 1"),
        (["ep-par", 3, 1], "1 1"),
        (["ep-par", 2, 3], "1 0"),
        (["ep-par", 1, 0], "0 0"),
    ]
    for i, (args, exp) in enumerate(ep_cases):
        expect_eq(f"ep_{i}", args, exp)
    print(f"ECONOMIC_POLICY={len(ep_cases)}/{len(ep_cases)} PASS")

    # 2. external-market-quote-policy.gs parity
    qp_cases = [
        (["quote-policy", 10, 20, 30, 100, 60], "0"),
        (["quote-policy", -1, 20, 30, 100, 60], "1"),
        (["quote-policy", 5001, 0, 0, 100, 60], "1"),
        (["quote-policy", 10, 20, 30, 0, 60], "2"),
        (["quote-policy", 10, 20, 30, 100, 3601], "3"),
        (["quote-policy", 0, 0, 0, 100, 60], "4"),
        (["quote-policy", 5000, 5000, 0, 100, 60], "4"),
        (["quote-book", 100, 60, 1000, 990, 10000, 10050], "0"),
        (["quote-book", 100, 60, -1, 0, 10000, 10050], "5"),
        (["quote-book", 100, 60, 1000, 1001, 10000, 10050], "6"),
        (["quote-book", 100, 60, 1000, 900, 10000, 10050], "7"),
        (["quote-book", 100, 60, 1000, 990, 0, 10050], "8"),
        (["quote-book", 100, 60, 1000, 990, 10060, 10050], "9"),
        (["quote-book", 100, 60, 1000, 990, 10000, 10200], "10"),
    ]
    for i, (args, exp) in enumerate(qp_cases):
        expect_eq(f"qp_{i}", args, exp)
    print(f"QUOTE_POLICY={len(qp_cases)}/{len(qp_cases)} PASS")

    # 3. dex-spot-costs.gs parity
    base = [100000, 30, 100000, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 100, 50, 20, 1000, 500, 1]
    # expected_fee = ceil(100000*30/10000) = 300
    # canon = 300 - 50 = 250; alloc = ceil(300*500/10000) = 15 => earmarked = 250
    # swap_nat = 1000000; net_u = 1000000; partner_u = 20 + ceil(300*1000/10000) = 50; infra = 50
    # total = 1000000 + 0 + 0 + 50 + 50 + 250 = 1000350
    bad_class = list(base); bad_class[19] = 4
    bad_app = list(base); bad_app[5] = 1  # app0GasLimit == 0
    stable_case = list(base); stable_case[19] = 2  # canon = 0, alloc = 15
    dex_cases = [
        (["dex-earmarked"] + base, "250"),
        (["dex-total"] + base, "1000350"),
        (["dex-earmarked"] + stable_case, "15"),
        (["dex-total"] + stable_case, "1000115"),
        (["dex-earmarked"] + bad_class, "-1"),
        (["dex-total"] + bad_app, "-1"),
    ]
    for i, (args, exp) in enumerate(dex_cases):
        expect_eq(f"dex_{i}", args, exp)
    print(f"DEX_COSTS={len(dex_cases)}/{len(dex_cases)} PASS")

    # 4. message-request-contract.gs parity
    msg_cases = [
        (["msg-kind-mime", "photo", "IMAGE/png"], "0"),
        (["msg-kind-mime", "photo", "video/mp4"], "1"),
        (["msg-kind-mime", "video", "audio/ogg"], "2"),
        (["msg-kind-mime", "voice", "text/plain"], "3"),
        (["msg-kind-mime", "audio", "image/jpeg"], "4"),
        (["msg-kind-mime", "text", ""], "0"),
        (["msg-phys-kind", "note"], "1"),
        (["msg-phys-kind", "contact"], "1"),
        (["msg-phys-kind", "location"], "1"),
        (["msg-phys-kind", "audio"], "2"),
        (["msg-phys-kind", "photo"], "0"),
        (["msg-token-bounds", "  abc  ", 0], str(2 * 1048576 + 5)),
        (["msg-token-bounds", "\u00a0\ufeff", 0], "0"),
        (["msg-token-bounds", "\u00a0\ufeff", 1], "-1"),
        (["msg-token-bounds", "a" * 64, 1], "64"),
        (["msg-token-bounds", "a" * 65, 1], "-1"),
    ]
    for i, (args, exp) in enumerate(msg_cases):
        expect_eq(f"msg_{i}", args, exp)
    print(f"MSG_CONTRACT={len(msg_cases)}/{len(msg_cases)} PASS")

    # 5. Adversarial / negative fail-closed tests
    expect_fail("no_args", [])
    expect_fail("unknown_cmd", ["unknown"])
    expect_fail("bad_argc_dex", ["dex-total", 1, 2])
    expect_fail("bad_int_qp", ["quote-policy", "xyz", 1, 1, 1, 1])
    print("ADVERSARIAL=4/4 PASS")

    total = len(ep_cases) + len(qp_cases) + len(dex_cases) + len(msg_cases) + 4
    print(f"TOTAL={total}/{total} PASS")

if __name__ == "__main__":
    main()
