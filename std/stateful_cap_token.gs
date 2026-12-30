import "std/hdr_status.gs"
import "std/frame_envelope_schema.gs"
// std/stateful_cap_token.gs — Monotonic Capability Token Attenuation & Verify Core (Pure-GS)
// Enforces child_cap subset of parent_cap, non-increasing expiry, and fail-closed tag check.

/// [stateful cap token] scap attenuate ok. Params: (parent_cap, child_cap, parent_exp, child_exp). Returns: int (negative/non-zero signals contract error).
fn scap_attenuate_ok(parent_cap: int, child_cap: int, parent_exp: int, child_exp: int) -> int =
  fschema_cap_mask_ok(parent_cap) == 0 || fschema_cap_mask_ok(child_cap) == 0 ? gs_hdr_err4() :
  ((parent_cap & child_cap) != child_cap ? gs_hdr_err1() :
  (child_exp > parent_exp ? gs_hdr_err2() : gs_hdr_ok()));

/// [stateful cap token] scap tag. Params: (principal_id, cap_mask, exp_epoch, nonce). Returns: int (negative/non-zero signals contract error).
fn scap_tag(principal_id: int, cap_mask: int, exp_epoch: int, nonce: int) -> int =
  193 + principal_id * 37 + cap_mask * 23 + exp_epoch * 11 + nonce * 19;

/// [stateful cap token] scap verify. Params: (principal_id, cap_pair, exp_epoch, now_epoch, nonce, presented_tag). cap_pair packs (cap_mask<<16)|req_cap. Returns: int (negative/non-zero signals contract error).
fn scap_verify(principal_id: int, cap_pair: int, exp_epoch: int, now_epoch: int, nonce: int, presented_tag: int) -> int =
  let cap_mask = (cap_pair >> 16) & 65535 in
  let req_cap = cap_pair & 65535 in
  fschema_cap_mask_ok(cap_mask) == 0 || fschema_cap_mask_ok(req_cap) == 0 ? gs_hdr_err4() :
  ((cap_mask & req_cap) != req_cap ? gs_hdr_err1() :
  (now_epoch > exp_epoch ? gs_hdr_err2() :
  (presented_tag != scap_tag(principal_id, cap_mask, exp_epoch, nonce) ? gs_hdr_err3() : gs_hdr_ok())));
