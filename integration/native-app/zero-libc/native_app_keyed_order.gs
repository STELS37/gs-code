// Pure-GS replacement for native_app_keyed_order.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: dedup(n=buf[1], keys=buf[2..2+n-1]) -> out[0]=0 OK, out[1]=uniq_count
//   mode=1: diff(prev_n=buf[1], next_n=buf[2], prev=buf[3..], next=buf[3+prev_n..])
//           -> out[0]=0 OK, out[1]=retained, out[2]=retired, out[3]=inserted
// Bounded: up to 16 keys per sequence.

fn ko_eq1(buf: ints, base: int, i: int, lim: int, val: int) -> int =
  (i >= lim) ? 0 : (ints_get(buf, base + i, -999999) == val ? 1 : 0);

fn ko_has16(buf: ints, base: int, lim: int, val: int) -> int =
  (ko_eq1(buf, base, 0, lim, val) + ko_eq1(buf, base, 1, lim, val) +
   ko_eq1(buf, base, 2, lim, val) + ko_eq1(buf, base, 3, lim, val) +
   ko_eq1(buf, base, 4, lim, val) + ko_eq1(buf, base, 5, lim, val) +
   ko_eq1(buf, base, 6, lim, val) + ko_eq1(buf, base, 7, lim, val) +
   ko_eq1(buf, base, 8, lim, val) + ko_eq1(buf, base, 9, lim, val) +
   ko_eq1(buf, base, 10, lim, val) + ko_eq1(buf, base, 11, lim, val) +
   ko_eq1(buf, base, 12, lim, val) + ko_eq1(buf, base, 13, lim, val) +
   ko_eq1(buf, base, 14, lim, val) + ko_eq1(buf, base, 15, lim, val)) > 0 ? 1 : 0;

// Count unique elements in buf[base..base+n-1]: element i counts iff not in buf[base..base+i-1]
fn ko_uniq1(buf: ints, base: int, i: int, n: int) -> int =
  (i >= n) ? 0 : (ko_has16(buf, base, i, ints_get(buf, base + i, 0)) == 0 ? 1 : 0);

fn ko_uniq16(buf: ints, base: int, n: int) -> int =
  ko_uniq1(buf, base, 0, n) + ko_uniq1(buf, base, 1, n) + ko_uniq1(buf, base, 2, n) + ko_uniq1(buf, base, 3, n) +
  ko_uniq1(buf, base, 4, n) + ko_uniq1(buf, base, 5, n) + ko_uniq1(buf, base, 6, n) + ko_uniq1(buf, base, 7, n) +
  ko_uniq1(buf, base, 8, n) + ko_uniq1(buf, base, 9, n) + ko_uniq1(buf, base, 10, n) + ko_uniq1(buf, base, 11, n) +
  ko_uniq1(buf, base, 12, n) + ko_uniq1(buf, base, 13, n) + ko_uniq1(buf, base, 14, n) + ko_uniq1(buf, base, 15, n);

// Count unique elements of A (base_a, n_a) that also appear in B (base_b, n_b)
fn ko_inter1(buf: ints, base_a: int, i: int, n_a: int, base_b: int, n_b: int) -> int =
  (i >= n_a) ? 0 :
  (let v = ints_get(buf, base_a + i, 0) in
   (ko_has16(buf, base_a, i, v) == 0 && ko_has16(buf, base_b, n_b, v) == 1) ? 1 : 0);

fn ko_inter16(buf: ints, base_a: int, n_a: int, base_b: int, n_b: int) -> int =
  ko_inter1(buf, base_a, 0, n_a, base_b, n_b) + ko_inter1(buf, base_a, 1, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 2, n_a, base_b, n_b) + ko_inter1(buf, base_a, 3, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 4, n_a, base_b, n_b) + ko_inter1(buf, base_a, 5, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 6, n_a, base_b, n_b) + ko_inter1(buf, base_a, 7, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 8, n_a, base_b, n_b) + ko_inter1(buf, base_a, 9, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 10, n_a, base_b, n_b) + ko_inter1(buf, base_a, 11, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 12, n_a, base_b, n_b) + ko_inter1(buf, base_a, 13, n_a, base_b, n_b) +
  ko_inter1(buf, base_a, 14, n_a, base_b, n_b) + ko_inter1(buf, base_a, 15, n_a, base_b, n_b);

fn native_app_keyed_order(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let n = ints_get(buf, 1, -1) in
     (n < 0 || n > 16) ? ints_set(ints_set(buf, 0, 1), 1, 0) :
     ints_set(ints_set(buf, 0, 0), 1, ko_uniq16(buf, 2, n))) :
  (mode == 1 ?
    (let pn = ints_get(buf, 1, -1) in
     let nn = ints_get(buf, 2, -1) in
     (pn < 0 || nn < 0 || pn > 16 || nn > 16) ? ints_set(ints_set(buf, 0, 1), 1, 0) :
     (let up = ko_uniq16(buf, 3, pn) in
      let un = ko_uniq16(buf, 3 + pn, nn) in
      let ret = ko_inter16(buf, 3, pn, 3 + pn, nn) in
      let b0 = ints_set(buf, 0, 0) in
      let b1 = ints_set(b0, 1, ret) in
      let b2 = ints_set(b1, 2, up - ret) in
      ints_set(b2, 3, un - ret))) :
  ints_set(ints_set(buf, 0, 2), 1, -1));
