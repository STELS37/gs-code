#!/usr/bin/env python3
import os
import struct
import subprocess
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_png_decode_core_harness.elf")

CMD_CHECK_FORMAT = 1
CMD_UNFILTER = 2
CMD_FILTER = 3
CMD_PAETH = 4
CMD_CRC32_IHDR = 5
CMD_ADAM7_PASS = 6
CMD_SCALE_SAMPLE = 7

RC_OK = 0
RC_BAD_FORMAT = 1
RC_BAD_FILTER = 2
RC_BAD_ARG = 3
RC_BAD_OP = 4

LEGAL = [
    (0, 1), (0, 2), (0, 4), (0, 8), (0, 16),
    (2, 8), (2, 16),
    (3, 1), (3, 2), (3, 4), (3, 8),
    (4, 8), (4, 16),
    (6, 8), (6, 16),
]
CHANNELS = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}
PASSES = [(0, 0, 8, 8), (4, 0, 8, 8), (0, 4, 4, 8), (2, 0, 4, 4), (0, 2, 2, 4), (1, 0, 2, 2), (0, 1, 1, 2)]


def run_batch(cmds):
    payload = b"".join(struct.pack("<5Q", *c) for c in cmds)
    proc = subprocess.run(
        [ELF],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=True,
    )
    assert len(proc.stdout) == 40 * len(cmds)
    return [struct.unpack("<5Q", proc.stdout[i * 40:(i + 1) * 40]) for i in range(len(cmds))]


def check(cond, msg, passed):
    if not cond:
        print(f"FAIL: {msg}", file=sys.stderr)
        sys.exit(1)
    return passed + 1


def main():
    p = 0

    # 1. All 15 legal formats + illegal formats
    cmds1 = [(CMD_CHECK_FORMAT, c, d, 0, 0) for c, d in LEGAL]
    cmds1 += [(CMD_CHECK_FORMAT, 2, 4, 0, 0), (CMD_CHECK_FORMAT, 3, 16, 0, 0), (CMD_CHECK_FORMAT, 6, 1, 0, 0), (CMD_CHECK_FORMAT, 5, 8, 0, 0)]
    r1 = run_batch(cmds1)
    for i, (c, d) in enumerate(LEGAL):
        p = check(r1[i] == (RC_OK, 1, CHANNELS[c], 0, 0), f"legal {(c, d)} {r1[i]}", p)
    for j in range(4):
        p = check(r1[len(LEGAL) + j][0] == RC_BAD_FORMAT, f"illegal {j} {r1[len(LEGAL) + j]}", p)

    # 2. All 5 filter/unfilter round-trips
    cmds2 = []
    vectors = [(10, 20, 15, 100), (0, 0, 0, 42), (255, 255, 0, 17), (128, 64, 192, 250)]
    for f in range(5):
        for a, b, c, raw in vectors:
            cmds2.append((CMD_FILTER, f, raw, a, (b << 8) | c))
    r2 = run_batch(cmds2)
    unfilt_cmds = []
    for i, (f, _, a, bc) in enumerate((c[1], c[2], c[3], c[4]) for c in cmds2):
        enc = r2[i][1]
        unfilt_cmds.append((CMD_UNFILTER, f, enc, a, bc))
    r2u = run_batch(unfilt_cmds)
    for i, got in enumerate(r2u):
        raw = vectors[i % len(vectors)][3]
        p = check(got == (RC_OK, raw, 0, 0, 0), f"filter rt {i}: {got} != {raw}", p)

    # 3. CRC-32 parity vs zlib.crc32, Adam7 pass geometry, sample scaling & tRNS mask, negative tests
    ihdr_data = b"IHDR" + struct.pack(">IIBBBBB", 5, 6, 8, 6, 0, 0, 1)
    exp_crc = zlib.crc32(ihdr_data) & 0xffffffff
    cmds3 = [
        (CMD_CRC32_IHDR, 5, 6, 8, 6 | (1 << 8)),
        (CMD_ADAM7_PASS, 0, 5, 6, 0),
        (CMD_ADAM7_PASS, 1, 5, 6, 0),
        (CMD_ADAM7_PASS, 6, 9, 9, 0),
        (CMD_ADAM7_PASS, 7, 5, 6, 0),
        (CMD_SCALE_SAMPLE, 2, 2, 8, 0xfffe),
        (CMD_SCALE_SAMPLE, 0x1234, 16, 8, 0x1234),
        (CMD_SCALE_SAMPLE, 0x1235, 16, 8, 0x1234),
        (CMD_FILTER, 5, 0, 0, 0),
        (CMD_UNFILTER, 5, 0, 0, 0),
        (CMD_SCALE_SAMPLE, 1, 3, 8, 0),
        (99, 0, 0, 0, 0),
    ]
    r3 = run_batch(cmds3)
    p = check(r3[0] == (RC_OK, exp_crc, 0, 0, 0), f"crc {r3[0]} != {exp_crc}", p)
    p = check(r3[1] == (RC_OK, 1, 1, 0, 0), f"adam7 p0 {r3[1]}", p)
    p = check(r3[2] == (RC_OK, 1, 1, 0, 0), f"adam7 p1 {r3[2]}", p)
    p = check(r3[3] == (RC_OK, 9, 4, 0, 0), f"adam7 p6 {r3[3]}", p)
    p = check(r3[4][0] == RC_BAD_ARG, f"adam7 p7 {r3[4]}", p)
    p = check(r3[5] == (RC_OK, 170, 1, 0, 0), f"scale 2->8 trns {r3[5]}", p)
    p = check(r3[6] == (RC_OK, 0x12, 1, 0, 0), f"scale 16->8 trns hit {r3[6]}", p)
    p = check(r3[7] == (RC_OK, 0x12, 0, 0, 0), f"scale 16->8 trns miss {r3[7]}", p)
    p = check(r3[8][0] == RC_BAD_FILTER, f"bad filt {r3[8]}", p)
    p = check(r3[9][0] == RC_BAD_FILTER, f"bad unfilt {r3[9]}", p)
    p = check(r3[10][0] == RC_BAD_ARG, f"bad depth {r3[10]}", p)
    p = check(r3[11][0] == RC_BAD_OP, f"bad op {r3[11]}", p)

    bad = subprocess.run(
        [ELF],
        input=b"\x01\x02",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
    )
    p = check(bad.returncode == 4 and b"BAD_INPUT_LEN" in bad.stderr, f"bad len {bad.returncode}", p)

    print(f"FULL_PARITY_PASS checks={p}/{p}")


if __name__ == "__main__":
    main()
