/// Release channel provenance policy gate verifying channel/offer identity, target receipt binding, project pin preservation, and data-safe rollback.

/// Returns 1 if channel identity and artifact offer identity are both explicit and distinct.
fn rcp_offer_explicit(channel_id:int, offer_id:int) -> int =
  (channel_id > 0 && offer_id > 0 && channel_id != offer_id) ? 1 : 0;

/// Returns 1 when source acceptance is kept separate from distribution authority.
fn rcp_authority_separate(src_accept_id:int, dist_auth_id:int) -> int =
  (src_accept_id > 0 && dist_auth_id > 0 && src_accept_id != dist_auth_id) ? 1 : 0;

/// Returns 1 when artifact integrity digest and verified target receipt are both present and distinct.
fn rcp_receipt_bound(art_dig:int, target_rcpt:int) -> int =
  (art_dig != 0 && target_rcpt != 0 && art_dig != target_rcpt) ? 1 : 0;

/// Returns 1 when offered and installed version markers are tracked separately and project pin is preserved.
fn rcp_pin_and_versions(pin_dig:int, eff_pin_dig:int, offered_ver:int, installed_ver:int) -> int =
  (pin_dig != 0 && eff_pin_dig == pin_dig && offered_ver > 0 && installed_ver > 0 && offered_ver != installed_ver) ? 1 : 0;

/// Validates a release channel policy descriptor (0 = ok, positive code = fail-closed).
fn rcp_validate_policy(channel_id:int, offer_id:int, src_accept_id:int, dist_auth_id:int, art_dig:int, target_rcpt:int) -> int =
  rcp_offer_explicit(channel_id, offer_id) == 0 ? 20 :
  rcp_authority_separate(src_accept_id, dist_auth_id) == 0 ? 21 :
  rcp_receipt_bound(art_dig, target_rcpt) == 0 ? 22 : 0;

/// Validates compatibility pair binding, project pin preservation, and rollback safety (0 = ok, positive code = fail-closed).
fn rcp_validate_transition(old_prof:int, new_prof:int, pin_dig:int, eff_pin_dig:int, offered_ver:int, installed_ver:int) -> int =
  (old_prof < 1 || new_prof < 1 || old_prof == new_prof) ? 23 :
  rcp_pin_and_versions(pin_dig, eff_pin_dig, offered_ver, installed_ver) == 0 ? 24 : 0;

/// Verifies other-server update claims are never inferred and rollback keeps data-safe schema marker.
fn rcp_validate_scope(local_only_flag:int, other_host_claimed:int, rollback_data_safe:int) -> int =
  (local_only_flag != 1 || other_host_claimed != 0) ? 25 :
  rollback_data_safe != 1 ? 26 : 0;

/// Runs all positive and fail-closed negative checks for GS-RELEASE-CHANNEL-POLICY.
effect(pure) fn main() -> int =
  let p0 = rcp_validate_policy(1, 101, 201, 301, 4001, 5001) in
  let p1 = rcp_validate_transition(10, 20, 7777, 7777, 202, 101) in
  let p2 = rcp_validate_scope(1, 0, 1) in
  let n_offer = rcp_validate_policy(1, 1, 201, 301, 4001, 5001) in
  let n_auth = rcp_validate_policy(1, 101, 201, 201, 4001, 5001) in
  let n_rcpt = rcp_validate_policy(1, 101, 201, 301, 4001, 0) in
  let n_pair = rcp_validate_transition(10, 10, 7777, 7777, 202, 101) in
  let n_pin = rcp_validate_transition(10, 20, 7777, 8888, 202, 101) in
  let n_ver = rcp_validate_transition(10, 20, 7777, 7777, 202, 202) in
  let n_host = rcp_validate_scope(1, 1, 1) in
  let n_rb = rcp_validate_scope(1, 0, 0) in
  p0 != 0 ? 11 :
  p1 != 0 ? 12 :
  p2 != 0 ? 13 :
  n_offer != 20 ? 14 :
  n_auth != 21 ? 15 :
  n_rcpt != 22 ? 16 :
  n_pair != 23 ? 17 :
  n_pin != 24 ? 18 :
  n_ver != 24 ? 19 :
  n_host != 25 ? 20 :
  n_rb != 26 ? 21 : 0;
