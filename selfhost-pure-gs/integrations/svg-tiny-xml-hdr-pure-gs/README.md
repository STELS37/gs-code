# svg-tiny-xml-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for W3C SVG Tiny 1.2 header framing, balanced safe vector tags, and active-content sanitizer guard.

## Files

- `svg_tiny_xml_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate(...)`, zero nested `iterate`, 44 self-test vectors: 12 positive + 32 negative)
- `svg_tiny_xml_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 ( B, sha256 ``)
- `SHA256SUMS` — checksum manifest for `.gs`, `.elf`, and `README.md`

## Validation Rules

- Optional `<?xml ...?>` declaration (rejected if unterminated)
- Root `<svg ...>` with exact `xmlns="http://www.w3.org/2000/svg"`
- Valid 4-number `viewBox="minX minY width height"` (`width > 0`, `height > 0`)
- Balanced safe vector tags: `<g>`, `<path>`, `<rect>`, `<circle>`, `<line>`, `<polyline>`, `<polygon>`, `<title>`, `<defs>`, closing `</svg>`
- Case-insensitive active-content rejection: `<script`, `<foreignObject`, `onload=`, `onclick=`, `onerror=`, `javascript:`, `<!ENTITY`

## Error Codes

`0` OK, `1` empty/length bounds, `2` active content, `3` malformed XML declaration, `4` missing root `<svg>`, `5` invalid/missing `xmlns`, `6` invalid/missing `viewBox`, `7` unclosed tag, `8` mismatched/stray tag, `9` unknown tag.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/svg-tiny-xml-hdr-pure-gs/svg_tiny_xml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/svg-tiny-xml-hdr-pure-gs/svg_tiny_xml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Results

- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- `PASS=44/44`, `OUT_LEN=32768`, `HDR=(1398163233, 1, 0, 44, 44, 44, 4, 16)`
- 2-run runtime parity SHA-256: ``
