# adobe-afm-font-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 gate validating ASCII Adobe Font Metrics (`.AFM`) headers, bounding boxes, and `StartCharMetrics`/`EndCharMetrics` tables.

## Scope

- **Byte & line framing:** accepts `LF` or `CRLF` terminated printable ASCII (`0x20..0x7E`), rejects control bytes, DEL, non-ASCII, lone `CR`, line lengths `> 128`, and line counts `> 32`.
- **Leading header:** requires line 0 `"StartFontMetrics "` with version in `{"2.0", "3.0", "4.0", "4.1"}`.
- **Font metadata:** requires `"FontName "` non-empty printable non-space token and `"FontBBox "` with 4 signed integers satisfying `llx <= urx` and `lly <= ury`.
- **Glyph metrics table:** requires balanced `"StartCharMetrics <N>"` .. `"EndCharMetrics"` with exact `N` glyph metric lines (`C <code> ; WX <w> ; N <name> ;`).
- **Terminator:** requires `"EndFontMetrics"`.
- **Pure-GS S1 constraints:** strict linear `s:ints`, three flat `iterate(...)` passes (zero nested `iterate`), zero recursion, zero signed bit-31 shifts, zero reserved keyword `record`, zero eager `ints_set` in nested ternaries.
- **Zero-libc static ELF64:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic build via `gs_driver_p3.elf --det-compile --geo 8192,0,0,0,0,0,0,0 --region-result`.

## Self-Test

- `44/44 PASS` under `env -i PATH=""`
- Summary tuple at `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x41464D31)`
- Per-test PASS/FAIL flags at `s[7944..7987]`
