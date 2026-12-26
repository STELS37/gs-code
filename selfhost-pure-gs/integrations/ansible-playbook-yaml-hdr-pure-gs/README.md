# ansible-playbook-yaml-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for an ASCII Ansible playbook YAML subset (`MAGIC=0x414E5342` `"ANSB"`).

## Validation Rules
- Accepts ASCII Ansible playbook YAML with `LF` or `CRLF` line endings, `#` comments, optional `---` / `...` document markers, and spaces-only indentation.
- Requires a top-level YAML list of plays (`- ` at column 0), where each play includes non-empty `hosts:` and a `tasks:` list with at least one task item (`- `).
- Supports optional play keys `name:`, `become:` (`true|false|yes|no`), `vars:`, and `handlers:`.
- Rejects empty documents, missing/empty `hosts:`, missing/empty `tasks:`, invalid `become:` booleans, tab indentation, bare `CR`, control bytes / non-ASCII bytes, and content before the first play.

## Error Codes
| Code | Meaning |
| --- | --- |
| `0` | OK |
| `1` | Control or non-ASCII byte |
| `2` | Tab indentation |
| `3` | Empty document (0 plays) |
| `4` | Bare CR |
| `5` | Content before first play |
| `6` | Missing or empty `hosts:` |
| `7` | Missing or empty `tasks:` |
| `8` | Invalid `become:` boolean |

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ansible-playbook-yaml-hdr-pure-gs/ansible_playbook_yaml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ansible-playbook-yaml-hdr-pure-gs/ansible_playbook_yaml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Results
- Binary: `ansible_playbook_yaml_hdr_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Build SHA-256: ``
- Vectors: `44/44` PASS (22 positive + 22 negative), schema `20`, mode `1`, magic `0x414E5342`
- Runtime 2-run SHA-256 parity under `env -i PATH=""`: verified
