#!/usr/bin/env python3
"""Differential parity and negative fail-closed checks for gs_gc_batch8_validators.elf."""

import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gs_gc_batch8_validators.elf")


def run_elf(*args):
    return subprocess.run(
        [ELF, *map(str, args)],
        env={},
        capture_output=True,
        text=True,
        check=False,
    )


def main():
    # 1. susp-verdict (5 cases)
    sv_cases = [
        ([0, 100, 1, 200, 150], "0"),
        ([1, 100, 0, 0, 150], "2"),
        ([1, 100, 1, 100, 150], "2"),  # stale until <= suspended_at fails closed
        ([1, 100, 1, 200, 150], "1"),
        ([1, 100, 1, 200, 200], "0"),
    ]
    for args, exp in sv_cases:
        res = run_elf("susp-verdict", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 2. susp-reason (5 cases)
    sr_cases = [
        ([10, 0, "   \t "], "0"),
        ([10, 0, "  spam  "], str(2 * 1048576 + 6)),
        ([3, 0, "spam"], "-1"),
        ([3, 1, "  spam  "], str(2 * 1048576 + 5)),
        ([10, 1, "ok"], str(0 * 1048576 + 2)),
    ]
    for args, exp in sr_cases:
        res = run_elf("susp-reason", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 3. conf-url (7 cases)
    cu_cases = [
        ([1, 0, 1, 0, "meet.example.com"], "1 0"),
        ([1, 0, 2, 0, "meet.example.com"], "0 0"),
        ([1, 0, 2, 0, "localhost"], "1 1"),
        ([1, 1, 4, 0, "api.localhost"], "1 1"),
        ([1, 1, 4, 0, "127.0.0.1"], "1 1"),
        ([1, 1, 4, 0, "[::1]"], "1 1"),
        ([1, 1, 3, 1, "localhost"], "0 1"),  # creds rejected
    ]
    for args, exp in cu_cases:
        res = run_elf("conf-url", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 4. conf-ttl (6 cases)
    ct_cases = [
        ([0, 1, 1, 1000, 60], "0 1"),
        ([1, 0, 1, 1000, 60], "0 2"),
        ([1, 1, 0, 1000, 60], "0 3"),
        ([1, 1, 1, 1000, 901], "0 4"),
        ([1, 1, 1, 1000, 10], "1 0 30 995 1030"),
        ([1, 1, 1, 1000, 300], "1 0 300 995 1300"),
    ]
    for args, exp in ct_cases:
        res = run_elf("conf-ttl", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 5. device-label (7 cases)
    dl_cases = [
        ("", "Unknown device"),
        ("  unknown  ", "Unknown device"),
        ("GreenChat iPhone 16", "Green Chat on iOS"),
        ("Mozilla/5.0 (X11; Linux x86_64) Chrome/130", "Chrome on Linux"),
        ("Firefox macOS", "Firefox on macOS"),
        ("Android", "Android"),
        ("a" * 80, "a" * 64),
    ]
    for raw, exp in dl_cases:
        res = run_elf("device-label", raw)
        assert res.returncode == 0 and res.stdout.strip() == exp, f"dl {raw!r} got={res.stdout.strip()!r} exp={exp!r}"

    # 6. Adversarial (4 cases)
    adv_cmds = [
        [],
        ["unknown-cmd"],
        ["susp-verdict", "bad"],
        ["conf-ttl", 1],
    ]
    for ac in adv_cmds:
        res = run_elf(*ac)
        assert res.returncode != 0

    total = len(sv_cases) + len(sr_cases) + len(cu_cases) + len(ct_cases) + len(dl_cases) + len(adv_cmds)
    print(f"SUSP_VERDICT={len(sv_cases)}/{len(sv_cases)} PASS")
    print(f"SUSP_REASON={len(sr_cases)}/{len(sr_cases)} PASS")
    print(f"CONF_URL={len(cu_cases)}/{len(cu_cases)} PASS")
    print(f"CONF_TTL={len(ct_cases)}/{len(ct_cases)} PASS")
    print(f"DEVICE_LABEL={len(dl_cases)}/{len(dl_cases)} PASS")
    print(f"ADVERSARIAL={len(adv_cmds)}/{len(adv_cmds)} PASS")
    print(f"TOTAL={total}/{total} PASS")


if __name__ == "__main__":
    main()
