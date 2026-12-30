/// Versioned data migration contract gate verifying schema versioning, idempotence, and fail-closed rejects.

/// Returns 1 if the persisted schema version is explicitly supported (1 or 2), else 0.
fn vdm_ver_supported(ver:int) -> int =
  (ver == 1 || ver == 2) ? 1 : 0;

/// Checks exact migration transition from version 1 to 2 or idempotent same-version pass.
fn vdm_check_transition(src_ver:int, dst_ver:int, kind_src:int, kind_dst:int) -> int =
  vdm_ver_supported(src_ver) == 0 ? -41 :
  vdm_ver_supported(dst_ver) == 0 ? -42 :
  kind_src != kind_dst ? -43 :
  (src_ver == 2 && dst_ver == 1) ? -44 : 0;

/// Ensures original record bytes remain intact and optional unknown fields are handled explicitly.
fn vdm_check_preservation(orig_sha:int, post_orig_sha:int, opt_mode:int, inferred_auth:int) -> int =
  (orig_sha == 0 || post_orig_sha == 0) ? -45 :
  orig_sha != post_orig_sha ? -46 :
  (opt_mode != 1 && opt_mode != 2) ? -47 :
  inferred_auth != 0 ? -48 : 0;

/// Rejects malformed input records and verifies explicit bounded migration output.
fn vdm_migrate_record(src_ver:int, dst_ver:int, kind_src:int, kind_dst:int, malformed:int, opt_mode:int) -> int =
  malformed != 0 ? -49 :
  let tr = vdm_check_transition(src_ver, dst_ver, kind_src, kind_dst) in
  tr != 0 ? tr :
  (opt_mode != 1 && opt_mode != 2) ? -47 : 0;

/// Runs positive and fail-closed negative checks for GS-VERSIONED-DATA-MIGRATION-CONTRACT.
effect(pure) fn main() -> int =
  let p_read_v1 = vdm_migrate_record(1, 1, 7, 7, 0, 1) in
  let p_mig_12 = vdm_migrate_record(1, 2, 7, 7, 0, 2) in
  let p_idem_2 = vdm_migrate_record(2, 2, 7, 7, 0, 2) in
  let p_pres = vdm_check_preservation(8881, 8881, 1, 0) in
  let n_unk_src = vdm_migrate_record(9, 2, 7, 7, 0, 1) in
  let n_unk_dst = vdm_migrate_record(1, 9, 7, 7, 0, 1) in
  let n_kind = vdm_migrate_record(1, 2, 7, 8, 0, 1) in
  let n_down = vdm_migrate_record(2, 1, 7, 7, 0, 1) in
  let n_mal = vdm_migrate_record(1, 2, 7, 7, 1, 1) in
  let n_opt = vdm_migrate_record(1, 2, 7, 7, 0, 0) in
  let n_orig = vdm_check_preservation(8881, 8882, 1, 0) in
  let n_auth = vdm_check_preservation(8881, 8881, 1, 1) in
  let ok = (p_read_v1 == 0 && p_mig_12 == 0 && p_idem_2 == 0 && p_pres == 0 &&
            n_unk_src == -41 && n_unk_dst == -42 && n_kind == -43 &&
            n_down == -44 && n_mal == -49 && n_opt == -47 &&
            n_orig == -46 && n_auth == -48) in
  ok ? 0 : 1;
