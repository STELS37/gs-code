# GS compression and PNG encoding

The codec algorithms live in `src/stdlib/compression.gs`. The PNG encoder in `src/stdlib/png.gs` composes that registered source dependency rather than maintaining a second implementation. Both compile through the existing record-buffer and Linux executable targets.

## Implemented formats

| Operation | Implemented behavior |
| --- | --- |
| Raw DEFLATE decode | Stored, fixed-Huffman and dynamic-Huffman blocks; canonical code construction; overlapping LZ77 copies; 32 KiB history |
| Raw DEFLATE encode | Stored blocks or a fixed-Huffman greedy LZ77 encoder |
| zlib | RFC 1950 headers, window validation, Adler-32 and raw DEFLATE payload |
| gzip | RFC 1952 headers, extra/name/comment fields, header CRC, CRC-32, ISIZE and concatenated members |
| Checksums | Incremental CRC-32 and Adler-32 over packed byte spans |
| PNG encode | RGBA8, filter type 0, IHDR/IDAT/IEND, CRC-32 and one zlib stream |

The DEFLATE layout follows RFC 1951. PNG framing follows the W3C PNG specification. The independent compatibility oracles in tests are Node's zlib and, in the integration investigation, Pillow. These are test tools, not dependencies of the GS algorithms or standalone executables.

The current API processes a complete input span. zlib preset dictionaries are recognized and reported as status 6; supplying dictionary bytes is not implemented in this entry point. The decoder accepts dynamic Huffman coding, while the encoder currently emits fixed or stored blocks. CRC-32 and Adler-32 detect corruption; they are not cryptographic authentication.

## Source API and memory layout

```text
compression_workspace() -> 2048
compression_inflate(arena, input, byteLength, format) -> arena
compression_store(arena, input, byteLength, format) -> arena
compression_deflate(arena, input, byteLength, format) -> arena
compression_transform(arena, input, byteLength, operation, format) -> arena
compression_crc32(input, byteStart, byteLength, previousCRC) -> integer
compression_adler32(input, byteStart, byteLength, previousAdler) -> integer
```

`format` is 0 for raw DEFLATE, 1 for zlib and 2 for gzip. `operation` is 0 for decode, 1 for stored-block encode and 2 for fixed-Huffman LZ77 encode. Initial checksum values are 0 for CRC-32 and 1 for Adler-32. Incremental calls receive the preceding function result, without a caller-side CRC complement.

Regions contain little-endian u32 words. The byte-length argument excludes padding in the last input word. The first 2048 arena words hold codec state; the output begins at byte 8192. Output capacity comes from the remaining caller-owned arena. The API never resizes that region.

| Header word | Meaning |
| --- | --- |
| 0 | Status |
| 1 | Output byte offset, 8192 |
| 2 | Output byte length |
| 22 | Input bytes consumed on successful completion |
| 23 | Completed gzip members |

Statuses are 1 for success, 2 for malformed input, 3 for insufficient output space, 4 for invalid input geometry, 5 for truncated input and 6 for a required preset dictionary. A failed codec publishes output length zero. The executable's checked `outputSpan` boundary emits no partially decoded data on failure. The standalone process exit code is the transport-level result, not the detailed arena status value.

Internal word 2046 selects wrapper checksums. Internal word 2047 holds the output capacity; the PNG consumer uses it to reserve a disjoint scratch tail. Header and workspace fields other than the published span and completion metadata are implementation details. Gzip members reset history and checksums individually, so a later member cannot reference bytes from a preceding member. Raw and zlib decoding report the consumed prefix, allowing callers to retain following bytes.

`examples/native-compression.gs` shows application wrappers composed with the library source.

## Canonical build and reproduction

Source dependencies and target metadata are defined in `src/stdlib/compression-targets.mjs` and registered in the existing self-host registries. The five projections are built with the standard bootstrap command:

```sh
node scripts/bootstrap-native.mjs --build \
  --target generated/native-compression-linux.elf \
  --target generated/native-compression-linux.mjs \
  --target generated/native-png.mjs \
  --target generated/native-png-linux.elf \
  --target generated/native-png-linux.mjs
```

Replacing `--build` with `--check` reproduces and compares those artifacts. There is no additional build system. The `.mjs` Linux companions are verification receipts; the PNG `.mjs` projection transports WebAssembly generated from GS source.

