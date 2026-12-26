# systemd-timezone-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux/systemd `/etc/timezone` IANA TZ identifier.

## Scope

- Single non-empty line terminated by a single `LF` or `CRLF`
- 1 to 3 `/`-separated segments (e.g. `UTC`, `Europe/Moscow`, `America/Indiana/Knox`, `Etc/GMT+3`, `Etc/GMT-5`)
- Segment length `1..32` bytes; total payload length `1..128` bytes
- First char `[A-Za-z0-9]`; subsequent chars `[A-Za-z0-9_+-]`
- Rejects leading/trailing `/`, empty `//`, `>3` segments, leading `-`/`+`/`_`/`.`, `..`, dots, comments, whitespace, backslashes, `:`, `;`, missing/extra newline, bare `CR`, control bytes, non-ASCII, and empty/oversized inputs.

Note: `systemd-hostname-etc-hdr-pure-gs/`, `systemd-modules-load-hdr-pure-gs/`, and `systemd-tmpfiles-hdr-pure-gs/` already existed on `origin/main`, so this subsystem implements the previously missing `/etc/timezone` validator.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile systemd_timezone_hdr_pure_gs_gate.gs systemd_timezone_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`)
- Self-test ABI: `s[0]=0x545A4F4E` (`"TZON"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL=48`, `s[4]=ALL_OK=1`, `s[100+i]=ok`
- 48/48 deterministic test vectors verified with 2-run stdout SHA-256 parity under `env -i PATH=""`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
