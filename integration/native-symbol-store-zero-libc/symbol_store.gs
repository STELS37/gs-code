// Minimal zero-libc semantic-graph / symbol-store index kernel (Wave C).
// Mirrors std/storage contracts (fits, disjoint, align, min_object_bytes)
// to prepare retiring node:sqlite / zlib / crypto from the symbol index path.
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
  let h0 = (((seed >= 0 ? seed : 0) % 65536) * 131 + off0 + 17) % 1000000007 in
  let h1 = (h0 * 131 + off1 + n * 7 + 17) % 1000000007 in
  let h2 = (h1 * 131 + stride + 17) % 1000000007 in
  (fits0 == 1 && fits1 == 1 && disjoint_ok == 1) ? h2 : 0;
