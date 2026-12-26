# dns-edns0-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 1035 DNS wire parser, RFC 6891 EDNS0 OPT validator, RFC 7871 Client Subnet (ECS) validator, and anti-amplification guard.

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dns-edns0-pure-gs/dns_edns0_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dns-edns0-pure-gs/dns_edns0_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- ELF64 size: `46154` bytes
- ELF64 SHA-256: `a5f023b8c73d463c1c033f2610812e665459a66e4467f2190b65ec6768ac325c`
- Linkage: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Runtime: `env -i PATH=""`
- Gate result: `40/40 PASS` (summary magic `0x444e5330` = `1145983792`)
- 2-run stdout SHA-256 parity: `57177673b14c155331040775a409b533a5354f6f1a029b59c3d2db6fefe315c8`

## Coverage (40 checks)

- **RFC 1035 Header (1-6)**: query/response flags, truncation reject, RR count bound, >512B bound, TC bit.
- **RFC 1035 Domain Name Decoder (7-20)**: normal labels, root `.`, 1-hop and 2-hop compression pointers, 63-byte label bound, reserved label types (`01`/`10`), self/mutual pointer loops, forward pointers, out-of-bounds pointers, truncated label, >255-byte name reject.
- **RDATA Validators (21-28)**: `A` (4B), `AAAA` (16B), `TXT`, `MX` (preference + domain), `CNAME`.
- **RFC 6891 EDNS0 OPT RR (29-34)**: valid `type=41`/root/UDP 1232/`DO=1`, non-root owner reject, UDP `<512` and `>4096` reject, non-zero version reject, wrong RR type reject.
- **RFC 7871 ECS (35-38)**: IPv4 `/24`, IPv6 `/56`, invalid family reject, invalid prefix reject.
- **Anti-amplification guard (39-40)**: response/query ratio allow/reject.
