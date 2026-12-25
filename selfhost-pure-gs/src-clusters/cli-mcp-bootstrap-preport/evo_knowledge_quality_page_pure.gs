// Pure-GS zero-libc port of src/evolution.mjs selectKnowledgeQuality paging & filtering (W63).
// Mirrors lines 1706-1724.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: finding_selected(kind_ok, subj_m, rec_m, exp_m, int_m, prop_m) -> 1 keep, 0 skip
//   mode=2: page_item_count(total, offset, limit) -> items.length or -1
//   mode=3: page_remaining(total, offset, items_len) -> max(0, total - offset - items_len) or -1
//   mode=4: should_truncate_refs(ref_len, ref_limit) -> 1 truncate, 0 keep, -1 invalid
//   mode=5: effective_ref_len(ref_len, ref_limit) -> min(ref_len, ref_limit) or -1

fn min2(x:int, y:int) -> int = x <= y ? x : y;
fn max2(x:int, y:int) -> int = x >= y ? x : y;

fn finding_selected(kind_ok:int, subj_m:int, rec_m:int, exp_m:int, int_m:int, prop_m:int) -> int =
  (kind_ok != 0 && (subj_m != 0 || rec_m != 0 || exp_m != 0 || int_m != 0 || prop_m != 0)) ? 1 : 0;

fn page_item_count(total:int, offset:int, limit:int) -> int =
  (total < 0 || offset < 0 || limit < 0) ? -1 : min2(limit, max2(0, total - offset));

fn page_remaining(total:int, offset:int, items_len:int) -> int =
  (total < 0 || offset < 0 || items_len < 0) ? -1 : max2(0, total - offset - items_len);

fn should_truncate_refs(ref_len:int, ref_limit:int) -> int =
  (ref_len < 0 || ref_limit < 0) ? -1 : (ref_len > ref_limit ? 1 : 0);

fn effective_ref_len(ref_len:int, ref_limit:int) -> int =
  (ref_len < 0 || ref_limit < 0) ? -1 : min2(ref_len, ref_limit);

fn selftest() -> int =
  finding_selected(1, 0, 0, 1, 0, 0) != 1 ? 1 :
  (finding_selected(0, 1, 1, 1, 1, 1) != 0 ? 2 :
  (finding_selected(1, 0, 0, 0, 0, 0) != 0 ? 3 :
  (page_item_count(25, 10, 16) != 15 ? 4 :
  (page_item_count(25, 30, 16) != 0 ? 5 :
  (page_item_count(25, 0, 16) != 16 ? 6 :
  (page_remaining(25, 10, 10) != 5 ? 7 :
  (page_remaining(25, 20, 10) != 0 ? 8 :
  (should_truncate_refs(17, 16) != 1 ? 9 :
  (should_truncate_refs(16, 16) != 0 ? 10 :
  (effective_ref_len(20, 16) != 16 ? 11 :
  (effective_ref_len(12, 16) != 12 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? finding_selected(a, b, c, d, e, f) :
  (mode == 2 ? page_item_count(a, b, c) :
  (mode == 3 ? page_remaining(a, b, c) :
  (mode == 4 ? should_truncate_refs(a, b) :
  (mode == 5 ? effective_ref_len(a, b) : -99)))));
