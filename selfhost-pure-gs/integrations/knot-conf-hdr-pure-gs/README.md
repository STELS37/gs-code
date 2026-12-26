# knot-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Knot DNS `knot.conf(5)` configuration files (pivoted from `unbound-conf-hdr-pure-gs/`, which already exists on `origin/main` alongside `dnsmasq-conf-hdr-pure-gs/`).

## Scope
- **Allowlisted sections**: `server`, `log`, `remote`, `acl`, `key`, `policy`, `zone`, `template`, `submission`, `database`, `control`, `mod-rrl`, `mod-stats` (duplicate singleton rejection on `server`, `log`, `database`, `control`)
- **Allowlisted keys**: `id`, `listen`, `rundir`, `user`, `identity`, `version`, `max-udp-payload` (`512..4096`), `nsid`, `target`, `address`, `action` (`notify|transfer|update`), `algorithm` (`hmac-sha256|hmac-sha384|hmac-sha512|hmac-md5|hmac-sha1`), `secret`, `storage`, `file`, `domain`, `template`, `semantic-checks` (`on|off|soft`), `dnssec-signing` (`on|off`), `dnssec-policy`, `rate-limit` (`0..100000`), `port` (`1..65535`), `master`, `notify`, `acl`, `module`
- **Syntax & safety checks**: YAML `- ` list item prefixes, duplicate scalar key rejection per section, `#` comments, `LF`/`CRLF` line endings, bare CR and control-byte rejection, empty value rejection, unknown section/key rejection

## Deterministic Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile knot_conf_hdr_pure_gs_gate.gs knot_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF size: `29514` bytes
- ELF SHA-256: `ee16f2f3c51763a4c3b8fae79819742e4c91751324be01bab1b959ffdf32529d`
- Determinism: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYN=0`, `NEEDED=0`
- Runtime ABI: stdin `<Q(8192) + 32768 zero bytes`, stdout `32768` bytes (`8192 x int32 LE`), executed under `env -i PATH=""`
- Self-test: `MAGIC=0x4b4e4f54 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44` (20 valid / 24 invalid cases)
- 2-run stdout SHA-256 parity: `cb48acf75d54386f6c099127cd5319f8b1c1aa6975063ed3f45acb483626907b`
