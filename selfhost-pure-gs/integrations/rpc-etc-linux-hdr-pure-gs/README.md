# rpc-etc-linux-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `rpc(5)` (`/etc/rpc`).

## Specification
- Format: `<name> <program-number> [aliases...] [# comment]`
- Line endings: ASCII `LF` or `CRLF` (rejects bare `CR`)
- Comments and blank lines: `#` comments and whitespace-only lines allowed (requires at least 1 valid entry)
- Identifiers (`<name>`, `[aliases...]`): `[A-Za-z0-9][A-Za-z0-9_-]*` (length `1..63`)
- Program number: unsigned decimal `0..2147483647` (no leading zeros on multi-digit values, strict overflow check)
- Duplicate rejection: rejects duplicate RPC names and duplicate program numbers (up to 64 entries)
- Security guards: rejects control/non-ASCII bytes, empty/comment-only/blank-only inputs, and oversized (`>4096` B) inputs

## Build & Verification
- Compiler: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile rpc_etc_linux_hdr_pure_gs_gate.gs rpc_etc_linux_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Deterministic ELF64: `` bytes, SHA-256 `` (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Runtime verification (`env -i PATH=""`, 2x): `MAGIC=0x52504335` (`RPC5`), `48/48 PASS`, 2-run parity SHA-256 ``
