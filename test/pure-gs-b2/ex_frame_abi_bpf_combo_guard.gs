// Pure-GS zero-libc guard for examples/zero-copy-frame-abi/test_frame_abi_bpf_combo.sh
fn fb_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn fb_rc(apps: int, neg: int, zl: int, gcc: int, lat: int, bdg: int) -> int =
  gcc != 1 ? 1001 :
  (zl != 1 ? 1002 :
  (apps != 6 ? 1003 :
  (neg != 4 ? 1004 :
  ((bdg <= 0 || lat < 0 || lat > bdg) ? 1005 : 0))));

fn ex_frame_abi_bpf_combo_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let apps = ints_get(buf, 1, -1) in
     let neg = ints_get(buf, 2, -1) in
     let zl = ints_get(buf, 3, -1) in
     let gcc = ints_get(buf, 4, -1) in
     let lat = ints_get(buf, 5, -1) in
     let bdg = ints_get(buf, 6, -1) in
     let r = fb_rc(apps, neg, zl, gcc, lat, bdg) in
     r == 0 ? fb_res(buf, 0, apps + neg) :
     ((r == 1001 || r == 1002) ? fb_res(buf, r, 0) :
     (r == 1003 ? fb_res(buf, 1003, apps) :
     (r == 1004 ? fb_res(buf, 1004, neg) : fb_res(buf, 1005, lat))))) :
  (mode == 1 ?
    (let ok = (fb_rc(6, 4, 1, 1, 120, 5000) == 0 ? 1 : 0) +
              (fb_rc(6, 4, 1, 0, 120, 5000) == 1001 ? 1 : 0) +
              (fb_rc(6, 4, 0, 1, 120, 5000) == 1002 ? 1 : 0) +
              (fb_rc(5, 4, 1, 1, 120, 5000) == 1003 ? 1 : 0) +
              (fb_rc(6, 3, 1, 1, 120, 5000) == 1004 ? 1 : 0) +
              (fb_rc(6, 4, 1, 1, 5001, 5000) == 1005 ? 1 : 0) in
     ok == 6 ? fb_res(buf, 0, 6) : fb_res(buf, 1, ok)) :
  fb_res(buf, 2, -1));
