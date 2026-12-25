// integration/office-managers-zero-libc/batch10/om_batch10_core_gate.gs
// Pure-GS Zero-Libc Core Gate for office-managers-zero-libc/batch10 (3 policy modules)
// Differential parity target: verify_discussion_role_policy.c,
//   verify_logistics_dialogue_state.c, verify_tender_etp_pin_audit.c
// Contract: exits 0 iff all 76 checks pass; returns failed check count (1..76) otherwise.

effect(exit_group)

// --- 1. discussion_role_policy ---
fn valid_msg(p:int, d:int, m:int, k:int) -> int =
  (p >= 0 && p <= 1 && d >= 0 && d <= 2 && m >= 0 && m <= 1 && k >= 0 && k <= 1) ? 1 : 0;

fn disc_actor(p:int, d:int, m:int, k:int) -> int =
  valid_msg(p, d, m, k) == 0 ? -1 :
  ((p == 0 || d == 0) ? 0 :
  (d == 1 ? 1 :
  ((m == 1 && k == 1) ? 2 : 3)));

fn disc_authority(p:int, d:int, m:int, k:int) -> int =
  disc_actor(p, d, m, k);

fn disc_flags(p:int, d:int, m:int, k:int) -> int =
  valid_msg(p, d, m, k) == 0 ? -1 :
  ((p == 0 || d == 0 || d == 1) ? 1 :
  ((m == 1 && k == 1) ? 0 : 5));

fn disc_cancel_auth(canc:int, has_src:int, has_exp:int, matches:int) -> int =
  (canc < 0 || canc > 1 || has_src < 0 || has_src > 1 || has_exp < 0 || has_exp > 1 || matches < 0 || matches > 1) ? -1 :
  (canc != 1 ? 0 :
  ((has_src == 1 && (has_exp == 0 || matches == 1)) ? 1 : 0));

fn disc_bit1_clear_pd(p:int, d:int) -> int =
  ((disc_flags(p, d, 0, 0) & 2) == 0 && (disc_flags(p, d, 0, 1) & 2) == 0 &&
   (disc_flags(p, d, 1, 0) & 2) == 0 && (disc_flags(p, d, 1, 1) & 2) == 0) ? 1 : 0;

fn disc_bit1_clear_all() -> int =
  (disc_bit1_clear_pd(0, 0) == 1 && disc_bit1_clear_pd(0, 1) == 1 && disc_bit1_clear_pd(0, 2) == 1 &&
   disc_bit1_clear_pd(1, 0) == 1 && disc_bit1_clear_pd(1, 1) == 1 && disc_bit1_clear_pd(1, 2) == 1) ? 1 : 0;

fn run_disc_suite() -> int =
  ((disc_actor(0, 2, 1, 1) == 0 && disc_authority(0, 2, 1, 1) == 0 && disc_flags(0, 2, 1, 1) == 1) ? 1 : 0) +
  ((disc_actor(1, 0, 1, 1) == 0 && disc_authority(1, 0, 1, 1) == 0 && disc_flags(1, 0, 1, 1) == 1) ? 1 : 0) +
  ((disc_actor(1, 1, 0, 0) == 1 && disc_authority(1, 1, 0, 0) == 1 && disc_flags(1, 1, 0, 0) == 1) ? 1 : 0) +
  ((disc_actor(1, 1, 1, 1) == 1 && disc_authority(1, 1, 1, 1) == 1 && disc_flags(1, 1, 1, 1) == 1) ? 1 : 0) +
  ((disc_actor(1, 2, 1, 1) == 2 && disc_authority(1, 2, 1, 1) == 2 && disc_flags(1, 2, 1, 1) == 0) ? 1 : 0) +
  ((disc_actor(1, 2, 1, 0) == 3 && disc_authority(1, 2, 1, 0) == 3 && disc_flags(1, 2, 1, 0) == 5) ? 1 : 0) +
  ((disc_actor(1, 2, 0, 1) == 3 && disc_authority(1, 2, 0, 1) == 3 && disc_flags(1, 2, 0, 1) == 5) ? 1 : 0) +
  ((disc_actor(1, 2, 0, 0) == 3 && disc_authority(1, 2, 0, 0) == 3 && disc_flags(1, 2, 0, 0) == 5) ? 1 : 0) +
  (disc_cancel_auth(0, 1, 1, 1) == 0 ? 1 : 0) +
  (disc_cancel_auth(1, 0, 0, 0) == 0 ? 1 : 0) +
  (disc_cancel_auth(1, 1, 0, 0) == 1 ? 1 : 0) +
  (disc_cancel_auth(1, 1, 1, 1) == 1 ? 1 : 0) +
  (disc_cancel_auth(1, 1, 1, 0) == 0 ? 1 : 0);

