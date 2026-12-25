// Pure-GS replacement for native_bench_ratio_checker.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: check_ratio(num=buf[1], den=buf[2], max_pct=buf[3]) -> out[0]=0 PASS / 1 FAIL, out[1]=ratio_milli
//   mode=1: parse_u64_strict(len=buf[1], bytes=buf[2..]) -> out[0]=0 OK / 1 err, out[1]=val (bounded)

fn br_res(buf: ints, rc: int, val: int) -> ints =
  let b0 = ints_set(buf, 0, rc) in
  ints_set(b0, 1, val);

fn br_u_step(buf: ints, i: int, end_i: int, st: int) -> int =
  (i >= end_i || st < 0) ? st :
  let c = ints_get(buf, i, 0) in
  (c < 48 || c > 57) ? -1 : (st * 10 + (c - 48));

fn br_u4(buf: ints, i: int, end_i: int, st: int) -> int =
  let s1 = br_u_step(buf, i, end_i, st) in
  let s2 = br_u_step(buf, i + 1, end_i, s1) in
  let s3 = br_u_step(buf, i + 2, end_i, s2) in
  br_u_step(buf, i + 3, end_i, s3);

fn br_u16(buf: ints, i: int, end_i: int, st: int) -> int =
  let s1 = br_u4(buf, i, end_i, st) in
  let s2 = br_u4(buf, i + 4, end_i, s1) in
  let s3 = br_u4(buf, i + 8, end_i, s2) in
  br_u4(buf, i + 12, end_i, s3);

fn native_bench_ratio_checker(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let num = ints_get(buf, 1, 0) in
     let den = ints_get(buf, 2, 0) in
     let max_milli = ints_get(buf, 3, 1000) in
     (num < 0 || den <= 0 || max_milli < 0) ? br_res(buf, 2, -1) :
     (let rm = (num * 1000) / den in
      br_res(buf, (num * 1000 <= den * max_milli) ? 0 : 1, rm))) :
  (mode == 1 ?
    (let n = ints_get(buf, 1, 0) in
     (n <= 0 || n > 16) ? br_res(buf, 1, 0) :
     (let v = br_u16(buf, 2, 2 + n, 0) in
      v < 0 ? br_res(buf, 1, 0) : br_res(buf, 0, v))) :
  br_res(buf, 2, -1));
