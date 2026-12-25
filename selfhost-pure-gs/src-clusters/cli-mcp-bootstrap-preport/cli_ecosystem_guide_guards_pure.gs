// Pure-GS zero-libc port of src/cli.mjs portabilityForTopic & ecosystemGuide guards (W70).
// Mirrors lines 12673-12695.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: portability_sections_mask(topic_code) -> bitmask (1 overview, 2 linuxExec, 4 app)
//           topic: 0 all, 1 develop, 2 native, 3 physical, 4 state, 5 other
//   mode=2: route_matches_topic(topic_code, is_research, mode_set, eq_mode, eq_topic) -> 1 match, 0 skip
//           topic: 0 all, 1 start, 2 develop, 3 contribute, 4 specific
//   mode=3: include_native_convergence(active_set, has_submit, has_converge, topic_code) -> 1/0
//           topic: 0 all, 1 start, 2 native, 3 develop
//   mode=4: route_available(active_set, missing_tool_count) -> 1 if ok, 0 else
//   mode=5: default_topic(mode_set) -> 1 start, 0 all

fn portability_sections_mask(topic_code:int) -> int =
  (topic_code == 0 || topic_code == 1) ? 7 :
  ((topic_code == 2 || topic_code == 3) ? 3 :
  (topic_code == 4 ? 5 : 1));

fn route_matches_topic(topic_code:int, is_research:int, mode_set:int, eq_mode:int, eq_topic:int) -> int =
  topic_code == 0 ? 1 :
  (topic_code == 1 ? ((mode_set == 0 || eq_mode != 0 || is_research != 0) ? 1 : 0) :
  (topic_code == 2 ? (is_research == 0 ? 1 : 0) :
  (topic_code == 3 ? (is_research != 0 ? 1 : 0) :
  (eq_topic != 0 ? 1 : 0))));

fn include_native_convergence(active_set:int, has_submit:int, has_converge:int, topic_code:int) -> int =
  ((active_set == 0 || has_submit != 0 || has_converge != 0) &&
   (topic_code >= 0 && topic_code <= 3)) ? 1 : 0;

fn route_available(active_set:int, missing_tool_count:int) -> int =
  (active_set == 0 || missing_tool_count == 0) ? 1 : 0;

fn default_topic(mode_set:int) -> int =
  mode_set != 0 ? 1 : 0;

fn selftest() -> int =
  portability_sections_mask(0) != 7 ? 1 :
  (portability_sections_mask(2) != 3 ? 2 :
  (portability_sections_mask(4) != 5 ? 3 :
  (portability_sections_mask(5) != 1 ? 4 :
  (route_matches_topic(0, 1, 1, 0, 0) != 1 ? 5 :
  (route_matches_topic(1, 0, 1, 0, 0) != 0 ? 6 :
  (route_matches_topic(2, 1, 0, 0, 0) != 0 ? 7 :
  (route_matches_topic(3, 1, 0, 0, 0) != 1 ? 8 :
  (include_native_convergence(1, 0, 0, 1) != 0 ? 9 :
  (include_native_convergence(1, 1, 0, 2) != 1 ? 10 :
  (route_available(1, 0) != 1 ? 11 :
  (default_topic(1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? portability_sections_mask(a) :
  (mode == 2 ? route_matches_topic(a, b, c, d, e) :
  (mode == 3 ? include_native_convergence(a, b, c, d) :
  (mode == 4 ? route_available(a, b) :
  (mode == 5 ? default_topic(a) : -99)))));
