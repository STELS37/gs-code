# splunk-passwords-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `passwords.conf` credential storage configuration headers.

## Allowlisted Keys (12)

1. `password`
2. `username`
3. `realm`
4. `app`
5. `owner`
6. `disabled`
7. `description`
8. `encrypted`
9. `clear_password`
10. `version`
11. `created`
12. `updated`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53505057` (`"SPPW"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-passwords-conf-hdr-pure-gs/splunk_passwords_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-passwords-conf-hdr-pure-gs/splunk_passwords_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-passwords-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_passwords_conf_hdr_pure_gs_gate.elf`: `81898` bytes, sha256 `f92a1b2859d6e60a0ad0dc8737f710127be19a8c871d0dd9494121cc99af19f1` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_passwords_conf_hdr_pure_gs_gate.gs`: `35091` bytes, sha256 `8b46492de13b42046c34bed4003c42caf1fbca7bb4e3d710e0c8a88198f5b1ad`
