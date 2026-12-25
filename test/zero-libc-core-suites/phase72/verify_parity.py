#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "native_machine_linux_stream_core_harness.elf")


def run(*args):
    p = subprocess.run(
        [BIN, *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return p.returncode, p.stdout.strip(), p.stderr.strip()


CASES = [
    # Selftest
    (("--selftest",), 0, "SELFTEST_PASS native_machine_linux_stream=8/8"),
    # Frame size: ints & text + error cases
    (("frame_size", "ints", "0"), 0, "OK frame_size width=8 count=0 total=8"),
    (("frame_size", "ints", "2"), 0, "OK frame_size width=8 count=2 total=24"),
    (("frame_size", "ints", "512"), 0, "OK frame_size width=8 count=512 total=4104"),
    (("frame_size", "text", "0"), 0, "OK frame_size width=2 count=0 total=8"),
    (("frame_size", "text", "2048"), 0, "OK frame_size width=2 count=2048 total=4104"),
    (("frame_size", "floats", "4"), 1, "ERR=invalid_type"),
    # Output mode classification
    (("output_mode", "identity"), 0, "OK output_mode mode=borrowed materialization=zero-copy buffer=0"),
    (("output_mode", "concat_empty"), 0, "OK output_mode mode=borrowed materialization=zero-copy buffer=0"),
    (("output_mode", "segments"), 0, "OK output_mode mode=segments materialization=scatter-gather buffer=0"),
    (("output_mode", "stream"), 0, "OK output_mode mode=stream materialization=bounded-page buffer=4096"),
    (("output_mode", "magic"), 1, "ERR=unknown_mode"),
    # Page flushes (4096 B page): ints (512/page) & text (2048/page)
    (("page_flushes", "ints", "0", "4096"), 0, "OK page_flushes width=8 per_page=512 count=0 flushes=0"),
    (("page_flushes", "ints", "511", "4096"), 0, "OK page_flushes width=8 per_page=512 count=511 flushes=1"),
    (("page_flushes", "ints", "512", "4096"), 0, "OK page_flushes width=8 per_page=512 count=512 flushes=1"),
    (("page_flushes", "ints", "513", "4096"), 0, "OK page_flushes width=8 per_page=512 count=513 flushes=2"),
    (("page_flushes", "ints", "1024", "4096"), 0, "OK page_flushes width=8 per_page=512 count=1024 flushes=2"),
    (("page_flushes", "ints", "1025", "4096"), 0, "OK page_flushes width=8 per_page=512 count=1025 flushes=3"),
    (("page_flushes", "text", "2047", "4096"), 0, "OK page_flushes width=2 per_page=2048 count=2047 flushes=1"),
    (("page_flushes", "text", "2048", "4096"), 0, "OK page_flushes width=2 per_page=2048 count=2048 flushes=1"),
    (("page_flushes", "text", "2049", "4096"), 0, "OK page_flushes width=2 per_page=2048 count=2049 flushes=2"),
    (("page_flushes", "ints", "1", "4"), 1, "ERR=buffer_too_small"),
    # Syscall surface profiles
    (("syscalls", "no_inputs"), 0, "OK syscalls count=2 arena=0 list=write,exit"),
    (("syscalls", "no_regions"), 0, "OK syscalls count=3 arena=0 list=read,write,exit"),
    (("syscalls", "regions"), 0, "OK syscalls count=3 arena=1 list=read,write,exit"),
    (("syscalls", "unknown"), 1, "ERR=unknown_profile"),
    # Conditional interval reasoning
    (("clamp_interval", "clamp", "-9223372036854775808", "9223372036854775807", "2147483647"), 0, "OK clamp_interval lo=0 hi=2147483647"),
    (("clamp_interval", "add1", "0", "2147483647", "0"), 0, "OK clamp_interval lo=1 hi=2147483648"),
    (("clamp_interval", "add1", "0", "9223372036854775807", "0"), 1, "ERR=overflow"),
    (("clamp_interval", "sub_clamp", "0", "0", "2147483647"), 0, "OK clamp_interval lo=-2147483647 hi=2147483647"),
    # Transfer verification (valid + tampered + bad header)
    (("verify_transfer", "512", "512", "8", "8"), 0, "OK verify_transfer count=512 total=4104"),
    (("verify_transfer", "528", "512", "8", "8"), 1, "ERR=transfer_count_mismatch"),
    (("verify_transfer", "512", "512", "8", "4"), 1, "ERR=bad_header"),
]


def main():
    passed = 0
    for idx, (args, exp_rc, exp_out) in enumerate(CASES, 1):
        rc, out, err = run(*args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL [{idx}] args={args} got rc={rc} out={out!r} err={err!r} expected rc={exp_rc} out={exp_out!r}")
            sys.exit(1)
        passed += 1
    print(f"PARITY_PASS {passed}/{len(CASES)}")


if __name__ == "__main__":
    main()
