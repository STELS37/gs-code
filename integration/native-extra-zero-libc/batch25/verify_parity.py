#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_fee_partition_gate.elf"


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
    assert st_obj["ok"] is True and st_obj["selftest"] == "14/14"

    # Differential parity cases from verify-v9-evolution.mjs + exact boundaries
    cases = [
        (0, 0, -5, True),
        (0, 0, 0, True),
        (0, 0, 1, True),
        (0, 0, 50, True),
        (49, 1, 50, True),
        (0, 0, 100, True),
        (0, 0, 101, True),
        (0, 0, 10 ** 30, True),
        (7, 8, 50, False),
    ]
    for net, f, amt, enforced in cases:
        res = run_elf("--fee", str(net), str(f), str(amt), "true" if enforced else "false")
        assert res.returncode == 0, f"fee failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == 47 and obj["caller"] == 47
        if enforced:
            ef = 0 if amt <= 0 else (1 if amt <= 100 else 5)
            en = 0 if amt <= 0 else amt - ef
            assert obj["fee"] == ef and obj["net"] == en
        else:
            assert obj["net"] == net and obj["fee"] == f

        v = run_elf(
            "--verify",
            str(net),
            str(f),
            str(amt),
            "true" if enforced else "false",
            str(obj["net"]),
            str(obj["fee"]),
            str(obj["tag"]),
        )
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--verify", "0", "0", "0", "true", "-1", "1", "47"),
        ("--verify", "0", "0", "100", "true", "95", "5", "47"),
        ("--verify", "0", "0", "101", "true", "100", "1", "47"),
        ("--verify", "7", "8", "50", "false", "49", "1", "47"),
        ("--verify", "0", "0", "50", "true", "49", "1", "46"),
        ("--verify", "0", "0", "-5", "true", "-5", "0", "47"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--fee", "abc", "0", "50", "true"),
        ("--fee", "0", "0", "50", "maybe"),
        ("--fee", "0", "0", "9" * 40, "true"),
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
        f"SELFTEST_OK=1/1 FEE_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
