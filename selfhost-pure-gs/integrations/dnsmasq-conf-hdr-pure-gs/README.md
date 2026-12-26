# dnsmasq-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for `dnsmasq.conf` DNS/DHCP configuration directives.

## Checks
- Value directives: `port=<0..65535>`, `listen-address=<IPv4>`, `interface=<ifname>`, `domain=<name>`, `server=/<domain>/<IPv4>`, `address=/<domain>/<IPv4>`, `dhcp-range=<start>,<end>[,<netmask>],<lease>` (3 or 4 comma-separated fields; lease `<digits>[smhd]?` or `infinite`)
- Boolean flags (reject `=value`): `no-resolv`, `no-hosts`, `bogus-priv`, `domain-needed`, `expand-hosts`
- Strict printable ASCII/tab/CR/LF validation, `#` comments, LF/CRLF framing, empty/oversized (`>1024 B`) rejection
- Magic `0x444E534D` (`"DNSM"` = `1145983821`), **46/46** self-test vectors (`20` positive, `26` negative/fail-closed)

## Build & Run ABI
- Compile: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile dnsmasq_conf_hdr_pure_gs_gate.gs dnsmasq_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Run: `{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | env -i PATH="" ./dnsmasq_conf_hdr_pure_gs_gate.elf > out.bin`
- Binary: `` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, run parity ``
