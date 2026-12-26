# gshadow-etc-linux-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `gshadow(5)` (`/etc/gshadow`).

## Scope

- Entry syntax: `groupname:password:admins:members` (exactly 4 colon-separated fields).
- ASCII `LF` / `CRLF` line endings (rejects bare `CR`).
- `groupname`: `[a-z_][a-z0-9_-]*` (length `1..32`).
- `password`: `0..128` non-colon printable ASCII bytes (empty, `*`, `!`, `!!`, hashed strings such as `$6$...` or `!$6$...`).
- `admins` and `members`: empty or comma-separated valid usernames `[a-z_][a-z0-9_-]*` (length `1..32`), rejecting leading/trailing/double commas and invalid characters.
- Duplicate `groupname` rejection across entries (rolling hash table, up to 64 entries).
- Rejects blank lines, control/non-ASCII bytes, empty/oversized (`>4096`) inputs, and missing/extra colons.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile gshadow_etc_linux_hdr_pure_gs_gate.gs gshadow_etc_linux_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`)
- Self-test ABI: `s[0]=0x47534857` (`"GSHW"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL=48`, `s[4]=ALL_OK=1`, `s[100+i]=ok`
- 48/48 deterministic test vectors verified with 2-run stdout SHA-256 parity under `env -i PATH=""`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
