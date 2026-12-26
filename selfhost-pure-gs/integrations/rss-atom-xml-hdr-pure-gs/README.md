# rss-atom-xml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for RSS 2.0 and Atom 1.0 XML syndication feed headers, balanced tags, mandatory non-empty children, control-byte guard, and XXE/script rejection.

## Files

- `rss_atom_xml_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate(...)`, <=3 `iterate` calls per function, 44 self-test vectors: 13 positive + 31 negative)
- `rss_atom_xml_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 ( B, sha256 ``)
- `SHA256SUMS` — checksum manifest for `.gs`, `.elf`, and `README.md`

## Validation Rules

- Optional `<?xml ...?>` declaration (rejected if unterminated)
- Control-byte rejection (bytes `< 32` except HT/LF/CR, plus DEL `0x7F`)
- Case-insensitive XXE/script rejection: `<!ENTITY`, `<!DOCTYPE`, `<script`
- RSS 2.0 mode: `<rss version="2.0">` with `<channel>`, non-empty `<title>` and `<link>`, closing `</rss>`
- Atom 1.0 mode: `<feed xmlns="http://www.w3.org/2005/Atom">` with non-empty `<title>`, `<id>`, and `<updated>`, closing `</feed>`
- Balanced tag stack (depth `<= 16`)

## Error Codes

`0` OK, `1` empty/length bounds, `2` control byte, `3` XXE/script injection, `4` malformed XML declaration, `5` invalid/missing root tag, `6` invalid/missing RSS `version="2.0"`, `7` invalid/missing Atom `xmlns`, `8` missing or empty mandatory child element, `9` unbalanced/mismatched/unclosed tag.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rss-atom-xml-hdr-pure-gs/rss_atom_xml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rss-atom-xml-hdr-pure-gs/rss_atom_xml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results

- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- `PASS=44/44`, `OUT_LEN=32768`, `HDR=(1381192481, 1, 0, 44, 44, 44, 4, 16)`
- 2-run runtime parity SHA-256: ``
