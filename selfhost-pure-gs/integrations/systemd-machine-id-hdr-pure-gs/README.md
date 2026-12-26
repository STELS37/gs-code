# systemd-machine-id-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `machine-id(5)` (`/etc/machine-id`).

## Scope

Validates strictly per `machine-id(5)`:
- Exactly 32 lowercase hexadecimal characters `[0-9a-f]{32}` (rejects all-zero `00000000000000000000000000000000`), **or**
- The exact literal `uninitialized` (13 bytes)
- Followed by a single line terminator (`LF` or `CRLF`)
- Rejects uppercase/mixed-case hex, UUID hyphens, wrong lengths (`0`, `16`, `31`, `33`, `64`, `>4096`), leading/trailing whitespace, comments, missing/extra newlines, bare `CR`, control bytes (`0x00`, `0x07`, `0x7F`), non-ASCII bytes, and malformed `uninitialized` variants.

Note: `systemd-swap-ini-hdr-pure-gs/`, `grub-default-cfg-hdr-pure-gs/`, `systemd-vconsole-ini-hdr-pure-gs/`, and `systemd-locale-ini-hdr-pure-gs/` already existed on `origin/main`, so this subsystem implements the previously missing `machine-id(5)` validator.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile systemd_machine_id_hdr_pure_gs_gate.gs systemd_machine_id_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`)
- Self-test ABI: `s[0]=0x4D494443` (`"MIDC"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL=48`, `s[4]=ALL_OK=1`, `s[100+i]=ok`
- 48/48 deterministic test vectors verified with 2-run stdout SHA-256 parity under `env -i PATH=""`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
