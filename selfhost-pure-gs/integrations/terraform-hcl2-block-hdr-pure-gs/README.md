# terraform-hcl2-block-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for ASCII Terraform / OpenTofu HCL2 (`.tf`) block framing.

## Checks
- Top-level blocks: `terraform {}`, `locals {}`, `provider "<name>" {}`, `variable "<name>" {}`, `output "<name>" {}`, `resource "<type>" "<name>" {}`, `data "<type>" "<name>" {}`.
- Ignores `#` and `//` line comments and ASCII whitespace.
- Enforces exact required quoted label counts (`0`, `1`, or `2`) and label grammar (`[A-Za-z_][A-Za-z0-9_-]*`).
- Requires at least one top-level block.
- Balanced `{}`, `()`, `[]` delimiter stack with nesting depth `<= 16`.
- Valid double-quoted strings `"..."` with `\"` / `\\` escapes; rejects unterminated strings/escapes.
- Rejects unknown top-level keywords, missing/extra/invalid labels, unbalanced/mismatched delimiters, depth overflow, control bytes, and non-ASCII bytes.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/terraform-hcl2-block-hdr-pure-gs/terraform_hcl2_block_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/terraform-hcl2-block-hdr-pure-gs/terraform_hcl2_block_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime ABI: `stdin` = `u64(8192)` + `8192 * i32` zero words; `stdout` = `8192 * i32`.
- Output slots: `[0..43]` per-test pass flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
- Static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`.
- Self-test coverage: `44/44 PASS` (12 positive, 32 negative) under `env -i PATH=""`.
