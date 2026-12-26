# networks-etc-linux-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `networks(5)` (`/etc/networks`).

## Scope

- Entry syntax: `<name> <IPv4-network> [aliases...] [# comment]`.
- ASCII `LF` / `CRLF` (rejects bare `CR`), blank lines, `#` comments.
- Network names and aliases: `[A-Za-z0-9][A-Za-z0-9_-]*` (length `1..63`).
- Strict dotted-quad IPv4 (`0..255` per octet, no multi-digit leading zeros, rejects CIDR/3/5 octets/empty/trailing dot).
- Duplicate network name rejection across entries (rolling hash table, up to 64 entries).
- Rejects missing IP, invalid labels, `;` comments, control bytes, non-ASCII, empty/comment-only/blank-only inputs, and oversized (`>4096`) inputs.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile networks_etc_linux_hdr_pure_gs_gate.gs networks_etc_linux_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`)
- Self-test ABI: `s[0]=0x4E455457` (`"NETW"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL=48`, `s[4]=ALL_OK=1`, `s[100+i]=ok`
- 48/48 deterministic test vectors verified with 2-run stdout SHA-256 parity under `env -i PATH=""`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
