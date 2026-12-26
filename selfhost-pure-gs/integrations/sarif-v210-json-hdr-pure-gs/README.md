# sarif-v210-json-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for OASIS SARIF 2.1.0 JSON static analysis log headers.

## Scope

- Balanced JSON `{}` / `[]` framing (depth `<= 16`, quoted strings with escapes, control-byte rejection)
- Top-level object requiring `"version": "2.1.0"` and `"runs"` array
- Optional `"$schema"` requiring a non-empty string
- Duplicate top-level key detection (known keys and FNV-style hashed custom keys)
- Per-run validation requiring `"tool"` object containing `"driver"` object with non-empty `"name"` string
- Optional `"results"` array validation with `"level"` restricted to `{"none", "note", "warning", "error"}`

## Error Codes

- `0`: OK
- `1`: Malformed JSON (empty, unbalanced, bad escape, non-object root, depth > 16, control byte)
- `2`: Missing required top-level key (`version` or `runs`)
- `3`: Invalid `version` (must be `"2.1.0"`)
- `4`: Invalid `runs` (must be array of objects)
- `5`: Missing or invalid `tool.driver.name`
- `6`: Invalid `results` or `level`
- `7`: Duplicate top-level key
- `8`: Invalid `$schema`

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  sarif_v210_json_hdr_pure_gs_gate.gs \
  sarif_v210_json_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at words `7936..7943`: `(1, 44, 44, 0, 1, 1, 1, 0x53415231)`.
