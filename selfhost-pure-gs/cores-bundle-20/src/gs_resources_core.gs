// Pure-GS extraction of accounting/validation/ranking/policy-switching/workspace logic from
// /srv/projects/gs-code/src/native-resources.mjs (lines 1-366).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn get_default_budget(sub: int) -> int =
  sub == 0 ? 67108864 : -1;

fn policy_valid(sub: int, policy_code: int, half_life: int, feedback_entries: int, feedback_window: int) -> int =
  sub == 0 ? ((policy_code >= 0 && policy_code <= 2 && half_life >= 1 && feedback_entries >= 1 && feedback_window >= 16) ? 1 : 0) : -1;

fn compare_rank(sub: int, oa: int, pa: int, sa: int, la: int, ia: int, ob: int, pb: int, sb: int, lb: int, ib: int) -> int =
  sub == 0 ? (
    ob != oa ? (ob < oa ? -1 : 1) :
    pa != pb ? (pa < pb ? -1 : 1) :
    sa != sb ? (sa < sb ? -1 : 1) :
    la != lb ? (la < lb ? -1 : 1) :
    ia != ib ? (ia < ib ? -1 : 1) : 0
  ) : -1;

fn is_oversize(sub: int, atomic: int, bytes: int, budget: int) -> int =
  sub == 0 ? ((atomic == 1 && bytes > budget) ? 1 : 0) : -1;

fn is_replayable(sub: int, atomic: int, retain_history: int) -> int =
  sub == 0 ? ((atomic == 1 && retain_history == 1) ? 1 : 0) : -1;

fn effective_budget(sub: int, max_bytes: int, scoped_valid: int, scoped_bytes: int) -> int =
  sub == 0 ? ((scoped_valid == 1 && scoped_bytes < max_bytes) ? scoped_bytes : max_bytes) : -1;

fn feedback_eligible(sub: int, scoped_active: int, active_pins: int, other_bytes: int, atomic: int, retain_history: int, bytes: int, begin_eligible: int, gen_match: int, obs_inc: int) -> int =
  sub == 0 ? ((scoped_active == 0 && active_pins == 0 && other_bytes == 0 && atomic == 1 && retain_history == 1 && bytes > 0 && begin_eligible == 1 && gen_match == 1 && obs_inc == 1) ? 1 : 0) : -1;

fn should_switch_policy(sub: int, epoch_samples: int, cur_miss_ns: int, alt_miss_ns: int) -> int =
  sub == 0 ? ((epoch_samples >= 16 && alt_miss_ns * 10 < cur_miss_ns * 9) ? 1 : 0) :
  sub == 1 ? ((alt_miss_ns * 10 < cur_miss_ns * 9) ? 1 : 0) : -1;

fn reclaim_check(sub: int, retained: int, before: int, used: int, budget: int) -> int =
  sub == 0 ? ((retained >= 0 && retained <= before) ? 1 : 0) :
  sub == 1 ? (used > budget ? (before > (used - budget) ? before - (used - budget) : 0) : before) :
  sub == 2 ? (used > budget ? used - budget : 0) : -1;

fn workspace_quote_status(sub: int, remaining: int, evicted_utility: int, max_evicted_utility: int, post_used: int, budget: int) -> int =
  sub == 0 ? (
    remaining > 0 ? 1 :
    evicted_utility > max_evicted_utility ? 2 :
    post_used > budget ? 3 : 0
  ) : -1;

fn utility_queue_less(sub: int, pa: int, oa: int, pb: int, ob: int) -> int =
  sub == 0 ? ((pa < pb || (pa == pb && oa < ob)) ? 1 : 0) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? get_default_budget(a1) :
  a0 == 1 ? policy_valid(a1, a2, a3, a4, a5) :
  a0 == 2 ? compare_rank(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11) :
  a0 == 3 ? is_oversize(a1, a2, a3, a4) :
  a0 == 4 ? is_replayable(a1, a2, a3) :
  a0 == 5 ? effective_budget(a1, a2, a3, a4) :
  a0 == 6 ? feedback_eligible(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10) :
  a0 == 7 ? should_switch_policy(a1, a2, a3, a4) :
  a0 == 8 ? reclaim_check(a1, a2, a3, a4, a5) :
  a0 == 9 ? workspace_quote_status(a1, a2, a3, a4, a5, a6) :
  a0 == 10 ? utility_queue_less(a1, a2, a3, a4, a5) :
  -999;
