#!/bin/sh
set -eu
OUT="/tmp/gs-staging-coreutils-ms-sha/gs_clock_ms.elf"
b() {
  for h in "$@"; do
    printf "\\$(printf '%03o' "0x$h")"
  done
}
{
  # ELF64 header (64B): e_entry=0x400078, e_phoff=64, e_phnum=1, p_filesz=245
  b 7f 45 4c 46 02 01 01 00 00 00 00 00 00 00 00 00
  b 02 00 3e 00 01 00 00 00 78 00 40 00 00 00 00 00
  b 40 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00
  b 00 00 00 00 40 00 38 00 01 00 00 00 00 00 00 00
  # PT_LOAD (56B): PF_R|PF_X=5, off=0, vaddr=0x400000, filesz=memsz=245 (0xf5), align=0x1000
  b 01 00 00 00 05 00 00 00 00 00 00 00 00 00 00 00
  b 00 00 40 00 00 00 00 00 00 00 40 00 00 00 00 00
  b f5 00 00 00 00 00 00 00 f5 00 00 00 00 00 00 00
  b 00 10 00 00 00 00 00 00
  # _start (125B): clock_gettime(CLOCK_REALTIME=0, rsp) -> epoch_ms ASCII + '\n' -> write(1) -> exit(0)
  b 48 83 ec 40
  b 31 ff
  b 48 89 e6
  b b8 e4 00 00 00
  b 0f 05
  b 48 85 c0
  b 75 5c
  b 48 8b 04 24
  b 48 69 c0 e8 03 00 00
  b 48 89 c3
  b 48 8b 44 24 08
  b 31 d2
  b b9 40 42 0f 00
  b 48 f7 f1
  b 48 01 d8
  b 48 8d 74 24 3f
  b c6 06 0a
  b b9 0a 00 00 00
  b 48 ff ce
  b 31 d2
  b 48 f7 f1
  b 80 c2 30
  b 88 16
  b 48 85 c0
  b 75 ee
  b 48 8d 54 24 40
  b 48 29 f2
  b bf 01 00 00 00
  b b8 01 00 00 00
  b 0f 05
  b 31 ff
  b b8 3c 00 00 00
  b 0f 05
  # .err: exit(1)
  b bf 01 00 00 00
  b b8 3c 00 00 00
  b 0f 05
} > "$OUT"
chmod 755 "$OUT"
