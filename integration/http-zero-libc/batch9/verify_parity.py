#!/usr/bin/env python3
"""Differential parity and negative fail-closed checks for gs_gc_batch9_validators.elf."""

import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gs_gc_batch9_validators.elf")


def run_elf(*args):
    return subprocess.run(
        [ELF, *map(str, args)],
        env={},
        capture_output=True,
        text=True,
        check=False,
    )


def main():
    tok_up = "AB" * 48
    tok_lo = tok_up.lower()

    # 1. qr-login (7 cases)
    qr_cases = [
        (0, tok_up, f"1 1 {tok_lo}"),
        (1, tok_up, "0 0 -"),
        (0, f"https://greenchat.globalsystem.cc/auth/qr#token={tok_up}", f"1 2 {tok_lo}"),
        (1, f"https://greenchat.globalsystem.cc/auth/qr#token={tok_up}", f"1 2 {tok_lo}"),
        (0, f"GreenChat://auth/qr/{tok_up}/", f"1 3 {tok_lo}"),
        (0, f"https://example.com/#/auth/qr/{tok_up}?x=1", f"1 4 {tok_lo}"),
        (0, "https://evil.example/auth/qr#token=" + tok_up, "0 0 -"),
    ]
    for mode, raw, exp in qr_cases:
        res = run_elf("qr-login", mode, raw)
        assert res.returncode == 0 and res.stdout.strip() == exp, f"qr got={res.stdout.strip()} exp={exp}"

    # 2. bot-scope-bit (14 cases)
    scopes = [
        ("updates", 1), ("messages", 2), ("media", 4), ("polls", 8),
        ("reactions", 16), ("message_manage", 32), ("chat_read", 64), ("chat_manage", 128),
        ("files", 256), ("webhooks", 512), ("commands", 1024), ("payments", 2048),
        ("miniapps", 4096), ("unknown_scope", 0),
    ]
    for name, bit in scopes:
        res = run_elf("bot-scope-bit", name)
        assert res.returncode == 0 and res.stdout.strip() == str(bit)

    # 3. bot-scopes-eval (4 cases)
    bse_cases = [
        ([], "1 0 2"),
        (["updates", "messages", "updates"], "1 3 2"),
        (["miniapps", "payments"], "1 6144 2"),
        (["updates", "bogus"], "0 0 5"),
    ]
    for args, exp in bse_cases:
        res = run_elf("bot-scopes-eval", *args)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 4. ea-check-int (6 cases)
    eci_cases = [
        ("0", "1 0"),
        ("42", "1 42"),
        ("-99", "1 -99"),
        ("-0", "0 11"),
        ("01", "0 11"),
        ("12a", "0 11"),
    ]
    for s, exp in eci_cases:
        res = run_elf("ea-check-int", s)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 5. ea-parse-dec (6 cases)
    epd_cases = [
        (2, "12.3", "1 1230"),
        (2, "0.00", "1 0"),
        (2, "-0.00", "0 15"),
        (2, "1.234", "0 14"),
        (2, "1.2300", "1 123"),
        (256, "1", "0 10"),
    ]
    for sc, s, exp in epd_cases:
        res = run_elf("ea-parse-dec", sc, s)
        assert res.returncode == 0 and res.stdout.strip() == exp, f"epd {sc} {s} got={res.stdout.strip()} exp={exp}"

    # 6. ea-i64 (4 cases)
    ei_cases = [
        ("9223372036854775807", "1 9223372036854775807"),
        ("-9223372036854775808", "1 -9223372036854775808"),
        ("9223372036854775808", "0 17"),
        ("-9223372036854775809", "0 17"),
    ]
    for s, exp in ei_cases:
        res = run_elf("ea-i64", s)
        assert res.returncode == 0 and res.stdout.strip() == exp

    # 7. Adversarial (3 cases)
    adv_cmds = [
        [],
        ["unknown-cmd"],
        ["qr-login", 0],
    ]
    for ac in adv_cmds:
        res = run_elf(*ac)
        assert res.returncode != 0

    total = len(qr_cases) + len(scopes) + len(bse_cases) + len(eci_cases) + len(epd_cases) + len(ei_cases) + len(adv_cmds)
    print(f"QR_LOGIN={len(qr_cases)}/{len(qr_cases)} PASS")
    print(f"BOT_SCOPE_BIT={len(scopes)}/{len(scopes)} PASS")
    print(f"BOT_SCOPES_EVAL={len(bse_cases)}/{len(bse_cases)} PASS")
    print(f"EA_CHECK_INT={len(eci_cases)}/{len(eci_cases)} PASS")
    print(f"EA_PARSE_DEC={len(epd_cases)}/{len(epd_cases)} PASS")
    print(f"EA_I64={len(ei_cases)}/{len(ei_cases)} PASS")
    print(f"ADVERSARIAL={len(adv_cmds)}/{len(adv_cmds)} PASS")
    print(f"TOTAL={total}/{total} PASS")


if __name__ == "__main__":
    main()
