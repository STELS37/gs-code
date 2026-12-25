#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_fee_tier_gate.elf"


def run_elf(*args):
    return subprocess.run(
        [str(ELF), *args],
        env={"PATH": ""},
        capture_output=True,
        text=True,
        check=False,
    )


def main():
    st = run_elf("--selftest")
    assert st.returncode == 0, f"selftest failed: {st.stdout} {st.stderr}"
    st_obj = json.loads(st.stdout)
    assert st_obj["ok"] is True and st_obj["selftest"] == "12/12"

    # Differential parity cases from verify-v13-evolution.mjs
    cases = [
        (1, 2, -10, True),
        (1, 2, 0, True),
        (1, 2, 50, True),
        (1, 2, 100, True),
        (1, 2, 10 ** 30, True),
        (1, 2, 50, False),
        (7, 9, -10 ** 29, True),
    ]
    for fee, tier, amt, active in cases:
        res = run_elf("--quote", str(fee), str(tier), str(amt), "true" if active else "false")
        assert res.returncode == 0, f"quote failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == 89 and obj["caller"] == 89
        of, ot, otag = obj["fee"], obj["tier"], obj["tag"]
        if not active:
            assert (of, ot, otag) == (fee, tier, 89)
        elif amt < 0:
            assert (of, ot, otag) == (0, 0, 89)
        elif amt == 0:
            assert (of, ot, otag) in ((0, 0, 89), (5, 1, 89))
        elif amt < 100:
            assert (of, ot, otag) == (5, 1, 89)
        elif amt == 100:
            assert (of, ot, otag) in ((5, 1, 89), (15, 2, 89))
        else:
            assert (of, ot, otag) == (15, 2, 89)

        v = run_elf(
            "--verify",
            str(fee),
            str(tier),
            str(amt),
            "true" if active else "false",
            str(of),
            str(ot),
            str(otag),
        )
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    # Overlapping inclusive-boundary alternate branches must also verify true
    boundary_ok = [
        ("--verify", "1", "2", "0", "true", "5", "1", "89"),
        ("--verify", "1", "2", "100", "true", "15", "2", "89"),
    ]
    for args in boundary_ok:
        res = run_elf(*args)
        assert res.returncode == 0 and json.loads(res.stdout)["verified"] is True

    neg_logic = [
        ("--verify", "1", "2", "-1", "true", "5", "1", "89"),
        ("--verify", "1", "2", "50", "true", "0", "0", "89"),
        ("--verify", "1", "2", "101", "true", "5", "1", "89"),
        ("--verify", "1", "2", "50", "false", "5", "1", "89"),
        ("--verify", "1", "2", "50", "true", "5", "1", "88"),
        ("--verify", "1", "2", "100", "true", "0", "0", "89"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--quote", "abc", "2", "50", "true"),
        ("--quote", "1", "2", "50", "maybe"),
        ("--quote", "1", "2", "9" * 40, "true"),
    ]
    for args in neg_cli:
        res = run_elf(*args)
        assert res.returncode == 2

    forbidden = [
        p.name for p in DIR.iterdir()
        if p.suffix in (".js", ".mjs") or ".mcpbackup" in p.name
    ]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(
        f"SELFTEST_OK=1/1 QUOTE_PARITY={len(cases)}/{len(cases)} "
        f"BOUNDARY_ALT_OK={len(boundary_ok)}/{len(boundary_ok)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
