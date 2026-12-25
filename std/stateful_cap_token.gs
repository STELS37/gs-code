import std/frame_envelope_schema
// std/stateful_cap_token.gs — Monotonic Capability Token Attenuation & Verify Core (Pure-GS)
// Enforces child_cap subset of parent_cap, non-increasing expiry, and fail-closed tag check.

fn scap_ok() -> int = 0;
fn scap_err_escalation() -> int = -1;
fn scap_err_expired() -> int = -2;
fn scap_err_tag() -> int = -3;
fn scap_err_mask() -> int = -4;

fn scap_attenuate_ok(parent_cap: int, child_cap: int, parent_exp: int, child_exp: int) -> int =
  fschema_cap_mask_ok(parent_cap) == 0 || fschema_cap_mask_ok(child_cap) == 0 ? scap_err_mask() :
  ((parent_cap & child_cap) != child_cap ? scap_err_escalation() :
  (child_exp > parent_exp ? scap_err_expired() : scap_ok()));

fn scap_tag(principal_id: int, cap_mask: int, exp_epoch: int, nonce: int) -> int =
  193 + principal_id * 37 + cap_mask * 23 + exp_epoch * 11 + nonce * 19;

fn scap_verify(principal_id: int, cap_mask: int, req_cap: int, exp_epoch: int,
               now_epoch: int, nonce: int, presented_tag: int) -> int =
  fschema_cap_mask_ok(cap_mask) == 0 || fschema_cap_mask_ok(req_cap) == 0 ? scap_err_mask() :
  ((cap_mask & req_cap) != req_cap ? scap_err_escalation() :
  (now_epoch > exp_epoch ? scap_err_expired() :
  (presented_tag != scap_tag(principal_id, cap_mask, exp_epoch, nonce) ? scap_err_tag() : scap_ok())));
