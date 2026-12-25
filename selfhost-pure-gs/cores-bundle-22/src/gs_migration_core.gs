// Pure-GS extraction of migration planning/validation/status/tie-break logic from
// /srv/projects/gs-code/src/migration.mjs (lines 1-282).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn select_arity_check(sub: int, matches_len: int) -> int =
  sub == 0 ? (matches_len == 1 ? 1 : 0) : -1;

fn file_support_status(sub: int, is_ts: int, is_py: int, source_ok: int, hash_match: int, ws_match: int, has_diag: int) -> int =
  sub == 0 ? (
    (is_ts == 0 && is_py == 0) ? 1 :
    (source_ok == 0 || hash_match == 0) ? 2 :
    ws_match == 0 ? 3 :
    has_diag == 1 ? 4 : 0
  ) : -1;

fn candidate_graph_gate(sub: int, is_candidate: int, in_graph: int) -> int =
  sub == 0 ? (is_candidate == 0 ? 0 : (in_graph == 1 ? 1 : 2)) : -1;

fn plan_counts(sub: int, total_entries: int, candidates: int, unique_comp: int) -> int =
  sub == 0 ? (total_entries - candidates) :
  sub == 1 ? (candidates - unique_comp) : -1;

fn capability_gap_cmp(sub: int, ca: int, ra: int, cb: int, rb: int) -> int =
  sub == 0 ? (
    ca != cb ? (cb < ca ? -1 : 1) :
    ra != rb ? (ra < rb ? -1 : 1) : 0
  ) : -1;

fn pinned_kind_gate(sub: int, is_py: int, kind_code: int, is_ts: int, hash_match: int, ws_snap_match: int) -> int =
  sub == 0 ? (
    ((is_py == 1 && (kind_code == 1 || kind_code == 2)) || (is_py == 0 && kind_code == 0 && is_ts == 1)) ? (
      hash_match == 0 ? 2 :
      ws_snap_match == 0 ? 3 : 0
    ) : 1
  ) : -1;

fn verify_case_arity(sub: int, is_array: int, input_len: int, expected_len: int) -> int =
  sub == 0 ? ((is_array == 1 && input_len == expected_len) ? 1 : 0) : -1;

fn plain_record_check(sub: int, is_non_null_obj: int, is_array: int, proto_ok: int) -> int =
  sub == 0 ? ((is_non_null_obj == 1 && is_array == 0 && proto_ok == 1) ? 1 : 0) : -1;

fn observation_passed(sub: int, exp_eq_interp: int, exp_eq_comp: int) -> int =
  sub == 0 ? ((exp_eq_interp == 1 && exp_eq_comp == 1) ? 1 : 0) : -1;

fn verification_status(sub: int, diff_failed: int, proof_failed: int) -> int =
  sub == 0 ? ((diff_failed == 1 || proof_failed == 1) ? 0 : 1) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? select_arity_check(a1, a2) :
  a0 == 1 ? file_support_status(a1, a2, a3, a4, a5, a6, a7) :
  a0 == 2 ? candidate_graph_gate(a1, a2, a3) :
  a0 == 3 ? plan_counts(a1, a2, a3, a4) :
  a0 == 4 ? capability_gap_cmp(a1, a2, a3, a4, a5) :
  a0 == 5 ? pinned_kind_gate(a1, a2, a3, a4, a5, a6) :
  a0 == 6 ? verify_case_arity(a1, a2, a3, a4) :
  a0 == 7 ? plain_record_check(a1, a2, a3, a4) :
  a0 == 8 ? observation_passed(a1, a2, a3) :
  a0 == 9 ? verification_status(a1, a2, a3) :
  -999;
