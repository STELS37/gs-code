# pnm-pam-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Netpbm PNM/PAM (`P1..P7`) header parser and security verifier gate (`GS-CODE-PURE-GS-PNM-PAM-HDR-GUARD-CLOSURE`).

## Guarantees
- Strict linear `s:ints` (`ints_get`/`ints_set`), zero recursion, zero nested `iterate`, no bit-31 signed shifts, no eager `ints_set` inside nested ternaries.
- Header framing: exact `"P1".."P7"` magic followed by ASCII whitespace, strict `#` comment skipping (rejects NUL, disallowed control bytes, and unterminated comments), `1 <= width <= 16384`, `1 <= height <= 16384` (anti-bomb), `maxval` in `1..65535` for `P2`/`P3`/`P5`/`P6`/`P7`.
- P7 PAM framing: mandatory `WIDTH`, `HEIGHT`, `DEPTH` (`1..4`), `MAXVAL`, `TUPLTYPE`, `ENDHDR`; duplicate header rejection; `TUPLTYPE` allowlist (`BLACKANDWHITE`, `GRAYSCALE`, `RGB`, `RGB_ALPHA`).
- Payload & overflow guards: overflow-safe exact binary byte count verification for `P4` (`ceil(width/8)*height`), `P5` (`width*height*bps`), `P6` (`width*height*3*bps`), `P7` (`width*height*depth*bps`); rejects truncation and trailing garbage.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pnm-pam-hdr-pure-gs/pnm_pam_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pnm-pam-hdr-pure-gs/pnm_pam_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI & Results
- Input/Output: `8192` `i32` LE words (`32768` B)
- `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1347308855)` (`magic = "PNM7"`)
- `s[7944..7985]`: `42/42 PASS`
- ELF64: `32618` B, SHA-256 `e7a860ed8d63500fc6ff9090a59d2a321d69a46d10f4c4853416b6d34eb749eb`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run `env -i PATH=""` output SHA-256 parity: `161d9c26d21a56c01885fa4c7105d362d21d137fe1936c1d8de5597a7d925e7e`
