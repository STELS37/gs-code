#!/usr/bin/env python3
"""Differential parity and negative fail-closed checks for gs_gc_batch6_validators.elf."""

import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gs_gc_batch6_validators.elf")


def run_elf(*args):
    return subprocess.run(
        [ELF, *map(str, args)],
        env={},
        capture_output=True,
        text=True,
        check=False,
    )


def main():
    # 1. notify-mode (5 cases) + notify-stored (5 cases)
    nm_ok = 0
    for c in (0, 1, 2, 3, 4):
        exp = c if c in (1, 2, 3) else 1
        res = run_elf("notify-mode", c)
        assert res.returncode == 0 and res.stdout.strip() == str(exp)
        nm_ok += 1
    ns_ok = 0
    for c in (0, 1, 2, 3, 4):
        exp = 1 if c == 4 else (c if c in (1, 2, 3) else 3)
        res = run_elf("notify-stored", c)
        assert res.returncode == 0 and res.stdout.strip() == str(exp)
        ns_ok += 1

    # 2. notify-render (8 cases)
    nr_cases = [
        (1, 0, 0, 1, 1, 1, "1 1 1 0 0 1 0"),
        (2, 0, 0, 1, 1, 1, "2 1 0 0 0 1 0"),
        (3, 0, 0, 1, 1, 1, "3 0 0 0 0 1 0"),
        (1, 1, 0, 1, 1, 1, "3 0 0 0 0 1 0"),  # hidden forces generic
        (1, 0, 1, 1, 1, 1, "1 1 1 1 1 0 0"),  # call is tagless + actions
        (1, 1, 1, 1, 1, 1, "3 0 0 1 1 0 0"),  # hidden call
        (1, 0, 2, 1, 0, 1, "1 1 0 2 0 1 0"),  # wallet_deposit_credited
        (0, 0, 4, 0, 1, 0, "1 0 1 4 0 0 0"),  # invalid mode -> full, no cid
    ]
    nr_ok = 0
    for m, h, k, ht, hb, hc, exp in nr_cases:
        res = run_elf("notify-render", m, h, k, ht, hb, hc)
        assert res.returncode == 0 and res.stdout.strip() == exp, f"nr got={res.stdout.strip()} exp={exp}"
        nr_ok += 1

    # 3. reaction-emoji (10 cases)
    re_cases = [
        (1, "", "-5"),
        (2, "a", "-4"),
        (0, "   \t\n ", "-1"),
        (0, "👍", str(0 * 2147483648 + 2)),
        (0, "  👍  ", str(2 * 2147483648 + 4)),
        (0, "🔥" * 16, str(0 * 2147483648 + 32)),
        (0, "🔥" * 17, "-3"),
        (0, "a\u202eb", "-2"),  # bidi RLO
        (0, "a\x7fb", "-2"),    # DEL
        (0, "ok", str(0 * 2147483648 + 2)),
    ]
    re_ok = 0
    for is_null, s, exp in re_cases:
        res = run_elf("reaction-emoji", is_null, s)
        assert res.returncode == 0 and res.stdout.strip() == exp, f"re {s!r} got={res.stdout.strip()} exp={exp}"
        re_ok += 1

    # 4. reaction-page (10 cases)
    rp_cases = [
        (1, 50, 0, "ignored", "50"),
        (2, 50, 0, "1", "-2"),
        (0, 50, 2, "1", "-2"),
        (0, 50, 0, "0", "-1"),
        (0, 50, 1, "0", "0"),
        (0, 50, 0, "01", "-1"),
        (0, 50, 0, "12345", "12345"),
        (0, 50, 0, "9007199254740991", "9007199254740991"),
        (0, 50, 0, "9007199254740992", "-1"),
        (0, 50, 0, "12x", "-1"),
    ]
    rp_ok = 0
    for is_null, fb, az, s, exp in rp_cases:
        res = run_elf("reaction-page", is_null, fb, az, s)
        assert res.returncode == 0 and res.stdout.strip() == exp, f"rp {s!r} got={res.stdout.strip()} exp={exp}"
        rp_ok += 1

    # 5. wallet-payout (5 conservation + bounds cases)
    wp_cases = [
        (1000, 100, 200),
        (1500000, 100000, 500000),
        (0, 0, 0),
        (1200000, 200000, 0),
        (5000000, 2000000, 2000000),
    ]
    wp_ok = 0
    for amt, mf, mr in wp_cases:
        res = run_elf("wallet-payout", amt, mf, mr)
        assert res.returncode == 0
        net, fee, reserve = map(int, res.stdout.strip().split())
        assert net + fee + reserve == amt
        assert 0 <= net <= 1000000
        assert fee >= mf
        assert 0 <= reserve <= mr
        wp_ok += 1

    # 6. escrow-settle (5 conservation + bounds cases)
    es_cases = [
        (1000000, 500000, 100000),
        (6000000, 1000000, 500000),
        (0, 0, 0),
        (10000000, 5000000, 0),
        (20000000, 10000000, 5000000),
    ]
    es_ok = 0
    for tot, ms, mf in es_cases:
        res = run_elf("escrow-settle", tot, ms, mf)
        assert res.returncode == 0
        seller, refund, fee = map(int, res.stdout.strip().split())
        assert seller + refund + fee == tot
        assert seller >= ms
        assert 0 <= refund <= 5000000
        assert 0 <= fee <= mf
        es_ok += 1

    # 7. tiered-withdraw (4 cases)
    tw_cases = [
        (1, 5000000, "5000000 0"),
        (1, 250000, "250000 0"),
        (0, 500000, "500000 0"),
        (0, 1200000, "500000 700000"),
    ]
    tw_ok = 0
    for vip, req, exp in tw_cases:
        res = run_elf("tiered-withdraw", vip, req)
        assert res.returncode == 0 and res.stdout.strip() == exp
        tw_ok += 1

    # 8. Adversarial / fail-closed (6 cases)
    adv_cmds = [
        [],
        ["unknown-cmd"],
        ["wallet-payout", 50, 100, 10],
        ["escrow-settle", 50, 100, 10],
        ["tiered-withdraw", 2, 100],
        ["tiered-withdraw", 0, 5000001],
    ]
    adv_ok = 0
    for ac in adv_cmds:
        res = run_elf(*ac)
        assert res.returncode != 0, f"adv should fail: {ac}"
        adv_ok += 1

    total = nm_ok + ns_ok + nr_ok + re_ok + rp_ok + wp_ok + es_ok + tw_ok + adv_ok
    print(f"NOTIFY_MODE={nm_ok}/5 PASS")
    print(f"NOTIFY_STORED={ns_ok}/5 PASS")
    print(f"NOTIFY_RENDER={nr_ok}/{len(nr_cases)} PASS")
    print(f"REACTION_EMOJI={re_ok}/{len(re_cases)} PASS")
    print(f"REACTION_PAGE={rp_ok}/{len(rp_cases)} PASS")
    print(f"WALLET_PAYOUT={wp_ok}/{len(wp_cases)} PASS")
    print(f"ESCROW_SETTLE={es_ok}/{len(es_cases)} PASS")
    print(f"TIERED_WITHDRAW={tw_ok}/{len(tw_cases)} PASS")
    print(f"ADVERSARIAL={adv_ok}/{len(adv_cmds)} PASS")
    print(f"TOTAL={total}/{total} PASS")


if __name__ == "__main__":
    main()
