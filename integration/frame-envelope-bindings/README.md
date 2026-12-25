# Pillar 4: Frame Envelope Bindings E2E (Pure-GS, Zero-C)

End-to-end deterministic verification of the GS Frame Envelope ABI v1 (`GSE4`) and all four binding target contracts under `env -i PATH=""` with zero C files (`C-FREEZE`).

## Covered `std/` Modules
- `std/frame-envelope.gs` (`fenv_dispatch_envelope`, `fenv_validate`, statuses `0..7`)
- `std/frame_envelope_schema.gs` (canonical geometry, capability bits, wire bytes)
- `std/bindgen_http_json.gs` (HTTP status map `0..7`, `Content-Length` & method bounds, JSON budget)
- `std/bindgen_unix_sock.gs` (`sun_path <= 107`, `O_NOFOLLOW=0400000`, length-prefixed frame bounds)
- `std/bindgen_c_ffi.gs` (SysV64 4-region geometry, alignment, POSIX negative errno map)
- `std/bindgen_wasm.gs` (64 KiB linear-memory page bounds, 4-byte aligned offsets)
- `std/service_descriptor.gs` (descriptor validation, op bounds, deterministic fingerprint)
- `std/idl_emitter.gs` (8-word multi-target IDL header emitter, max budget calculation)
- `std/bindgen_emit_http.gs` (HTTP op descriptor & 8-entry status table emitter)
- `std/bindgen_emit_ipc.gs` (AF_UNIX op descriptor, C-FFI errno table & Wasm layout emitter)

## Files
- `frame_envelope_dispatch.gs` / `frame_envelope_dispatch.elf`: 4-region GSE4 dispatcher (`--regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result`)
- `frame_envelope_bindings_e2e.gs` / `frame_envelope_bindings_e2e.elf`: binding contract & negative-test suite (`--regions 1 --scalars 1 --geo 64,0,0 --scalar-result`)
- `verify.sh`: pure POSIX verification runner executing 17 checks (7 binding modes + 3 positive GSE4 dispatches + 7 fail-closed negative GSE4 status codes)

## Run
```sh
chmod +x verify.sh
./verify.sh
```

## Emitter `ints` Handle Status
- **Fixed (5/6):** `bemit_http_op` and `bemit_http_status_table` (`std/bindgen_emit_http.gs`), plus `bemit_unix_op`, `bemit_cffi_errno_table`, and `bemit_wasm_layout` (`std/bindgen_emit_ipc.gs`) now return the updated `ints` handle (error sentinel `ints_set(out, 0, -err)`), verified directly via non-zero `buf[0]` / payload reads in `frame_envelope_bindings_e2e.gs`.
- **Remaining (1/6):** `idl_emit_header` (`std/idl_emitter.gs`) was not modified in this pass because the edit to `std/idl_emitter.gs` was blocked by a safety check referencing the prior `std/*.gs` ownership fence; it still discards `_r7` and returns `0` (`buf[0] == 0`).
