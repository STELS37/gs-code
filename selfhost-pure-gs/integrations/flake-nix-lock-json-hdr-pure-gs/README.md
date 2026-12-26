# flake-nix-lock-json-hdr-pure-gs

Pure-GS S1 zero-libc static ELF64 validator for Nix `flake.lock` JSON lockfiles.

## Artifact

- Source: `flake_nix_lock_json_hdr_pure_gs_gate.gs`
- Binary: `flake_nix_lock_json_hdr_pure_gs_gate.elf` ( bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Binary SHA-256: ``
- Runtime 2-run SHA-256 parity (`env -i PATH=""`, `geo=8192`): ``
- Summary tag: `(1, 44, 44, 0, 1, 1, 1, 1179405111)` (`"FLK7"` / `0x464C4B37`)
- Self-tests: `44/44 PASS` (12 valid, 32 invalid)

## Validation Scope

- JSON subset with balanced `{}`/`[]`, nesting depth `<= 16`, trailing-comma rejection, and escaped strings
- Requires top-level integer `"version": 7`, non-empty string `"root"`, and `"nodes"` object containing the `"root"` key (any key ordering)
- Non-root nodes require `"locked"` object with `"type"` in `{"github","gitlab","git","path"}`
- Optional `"narHash"` must start with `"sha256-"` followed by `43..44` base64 chars (`[A-Za-z0-9+/=]`)
- Rejects dangling `"inputs"` references, malformed JSON, wrong `"version"`, missing `"root"`/root node, duplicate top-level keys, and control/DEL bytes

## Build

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/flake-nix-lock-json-hdr-pure-gs/flake_nix_lock_json_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/flake-nix-lock-json-hdr-pure-gs/flake_nix_lock_json_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
