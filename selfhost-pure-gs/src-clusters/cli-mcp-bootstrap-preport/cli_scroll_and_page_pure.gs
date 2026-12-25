// Pure-GS zero-libc port of src/cli.mjs scroll segment planner, paging, and context budget guards (W49).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: self-test suite (0=PASS, 1..18=fail code)
//   mode=1: plan_scroll_origin(total, extent, top, origin, capacity) -> origin or -1 fail-closed
//   mode=2: plan_scroll_local(total, extent, top, origin, capacity) -> scrollTop (top - origin) or -1 fail-closed
//   mode=3: page_next_offset(total, offset, limit) -> nextOffset, -1 if end, -2 fail-closed
//   mode=4: page_slice_len(total, offset, limit) -> returned item count, -2 fail-closed
//   mode=5: context_budget_ok(count, depth, limit) -> 1 ok, 0 reject

fn min2(x:int, y:int) -> int = x <= y ? x : y;
fn max2(x:int, y:int) -> int = x >= y ? x : y;
fn clamp(v:int, lo:int, hi:int) -> int = v < lo ? lo : (v > hi ? hi : v);

fn scroll_valid(total:int, extent:int, origin:int, capacity:int) -> int =
  (total >= 0 && extent > 0 && capacity >= extent && origin >= 0) ? 1 : 0;

fn plan_scroll_origin(total:int, extent:int, top_in:int, origin_in:int, capacity:int) -> int =
  scroll_valid(total, extent, origin_in, capacity) == 0 ? -1 :
  let height = min2(total, capacity),
      max_orig = max2(0, total - height),
      top = clamp(top_in, 0, max2(0, total - extent)),
      orig = clamp(origin_in, 0, max_orig),
      slack = max2(0, height - extent),
      margin = slack / 4,
      local = top - orig in
  ((local < 0 || local > slack || (orig > 0 && local < margin) || (orig < max_orig && local > slack - margin))
    ? clamp(top - (slack / 2), 0, max_orig)
    : orig);

fn plan_scroll_local(total:int, extent:int, top_in:int, origin_in:int, capacity:int) -> int =
  scroll_valid(total, extent, origin_in, capacity) == 0 ? -1 :
  let top = clamp(top_in, 0, max2(0, total - extent)),
      orig = plan_scroll_origin(total, extent, top_in, origin_in, capacity) in
  top - orig;

fn page_next_offset(total:int, offset:int, limit:int) -> int =
  (total < 0 || offset < 0 || limit < 1 || limit > 100) ? -2 :
  ((offset + limit < total) ? (offset + limit) : -1);

fn page_slice_len(total:int, offset:int, limit:int) -> int =
  (total < 0 || offset < 0 || limit < 1 || limit > 100) ? -2 :
  (offset >= total ? 0 : min2(limit, total - offset));

fn context_budget_ok(count:int, depth:int, limit:int) -> int =
  (count >= 1 && count <= 5 && depth >= 0 && depth <= 8 && limit >= 1 && limit <= 100) ? 1 : 0;

fn selftest() -> int =
  plan_scroll_origin(0, 0, 0, 0, 100) != -1 ? 1 :
  (plan_scroll_origin(1000, 100, 50, 0, 50) != -1 ? 2 :
  (plan_scroll_origin(1000, 100, 200, 0, 400) != 0 ? 3 :
  (plan_scroll_origin(1000, 100, 800, 0, 400) != 600 ? 4 :
  (plan_scroll_local(1000, 100, 800, 0, 400) != 200 ? 5 :
  (plan_scroll_origin(1000, 100, 50, 200, 400) != 0 ? 6 :
  (plan_scroll_origin(200, 100, 500, 0, 1000) != 0 ? 7 :
  (plan_scroll_local(200, 100, 500, 0, 1000) != 100 ? 8 :
  (page_next_offset(50, 0, 20) != 20 ? 9 :
  (page_next_offset(50, 40, 20) != -1 ? 10 :
  (page_next_offset(50, 0, 101) != -2 ? 11 :
  (page_next_offset(50, -1, 10) != -2 ? 12 :
  (page_slice_len(50, 40, 20) != 10 ? 13 :
  (page_slice_len(50, 60, 20) != 0 ? 14 :
  (page_slice_len(50, 0, 0) != -2 ? 15 :
  (context_budget_ok(1, 2, 12) != 1 ? 16 :
  (context_budget_ok(6, 2, 12) != 0 ? 17 :
  (context_budget_ok(1, 9, 12) != 0 ? 18 : 0)))))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? plan_scroll_origin(a, b, c, d, e) :
  (mode == 2 ? plan_scroll_local(a, b, c, d, e) :
  (mode == 3 ? page_next_offset(a, b, c) :
  (mode == 4 ? page_slice_len(a, b, c) :
  (mode == 5 ? context_budget_ok(a, b, c) : -99)))));
