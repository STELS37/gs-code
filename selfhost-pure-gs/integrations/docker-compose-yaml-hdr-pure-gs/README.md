# docker-compose-yaml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Docker Compose / Compose Spec YAML subset validator (`selfhost-pure-gs/integrations/docker-compose-yaml-hdr-pure-gs/`).

## Scope & Validation Rules

Validates printable ASCII Compose YAML documents (`LF` or `CRLF` line endings, `#` comments, blank lines, spaces-only indentation):

- Rejects empty documents (`err=1`), tab indentation (`err=2`), control bytes / `DEL` / bare `CR` (`err=3`), and malformed top-level lines missing `:` (`err=10`).
- Allows only top-level keys `version`, `name`, `services`, `volumes`, `networks`, `configs`, `secrets` (unknown key -> `err=12`, duplicate key -> `err=11`).
- Requires top-level `services:` (`err=4`) with at least one named service (`err=5`) matching `[A-Za-z0-9._-]+` (`err=6`).
- Requires each service to define `image:` or `build:` (`err=7`).
- Validates optional `ports:` list entries (`- <container>` or `- <host>:<container>`, optional matching single/double quotes, optional `/tcp` or `/udp` suffix): port numbers must be in `1..65535` (`err=8`), protocol suffix must be `/tcp` or `/udp` if present (`err=9`).

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile docker_compose_yaml_hdr_pure_gs_gate.gs docker_compose_yaml_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Environment: `env -i PATH=""`
- Binary: static zero-libc ELF64 (`98,090` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `c3d47f3b10e9bdcb574f0c2f8f28ede9a7411ec3cfb33b631918184ff8435dbf`
- Self-test: `44/44 PASS` (`20` positive Compose cases + `24` negative rejection cases), `SUMMARY=(1, 44, 44, 0, 20, 1, 4410704)` (`0x434d50`)
- Runtime input: `struct.pack("<Q", 16384) + bytes(16384 * 4)` on stdin under `env -i PATH=""`
- Runtime output: `65,536` bytes, 2-run SHA-256 parity `6351f8928bfebfa527c9f7acb8f04c4e0a42d4ea0e1e184109d2bcbd92a37865`

## Files

- `docker_compose_yaml_hdr_pure_gs_gate.gs` — pure-GS S1/S4-compliant validator and 44-vector self-test suite
- `docker_compose_yaml_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary
- `README.md` — specification and verification summary
- `SHA256SUMS` — SHA-256 checksums for `.gs`, `.elf`, and `README.md`
