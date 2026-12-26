# systemd-boot-entry-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for UAPI Boot Loader Specification Type #1 entries (`/boot/efi/loader/entries/*.conf`).

## Scope

- Allowlisted directives: `title`, `version`, `machine-id` (32 lowercase hex, non-zero), `sort-key` (no whitespace), `linux` (abs path), `initrd` (abs path, repeatable), `efi` (abs path), `options`, `devicetree` (abs path), `architecture` (no whitespace).
- `#` comments (leading whitespace permitted), blank lines, `LF` / `CRLF`.
- Duplicate non-repeatable key rejection (`initrd` is repeatable).
- Rejects unknown/uppercase keys, missing values, relative/root-only/whitespace paths, invalid/all-zero `machine-id`, bare `CR`, control bytes, non-ASCII, and empty/oversized (`>4096`) inputs.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile systemd_boot_entry_hdr_pure_gs_gate.gs systemd_boot_entry_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`)
- Self-test ABI: `s[0]=0x424C5331` (`"BLS1"`), `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL=48`, `s[4]=ALL_OK=1`, `s[100+i]=ok`
- 48/48 deterministic test vectors verified with 2-run stdout SHA-256 parity under `env -i PATH=""`
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.
