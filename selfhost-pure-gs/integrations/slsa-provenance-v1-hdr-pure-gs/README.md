# slsa-provenance-v1-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for SLSA v1.0 / in-toto Statement v1 JSON envelopes.

## Scope

- Validates JSON framing in a single flat `iterate(...)` pass: balanced `{}` / `[]` nesting (depth `<= 16`), quoted strings with valid escapes, and strict rejection of control bytes (`< 0x20`).
- Rejects duplicate top-level keys among `"_type"`, `"predicateType"`, `"subject"`, and `"predicate"`.
- Requires `"_type": "https://in-toto.io/Statement/v1"`.
- Requires `"predicateType": "https://slsa.dev/provenance/v1"`.
- Requires non-empty `"subject"` array where each entry is an object containing a non-empty `"name"` string and a `"digest"` object with a valid 64-hex `"sha256"` string.
- Requires `"predicate"` object containing a `"buildDefinition"` object.
- 44 built-in self-test vectors covering valid variants (whitespace, hex cases, multi-subject, escaped strings, reordered keys, extra fields) and negative cases (truncation, unclosed strings, control bytes, bad framing/escapes/depth, duplicate/missing keys, bad URIs, empty/non-array subject, empty/missing name, missing digest/sha256, short/non-hex sha256, missing buildDefinition).

## Build & Run

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/slsa-provenance-v1-hdr-pure-gs/slsa_provenance_v1_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/slsa-provenance-v1-hdr-pure-gs/slsa_provenance_v1_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs summary tuple `(1, 44, 44, 0, 1, 1, 1, 0x534C5341)` (`"SLSA"`) in `s[0..7]` under `env -i PATH=""`.
