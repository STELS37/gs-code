# cyclonedx-json-sbom-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc CycloneDX 1.4/1.5/1.6 JSON SBOM validator.

## Validated Contract
- JSON framing: balanced `{}`/`[]`, depth `<= 16`, quoted strings with JSON escapes, non-empty object root.
- Required top-level keys (with duplicate-key rejection): `"bomFormat": "CycloneDX"`, `"specVersion"` in `{"1.4", "1.5", "1.6"}`, integer `"version" >= 1`.
- Optional `"serialNumber"`: strict `"urn:uuid:<8-4-4-4-12 hex>"` validation (exact length 45).
- Optional `"components"` array: each object requires `"type"` in `{"application", "framework", "library", "container", "device", "firmware", "file"}` and non-empty `"name"`.
- Self-tests: `44/44` positive and negative vectors via a single flat state machine (zero nested `iterate`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cyclonedx-json-sbom-hdr-pure-gs/cyclonedx_json_sbom_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cyclonedx-json-sbom-hdr-pure-gs/cyclonedx_json_sbom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Input: `struct.pack('<II', 8192, 0) + b'\x00' * 32768` on stdin.
- Output: `32768` bytes (`8192` LE `i32` words) on stdout.
- Header `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 1128552497)` (`magic = 0x43445831` / `"CDX1"`).
- Flags `s[7944..7987]`: `44/44` per-check PASS(`1`).
