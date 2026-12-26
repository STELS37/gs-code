// Pure-GS zero-libc guard for tools/gs-cap-runtime/gs-cap.sh
// buf[0]=mode (0=check_effect, 1=selftest)
// buf[1]=kernel_exec (1), buf[2]=source_present (1), buf[3]=oracle_exec (1),
// buf[4]=granted_mask (0..31), buf[5]=required_mask (0..31)
// Note: cap:http1 (bit4=16) covers event-loop (bit0=1)
// Out: (0, 0) PASS | (1, fail_code or missing_mask) | (2, -1)
fn gc_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn gc_bit(m: int, b: int) -> int =
  (m / b) % 2;

fn gc_missing(g: int, r: int) -> int =
  let m1 = (gc_bit(r, 1) == 1 && gc_bit(g, 1) == 0 && gc_bit(g, 16) == 0) ? 1 : 0 in
  let m2 = (gc_bit(r, 2) == 1 && gc_bit(g, 2) == 0) ? 2 : 0 in
  let m4 = (gc_bit(r, 4) == 1 && gc_bit(g, 4) == 0) ? 4 : 0 in
  let m8 = (gc_bit(r, 8) == 1 && gc_bit(g, 8) == 0) ? 8 : 0 in
  let m16 = (gc_bit(r, 16) == 1 && gc_bit(g, 16) == 0) ? 16 : 0 in
  m1 + m2 + m4 + m8 + m16;

fn tools_gs_cap_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let ke = ints_get(buf, 1, 0) in
     let sp = ints_get(buf, 2, 0) in
     let oe = ints_get(buf, 3, 0) in
     let g = ints_get(buf, 4, -1) in
     let r = ints_get(buf, 5, -1) in
     ke != 1 ? gc_res(buf, 1, 201) :
     (sp != 1 ? gc_res(buf, 1, 202) :
     (oe != 1 ? gc_res(buf, 1, 203) :
     ((g < 0 || g > 31 || r < 0 || r > 31) ? gc_res(buf, 2, -1) :
     (let miss = gc_missing(g, r) in
      miss == 0 ? gc_res(buf, 0, 0) : gc_res(buf, 1, miss)))))) :
  (mode == 1 ?
    (let ok = (gc_missing(16, 1) == 0 ? 1 : 0) +
              (gc_missing(2, 3) == 1 ? 1 : 0) +
              (gc_missing(31, 31) == 0 ? 1 : 0) +
              (gc_missing(0, 6) == 6 ? 1 : 0) in
     ok == 4 ? gc_res(buf, 0, 4) : gc_res(buf, 1, ok)) :
  gc_res(buf, 2, -1));
