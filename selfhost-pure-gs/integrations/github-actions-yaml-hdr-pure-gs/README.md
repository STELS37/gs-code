# github-actions-yaml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for a strict GitHub Actions workflow YAML subset.

## Scope

- Accepts ASCII workflow YAML with `LF`/`CRLF` line endings, `#` comments, and spaces-only indentation (tabs rejected).
- Allowed top-level keys: `name`, `on`, `permissions`, `env`, `concurrency`, `defaults`, `jobs` (unknown and duplicate top-level keys rejected).
- Requires `on:` and `jobs:` with at least one named job matching `[A-Za-z_][A-Za-z0-9_-]*`.
- Requires each job to define `runs-on:` and a non-empty `steps:` list where every step contains either `uses:` or `run:` (never missing both).
- Rejects control bytes (`< 0x20` except `\t`, `\r`, `\n`), tab indentation, malformed top-level lines missing `:`, unknown/duplicate top-level keys, missing `on:`/`jobs:`, empty `jobs:`/`steps:`, invalid job identifiers, jobs missing `runs-on:`/`steps:`, and steps missing both `uses:` and `run:`.
- 44 built-in self-test vectors executed in a single flat `iterate(...)` pass.

## Build & Run

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/github-actions-yaml-hdr-pure-gs/github_actions_yaml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/github-actions-yaml-hdr-pure-gs/github_actions_yaml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs summary tuple `(1, 44, 44, 0, 1, 1, 1, 0x47484159)` (`"GHAY"`) in `s[0..7]` under `env -i PATH=""`.
