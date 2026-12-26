// Pure-GS zero-libc port of src/evolution.mjs agenda selection & lexical classifier guards (W91).
// Mirrors lines 3561-3680. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: uncovered_proposal_action(reports_len) -> 1=reproduce-report, 2=design-experiment
//   mode=2: intent_unsupported_decision(is_decision, refs_len) -> 1 emit, 0 skip
//   mode=3: parallel_goals_emit(distinct_objectives) -> 1 emit (>=2), 0 skip
//   mode=4: agenda_item_selected(areas_undef, area_match, actions_undef, action_match) -> 1 keep, 0 filter
//   mode=5: agenda_remaining(total, offset, limit) -> max(0, total - offset - limit)
//   mode=6: is_ident_start(ch) -> 1 yes, 0 no
//   mode=7: is_ident_part(ch) -> 1 yes, 0 no
//   mode=8: is_ws(ch) -> 1 yes, 0 no
//   mode=9: escape_char_code(next_ch) -> mapped byte or next_ch (0=none)

fn uncovered_proposal_action(reports_len:int) -> int =
  reports_len > 0 ? 1 : 2;

fn intent_unsupported_decision(is_decision:int, refs_len:int) -> int =
  (is_decision != 0 && refs_len == 0) ? 1 : 0;

fn parallel_goals_emit(distinct_objectives:int) -> int =
  distinct_objectives >= 2 ? 1 : 0;

fn agenda_item_selected(areas_undef:int, area_match:int, actions_undef:int, action_match:int) -> int =
  ((areas_undef != 0 || area_match != 0) && (actions_undef != 0 || action_match != 0)) ? 1 : 0;

fn agenda_remaining(total:int, offset:int, limit:int) -> int =
  total > offset + limit ? total - offset - limit : 0;

fn is_ident_start(ch:int) -> int =
  ((ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95 || ch == 36 || ch >= 128) ? 1 : 0;

fn is_ident_part(ch:int) -> int =
  (is_ident_start(ch) != 0 || (ch >= 48 && ch <= 57)) ? 1 : 0;

fn is_ws(ch:int) -> int =
  (ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 11 || ch == 12 || ch == 65279 || ch == 160) ? 1 : 0;

fn escape_char_code(next_ch:int) -> int =
  next_ch == 110 ? 10 :
  (next_ch == 114 ? 13 :
  (next_ch == 116 ? 9 :
  (next_ch == 98 ? 8 :
  (next_ch == 102 ? 12 :
  (next_ch == 118 ? 11 :
  (next_ch == 48 ? 0 : next_ch))))));

fn selftest() -> int =
  uncovered_proposal_action(1) != 1 ? 1 :
  (uncovered_proposal_action(0) != 2 ? 2 :
  (intent_unsupported_decision(1, 0) != 1 ? 3 :
  (intent_unsupported_decision(1, 1) != 0 ? 4 :
  (parallel_goals_emit(2) != 1 ? 5 :
  (parallel_goals_emit(1) != 0 ? 6 :
  (agenda_item_selected(1, 0, 0, 1) != 1 ? 7 :
  (agenda_item_selected(0, 0, 1, 0) != 0 ? 8 :
  (agenda_remaining(10, 2, 5) != 3 ? 9 :
  (agenda_remaining(5, 3, 5) != 0 ? 10 :
  (is_ident_start(65) != 1 ? 11 :
  (is_ident_start(48) != 0 ? 12 :
  (is_ident_part(57) != 1 ? 13 :
  (is_ws(32) != 1 ? 14 :
  (escape_char_code(110) != 10 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? uncovered_proposal_action(a) :
  (mode == 2 ? intent_unsupported_decision(a, b) :
  (mode == 3 ? parallel_goals_emit(a) :
  (mode == 4 ? agenda_item_selected(a, b, c, d) :
  (mode == 5 ? agenda_remaining(a, b, c) :
  (mode == 6 ? is_ident_start(a) :
  (mode == 7 ? is_ident_part(a) :
  (mode == 8 ? is_ws(a) :
  (mode == 9 ? escape_char_code(a) : -99)))))))));
