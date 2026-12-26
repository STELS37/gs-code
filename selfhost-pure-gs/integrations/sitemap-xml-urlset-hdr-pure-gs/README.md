# sitemap-xml-urlset-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Sitemaps 0.9 XML `<urlset>` and `<sitemapindex>` feeds with `<loc>`, `<lastmod>`, `<changefreq>`, `<priority>`, control-byte guard, balanced tags, and XXE/script rejection.

## Files

- `sitemap_xml_urlset_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate(...)`, <=3 `iterate` calls per function, 44 self-test vectors: 18 positive + 26 negative)
- `sitemap_xml_urlset_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 ( B, sha256 ``)
- `SHA256SUMS` — checksum manifest for `.gs`, `.elf`, and `README.md`

## Validation Rules

- Optional `<?xml ...?>` declaration (rejected if unterminated)
- Control-byte rejection (bytes `< 32` except HT/LF/CR, plus DEL `0x7F`)
- Case-insensitive XXE/script rejection: `<!ENTITY`, `<!DOCTYPE`, `<script`
- Root `<urlset>` (>=1 `<url>` with valid `http://` or `https://` `<loc>`) or `<sitemapindex>` (>=1 `<sitemap>` with valid `http://` or `https://` `<loc>`)
- Optional `<lastmod>` `YYYY-MM-DD` (`MM` in `01..12`, `DD` in `01..31`), optional ISO `T...` suffix
- Optional `<changefreq>` in `{always, hourly, daily, weekly, monthly, yearly, never}`
- Optional `<priority>` in `0.0..1.0`
- Balanced tag stack (depth `<= 16`)

## Error Codes

`0` OK, `1` empty/length bounds, `2` control byte, `3` XXE/script injection, `4` malformed XML declaration, `5` invalid root tag, `6` invalid/empty `<loc>`, `7` invalid `<lastmod>`, `8` invalid `<changefreq>`, `9` invalid `<priority>`, `10` missing entry or `<loc>`, `11` unbalanced/mismatched/unclosed tag.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sitemap-xml-urlset-hdr-pure-gs/sitemap_xml_urlset_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sitemap-xml-urlset-hdr-pure-gs/sitemap_xml_urlset_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results

- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- `PASS=44/44`, `OUT_LEN=32768`, `HDR=(1397577761, 1, 0, 44, 44, 44, 4, 16)`
- 2-run runtime parity SHA-256: ``
