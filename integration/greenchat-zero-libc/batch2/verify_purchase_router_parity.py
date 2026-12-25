#!/usr/bin/env python3
"""Differential parity suite for gs_greenchat_purchase_router.elf against purchase_router.ts logic."""
import os
import random
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_purchase_router.elf")
BP = 10_000

KEYS = [
    "available", "capability", "rail",
    "intentPayAsset", "intentRecvAsset", "routePayAsset", "routeRecvAsset",
    "intentPayAmount", "routePayAmount", "routeRecvAmount",
    "quotedAt", "expiresAt", "etaSec",
    "confBp", "liqBp", "riskBp", "slipBp",
    "nowSec", "minValSec",
    "intentMinRecv", "intentMaxSlip", "intentMaxRisk", "intentMinConf", "intentMinLiq",
    "stepRail", "stepPayAmount", "stepRecvAmount", "stepMinRecv",
    "stepAvail", "stepCap", "stepExpiresAt", "stepReplaySafe",
]


def base_case(**over):
    d = dict(
        available=1, capability=1, rail=1,
        intentPayAsset=1, intentRecvAsset=2, routePayAsset=1, routeRecvAsset=2,
        intentPayAmount=100000, routePayAmount=100000, routeRecvAmount=50000,
        quotedAt=1000, expiresAt=1100, etaSec=12,
        confBp=9500, liqBp=8500, riskBp=500, slipBp=150,
        nowSec=1020, minValSec=15,
        intentMinRecv=49000, intentMaxSlip=200, intentMaxRisk=1000,
        intentMinConf=8000, intentMinLiq=7000,
        stepRail=1, stepPayAmount=100000, stepRecvAmount=50000, stepMinRecv=49500,
        stepAvail=1, stepCap=1, stepExpiresAt=1100, stepReplaySafe=1,
    )
    d.update(over)
    return d


def oracle(c):
    if c["available"] != 1: return 1
    if c["capability"] != 1: return 2
    if c["rail"] not in (1, 2, 3): return 3
    if c["routePayAsset"] != c["intentPayAsset"] or c["routeRecvAsset"] != c["intentRecvAsset"]: return 4
    if c["routePayAmount"] != c["intentPayAmount"] or c["routePayAmount"] <= 0: return 5
    if (c["routePayAmount"] <= 0 or c["routeRecvAmount"] <= 0 or
        c["quotedAt"] < 0 or c["expiresAt"] < c["quotedAt"] or c["etaSec"] < 0 or
        not (0 <= c["confBp"] <= BP) or not (0 <= c["liqBp"] <= BP) or
        not (0 <= c["riskBp"] <= BP) or not (0 <= c["slipBp"] <= BP)): return 6
    if c["quotedAt"] > c["nowSec"] or c["expiresAt"] <= c["nowSec"]: return 7
    if c["expiresAt"] - c["nowSec"] < c["minValSec"]: return 8
    if c["routeRecvAmount"] < c["intentMinRecv"]: return 5
    if (c["stepRail"] not in (1, 2, 3) or c["stepRail"] != c["rail"] or
        c["stepPayAmount"] <= 0 or c["stepRecvAmount"] <= 0 or c["stepMinRecv"] <= 0 or
        c["stepMinRecv"] > c["stepRecvAmount"] or
        c["stepPayAmount"] != c["routePayAmount"] or
        c["stepRecvAmount"] != c["routeRecvAmount"]): return 9
    if c["stepMinRecv"] < c["intentMinRecv"]: return 5
    loss = c["stepRecvAmount"] - c["stepMinRecv"]
    implied = 0 if c["stepMinRecv"] >= c["stepRecvAmount"] else (loss * BP + c["stepRecvAmount"] - 1) // c["stepRecvAmount"]
    if c["slipBp"] < implied: return 6
    if c["slipBp"] > c["intentMaxSlip"]: return 10
    if c["riskBp"] > c["intentMaxRisk"]: return 11
    if c["confBp"] < c["intentMinConf"]: return 12
    if c["liqBp"] < c["intentMinLiq"]: return 13
    if c["stepAvail"] != 1: return 14
    if c["stepCap"] != 1: return 15
    if c["stepExpiresAt"] < 0: return 9
    if c["stepExpiresAt"] <= c["nowSec"] or c["stepExpiresAt"] - c["nowSec"] < c["minValSec"]: return 16
    if c["stepExpiresAt"] < c["expiresAt"]: return 9
    if c["stepReplaySafe"] != 1: return 17
    return 0


