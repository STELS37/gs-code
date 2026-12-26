# ISOBMFF / MP4 Box Tree Pure-GS Zero-Libc Guard

Standalone deterministic zero-libc Pure-GS subsystem verifying ISO/IEC 14496-12 ISOBMFF / MP4 box framing and iterative box-tree security bounds (`ftyp`, `moov`, `trak`, `mdia`, `minf`, `stbl`, `mdat`, `meta`, `free`, `skip`).

Does not modify `std/`. Zero recursion, zero nested `iterate(...)`.

## Checks (42/42)

- **Group 1 (1..14):** BE32 `size`, `size==1` 64-bit `largesize >= 16`, `size==0` to-EOF box, invalid `size 2..7`, printable ASCII 4CC type check.
- **Group 2 (15..28):** `ftyp`-first rule, 4-byte aligned `compatible_brands`, duplicate `ftyp`/`moov` rejection, parent/child boundary checks, `size==0` inside container rejection.
- **Group 3 (29..42):** Iterative container stack depth cap `<= 8`, anti-box-bomb count cap `<= 32`, high-byte/control 4CC rejection, signed-safe `largesize` checks, empty/trailing garbage rejection.

## Latest Verification

- `DET=true` (` B`, `sha256: `)
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""` 2-run SHA-256 parity: ``
- `42/42 PASS` (`overall=1`, `first_fail=0`, `g1=1 g2=1 g3=1`)
