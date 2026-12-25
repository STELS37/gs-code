#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_affine_div_gate.elf"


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
    assert st_obj["ok"] is True and st_obj["selftest"] == "13/13"

    # Differential parity cases from verify-v8-evolution.mjs + boundaries
    cases = [
        (0, 0, 0, 0, True),
        (0, 0, 7, 11, True),
        (7, 11, 7, 11, True),
        (0, 0, 10 ** 30, 10 ** 29, True),
        (1, 2, 7, 11, False),
        (1, 0, 0, 0, True),
    ]
    for x, y, a, b, enforced in cases:
        res = run_elf("--alloc", str(x), str(y), str(a), str(b), "true" if enforced else "false")
        assert res.returncode == 0, f"alloc failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == 43 and obj["caller"] == 43
        ox, oy, otag = obj["x"], obj["y"], obj["tag"]
        orig_ok = (2 * x + 2 * y <= 4 * a + 6 * b + 3) and (x >= a) and (y >= b)
        if not enforced or orig_ok:
            assert (ox, oy) == (x, y)
        else:
            assert ox >= a and oy >= b and (2 * ox + 2 * oy <= 4 * a + 6 * b + 3)

        v = run_elf(
            "--verify",
            str(x),
            str(y),
            str(a),
            str(b),
            "true" if enforced else "false",
            str(ox),
            str(oy),
            str(otag),
        )
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--alloc", "0", "0", "-1", "0", "true"),
        ("--alloc", "0", "0", "0", "-1", "true"),
        ("--verify", "0", "0", "7", "11", "true", "6", "11", "43"),
        ("--verify", "0", "0", "0", "0", "true", "2", "0", "43"),
        ("--verify", "1", "2", "7", "11", "false", "7", "11", "43"),
        ("--verify", "7", "11", "7", "11", "true", "8", "11", "43"),
        ("--verify", "0", "0", "0", "0", "true", "0", "0", "42"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--alloc", "abc", "0", "0", "0", "true"),
        ("--alloc", "0", "0", "0", "0", "maybe"),
        ("--alloc", "0", "0", "9" * 40, "0", "true"),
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
        f"SELFTEST_OK=1/1 ALLOC_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
