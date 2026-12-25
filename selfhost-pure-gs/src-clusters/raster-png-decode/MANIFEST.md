# Cluster: raster-png-decode

Canonical zero-libc ELF64 full PNG pixel decoder for `src/native-raster-png-decode.mjs`.

- Binary: `gs_raster_png_decode.elf`
- Supports: PNG signature, chunk CRC-32, strict ordering, IHDR validation, RFC 1950 zlib + Adler-32, RFC 1951 DEFLATE (stored/fixed/dynamic Huffman), all 5 PNG filters (None/Sub/Up/Avg/Paeth), Adam7 deinterlacing, color types 0/2/3/4/6, bit depths 1/2/4/8/16, PLTE+tRNS, 8-bit and 16-bit RGBA output.
- Entrypoints: `selftest`, `inspect <file>`, `decode <file> [--depth 8|16] [--hex]`
- Security: `O_NOFOLLOW=0400000`, zero libc, zero libgcc, static `-nostdlib`, bounded static arenas, deterministic relink.
