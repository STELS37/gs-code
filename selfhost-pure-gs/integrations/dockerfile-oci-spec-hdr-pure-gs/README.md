# dockerfile-oci-spec-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for ASCII Dockerfile / Containerfile syntax.

## Checks
- Allowlisted instructions (case-insensitive): `FROM`, `RUN`, `COPY`, `ADD`, `ENV`, `ARG`, `LABEL`, `WORKDIR`, `USER`, `EXPOSE`, `VOLUME`, `ENTRYPOINT`, `CMD`, `HEALTHCHECK`, `STOPSIGNAL`, `SHELL`, `ONBUILD`.
- First non-comment / non-`ARG` instruction must be `FROM <image>` (with optional `AS <stage>` valid identifier).
- Rejects duplicate stage names (case-insensitive) across multi-stage builds.
- `EXPOSE <port>[/tcp|/udp]` validates port in `1..65535` and protocol in `{tcp, udp}` (case-insensitive).
- Exec-form `[...]` JSON string-array syntax on `CMD`, `ENTRYPOINT`, and `RUN` (non-empty string array, `\"`/`\\` escapes, no trailing commas or trailing tokens).
- Supports `#` comments, optional `\` line continuations, and `LF`/`CRLF` line endings; rejects missing `FROM`, unknown instructions, empty arguments, control bytes, and non-ASCII bytes.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dockerfile-oci-spec-hdr-pure-gs/dockerfile_oci_spec_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dockerfile-oci-spec-hdr-pure-gs/dockerfile_oci_spec_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime ABI: `stdin` = `u64(8192)` + `8192 * i32` zero words; `stdout` = `8192 * i32`.
- Output slots: `[0..43]` per-test pass flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
- Static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`.
- Self-test coverage: `44/44 PASS` (12 positive, 32 negative) under `env -i PATH=""`.
