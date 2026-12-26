# vault-raft-retry-hcl-hdr-pure-gs

Standalone pure-GS zero-libc HashiCorp Vault Raft Retry Join `.hcl` configuration validator (`ELF64`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`).

## Allowlisted keys
`leader_api_addr`, `auto_join`, `auto_join_scheme`, `auto_join_port`, `leader_ca_cert`, `leader_ca_cert_file`, `leader_client_cert`, `leader_client_cert_file`, `leader_client_key`, `leader_client_key_file`, `leader_tls_servername`, `description`

## Guarantees
- `#` and `//` line comments, `LF` and `CRLF` line endings
- Duplicate key rejection via staged pending slot (`1035` -> `1040..1051`)
- Control-byte and bare-`CR` rejection
- Unique 4-byte `MAGIC`: `0x5652524A` (`1448235594`)
- 44 deterministic self-tests (`PASS=44/44`)

## Deterministic build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vault-raft-retry-hcl-hdr-pure-gs/vault_raft_retry_hcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vault-raft-retry-hcl-hdr-pure-gs/vault_raft_retry_hcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
