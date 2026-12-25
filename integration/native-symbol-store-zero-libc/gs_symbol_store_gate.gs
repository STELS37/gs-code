fn symbol_store_index(count:int, seed:int) -> int =
  let n = count > 0 ? count : 1 in
  let rem = 40 % 16 in
  let stride = rem > 0 ? (40 + 16 - rem) : 40 in
  let arena = 65536 in
  let off0 = 0 in
  let off1 = (n % 64) * stride in
  let min_obj = 32 in
  let fits0 = (off0 >= 0 && min_obj <= arena - off0) ? 1 : 0 in
  let fits1 = (off1 >= 0 && min_obj <= arena - off1) ? 1 : 0 in
  let disjoint_ok = (stride > 0 && (off0 + stride <= stride || stride + stride <= off0)) ? 1 : 0 in
  let s = seed >= 0 ? seed : 0 in
  let h0 = ((s % 65536) * 131 + off0 + 17) % 1000000007 in
  let h1 = (h0 * 131 + off1 + n * 7 + 17) % 1000000007 in
  let h2 = (h1 * 131 + stride + 17) % 1000000007 in
  (fits0 == 1 && fits1 == 1 && disjoint_ok == 1) ? h2 : 0;

fn ref_hash(count:int, seed:int) -> int =
  let n = count > 0 ? count : 1 in
  let s = seed >= 0 ? seed : 0 in
  let off1 = (n % 64) * 48 in
  let h0 = ((s % 65536) * 131 + 17) % 1000000007 in
  let h1 = (h0 * 131 + off1 + n * 7 + 17) % 1000000007 in
  (h1 * 131 + 48 + 17) % 1000000007;

fn check_vec(c:int, sd:int) -> int =
  let got = symbol_store_index(c, sd) in
  let exp = ref_hash(c, sd) in
  (got == exp && got > 0 && got < 1000000007) ? 2 : 0;

fn gs_symbol_store_gate() -> int =
  let p = 0 in
  let p1 = p + (symbol_store_index(0, 0) == symbol_store_index(1, 0) ? 1 : 0) in
  let p2 = p1 + (symbol_store_index(-5, 42) == symbol_store_index(1, 42) ? 1 : 0) in
  let p3 = p2 + (symbol_store_index(7, -9) == symbol_store_index(7, 0) ? 1 : 0) in
  let p4 = p3 + (symbol_store_index(5, 65536 + 13) == symbol_store_index(5, 13) ? 1 : 0) in
  let p5 = p4 + check_vec(1, 0) + check_vec(2, 1) + check_vec(7, 17) in
  let p6 = p5 + check_vec(31, 1337) + check_vec(63, 65535) + check_vec(64, 0) in
  let p7 = p6 + check_vec(65, 1) + check_vec(127, 17) + check_vec(1000, 1337) in
  let p8 = p7 + (symbol_store_index(63, 1337) == symbol_store_index(63, 1337) ? 1 : 0) in
  let p9 = p8 + (symbol_store_index(1, 0) != symbol_store_index(2, 0) ? 1 : 0) in
  p9 == 24 ? 0 : 1;
