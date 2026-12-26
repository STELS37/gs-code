# RAD Game Tools Bink Header Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security verifier for RAD Game Tools Bink (`.bik`) video container headers (`"BIKf"`, `"BIKg"`, `"BIKh"`, `"BIKi"`) and frame offset index tables.

## Artifacts
- `bink_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero signed i32 bit-31 shifts, zero external imports).
- `bink_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest (`3/3 OK`).

## Verification Scope (42/42 PASS)
1. **Header framing**: `buf_len >= 44`, exact 4-byte magic (`"BIKf"`, `"BIKg"`, `"BIKh"`, `"BIKi"`), `file_size + 8 == buf_len`, `1 <= num_frames <= 32`, `1 <= width <= 16384`, `1 <= height <= 16384`, `fps_num > 0`, `fps_den > 0`.
2. **Frame index & security guards**: `num_audio_tracks <= 8`, index table bounds `[44 + num_audio_tracks * 12, buf_len]`, `(num_frames + 1)` LE32 entries with keyframe bit masked (`offset & ~1`), strictly increasing offsets inside `[index_end, buf_len]`, final entry `== buf_len`.

## Compile & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bink-hdr-pure-gs/bink_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bink-hdr-pure-gs/bink_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + bytes(32768)` under `env -i PATH=""`.
Output summary header at `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1112100427)` (`"BINK"`).
