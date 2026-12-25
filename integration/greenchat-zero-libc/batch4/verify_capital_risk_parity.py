#!/usr/bin/env python3
"""Differential parity suite for gs_greenchat_capital_risk_gates.elf against capital_risk_gates.ts."""
import os
import random
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_capital_risk_gates.elf")
BPS = 10_000


def base_req(**over):
    d = dict(
        max_total_bp=5000, max_prov_bp=3000, max_net_bp=3500, max_strat_bp=2000,
        max_single_nano=100000, max_strat_principal_nano=150000,
        max_risk_score=40, allowed_mask=0x07,
        protected_liability=1000000, conservative_deployable=200000, currently_deployed=100000,
        prov_exp=50000, net_exp=60000, strat_exp=20000,
        risk_class=1, risk_score=25,
        prov_elig=1, strat_elig=1, prov_ready=1, strat_ready=1, evidence_fresh=1, reconcile_ok=1,
        allocation_nano=50000, asset_match=1,
    )
    d.update(over)
    return d


KEYS = [
    "max_total_bp", "max_prov_bp", "max_net_bp", "max_strat_bp",
    "max_single_nano", "max_strat_principal_nano", "max_risk_score", "allowed_mask",
    "protected_liability", "conservative_deployable", "currently_deployed",
    "prov_exp", "net_exp", "strat_exp", "risk_class", "risk_score",
    "prov_elig", "strat_elig", "prov_ready", "strat_ready", "evidence_fresh", "reconcile_ok",
    "allocation_nano", "asset_match",
]


