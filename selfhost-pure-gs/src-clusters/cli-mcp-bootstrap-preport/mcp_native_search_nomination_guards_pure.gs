// Pure-GS W292 guard module: mcp_native_search_nomination_guards_pure
// Source: src/mcp-stdio.mjs:13386-13485 (search loop, guard preservation, objective sort, nominations, guideCandidates)

fn tag_id() -> int = 29202;

fn scalar_choice_mode(collect_candidates: int, has_feedback: int) -> int =
  (collect_candidates > 0 || has_feedback == 0) ? 1 : 2;

fn control_plan_ready(leaf_match: int, obs_match: int, missing_guard: int) -> int =
  (leaf_match > 0 && obs_match > 0 && missing_guard == 0) ? 1 : 0;

fn guard_reg_pick(target_id: int) -> int =
  target_id == 1 ? 0 :
  target_id == 2 ? 12 : 31;

fn guard_frame_decision(try_preserved: int, preserved_ok: int, allow_stack: int) -> int =
  (try_preserved > 0 && preserved_ok > 0) ? 1 :
  allow_stack == 0 ? 0 : 2;

fn sort_mode(objective_size: int, is_control: int) -> int =
  objective_size > 0 ? 1 :
  is_control > 0 ? 2 : 3;

fn remember_fragment_ok(has_selected: int, is_control: int, collect_frag: int, collect_cand: int, has_fb: int) -> int =
  (has_selected > 0 && is_control == 0 && collect_frag > 0 && (collect_cand > 0 || has_fb == 0)) ? 1 : 0;

fn nomination_admit(seen_hash: int, byte_len: int) -> int =
  (seen_hash == 0 && byte_len <= 16384) ? 1 : 0;

fn guided_nominees_valid(is_array: int, guided_len: int, nom_len: int, unique_ok: int, subset_ok: int, has_guidance: int) -> int =
  (is_array > 0 && guided_len > 0 && guided_len < nom_len && unique_ok > 0 && subset_ok > 0 && has_guidance > 0) ? 1 : 0;

fn check_attempt_allowed(already_tried: int, attempts: int) -> int =
  (already_tried == 0 && attempts < 18) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? scalar_choice_mode(a, b) :
  op == 3 ? control_plan_ready(a, b, c) :
  op == 4 ? guard_reg_pick(a) :
  op == 5 ? guard_frame_decision(a, b, c) :
  op == 6 ? sort_mode(a, b) :
  op == 7 ? remember_fragment_ok(a, b, c, d, e) :
  op == 8 ? nomination_admit(a, b) :
  op == 9 ? guided_nominees_valid(a, b, c, d, e, f) :
  op == 10 ? check_attempt_allowed(a, b) :
  0;
