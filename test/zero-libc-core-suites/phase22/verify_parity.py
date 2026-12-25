#!/usr/bin/env python3
import os
import struct
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "native_crypto_pq_core_harness.elf")

Q = 3329
MAX_PROD = (Q - 1) * (Q - 1)

CMD_REVERSE7 = 1
CMD_POWER = 2
CMD_TWIDDLE = 3
CMD_REDUCE = 4
CMD_BUTTERFLY = 5
CMD_MUL_MOD = 6

RC_OK = 0
RC_OOB = 1
RC_BAD_FIELD = 2
RC_BAD_OP = 3


def reverse7(x):
    return int(f"{x:07b}"[::-1], 2)


def power17(exp):
    return pow(17, exp, Q)


def ref_step(cmd, a0, a1, a2):
    if cmd == CMD_REVERSE7:
        if a0 >= 128:
            return (RC_OOB, 0, 0, 0)
        return (RC_OK, reverse7(a0), 0, 0)
    if cmd == CMD_POWER:
        if a0 > 1_000_000:
            return (RC_OOB, 0, 0, 0)
        return (RC_OK, power17(a0), 0, 0)
    if cmd == CMD_TWIDDLE:
        if a0 >= 128:
            return (RC_OOB, 0, 0, 0)
        r = reverse7(a0)
        return (RC_OK, power17(r), power17(2 * r + 1), 0)
    if cmd == CMD_REDUCE:
        if a0 > MAX_PROD:
            return (RC_OOB, 0, 0, 0)
        return (RC_OK, a0 % Q, 0, 0)
    if cmd == CMD_MUL_MOD:
        if a0 >= Q or a1 >= Q:
            return (RC_BAD_FIELD, 0, 0, 0)
        return (RC_OK, (a0 * a1) % Q, 0, 0)
    if cmd == CMD_BUTTERFLY:
        if a0 >= Q or a1 >= Q or a2 >= Q:
            return (RC_BAD_FIELD, 0, 0, 0)
        t = (a2 * a1) % Q
        return (RC_OK, (a0 + t) % Q, (a0 - t) % Q, 0)
    return (RC_BAD_OP, 0, 0, 0)


def run_elf(cmds):
    payload = b"".join(struct.pack("<QQQQ", *c) for c in cmds)
    proc = subprocess.run([ELF], input=payload, capture_output=True, env={"PATH": ""})
    assert proc.returncode == 0, f"ELF rc={proc.returncode} stderr={proc.stderr}"
    assert len(proc.stdout) == 32 * len(cmds)
    return [struct.unpack("<QQQQ", proc.stdout[i:i + 32]) for i in range(0, len(proc.stdout), 32)]


def main():
    cmds = [
        (CMD_POWER, 0, 0, 0),
        (CMD_POWER, 128, 0, 0),
        (CMD_POWER, 256, 0, 0),
        (CMD_REVERSE7, 0, 0, 0),
        (CMD_REVERSE7, 1, 0, 0),
        (CMD_REVERSE7, 127, 0, 0),
        (CMD_REVERSE7, 128, 0, 0),           # OOB
        (CMD_TWIDDLE, 0, 0, 0),
        (CMD_TWIDDLE, 1, 0, 0),
        (CMD_TWIDDLE, 63, 0, 0),
        (CMD_TWIDDLE, 127, 0, 0),
        (CMD_TWIDDLE, 128, 0, 0),            # OOB
        (CMD_REDUCE, 0, 0, 0),
        (CMD_REDUCE, Q - 1, 0, 0),
        (CMD_REDUCE, Q, 0, 0),
        (CMD_REDUCE, MAX_PROD, 0, 0),
        (CMD_REDUCE, MAX_PROD + 1, 0, 0),    # OOB
        (CMD_MUL_MOD, Q - 1, Q - 1, 0),
        (CMD_MUL_MOD, Q, 1, 0),              # bad field
        (CMD_BUTTERFLY, 100, 200, 17),
        (CMD_BUTTERFLY, 0, Q - 1, Q - 1),
        (CMD_BUTTERFLY, Q, 0, 1),            # bad field
        (99, 0, 0, 0),
    ]
    # Add 16 seeded butterfly tests
    rng = 0x8AC441E7
    for _ in range(16):
        rng = (rng * 1664525 + 1013904223) & 0xFFFFFFFF
        a = rng % Q
        rng = (rng * 1664525 + 1013904223) & 0xFFFFFFFF
        b = rng % Q
        rng = (rng * 1664525 + 1013904223) & 0xFFFFFFFF
        z = rng % Q
        cmds.append((CMD_BUTTERFLY, a, b, z))

    expected = [ref_step(*c) for c in cmds]
    actual = run_elf(cmds)
    assert actual == expected, f"Mismatch!\nactual={actual}\nexpected={expected}"

    # Negative fail-closed tests
    assert subprocess.run([ELF], input=b"", capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF], input=b"\x01" * 17, capture_output=True, env={"PATH": ""}).returncode == 3
    assert subprocess.run([ELF, "--bogus"], input=b"", capture_output=True, env={"PATH": ""}).returncode == 4

    print(f"FULL_PARITY_PASS={len(cmds) + 3}/{len(cmds) + 3}")


if __name__ == "__main__":
    main()
