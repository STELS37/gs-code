#!/usr/bin/env python3
"""Differential parity and negative fail-closed checks for gs_gc_batch7_validators.elf."""

import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gs_gc_batch7_validators.elf")


def run_elf(*args):
    return subprocess.run(
        [ELF, *map(str, args)],
        env={},
        capture_output=True,
        text=True,
        check=False,
    )


def main():
    # 1. og-key-id (5 cases)
    kid_cases = [
        ("A" * 43, "1 0"),
        ("aB0-_" * 8 + "xyz", "1 0"),
        ("A" * 42, "0 0"),
        ("A" * 44, "0 0"),
        ("A" * 42 + "+", "0 0"),
    ]
    for s, exp in kid_cases:
        res = run_elf("og-key-id", s)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 2. og-b64 (6 cases)
    b64_cases = [
        ("YWJj", "1 0"),
        ("YQ==", "1 0"),
        ("YWI=", "1 0"),
        ("Y===", "0 1"),
        ("abc", "0 1"),
        ("YWJ!", "0 1"),
    ]
    for s, exp in b64_cases:
        res = run_elf("og-b64", s)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 3. og-binding (6 cases)
    bind_cases = [
        ([1, 1, 1, 0, 0, 1, 100, 200, 300], "1 0"),
        ([0, 1, 1, 0, 0, 1, 100, 200, 300], "0 1"),
        ([1, 0, 1, 0, 0, 1, 100, 200, 300], "0 2"),
        ([1, 1, 1, 1, 0, 1, 100, 200, 300], "0 3"),
        ([1, 1, 1, 0, 0, 1, 200, 250, 200], "0 4"),
        ([1, 1, 1, 0, 0, 1, 100, 400, 300], "0 5"),
    ]
    for args, exp in bind_cases:
        res = run_elf("og-binding", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 4. ut-san (4 cases)
    san_cases = [
        ("hello", "hello"),
        ("a\u202eb\u2066c", "abc"),
        ("x\x7fy\x0bz", "xyz"),
        ("ok\t\n!", "ok\t\n!"),
    ]
    for s, exp in san_cases:
        res = run_elf("ut-san", s)
        assert res.returncode == 0 and res.stdout == exp + "\n"

    # 5. ut-surr (5 cases)
    surr_cases = [
        ([65, 66], "0"),
        ([55357, 56397], "0"),
        ([55357], "1"),
        ([56397], "1"),
        ([55357, 65], "1"),
    ]
    for units, exp in surr_cases:
        res = run_elf("ut-surr", *units)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 6. ut-trunc (4 cases)
    trunc_cases = [
        (0, [65, 66], "0"),
        (5, [65, 66], "2"),
        (2, [65, 55357, 56397, 66], "3"),
        (1, [55357, 56397, 66], "2"),
    ]
    for mx, units, exp in trunc_cases:
        res = run_elf("ut-trunc", mx, *units)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 7. sc-media (6 cases)
    scm_cases = [
        ([0, 1, 1, 1, 1, 1000, 1, 1000, 0, 0, 0, 0, 0], "1 0"),
        ([1, 2, 2, 1, 1, 1000, 1, 1000, 1, 1, 1000, 1, 1], "0 1"),
        ([0, 1, 1, 1, 1, 21, 1, 1, 0, 0, 0, 0, 0], "0 9"),
        ([1, 1, 2, 1, 1, 1080, 1, 1920, 1, 1, 180001, 1, 1], "0 15"),
        ([1, 1, 2, 1, 1, 1080, 1, 1920, 1, 1, 30000, 0, 0], "0 16"),
        ([2, 1, 2, 1, 1, 1080, 1, 1920, 1, 1, 60001, 0, 0], "0 17"),
    ]
    for args, exp in scm_cases:
        res = run_elf("sc-media", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 8. sc-aud (5 cases)
    sca_cases = [
        ([1, 1, 10, 1, 20, 1, 0, 1], "1"),
        ([2, 1, 10, 1, 20, 1, 0, 1], "0"),
        ([2, 1, 10, 1, 20, 1, 1, 1], "1"),
        ([2, 1, 10, 1, 10, 1, 0, 1], "1"),
        ([1, 1, 10, 1, 20, 1, 1, 0], "0"),
    ]
    for args, exp in sca_cases:
        res = run_elf("sc-aud", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 9. sc-story (3 cases)
    scs_cases = [
        ([1, 1000, 1, 87399], "1 87400 1"),
        ([1, 1000, 1, 87400], "1 87400 0"),
        ([0, 1000, 1, 1000], "0 0 0"),
    ]
    for args, exp in scs_cases:
        res = run_elf("sc-story", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 10. Adversarial (4 cases)
    adv_cmds = [
        [],
        ["unknown-cmd"],
        ["ut-surr", 70000],
        ["sc-media", 0],
    ]
    for ac in adv_cmds:
        res = run_elf(*ac)
        assert res.returncode != 0

    total = (
        len(kid_cases) + len(b64_cases) + len(bind_cases) +
        len(san_cases) + len(surr_cases) + len(trunc_cases) +
        len(scm_cases) + len(sca_cases) + len(scs_cases) + len(adv_cmds)
    )
    print(f"OG_KEY_ID={len(kid_cases)}/{len(kid_cases)} PASS")
    print(f"OG_B64={len(b64_cases)}/{len(b64_cases)} PASS")
    print(f"OG_BINDING={len(bind_cases)}/{len(bind_cases)} PASS")
    print(f"UT_SAN={len(san_cases)}/{len(san_cases)} PASS")
    print(f"UT_SURR={len(surr_cases)}/{len(surr_cases)} PASS")
    print(f"UT_TRUNC={len(trunc_cases)}/{len(trunc_cases)} PASS")
    print(f"SC_MEDIA={len(scm_cases)}/{len(scm_cases)} PASS")
    print(f"SC_AUD={len(sca_cases)}/{len(sca_cases)} PASS")
    print(f"SC_STORY={len(scs_cases)}/{len(scs_cases)} PASS")
    print(f"ADVERSARIAL={len(adv_cmds)}/{len(adv_cmds)} PASS")
    print(f"TOTAL={total}/{total} PASS")


if __name__ == "__main__":
    main()
