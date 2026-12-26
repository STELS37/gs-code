// Pure-GS zero-libc guard for tools/gs-std-dedup/build.sh
// buf[0]=mode (0=build_gate, 1=selftest)
// buf[1]=oracle_exec (1), buf[2]=elf_zero_libc (1), buf[3]=policy_zero_libc (1),
// buf[4]=det_match (1), buf[5]=sha_sums_ok (1)
// Out: (0, 4001) PASS | (1, fail_code) | (2, -1)
fn sdb_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn sdb_eval(oe: int, ez: int, pz: int, dm: int, sh: int) -> int =
  oe != 1 ? 401 :
  (ez != 1 ? 402 :
  (pz != 1 ? 403 :
  (dm != 1 ? 404 :
  (sh != 1 ? 405 : 0))));

fn tools_gs_std_dedup_build_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let fc = sdb_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
       ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     fc == 0 ? sdb_res(buf, 0, 4001) : sdb_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (sdb_eval(1, 1, 1, 1, 1) == 0 ? 1 : 0) +
              (sdb_eval(0, 1, 1, 1, 1) == 401 ? 1 : 0) +
              (sdb_eval(1, 1, 1, 0, 1) == 404 ? 1 : 0) in
     ok == 3 ? sdb_res(buf, 0, 3) : sdb_res(buf, 1, ok)) :
  sdb_res(buf, 2, -1));
