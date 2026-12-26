# envoy-gateway-ingress-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Envoy Gateway Ingress Kubernetes CRD YAML configuration headers (pivoted from existing `haproxy-ingress-yaml-cfg-hdr-pure-gs/` and `caddy-ingress-yaml-cfg-hdr-pure-gs/`).

- **Allowlisted top-level keys (12):** `apiVersion`, `kind`, `metadata`, `spec`, `gatewayClassName`, `listeners`, `parentRefs`, `hostnames`, `rules`, `backendRefs`, `tls`, `status`.
- **Syntax & safety:** `#` comments, `LF`/`CRLF`, duplicate top-level key rejection via staged pending slot, tab/control-byte rejection, nested/indented lines allowed.
- **Compiler:** `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --bool-mask 0 --region-result`
- **Verification:** `48/48 PASS` self-tests under `timeout 3s env -i PATH=""`, deterministic 2-run SHA-256 parity, `INTERP=0 DYNAMIC=0 NEEDED=0`.
