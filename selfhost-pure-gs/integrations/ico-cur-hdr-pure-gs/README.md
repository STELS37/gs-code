# Windows ICO / CUR Container Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security verifier for Windows ICO / CUR containers (`GS-CODE-PURE-GS-ICO-CUR-HDR-GUARD-CLOSURE`, `BL-051`).

## Properties
- **Strict linear `s:ints`**: no recursion, no nested `iterate`, no reuse of linear bindings, no signed i32 bit-31 shifts, no `record` identifier.
- **ICONDIR & Entry framing**: `idReserved == 0`, `idType` in `{1, 2}`, `1 <= idCount <= 16`, `6 + idCount * 16 <= buf_len`, `bReserved == 0`, `dwBytesInRes > 0`, `dwImageOffset >= 6 + idCount * 16`, `dwImageOffset + dwBytesInRes <= buf_len`.
- **Security & anti-overlap guards**: flat pairwise payload overlap rejection, ICO `wPlanes` in `{0, 1}` and `wBitCount` in `{0, 1, 4, 8, 16, 24, 32}`, CUR hotspot `x <= eff_w`, `y <= eff_h` (`0 -> 256`), overflow/truncation/trailing-byte rejection.
- **Zero-libc deterministic ELF64**: `ico_cur_hdr_pure_gs_gate.elf` (`` B, `sha256:`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- **Gate**: `42/42 PASS`, summary magic `0x49434F31` (`"ICO1"` = `1229147953`), 2-run SHA-256 parity under `env={}` and `env -i PATH=""`: ``.

## Artifacts
- `ico_cur_hdr_pure_gs_gate.gs`
- `ico_cur_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
