# shells-etc-linux-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux/POSIX `shells(5)` (`/etc/shells`).

## Scope

- ASCII `LF` / `CRLF` line endings (rejects bare `CR`).
- Blank lines and `#` comments (leading whitespace permitted).
- Shell entries: absolute paths starting with `/`, length `>= 2`, allowed chars `[A-Za-z0-9/_.-]`.
- Rejects `//`, trailing `/`, `.` and `..` segments, relative paths, root-only `/`, whitespace on entry lines, `;` comments, inline comments, control bytes, non-ASCII, empty/comment-only/blank-only inputs, and oversized (`>4096`) inputs.

Note: `systemd-dnssd-ini-hdr-pure-gs/`, `systemd-importd-conf-hdr-pure-gs/`, and `systemd-bootchart-conf-hdr-pure-gs/` already existed on `origin/main`, so this subsystem implements the previously missing `/etc/shells` validator.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile shells_etc_linux_hdr_pure_gs_gate.gs shells_etc_linux_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`)
- Self-test ABI: `s[0]=0x53484C53` (`"SHLS"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL=48`, `s[4]=ALL_OK=1`, `s[100+i]=ok`
- 48/48 deterministic test vectors verified with 2-run stdout SHA-256 parity under `env -i PATH=""`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