The current build orchestration uses Node. The resulting x86-64 Linux executables run without Node, libc, a dynamic linker or an interpreter. PNG WebAssembly imports only memory, with no host compression or checksum callbacks. This distinction separates source ownership and runtime independence from completion of the whole compiler's self-hosting effort.

## Standalone frame

`generated/native-compression-linux.elf` uses the existing zero-owned region ABI. Its stdin contains five u64 little-endian values followed by the borrowed input padded to a full u32 word:

```text
arenaWords, inputWords, inputByteLength, operation, format, paddedInput
```

`arenaWords = 2048 + ceil(outputCapacityBytes / 4)`. Initial arena data is omitted. On success stdout contains exactly the encoded or decoded bytes, not the workspace.

This Python transport example performs a complete gzip round trip using the GS executable for both directions:

```python
import struct
import subprocess

executable = "src/generated/native-compression-linux.elf"

def transform(payload, operation, format, capacity):
    padded = payload + bytes((-len(payload)) % 4)
    frame = struct.pack("<5Q", 2048 + (capacity + 3) // 4,
                        len(padded) // 4, len(payload), operation, format)
    process = subprocess.run([executable], input=frame + padded,
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                             env={"PATH": ""}, check=True)
    return process.stdout

original = b"GS-owned application data. " * 100
compressed = transform(original, 2, 2, len(original) * 2 + 64)
restored = transform(compressed, 0, 2, len(original))
assert restored == original
```

The caller chooses decode capacity from its application requirements; a compressed input does not imply a small expanded output.

## PNG consumer

`src/native-raster-png.mjs` now transports RGBA bytes to the GS-generated kernel and copies the resulting PNG. The previous `node:zlib` import, host CRC implementation and host PNG chunk construction have been removed. `encodeNativeRasterPNG(width, height, rgba)` retains the renderer's existing interface.

GS packs scanlines into a disjoint filtered-image span. A bounded 256-byte prefix probe chooses fixed Huffman coding or stored blocks for the stream. This preserves cross-row LZ77 matches and avoids wasting a full compression pass on high-entropy frames. The selection is a deterministic heuristic, not a guarantee of the globally smallest PNG. The module reuses its WebAssembly workspace and drops an exceptional peak allocation when subsequent images are much smaller. Returned PNG buffers own their bytes and survive later workspace reuse.

For filtered byte count `n = 4 * width * height + height`, the encoder reserves `67 + n + floor(n / 8)` output bytes, rounded to words, followed by `ceil(n / 4)` scratch words. The PNG executable receives four u64 values: arena words, RGBA words, width and height, followed by the RGBA region. Its output is a standard PNG, byte-identical to the WebAssembly result.

Performance was measured on the shared DE3 development host on 2026-12-16, with warm kernels and the former `node:zlib` encoder as baseline. This is an integration measurement, not a controlled cross-language benchmark. A representative run measured 32x32 solid tiles at approximately 44 versus 39 microseconds, gradient-pattern tiles at 100 versus 83 microseconds and random tiles at 105 versus 82 microseconds. Larger frames still cost more than the established C/zlib implementation, and fixed coding can produce larger files on compressible data. The implemented gain is GS-owned functionality and an independent native execution path, not a claim of universal speed superiority.

## Verification evidence

```sh
node --test --test-concurrency=1 \
  test/native-compression.test.mjs \
  test/native-png.test.mjs \
  test/native-raster-geometry.test.mjs \
  test/native-raster.test.mjs \
  test/native-raster-resolution.test.mjs
```

The native codec corpus includes 632 interoperability and malformed-stream observations: all block types, empty streams, lengths around 65535, independent encode/decode comparisons, randomized biased data, Huffman-only and RLE streams, the single-EOB/empty-distance case, reserved symbols, invalid trees, maximum 32768-byte distances, overlapping copies, truncated prefixes and gzip member-history isolation. The repeated-text fixture is 92,000 input bytes and 1,164 zlib bytes with the current fixed-Huffman encoder; that ratio describes this fixture only.

PNG checks cover chunk CRCs, dimensions, alpha, row boundaries, stored and fixed streams, input immutability, workspace reuse, capacity errors and exact native/WebAssembly equality. Independent Pillow decoding has reproduced the original RGBA bytes. Artifact checks reproduce the selected targets and reject modified executable images.

The native proof engine establishes the declared region-extent contracts. These contracts and executable-lowering verification do not constitute a proof of complete RFC correctness; protocol behavior is additionally checked by the independent corpus.
