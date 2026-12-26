# varnish-vcl-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Varnish Cache `default.vcl` configurations.

## Validated Constructs
- Required leading version header: `vcl 4.0;` or `vcl 4.1;` (duplicate rejected).
- `backend <name> { .host = "..."; .port = "..."; }` (requires both `.host` and `.port`, valid identifier `[A-Za-z_][A-Za-z0-9_-]*`, non-empty host `[A-Za-z0-9._:-]+`, numeric port `1..65535`).
- `sub vcl_recv|vcl_backend_response|vcl_deliver { ... }` with `return (pass|pipe|hash|deliver);`.
- Balanced braces (max depth 1; nested braces and unmatched `{`/`}` rejected).
- `#` and `//` line comments (line-start and trailing), `LF`/`CRLF` line endings, strict ASCII safety, input bounds `1..4096`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/varnish-vcl-hdr-pure-gs/varnish_vcl_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/varnish-vcl-hdr-pure-gs/varnish_vcl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Output tuple (`vals[7936..7943]`): magic `0x56434C34` (`"VCL4"` = `1447250996`), `passed=48`, `total=48`, `failed=0`.
