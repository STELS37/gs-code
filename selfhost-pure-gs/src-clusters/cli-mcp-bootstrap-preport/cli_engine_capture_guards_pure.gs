// Pure-GS zero-libc port of src/cli.mjs engine capture-session guards (W91).
// Mirrors lines 13841-13960. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: manifest_kind_action(schema_kind, identity_is_fragment, prov_is_str, target_is_str) -> 1=ws, 2=project, 3=ws_frag_err, 0=invalid
//   mode=2: identity_mode_ok(identity_kind) -> 1 ok (1=legacy,2=merkle,3=fragment), 0 unknown
//   mode=3: use_arena_ok(identity_is_fragment, immutable_snaps, identity_is_merkle) -> 1 yes, 0 no
//   mode=4: reuse_capture_ok(observed_inputs, has_old_captured, obs_match) -> 1 reuse, 0 analyze
//   mode=5: save_persistent_project_ok(is_workspace, next_size, has_state) -> 1 save, 0 skip
//   mode=6: fragment_manifest_ok(is_project, target_is_str, has_frag_capture) -> 1 ok, 0 reject
//   mode=7: fragment_resident_hit(has_old, key_match, snap_match, receipt_match) -> 1 hit, 0 miss
//   mode=8: snapshot_reused_flag(last_root_same) -> 1 reused, 0 fresh

fn manifest_kind_action(schema_kind:int, identity_is_fragment:int, prov_is_str:int, target_is_str:int) -> int =
  schema_kind == 1 ? (identity_is_fragment != 0 ? 3 : 1) :
  (schema_kind == 2 ? ((prov_is_str != 0 && target_is_str != 0) ? 2 : 0) : 0);

fn identity_mode_ok(identity_kind:int) -> int =
  (identity_kind == 1 || identity_kind == 2 || identity_kind == 3) ? 1 : 0;

fn use_arena_ok(identity_is_fragment:int, immutable_snaps:int, identity_is_merkle:int) -> int =
  (identity_is_fragment == 0 && (immutable_snaps != 0 || identity_is_merkle != 0)) ? 1 : 0;

fn reuse_capture_ok(observed_inputs:int, has_old_captured:int, obs_match:int) -> int =
  (observed_inputs != 0 && has_old_captured != 0 && obs_match != 0) ? 1 : 0;

fn save_persistent_project_ok(is_workspace:int, next_size:int, has_state:int) -> int =
  (is_workspace == 0 && next_size == 1 && has_state != 0) ? 1 : 0;

fn fragment_manifest_ok(is_project:int, target_is_str:int, has_frag_capture:int) -> int =
  (is_project != 0 && target_is_str != 0 && has_frag_capture != 0) ? 1 : 0;

fn fragment_resident_hit(has_old:int, key_match:int, snap_match:int, receipt_match:int) -> int =
  (has_old != 0 && key_match != 0 && snap_match != 0 && receipt_match != 0) ? 1 : 0;

fn snapshot_reused_flag(last_root_same:int) -> int =
  last_root_same != 0 ? 1 : 0;

fn selftest() -> int =
  manifest_kind_action(1, 0, 0, 0) != 1 ? 1 :
  (manifest_kind_action(1, 1, 0, 0) != 3 ? 2 :
  (manifest_kind_action(2, 0, 1, 1) != 2 ? 3 :
  (manifest_kind_action(2, 0, 0, 1) != 0 ? 4 :
  (identity_mode_ok(1) != 1 ? 5 :
  (identity_mode_ok(4) != 0 ? 6 :
  (use_arena_ok(0, 1, 0) != 1 ? 7 :
  (use_arena_ok(1, 1, 1) != 0 ? 8 :
  (reuse_capture_ok(1, 1, 1) != 1 ? 9 :
  (reuse_capture_ok(1, 1, 0) != 0 ? 10 :
  (save_persistent_project_ok(0, 1, 1) != 1 ? 11 :
  (save_persistent_project_ok(1, 1, 1) != 0 ? 12 :
  (fragment_manifest_ok(1, 1, 1) != 1 ? 13 :
  (fragment_resident_hit(1, 1, 1, 0) != 0 ? 14 :
  (snapshot_reused_flag(1) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? manifest_kind_action(a, b, c, d) :
  (mode == 2 ? identity_mode_ok(a) :
  (mode == 3 ? use_arena_ok(a, b, c) :
  (mode == 4 ? reuse_capture_ok(a, b, c) :
  (mode == 5 ? save_persistent_project_ok(a, b, c) :
  (mode == 6 ? fragment_manifest_ok(a, b, c) :
  (mode == 7 ? fragment_resident_hit(a, b, c, d) :
  (mode == 8 ? snapshot_reused_flag(a) : -99))))))));
