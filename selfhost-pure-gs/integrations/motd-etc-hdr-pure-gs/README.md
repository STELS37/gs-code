# motd-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux `/etc/motd` and `/etc/issue` login banners.

## Scope
- Printable ASCII (`0x20..0x7E`), HT (`0x09`), `LF`/`CRLF`, and strict UTF-8 (2/3/4-byte; rejects overlong, surrogates, `> U+10FFFF`, lone continuations, truncated sequences).
- Allowlisted `agetty` escapes: `\n`, `\r`, `\d`, `\t`, `\s`, `\v`, `\m`, `\l`, `\h`, and literal `\\`.
- Rejects: raw ANSI `ESC` (`0x1B`), `BEL` (`0x07`), bare `CR`, NUL/control bytes, `DEL` (`0x7F`), unknown/trailing escapes, and banners `> 256` B.

## Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `motd_etc_hdr_pure_gs_gate.elf` (`29162` B, sha256 `3a1343ba474b39ee12659e066d6d40c3e06591eab253fa36fe4950f817314bf3`, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (`20` valid + `24` invalid vectors), magic `1297044548` (`"MOTD"`)
- Runtime parity (`env -i PATH=""`, 2 runs, 65,536 B): `03acb54d999f48be0479617d7473726a073df0088856dee7ede4a53526a2d981`
