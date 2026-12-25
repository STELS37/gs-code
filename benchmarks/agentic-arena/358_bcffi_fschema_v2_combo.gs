import std/bindgen_c_ffi
import std/frame_envelope_schema

// Pillar 5 ABI v2: C FFI pointer alignment + GSE4 wire envelope byte budget.
fn solve(addr:int, payload:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (addr + 16 + fschema_wire_bytes(payload, 8)) : -1;
