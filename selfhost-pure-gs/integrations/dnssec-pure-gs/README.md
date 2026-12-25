# Pure-GS Zero-Libc DNSSEC Validator (RFC 4034 / RFC 4035 / RFC 1982)

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/dnssec-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Strict single-use linear `s:ints` passing and pure `iterate(...)` loops (zero recursion) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `dnssec_pure_gs_gate.gs` — Pure-GS RFC 4034/4035 wire codec, canonical owner/RRset ordering, RFC 4034 Appendix B key-tag, RFC 1982 serial window, `std/sha256.gs` DS digest check, fail-closed chain-of-trust SM, and 32-check self-gate
- `dnssec_pure_gs_gate.elf` — static zero-libc ELF64 (`96,682 B`, SHA-256 `7b27d933464faca8e0922d967937abfe36825cc32691c83cd561ec896035704b`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dnssec-pure-gs/dnssec_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dnssec-pure-gs/dnssec_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–14 (Wire Codec & Parsing):** `DNSKEY` KSK/ZSK parsing + RFC 4034 Appendix B key-tag (`5475` / `31656`), `protocol != 3`, deprecated `RSAMD5` (`alg=1`), truncated `DNSKEY`, empty public key, `DS` SHA-256 (`digest_type=2`), rejected SHA-1 (`digest_type=1`) and truncated digest, `RRSIG` valid/truncated/deprecated `RSAMD5`, `NSEC` bitmap parsing, `NSEC3` valid & unsupported hash algorithm.
- **Checks 15–24 (Canonical Name, Compression Guard & RFC 1982 Window):** lowercase normalization, valid backward compression pointer, self-pointer/forward loop rejection, truncated label & reserved `0x80` label rejection, RFC 4034 §6.1 right-to-left canonical wire sort, unsorted owner rejection, RFC 1982 serial arithmetic (normal & wraparound valid/expired/not-yet-valid/inverted).
- **Checks 25–32 (`std/sha256.gs` DS Digest & Chain-of-Trust SM):** live `std/sha256.gs` DS SHA-256 digest verification (`example.com.` + KSK), tampered DNSKEY pubkey rejection, wrong `key_tag`, wrong algorithm, `INSECURE` (`0`) unsigned delegation, `SECURE` (`1`) full valid chain, `BOGUS` (`2`) expired `RRSIG`, `BOGUS` (`2`) `labels > owner_labels` and mismatched signer name.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `wire_ok` (`1`)
- `s[7941]` = `canon_ok` (`1`)
- `s[7942]` = `chain_ok` (`1`)
- `s[7943]` = `magic` (`1145983811` = `0x444E5343`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `7ba15cd471de92adb28c3359592e0ef19424f20ed20a94c58ca05df403a2ae16` (`32,768 B`).