fn run_disc_guards() -> int =
  (disc_actor(2, 1, 0, 0) == -1 ? 1 : 0) +
  (disc_actor(1, 3, 0, 0) == -1 ? 1 : 0) +
  (disc_flags(1, 1, 2, 0) == -1 ? 1 : 0) +
  (disc_flags(1, 1, 0, -1) == -1 ? 1 : 0) +
  (disc_cancel_auth(2, 1, 0, 0) == -1 ? 1 : 0) +
  (disc_cancel_auth(1, 2, 0, 0) == -1 ? 1 : 0) +
  (disc_cancel_auth(1, 1, 2, 0) == -1 ? 1 : 0) +
  (disc_cancel_auth(1, 1, 1, 2) == -1 ? 1 : 0) +
  disc_bit1_clear_all();

// --- 2. logistics_dialogue_state ---
fn lc_bool_ok(v:int) -> int = (v == 0 || v == 1) ? 1 : 0;
fn lc_count_ok(v:int) -> int = (v >= 0 && v <= 1000000) ? 1 : 0;
fn lc_rank_ok(v:int) -> int = (v >= 0 && v <= 4) ? 1 : 0;
fn lc_mask_ok(v:int) -> int = (v >= 0 && v <= 1073741823) ? 1 : 0;
fn lc_ver_ok(v:int) -> int = (v >= 0 && v <= 10000) ? 1 : 0;

fn lc_mask_subset(p:int, r:int) -> int =
  (((p & 255) & (r & 255)) == (r & 255)) ? 1 : 0;

fn lc_schema_current(uver:int, sver:int, pmask:int, rmask:int) -> int =
  (lc_ver_ok(uver) == 0 || lc_ver_ok(sver) == 0 || lc_mask_ok(pmask) == 0 || lc_mask_ok(rmask) == 0) ? -1 :
  ((uver >= sver && lc_mask_subset(pmask, rmask) == 1) ? 1 : 0);

fn lc_negotiation_merge(a:int, b:int) -> int =
  (lc_rank_ok(a) == 0 || lc_rank_ok(b) == 0) ? -1 : (a >= b ? a : b);

fn lc_dialogue_strategy(raw_in:int, open_q:int, def_q:int, pend_cross:int, rank:int) -> int =
  (lc_count_ok(raw_in) == 0 || lc_count_ok(open_q) == 0 || lc_count_ok(def_q) == 0 ||
   lc_bool_ok(pend_cross) == 0 || lc_rank_ok(rank) == 0) ? -1 :
  (raw_in > 0 ? 1 :
  (open_q > 0 ? 2 :
  (def_q > 0 ? 3 :
  (pend_cross == 1 ? 4 :
  (rank == 4 ? 5 :
  (rank == 3 ? 6 : 0))))));

fn lc_pending_question_count(open_q:int, def_q:int) -> int =
  (lc_count_ok(open_q) == 0 || lc_count_ok(def_q) == 0) ? -1 : (open_q + def_q);

fn lc_cold_messenger_gate(cid:int, rcid:int, is_msg:int, sc:int, overlap:int) -> int =
  (lc_count_ok(cid) == 0 || lc_count_ok(rcid) == 0 || lc_bool_ok(is_msg) == 0 ||
   sc < 0 || sc > 3 || lc_bool_ok(overlap) == 0) ? -1 :
  ((cid > 0 && rcid > 0 && rcid != cid && is_msg == 1 && sc >= 1 && sc <= 3 && overlap == 1) ? 1 : 0);

fn run_lc_suite() -> int =
  (lc_schema_current(10, 10, 255, 13) == 1 ? 1 : 0) +
  (lc_schema_current(9, 10, 255, 13) == 0 ? 1 : 0) +
  (lc_schema_current(10, 10, 12, 13) == 0 ? 1 : 0) +
  (lc_schema_current(12, 10, 128, 128) == 1 ? 1 : 0) +
  (lc_negotiation_merge(0, 0) == 0 ? 1 : 0) +
  (lc_negotiation_merge(2, 4) == 4 ? 1 : 0) +
  (lc_negotiation_merge(3, 1) == 3 ? 1 : 0) +
  (lc_dialogue_strategy(1, 2, 3, 1, 4) == 1 ? 1 : 0) +
  (lc_dialogue_strategy(0, 2, 3, 1, 4) == 2 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 3, 1, 4) == 3 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 0, 1, 4) == 4 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 0, 0, 4) == 5 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 0, 0, 3) == 6 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 0, 0, 2) == 0 ? 1 : 0) +
  (lc_pending_question_count(0, 0) == 0 ? 1 : 0) +
  (lc_pending_question_count(3, 4) == 7 ? 1 : 0) +
  (lc_cold_messenger_gate(10, 20, 1, 1, 1) == 1 ? 1 : 0) +
  (lc_cold_messenger_gate(10, 20, 1, 3, 1) == 1 ? 1 : 0) +
  (lc_cold_messenger_gate(10, 10, 1, 1, 1) == 0 ? 1 : 0) +
  (lc_cold_messenger_gate(10, 20, 0, 1, 1) == 0 ? 1 : 0) +
  (lc_cold_messenger_gate(10, 20, 1, 0, 1) == 0 ? 1 : 0) +
  (lc_cold_messenger_gate(10, 20, 1, 2, 0) == 0 ? 1 : 0);

