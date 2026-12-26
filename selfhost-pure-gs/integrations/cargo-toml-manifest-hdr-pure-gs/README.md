# cargo-toml-manifest-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for a Rust `Cargo.toml` package manifest TOML subset.

## Scope

- Accepts ASCII `Cargo.toml` with `LF`/`CRLF` line endings and `#` comments.
- Allowed sections: `[package]`, `[dependencies]`, `[dev-dependencies]`, `[build-dependencies]`, `[features]`, `[lib]`, `[workspace]`, and repeatable `[[bin]]`.
- Requires either `[package]` or `[workspace]`.
- For `[package]`: requires crate `name = "..."` matching `[A-Za-z][A-Za-z0-9_-]*` and SemVer `version = "X.Y.Z"` (digits), with optional `edition` in `{"2015","2018","2021","2024"}`.
- Rejects control bytes, unclosed `[` or `"`, unknown/duplicate singleton section headers, bare key=value before first section, malformed key=value lines, missing required `[package]` keys, invalid crate name, invalid SemVer, and invalid `edition`.
- 44 built-in self-test vectors executed in a single flat `iterate(...)` pass.

## Build & Run

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cargo-toml-manifest-hdr-pure-gs/cargo_toml_manifest_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cargo-toml-manifest-hdr-pure-gs/cargo_toml_manifest_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs summary tuple `(1, 44, 44, 0, 1, 1, 1, 0x43415247)` (`"CARG"`) in `s[0..7]` under `env -i PATH=""`.
