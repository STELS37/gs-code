# PDF Header, Classic xref & Trailer Pure-GS Guard (`pdf-xref-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for PDF headers (`%PDF-1.x` / `%PDF-2.0`), classic `xref` tables, `trailer` dictionaries, `startxref`, and trailing `%%EOF` framing.

## Scope
- Header & `%%EOF` framing: exact `%PDF-` + version allowlist (`1.0`..`1.7`, `2.0`), rejects binary garbage before header, `startxref` bounds (`0 < startxref < buf_len`), exact trailing `%%EOF`.
- Classic `xref` & security guards: exact 20-byte entry format (10-digit offset + SP + 5-digit generation + SP + `'n'`|`'f'` + 2-byte EOL), entry `0` free with generation `65535`, in-use offsets strictly in `(0, startxref)`, subsection count anti-bomb cap `<= 32`, overlap/duplicate object range rejection, mandatory `/Size` matching max object end and `/Root` indirect reference in `trailer`.
- Strict linear `s:ints` discipline: zero recursion, zero nested `iterate`, zero multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword.

## Artifacts
- `pdf_xref_hdr_pure_gs_gate.gs` ( lines, SHA-256: ``)
- `pdf_xref_hdr_pure_gs_gate.elf` ( bytes, SHA-256: ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS`

## Verification
```sh
python3 -c 'import struct,sys; sys.stdout.buffer.write(struct.pack("<Q",8192)+bytes(8192*4))' \
  | env -i PATH="" ./pdf_xref_hdr_pure_gs_gate.elf
```
- Summary word magic: `1347965510` (`0x50585246`, `"PXRF"`)
- 2-run output SHA-256 parity: ``
