# systemd-networkd-hhf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[HeavyHitterFilter]` qdisc INI configuration sections.

## Validated Rules
- `[HeavyHitterFilter]` (required, >=1 key): `Parent` (`root|ingress|clsact|egress` or `hex:hex`), `Handle` (`[0-9a-fA-F:]{2..9}`), `PacketLimit` (uint).
- Syntax & errors: `#`/`;` comments, `LF`/`CRLF`, control-byte / bare-`CR` / trailing-`CR` rejection, empty / >256 B checks, duplicate section & staged duplicate key rejection, unknown section/key, missing `=`, empty key/value, and invalid value rejection.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Determinism: `DET=true`
- Binary: `systemd_networkd_hhf_hdr_pure_gs_gate.elf` (129258 B, sha256 `172f1bcc37976d4464de6189a501fbdbd14ab7a0c7598fc782018efae7a2164e`)
- Source: `systemd_networkd_hhf_hdr_pure_gs_gate.gs` (sha256 `00bcfd78841cf780db38481c71b998467fe101d9a61bdafda0101e8a2a82a484`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `52/52 PASS`, 2-run `env -i PATH=""` stdout parity `97a3cc82232cd36c50315251c52270258fc874804bdc2316dc4d19071875f028`
