# POSIX.1-1988 Portable ASCII `cpio` (`070707` ODC) Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for POSIX.1-1988 portable ASCII `cpio` (`"070707"` ODC) 76-byte header streams under `selfhost-pure-gs/integrations/cpio-odc-hdr-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile cpio_odc_hdr_pure_gs_gate.gs cpio_odc_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Framing: 76-byte headers starting with `"070707"`, strict ASCII octal (`'0'..'7'`) across `dev`, `ino`, `mode`, `uid`, `gid`, `nlink`, `rdev`, `mtime`, `namesize`, `filesize`.
- Bounds: `2 <= c_namesize <= 128`, NUL-terminated filename, overflow-safe `c_filesize <= 1048576` (leading octal digits checked before i32 decode), entry cap `<= 16`.
- Security: rejects leading `'/'`, `".."`, `'\\'`, control/DEL/non-ASCII bytes; requires final `"TRAILER!!!"` entry with `c_filesize == 0`; rejects truncation and trailing garbage.

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case with `w[1]=buf_len` and stream bytes at `w[16..]`, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1129335119 ("CPIO")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=file_count/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
