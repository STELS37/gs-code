# pdns-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for PowerDNS Authoritative `pdns.conf` configuration files.

## Scope
- **Allowlisted keys**: `launch`, `local-address`, `local-port` (`1..65535`), `daemon` (`yes|no`), `guardian` (`yes|no`), `setuid`, `setgid`, `api` (`yes|no`), `api-key`, `webserver` (`yes|no`), `webserver-port` (`1..65535`), `webserver-address`, `default-soa-content`, `max-queue-length` (`1..1000000`), `loglevel` (`0..9`)
- **Syntax & safety checks**: `key=value` pairs with optional whitespace around `=`, duplicate key rejection (15-bit seen mask), unknown key rejection, empty value and missing `=` rejection, `#` comments, `LF`/`CRLF` line endings, bare CR and control-byte rejection

## Deterministic Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile pdns_conf_hdr_pure_gs_gate.gs pdns_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF size: `21786` bytes
- ELF SHA-256: `8c35c81d9a7c3410bbfe5f4bd278f954235de400862ee1642a4874164a3523d8`
- Determinism: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYN=0`, `NEEDED=0`
- Runtime ABI: stdin `<Q(8192) + 32768 zero bytes`, stdout `32768` bytes (`8192 x int32 LE`), executed under `env -i PATH=""`
- Self-test: `MAGIC=0x50444e53 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44` (20 valid / 24 invalid cases)
- 2-run stdout SHA-256 parity: `d1a3116960867f6413f841a51a9fd16266af42b37241b909239d480fbd946b2b`
