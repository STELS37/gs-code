#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_dispute_rules.elf
vs. exact Python reference port of /srv/projects/green_chat/server/src/core/dispute_rules.ts.
Runs the ELF under env -i PATH=''.
"""
import json
import os
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_dispute_rules.elf")
MAX_SAFE = 9007199254740991


def ref_code(req):
    (
        case_id, escrow_id, buyer_id, seller_id, exp_amt,
        deadline, marked_paid, seller_conf, mutual_cancel,
        now, obj_win, has_ev, ev_src, ev_st, ev_exp, ev_obs, ev_recip, ev_sender, ev_win, ev_at
    ) = req

    def pos_id(v):
        return 0 < v <= MAX_SAFE

    def unix_sec(v):
        return 0 <= v <= MAX_SAFE

    if not pos_id(case_id) or not pos_id(escrow_id) or not pos_id(buyer_id) or not pos_id(seller_id):
        return -1
    if buyer_id == seller_id or exp_amt <= 0 or not unix_sec(deadline):
        return -1
    for v in (marked_paid, seller_conf, mutual_cancel):
        if v != -1 and not unix_sec(v):
            return -1
    if has_ev == 1:
        if ev_src not in range(5) or ev_st not in range(4):
            return -3
        if ev_exp <= 0 or ev_exp != exp_amt:
            return -3
        if ev_obs != -1 and ev_obs < 0:
            return -3
        if ev_recip not in (-1, 0, 1) or ev_sender not in (-1, 0, 1) or ev_win not in (-1, 0, 1):
            return -3
        if not unix_sec(ev_at):
            return -3
    if not unix_sec(now):
        return -1
    if obj_win < 60 or obj_win > 86400:
        return -4
    if mutual_cancel != -1 and seller_conf != -1:
        return -2
    for v in (marked_paid, seller_conf, mutual_cancel):
        if v != -1 and v > now:
            return -1
    if has_ev == 1 and ev_at > now:
        return -3

    if mutual_cancel != -1:
        return 1
    if seller_conf != -1:
        return 2
    auth = ev_src in (1, 2)
    auth_sig = (has_ev == 1) and auth and (ev_st in (0, 1))
    if marked_paid == -1 and now >= deadline and not auth_sig:
        return 3
    if has_ev != 1 or not auth:
        return 0

    code = 0
    if ev_st == 0 and ev_obs == exp_amt and ev_recip == 1 and ev_sender == 1 and ev_win == 1:
        code = 4
    elif ev_st == 1 and ev_obs == exp_amt and ev_recip == 1 and ev_sender == 1 and ev_win == 1:
        code = 5
    if code == 0:
        return 0
    if now > MAX_SAFE - obj_win:
        return -1
    return code


def run_elf(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def base(**over):
    r = [1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900]
    for k, v in over.items():
        r[int(k[1:])] = v
    return r


def main():
    cases = [
        base(i0=0),
        base(i3=100),
        base(i4=0),
        base(i6=2000),
        base(i7=1000, i8=1100),
        base(i10=59),
        base(i10=86401),
        base(i11=1, i12=9),
        base(i11=1, i14=49999),
        base(i11=1, i19=1600),
        base(i8=1200),
        base(i7=1200),
        base(i6=-1, i9=1000),
        base(i6=-1, i9=999),
        base(i6=-1, i9=2000, i11=1, i12=1, i13=0, i16=0),
        base(i6=-1, i9=2000, i11=1, i12=4, i13=0),
        base(i6=900, i9=2000, i11=1, i12=3, i13=0),
        base(i6=900, i9=2000, i11=1, i12=4, i13=0),
        base(i6=900, i9=2000, i11=1, i12=1, i13=0),
        base(i6=900, i9=2000, i11=1, i12=2, i13=1),
        base(i6=900, i9=2000, i11=1, i12=1, i13=0, i15=49999),
        base(i6=900, i9=2000, i11=1, i12=1, i13=0, i17=0),
        base(i6=900, i9=2000, i11=1, i12=1, i13=0, i18=-1),
        base(i6=900, i9=MAX_SAFE - 1, i10=60, i11=1, i12=1, i13=0),
        base(i6=900, i9=MAX_SAFE - 60, i10=60, i11=1, i12=1, i13=0),
    ]

    # Deterministic fuzzing (same seed as verify-dispute-rules.mjs, 100 cases)
    seed = 0x1337C0DE
    def nxt(m):
        nonlocal seed
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        return seed % m

    for _ in range(100):
        now = 1000 + nxt(2000)
        deadline = 500 + nxt(2500)
        has_ev = nxt(2)
        ev_src = nxt(5)
        ev_st = nxt(4)
        exp_amt = 1000 + nxt(50000)
        ev_obs = -1 if nxt(3) == 0 else (exp_amt if nxt(2) == 0 else exp_amt - 1)
        cases.append([
            1 + nxt(100), 1 + nxt(100), 1 + nxt(10), 20 + nxt(10), exp_amt,
            deadline,
            -1 if nxt(2) == 0 else nxt(now + 50),
            nxt(now + 1) if nxt(5) == 0 else -1,
            nxt(now + 1) if nxt(5) == 0 else -1,
            now,
            60 + nxt(86341),
            has_ev, ev_src, ev_st, exp_amt, ev_obs,
            nxt(3) - 1, nxt(3) - 1, nxt(3) - 1, nxt(now + 50),
        ])

    checked = 0
    for idx, req in enumerate(cases):
        exp = ref_code(req)
        p = run_elf(["--eval"] + [str(x) for x in req])
        d = json.loads(p.stdout)
        if exp < 0:
            assert p.returncode == 2, f"case {idx}: expected rc=2, got {p.returncode}"
            assert d["ok"] is False and d["code"] == exp, f"case {idx}: got {d} exp {exp}"
        else:
            assert p.returncode == 0, f"case {idx}: expected rc=0, got {p.returncode}"
            assert d["ok"] is True and d["code"] == exp, f"case {idx}: got {d} exp {exp}"
        checked += 1

    # Negative CLI fail-closed checks (6 cases)
    neg = [
        [],
        ["--bad"],
        ["--eval", "1", "2"],
        ["--eval"] + ["xyz"] + ["0"] * 19,
        ["--eval"] + [str(x) for x in base(i10=10)],
        ["--eval"] + [str(x) for x in base(i11=1, i12=5)],
    ]
    for args in neg:
        p = run_elf(args)
        assert p.returncode == 2, f"neg {args}: expected rc=2, got {p.returncode}"
        checked += 1

    print(f"GREENCHAT_DISPUTE_RULES_PARITY_PASS={checked}/{checked}")


if __name__ == "__main__":
    main()
