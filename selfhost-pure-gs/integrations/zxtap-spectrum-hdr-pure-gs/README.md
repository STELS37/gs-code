# zxtap-spectrum-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc static ELF64 validator for ZX Spectrum `.tap` cassette block framing, 17-byte header blocks, and XOR checksum verification.

## Checks
- Image length bounds: `4 <= buf_len <= 4000`.
- Flat single-pass iterative walk over up to `16` blocks (no nested `iterate`).
- Each block: LE16 `blk_len >= 2`, `blk_len` fits in remaining buffer, `flag` byte in `{0x00, 0xFF}`, trailing XOR checksum matches XOR of `flag` + all payload bytes.
- Header blocks (`flag == 0x00`): `blk_len == 19`, `type` in `0..3` (Program / NumArray / CharArray / Code), 10-byte printable ASCII filename (`0x20..0x7E`), LE16 `data_len`, `param1`, `param2`.
- Exact EOF alignment (`state == 0`, `blocks >= 1`, no trailing garbage).

## ABI
- Input: `struct.pack("<Q4096i", 4096, *words)` (`word[0]=op`, `op=1` validate with `word[1]=buf_len` and `word[64..]=bytes`, `op=99` built-in self-test).
- Output: 4096 LE `i32` words (`MAGIC=1515738192`, `OK`, `ERR`, `VAL`, `HDR_CNT/TOTAL`).
- Built-in self-test: `44/44 PASS` under `env -i PATH=""`.