def oracle(r):
    mask = 0
    if r["protected_liability"] == 0: mask |= 1 << 0
    if r["prov_elig"] != 1: mask |= 1 << 1
    if r["strat_elig"] != 1: mask |= 1 << 2
    if r["prov_ready"] != 1: mask |= 1 << 3
    if r["strat_ready"] != 1: mask |= 1 << 4
    if r["evidence_fresh"] != 1: mask |= 1 << 5
    if r["reconcile_ok"] != 1: mask |= 1 << 6
    if r["prov_exp"] > r["currently_deployed"]: mask |= 1 << 7
    if r["net_exp"] > r["currently_deployed"]: mask |= 1 << 8
    if r["strat_exp"] > r["currently_deployed"]: mask |= 1 << 9
    if r["strat_exp"] > r["prov_exp"]: mask |= 1 << 10
    if r["strat_exp"] > r["net_exp"]: mask |= 1 << 11
    if r["risk_class"] >= 4: mask |= 1 << 12
    elif (r["allowed_mask"] & (1 << r["risk_class"])) == 0: mask |= 1 << 13
    if r["risk_score"] > r["max_risk_score"]: mask |= 1 << 14

    liab = r["protected_liability"]
    t_cap = liab * r["max_total_bp"] // BPS
    p_cap = liab * r["max_prov_bp"] // BPS
    n_cap = liab * r["max_net_bp"] // BPS
    s_cap = min(liab * r["max_strat_bp"] // BPS, r["max_strat_principal_nano"])
    lim = min(
        r["conservative_deployable"],
        max(0, t_cap - r["currently_deployed"]),
        max(0, p_cap - r["prov_exp"]),
        max(0, n_cap - r["net_exp"]),
        max(0, s_cap - r["strat_exp"]),
        r["max_single_nano"],
    )
    pt = r["currently_deployed"] + r["allocation_nano"]
    pp = r["prov_exp"] + r["allocation_nano"]
    pn = r["net_exp"] + r["allocation_nano"]
    ps = r["strat_exp"] + r["allocation_nano"]

    def exc(exp, cap_bp):
        return (exp > 0) if liab == 0 else (exp * BPS > liab * cap_bp)

    if r["allocation_nano"] > r["conservative_deployable"]: mask |= 1 << 15
    if r["allocation_nano"] > r["max_single_nano"]: mask |= 1 << 16
    if ps > r["max_strat_principal_nano"]: mask |= 1 << 17
    if exc(pt, r["max_total_bp"]): mask |= 1 << 18
    if exc(pp, r["max_prov_bp"]): mask |= 1 << 19
    if exc(pn, r["max_net_bp"]): mask |= 1 << 20
    if exc(ps, r["max_strat_bp"]): mask |= 1 << 21

    elig = 1 if (mask == 0 and r["allocation_nano"] <= lim) else 0
    slim = lim if mask == 0 else 0
    if liab == 0:
        return f"{elig} {mask} {slim} - - - -"
    return f"{elig} {mask} {slim} {pt * BPS // liab} {pp * BPS // liab} {pn * BPS // liab} {ps * BPS // liab}"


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
        base_req(),
        base_req(protected_liability=0),
        base_req(prov_elig=0),
        base_req(strat_elig=0),
        base_req(prov_ready=0),
        base_req(strat_ready=0),
        base_req(evidence_fresh=0),
        base_req(reconcile_ok=0),
        base_req(prov_exp=110000),
        base_req(net_exp=110000),
        base_req(strat_exp=110000),
        base_req(strat_exp=55000, prov_exp=50000),
        base_req(strat_exp=65000, net_exp=60000),
        base_req(risk_class=4),
        base_req(risk_class=5),
        base_req(risk_class=6),
        base_req(risk_class=3),
        base_req(risk_score=41),
        base_req(allocation_nano=200001),
        base_req(allocation_nano=100001),
        base_req(max_strat_principal_nano=60000),
        base_req(max_total_bp=1200),
        base_req(max_prov_bp=800),
        base_req(max_net_bp=900),
        base_req(max_strat_bp=500),
    ]
    rng = random.Random(202612254)
    fuzz = []
    for _ in range(100):
        over = dict(
            protected_liability=rng.choice([0, 500000, 1000000, 5000000]),
            conservative_deployable=rng.choice([0, 50000, 200000, 1000000]),
            currently_deployed=rng.choice([0, 50000, 100000, 400000]),
            prov_exp=rng.choice([0, 25000, 50000, 120000]),
            net_exp=rng.choice([0, 25000, 60000, 120000]),
            strat_exp=rng.choice([0, 20000, 60000, 120000]),
            risk_class=rng.randint(0, 6),
            risk_score=rng.choice([0, 25, 40, 41, 100]),
            prov_elig=rng.choice([0, 1, 1, 1]),
            strat_elig=rng.choice([0, 1, 1, 1]),
            prov_ready=rng.choice([0, 1, 1, 1]),
            strat_ready=rng.choice([0, 1, 1, 1]),
            evidence_fresh=rng.choice([0, 1, 1, 1]),
            reconcile_ok=rng.choice([0, 1, 1, 1]),
            allocation_nano=rng.choice([1, 50000, 100000, 250000]),
        )
        fuzz.append(base_req(**over))

    lines = ["C " + " ".join(str(c[k]) for k in KEYS) for c in targeted + fuzz]
    exp = [oracle(c) for c in targeted + fuzz]
    got = run_elf("\n".join(lines) + "\n", expect_ok=True).stdout.decode("utf-8").splitlines()
    if got != exp:
        for i, (g, e) in enumerate(zip(got, exp)):
            if g != e:
                raise AssertionError(f"case {i} mismatch:\nGOT={g}\nEXP={e}")
        raise AssertionError(f"len mismatch {len(got)} vs {len(exp)}")

    neg_cases = [
        "BAD 1\n",
        "C 1 2 3\n",
        "C " + " ".join(str(base_req(asset_match=0)[k]) for k in KEYS) + "\n",
        "C " + " ".join(str(base_req(max_total_bp=10001)[k]) for k in KEYS) + "\n",
        "C " + " ".join(str(base_req(allocation_nano=0)[k]) for k in KEYS) + "\n",
        "C " + " ".join(str(base_req(risk_score=101)[k]) for k in KEYS) + "\n",
    ]
    for nc in neg_cases:
        run_elf(nc, expect_ok=False)

    total = len(targeted) + len(fuzz) + len(neg_cases)
    print(f"GREENCHAT_CAPITAL_RISK_PARITY_PASS={total}/{total}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
