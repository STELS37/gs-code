# nsd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for NLnet Labs NSD `nsd.conf(5)` authoritative DNS server configuration files.

## Scope
- **Allowlisted sections**: `server`, `remote-control`, `zone`, `pattern`, `key`, `verify` (duplicate singleton rejection on `server`, `remote-control`, `verify`)
- **Allowlisted keys**: `server-count` (`1..256`), `ip-address` (repeatable), `port` (`1..65535`), `do-ip4` (`yes|no`), `do-ip6` (`yes|no`), `hide-version` (`yes|no`), `identity`, `username`, `chroot`, `pidfile`, `logfile`, `database`, `zonesdir`, `name`, `zonefile`, `provide-xfr` (repeatable), `allow-notify` (repeatable), `algorithm` (`hmac-sha256|hmac-sha384|hmac-sha512|hmac-md5|hmac-sha1`), `secret`
- **Syntax & safety checks**: unindented `<section>:` headers, indented `key: value` directives, per-section scalar duplicate key rejection, unknown section/key rejection, empty value and missing `:` rejection, `#` comments, `LF`/`CRLF` line endings, bare CR and control-byte rejection

## Deterministic Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile nsd_conf_hdr_pure_gs_gate.gs nsd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF size: `26426` bytes
- ELF SHA-256: `afc75c698c0286cb9d93526adbfc01ed4a789d3f8ab39a7cb1821a6c09c0daab`
- Determinism: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYN=0`, `NEEDED=0`
- Runtime ABI: stdin `<Q(8192) + 32768 zero bytes`, stdout `32768` bytes (`8192 x int32 LE`), executed under `env -i PATH=""`
- Self-test: `MAGIC=0x4e534443 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44` (20 valid / 24 invalid cases)
- 2-run stdout SHA-256 parity: `4bde448314ffc8fd2d41cf78f3e7ed0af00ce24d13595bf93d7397591518185e`
