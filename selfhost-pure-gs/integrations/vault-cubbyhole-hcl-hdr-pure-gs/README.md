# vault-cubbyhole-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Cubbyhole secrets engine `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`path`, `type`, `description`, `default_lease_ttl`, `max_lease_ttl`, `force_no_cache`, `audit_non_hmac_request_keys`, `audit_non_hmac_response_keys`, `listing_visibility`, `passthrough_request_headers`, `allowed_response_headers`, `seal_wrap`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x56435542` (`1447253314`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-cubbyhole-hcl-hdr-pure-gs/vault_cubbyhole_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-cubbyhole-hcl-hdr-pure-gs/vault_cubbyhole_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
