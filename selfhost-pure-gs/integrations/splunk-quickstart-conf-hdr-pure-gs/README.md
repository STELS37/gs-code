# splunk-quickstart-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `quickstart.conf` onboarding search configuration headers.

## Allowlisted Keys (12)

1. `label`
2. `description`
3. `search`
4. `app`
5. `view`
6. `order`
7. `icon`
8. `disabled`
9. `category`
10. `doc_link`
11. `earliest_time`
12. `latest_time`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53505153` (`"SPQS"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-quickstart-conf-hdr-pure-gs/splunk_quickstart_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-quickstart-conf-hdr-pure-gs/splunk_quickstart_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-quickstart-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_quickstart_conf_hdr_pure_gs_gate.elf`: `81898` bytes, sha256 `82433db11643ddc0b3892234e6debc26c6efab6cdae3f503d94ae93ae1586000` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_quickstart_conf_hdr_pure_gs_gate.gs`: `35157` bytes, sha256 `73759d23469f8ff4f766cb104bb1bafc57f1161ade8359cee5b0047359b09384`