def run_elf(payload: str, expect_ok=True):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, "--eval"],
        input=payload.encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if expect_ok and p.returncode != 0:
        raise AssertionError(f"rc={p.returncode}: {p.stderr.decode()}")
    if not expect_ok and p.returncode == 0:
        raise AssertionError(f"expected failure for {payload!r}")
    return p


def main():
    targeted = [
        base_case(),
        base_case(available=0),
        base_case(capability=0),
        base_case(rail=4),
        base_case(routePayAsset=3),
        base_case(routeRecvAsset=4),
        base_case(routePayAmount=99999),
        base_case(confBp=10001),
        base_case(quotedAt=1021),
        base_case(expiresAt=1020),
        base_case(expiresAt=1034),
        base_case(routeRecvAmount=48999),
        base_case(stepRail=2),
        base_case(stepMinRecv=48999),
        base_case(slipBp=99),
        base_case(slipBp=201),
        base_case(riskBp=1001),
        base_case(confBp=7999),
        base_case(liqBp=6999),
        base_case(stepAvail=0),
        base_case(stepCap=0),
        base_case(stepExpiresAt=1034),
        base_case(stepExpiresAt=1099),
        base_case(stepReplaySafe=0),
    ]
    rng = random.Random(0x29A7C311)
    fuzz = []
    for _ in range(100):
        over = {}
        if rng.random() < 0.1: over["available"] = 0
        if rng.random() < 0.1: over["capability"] = 0
        if rng.random() < 0.1: over["rail"] = rng.choice([0, 4])
        if rng.random() < 0.1: over["expiresAt"] = rng.choice([1019, 1030, 1050, 1100, 1200])
        if rng.random() < 0.2: over["slipBp"] = rng.choice([50, 100, 150, 200, 250])
        if rng.random() < 0.2: over["stepMinRecv"] = rng.choice([48500, 49000, 49500, 50000, 50001])
        if rng.random() < 0.1: over["stepReplaySafe"] = 0
        if rng.random() < 0.1: over["riskBp"] = rng.choice([0, 500, 1000, 1001])
        if rng.random() < 0.1: over["confBp"] = rng.choice([7999, 8000, 10000, 10001])
        if rng.random() < 0.1: over["liqBp"] = rng.choice([6999, 7000, 9000])
        fuzz.append(base_case(**over))

    lines = []
    expected = []
    for c in targeted + fuzz:
        lines.append("A " + " ".join(str(c[k]) for k in KEYS))
        expected.append(f"RC {oracle(c)}")

    win_cases = [
        (10000, 10000, 50, 1),
        (10000, 9950, 50, 1),
        (10000, 9949, 50, 0),
        (10**15, 10**15 - 5 * 10**12, 50, 1),
        (10**15, 10**15 - 5 * 10**12 - 1, 50, 0),
    ]
    for best, recv, win, ans in win_cases:
        lines.append(f"W {best} {recv} {win}")
        expected.append(f"WIN {ans}")

    got = run_elf("\n".join(lines) + "\n", expect_ok=True).stdout.decode("utf-8").splitlines()
    if got != expected:
        raise AssertionError(f"mismatch len={len(got)}/{len(expected)}")

    neg_cases = [
        "BADOP 1 2\n",
        "A 1 2 3\n",
        "A " + " ".join(["notanint"] * 32) + "\n",
        "W 100 50\n",
        "W 100 50 abc\n",
    ]
    for nc in neg_cases:
        run_elf(nc, expect_ok=False)

    total = len(targeted) + len(fuzz) + len(win_cases) + len(neg_cases)
    print(f"GREENCHAT_PURCHASE_ROUTER_PARITY_PASS={total}/{total}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
