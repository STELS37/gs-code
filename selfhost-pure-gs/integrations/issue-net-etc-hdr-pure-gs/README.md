# issue-net-etc-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Linux `/etc/issue.net` remote pre-login banners.

## Specification
- Printable ASCII (`32..126`), HT (`9`), `LF` (`10`), and `CRLF` (`13, 10`)
- Allowlisted `%` escapes: `%h`, `%t`, `%d`, `%s`, `%r`, `%v`, `%m`, `%%`
- Rejects unknown `%` escapes, trailing lone `%`, raw ANSI ESC (`0x1B`), BEL (`0x07`), bare `CR`, NUL/control bytes (`< 32` except HT/LF/CR, `>= 127`), empty (`len <= 0`), and oversized (`> 256`) banners

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile issue_net_etc_hdr_pure_gs_gate.gs issue_net_etc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./issue_net_etc_hdr_pure_gs_gate.elf
```

- Output ABI: `MAGIC=0x494E4554` (`INET`), `PASS=48`, `FAIL=0`, `TOTAL=48`, `ALL_OK=1`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Size: `69226` bytes
