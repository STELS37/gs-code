// Pure-GS zero-libc guard for phase1..phase115/build.sh
// buf[0]=mode (0=check, 1=selftest), buf[1]=phase_id (1..115),
// buf[2]=det_ok (1), buf[3]=oracle_mode5_ok (1), buf[4]=elf_size (>0)
fn pb_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn pb_eval(pid: int, det: int, om: int, sz: int) -> int =
  (pid < 1 || pid > 115) ? 701 :
  (det != 1 ? 702 :
  (om != 1 ? 703 :
  (sz <= 0 ? 704 : 0)));

fn test_phase_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let pid = ints_get(buf, 1, 0) in
     let fc = pb_eval(pid, ints_get(buf, 2, 0), ints_get(buf, 3, 0), ints_get(buf, 4, 0)) in
     fc == 0 ? pb_res(buf, 0, pid) : pb_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (pb_eval(115, 1, 1, 8976) == 0 ? 1 : 0) +
              (pb_eval(116, 1, 1, 8976) == 701 ? 1 : 0) +
              (pb_eval(115, 0, 1, 8976) == 702 ? 1 : 0) in
     ok == 3 ? pb_res(buf, 0, 3) : pb_res(buf, 1, ok)) :
  pb_res(buf, 2, -1));
