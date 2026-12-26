# Pure-GS Zero-Libc LZ4 Frame Format v1.6.x + LZ4 Block Codec + XXH32 Gate

Standalone, deterministic, zero-libc Pure-GS implementation of:
- **XXH32** (magic primes, seed, 4-stripe accumulator loop, 4-byte/1-byte tails, avalanche, HC byte extraction)
- **LZ4 Frame Header v1.6.x** (`0x184D2204`, FLG/BD/C.Size/DictID, reserved-bit rejection, Block MaxSize 4..7, Header Checksum)
- **LZ4 Block Codec** (encode + decode: literal/match tokens, extended `255` lengths, 16-bit LE offset, overlapping RLE copy, `offset==0` / OOB / truncation / zip-bomb cap guards)
- **LZ4 Full Frame** (encode + decode, compressed & uncompressed blocks, `B.Checksum`, `EndMark 0x00000000`, `C.Size`, `C.Checksum`, tamper rejection)

Uses strict single-use linear `s:ints` passing (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`) and pure `iterate(...)` loops (zero recursion).

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/lz4-frame-pure-gs/lz4_frame_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lz4-frame-pure-gs/lz4_frame_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verify

```sh
(cd selfhost-pure-gs/integrations/lz4-frame-pure-gs && sha256sum -c SHA256SUMS)
python3 -c "import struct, subprocess, sys; p=subprocess.run(['env','-i','PATH=','./selfhost-pure-gs/integrations/lz4-frame-pure-gs/lz4_frame_pure_gs_gate.elf'],input=struct.pack('<Q', 8192) + bytes(32768),capture_output=True,check=True); v=' '.join(str(x) for x in struct.unpack_from('<8i',p.stdout,31744)); print('LZ4_FRAME_PURE_GS_GATE=PASS' if v=='1 34 34 0 1 1 1 1280980038' else f'LZ4_FRAME_PURE_GS_GATE=FAIL ({v})'); sys.exit(0 if v=='1 34 34 0 1 1 1 1280980038' else 1)"
```

## Region ABI (`8192` i32 words, `32768` bytes LE)

- `s[0..1023]` — raw input / frame byte buffer
- `s[1024..2047]` — compressed / encoded frame byte buffer
- `s[2048..3071]` — decompressed / round-trip byte buffer
- `s[3072..3199]` — XXH32 & LZ4 codec state / decoded header registers
- `s[7936..7943]` — gate summary `(1, 44, 44, 0, 1, 1, 1, 1280980038)` (`0x4C5A3446` `"LZ4F"`)
- `s[7944..7987]` — per-check flags (`1..44`, all `1`)

## Checks (`44/44 PASS`)

- **1–8 (XXH32):** empty, `"abc"`, seeded `0x9E3779B1`, exact 16 B 4-stripe, 43 B fox, 64 B `0x5A`, header checksum byte (`FLG=0x60, BD=0x40` → `HC=130`), avalanche sensitivity (`"abd"`)
- **9–18 (Frame Header):** minimal 7 B, full 19 B (`C.Size` + `DictID` + checksums), `BD=0x60/0x70`, reject bad magic, bad version, FLG reserved bit, BD reserved bit, invalid Block MaxSize, tampered HC, truncated header
- **19–28 (Block Codec):** empty, literals-only RT, extended literal len (`30 B`), non-overlapping backref, overlapping RLE (`offset=1`, `40 B`), extended match len (`280 B`), encoder compression RT (`128 B`), reject `offset==0`, reject `offset > dst_pos`, reject zip-bomb cap overflow
- **29–34 (Full Frame & Tamper):** full frame encode/decode RT (`128 B`), uncompressed block (`0x80000003`), reject tampered `B.Checksum`, tampered `C.Checksum`, tampered block payload, `C.Size` mismatch
- **35–44 (Skippable Frames & Extended Security Guards):** skippable `0x184D2A50`/`0x184D2A5F`, reject skippable size mismatch & overflow, `Content_Size <= 16MB` & high32==0 guards, trailing garbage & truncated EndMark rejection, `block_size <= max_block_size` guard, `BD=0x00` rejection
