fn bswap32(a:int) -> int
  = u32_or(
      u32_or(u32_shl(u32_and(a, 255), 24), u32_shl(u32_and(a, 65280), 8)),
      u32_or(u32_and(u32_shr(a, 8), 65280), u32_shr(a, 24)));

fn index_word_order(a:int, b:int) -> int
  = a == b ? 0 :
    let x = bswap32(a) in
    let y = bswap32(b) in
    x < y ? 0 - 1 : 1;

fn index_compare_2w(r0:int, r1:int, q0:int, q1:int) -> int
  = let c0 = index_word_order(r0, q0) in
    c0 != 0 ? c0 : index_word_order(r1, q1);

fn index_bound_step_cmp(state:int, cmp:int) -> int
  = let lo = u32_shr(state, 12) in
    let hi = u32_and(state, 4095) in
    let mid = u32_shr(lo + hi, 1) in
    state >= 16777216 || lo >= hi ? state :
    cmp == 0 ? 16777216 + mid :
    cmp < 0 ? (mid + 1) * 4096 + hi :
    lo * 4096 + mid;

fn index_wide_step_cmp(at:int, i:int, cmp:int, hi:int) -> int
  = let next = u32_add(at, u32_shr(67108864, i)) in
    next <= hi && cmp < 0 ? next : at;

fn index_lookup_range_valid(stride:int, lo:int, hi:int, rows_len:int) -> int
  = lo < 0 || lo >= hi || hi > 119304647 || stride < 9 || stride > 41 || hi * stride > rows_len ? 0 : 1;

fn index_original_ordinal(found:int, row_ord:int) -> int
  = found == 0 ? 0 : row_ord + 1;

fn main(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int
  ensures (result >= 0 || result < 0)
  = op == 0 ? index_word_order(a, b)
  : op == 1 ? index_compare_2w(a, b, c, d)
  : op == 2 ? index_bound_step_cmp(a, b)
  : op == 3 ? index_wide_step_cmp(a, b, c, d)
  : op == 4 ? index_lookup_range_valid(a, b, c, d)
  : op == 5 ? index_original_ordinal(a, b)
  : op == 6 ? bswap32(a)
  : 0;
