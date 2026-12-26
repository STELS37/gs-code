# ssh-config-client-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for OpenSSH client `ssh_config` directives and safety rules.

## Checks
- ASCII input (`1..512` bytes, `LF`/`CRLF`), `#` comments, blank lines; rejects control bytes (except `\t`, `\n`, `\r`).
- Requires at least one `Host <pattern>` stanza.
- Allowlisted directives: `Host`, `HostName`, `Port`, `User`, `IdentityFile`, `IdentitiesOnly`, `ProxyJump`, `StrictHostKeyChecking`, `ServerAliveInterval`, `ServerAliveCountMax`, `ForwardAgent`, `Compression`, `ControlMaster`, `ControlPath`.
- Rejects missing directive values and unknown directives.
- `Port` strictly numeric in `1..65535`; `ServerAliveInterval` / `ServerAliveCountMax` strictly numeric.
- `IdentitiesOnly`, `ForwardAgent`, `Compression` in `{yes, no}`; `ControlMaster` in `{yes, no, auto, autoask}`; `StrictHostKeyChecking` in `{yes, no, ask, accept-new}`.
- Rejects shell metacharacters (`;`, `|`, `&&`, `` ` ``, `$(`) in `HostName`, `User`, and `ProxyJump`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ssh-config-client-hdr-pure-gs/ssh_config_client_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ssh-config-client-hdr-pure-gs/ssh_config_client_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Output header at `s[0..4]`: `MAGIC=0x53534843` (`"SSHC"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
