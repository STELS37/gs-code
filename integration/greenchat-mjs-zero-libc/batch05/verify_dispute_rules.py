#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_dispute_rules.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=4/4" in r.stdout, r.stdout + r.stderr

    base = [1, 10, 100, 200, 5000, 1000, 500, -1, -1, 1200, 3600, 1, 1, 0, 5000, 5000, 1, 1, 1, 900]
    cases = [
        (base, 4),                                  # authoritative settled
        (base[:13]+[1]+base[14:], 5),               # authoritative reversed
        (base[:12]+[2]+base[13:], 4),               # payment_provider settled
        (base[:12]+[0]+base[13:], 0),               # state_machine non-authoritative
        (base[:12]+[3]+base[13:], 0),               # user_upload non-authoritative
        (base[:12]+[4]+base[13:], 0),               # ai_extraction non-authoritative
        (base[:7]+[600]+base[8:], 2),               # seller_confirmed_payment
        (base[:8]+[700]+base[9:], 1),               # mutual_cancellation
        (base[:7]+[600, 700]+base[9:], -2),         # conflicting facts
        (base[:6]+[-1]+base[7:11]+[0]+base[12:], 3),# expired unpaid
        (base[:10]+[59]+base[11:], -4),             # invalid policy
        (base[:14]+[4999]+base[15:], -3),           # invalid evidence exp mismatch
        (base[:19]+[1300], -3),                     # future evidence
        (base[:10], -1),                            # short vector
    ]
    parity = 0
    for vec, exp in cases:
        r = run_elf("--evaluate", *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (exp, r.stdout)
        parity += 1

    neg = 0
    for bad in [[], ["--bogus"], ["--evaluate", "x"]]:
        assert run_elf(*bad).returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
