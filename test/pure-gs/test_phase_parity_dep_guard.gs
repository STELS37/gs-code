// Pure-GS zero-libc guard for phase88..phase115/verify_parity.py dep classifier
// buf[0]=mode (0=classify, 1=selftest)
// buf[1]=dep_kind (0=BUILTIN, 1=LOCAL, 2=EXTERNAL, other=UNKNOWN)
// Out: (0, 0=BUILTIN|1=LOCAL) | (3, 2=EXTERNAL) | (4, 801=UNKNOWN) | (2, -1)
fn pd_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn pd_rc(k: int) -> int =
  (k == 0 || k == 1) ? 0 : (k == 2 ? 3 : 4);

fn test_phase_parity_dep_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let k = ints_get(buf, 1, -1) in
     let r = pd_rc(k) in
     r == 4 ? pd_res(buf, 4, 801) : pd_res(buf, r, k)) :
  (mode == 1 ?
    (let ok = (pd_rc(0) == 0 ? 1 : 0) +
              (pd_rc(1) == 0 ? 1 : 0) +
              (pd_rc(2) == 3 ? 1 : 0) +
              (pd_rc(9) == 4 ? 1 : 0) in
     ok == 4 ? pd_res(buf, 0, 4) : pd_res(buf, 1, ok)) :
  pd_res(buf, 2, -1));
