// Pure-GS zero-libc port of src/evolution.mjs research-lead filtering, ranking & pagination (W51).
// Mirrors summarizeResearch (lines 1980-2007).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: research_include(current_only, is_current, filter_code, rec_code) -> 1 include, 0 skip (0=unfiltered)
//   mode=2: research_rank_cmp(cur_a, dist_a, cur_b, dist_b) -> -1 a before b, 1 b before a, 0 tie
//   mode=3: research_page_len(total, offset, limit) -> slice len or -1 fail-closed (1<=limit<=1000)
//   mode=4: research_remaining(total, offset, limit) -> remaining leads or -1 fail-closed
//   mode=5: research_example_pick(has_current_example, cur_id, fallback_id) -> selected id

fn min2(x:int, y:int) -> int = x <= y ? x : y;
fn max2(x:int, y:int) -> int = x >= y ? x : y;

fn research_include(current_only:int, is_current:int, filter_code:int, rec_code:int) -> int =
  ((filter_code != 0 && rec_code != filter_code) || (current_only != 0 && is_current == 0)) ? 0 : 1;

fn research_rank_cmp(cur_a:int, dist_a:int, cur_b:int, dist_b:int) -> int =
  cur_a != cur_b ? (cur_a > cur_b ? -1 : 1) :
  (dist_a != dist_b ? (dist_a > dist_b ? -1 : 1) : 0);

fn research_page_len(total:int, offset:int, limit:int) -> int =
  (total < 0 || offset < 0 || limit < 1 || limit > 1000) ? -1 :
  (offset >= total ? 0 : min2(limit, total - offset));

fn research_remaining(total:int, offset:int, limit:int) -> int =
  (total < 0 || offset < 0 || limit < 1 || limit > 1000) ? -1 :
  max2(0, total - offset - research_page_len(total, offset, limit));

fn research_example_pick(has_current_example:int, cur_id:int, fallback_id:int) -> int =
  has_current_example != 0 ? cur_id : fallback_id;

fn selftest() -> int =
  research_include(0, 0, 0, 5) != 1 ? 1 :
  (research_include(1, 0, 0, 5) != 0 ? 2 :
  (research_include(1, 1, 0, 5) != 1 ? 3 :
  (research_include(0, 1, 3, 5) != 0 ? 4 :
  (research_include(0, 1, 5, 5) != 1 ? 5 :
  (research_rank_cmp(4, 10, 2, 20) != -1 ? 6 :
  (research_rank_cmp(2, 10, 2, 20) != 1 ? 7 :
  (research_rank_cmp(2, 10, 2, 10) != 0 ? 8 :
  (research_page_len(50, 0, 32) != 32 ? 9 :
  (research_page_len(50, 32, 32) != 18 ? 10 :
  (research_page_len(50, 60, 32) != 0 ? 11 :
  (research_page_len(50, 0, 0) != -1 ? 12 :
  (research_remaining(50, 0, 32) != 18 ? 13 :
  (research_example_pick(1, 42, 7) != 42 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? research_include(a, b, c, d) :
  (mode == 2 ? research_rank_cmp(a, b, c, d) :
  (mode == 3 ? research_page_len(a, b, c) :
  (mode == 4 ? research_remaining(a, b, c) :
  (mode == 5 ? research_example_pick(a, b, c) : -99)))));