fn run_lc_guards() -> int =
  (lc_schema_current(-1, 1, 1, 1) == -1 ? 1 : 0) +
  (lc_schema_current(1, 1, 1073741824, 1) == -1 ? 1 : 0) +
  (lc_negotiation_merge(5, 0) == -1 ? 1 : 0) +
  (lc_negotiation_merge(0, -1) == -1 ? 1 : 0) +
  (lc_dialogue_strategy(-1, 0, 0, 0, 0) == -1 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 0, 2, 0) == -1 ? 1 : 0) +
  (lc_dialogue_strategy(0, 0, 0, 0, 5) == -1 ? 1 : 0) +
  (lc_pending_question_count(-1, 2) == -1 ? 1 : 0) +
  (lc_cold_messenger_gate(1, 2, 2, 1, 1) == -1 ? 1 : 0) +
  (lc_cold_messenger_gate(1, 2, 1, 4, 1) == -1 ? 1 : 0);

// --- 3. tender_etp_pin_audit ---
fn valid_mod(is_core:int, present:int, sha_ok:int, markers_ok:int, succ:int) -> int =
  (is_core >= 0 && is_core <= 1 && present >= 0 && present <= 1 &&
   sha_ok >= 0 && sha_ok <= 1 && markers_ok >= 0 && markers_ok <= 1 &&
   succ >= 0 && succ <= 1000) ? 1 : 0;

fn pin_status(is_core:int, present:int, sha_ok:int, markers_ok:int, succ:int) -> int =
  valid_mod(is_core, present, sha_ok, markers_ok, succ) == 0 ? -1 :
  (present == 0 ? 3 :
  (sha_ok == 1 ? 0 :
  (markers_ok == 1 ? 1 : 2)));

fn pin_resolution(is_core:int, present:int, sha_ok:int, markers_ok:int, succ:int) -> int =
  valid_mod(is_core, present, sha_ok, markers_ok, succ) == 0 ? -1 :
  ((present == 1 && sha_ok == 1) ? 0 :
  ((present == 1 && markers_ok == 1) ? 1 :
  (succ == 1 ? 2 :
  (present == 0 ? 3 : 4))));

fn pin_safe(core_ok:int, unresolved:int) -> int =
  (core_ok < 0 || core_ok > 1 || unresolved < 0 || unresolved > 1000) ? -1 :
  ((core_ok == 1 && unresolved == 0) ? 1 : 0);

fn run_pin_suite() -> int =
  ((pin_status(1, 1, 1, 1, 0) == 0 && pin_resolution(1, 1, 1, 1, 0) == 0) ? 1 : 0) +
  ((pin_status(0, 1, 1, 0, 2) == 0 && pin_resolution(0, 1, 1, 0, 2) == 0) ? 1 : 0) +
  ((pin_status(1, 1, 0, 1, 0) == 1 && pin_resolution(1, 1, 0, 1, 0) == 1) ? 1 : 0) +
  ((pin_status(0, 1, 0, 1, 1) == 1 && pin_resolution(0, 1, 0, 1, 1) == 1) ? 1 : 0) +
  ((pin_status(0, 1, 0, 0, 1) == 2 && pin_resolution(0, 1, 0, 0, 1) == 2) ? 1 : 0) +
  ((pin_status(0, 1, 0, 0, 0) == 2 && pin_resolution(0, 1, 0, 0, 0) == 4) ? 1 : 0) +
  ((pin_status(0, 1, 0, 0, 2) == 2 && pin_resolution(0, 1, 0, 0, 2) == 4) ? 1 : 0) +
  ((pin_status(0, 0, 0, 0, 1) == 3 && pin_resolution(0, 0, 0, 0, 1) == 2) ? 1 : 0) +
  ((pin_status(0, 0, 0, 0, 0) == 3 && pin_resolution(0, 0, 0, 0, 0) == 3) ? 1 : 0) +
  ((pin_status(1, 0, 1, 1, 2) == 3 && pin_resolution(1, 0, 1, 1, 2) == 3) ? 1 : 0) +
  (pin_safe(1, 0) == 1 ? 1 : 0) +
  (pin_safe(0, 0) == 0 ? 1 : 0) +
  (pin_safe(1, 1) == 0 ? 1 : 0) +
  (pin_safe(0, 3) == 0 ? 1 : 0);

fn run_pin_guards() -> int =
  (pin_status(2, 1, 1, 1, 0) == -1 ? 1 : 0) +
  (pin_status(0, 2, 1, 1, 0) == -1 ? 1 : 0) +
  (pin_status(0, 1, -1, 1, 0) == -1 ? 1 : 0) +
  (pin_resolution(0, 1, 1, 2, 0) == -1 ? 1 : 0) +
  (pin_resolution(0, 1, 0, 0, 1001) == -1 ? 1 : 0) +
  (pin_safe(2, 0) == -1 ? 1 : 0) +
  (pin_safe(1, -1) == -1 ? 1 : 0) +
  (pin_safe(1, 1001) == -1 ? 1 : 0);

fn main_om_batch10_gate(x:int) -> int =
  let total = run_disc_suite() + run_disc_guards() + run_lc_suite() + run_lc_guards() + run_pin_suite() + run_pin_guards() in
  let expected = 76 in
  sys_exit(total == expected ? 0 : (expected - total));
