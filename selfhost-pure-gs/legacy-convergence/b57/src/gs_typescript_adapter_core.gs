// Pure-GS deterministic core for src/adapters/typescript.mjs
// Batch 57 (legacy-convergence/b57)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn http_method_count() -> int = 9;

fn cmp_order(a:int, b:int) -> int =
  a < b ? (0 - 1) : (a > b ? 1 : 0);

fn is_valid_http_method_id(id:int) -> int =
  (id >= 0 && id < 9) ? 1 : 0;

fn is_valid_fragment_span(start:int, end:int) -> int =
  (start >= 0 && end >= start) ? 1 : 0;

fn fragment_span_len(start:int, end:int) -> int =
  (start >= 0 && end >= start) ? (end - start) : (0 - 1);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5703 :
  s0 == 1 ? http_method_count() :
  s0 == 2 ? cmp_order(s1, s2) :
  s0 == 3 ? is_valid_http_method_id(s1) :
  s0 == 4 ? is_valid_fragment_span(s1, s2) :
  s0 == 5 ? fragment_span_len(s1, s2) :
  0 - 1;
