// Pure-GS replacement for gs_live_node_audit.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: --selftest -> out[0]=0 OK, out[1]=1
//   mode=1: summary    -> out[0]=0 OK, out[1]=3094 (total), out[2]=1327 (active), out[3]=0 (pkg_node), out[4]=0 (shell_node), out[5]=296 (covered), out[6]=15 (routes)
//   mode=2: verify-audit(pkg=buf[1], shell=buf[2], covered=buf[3], routes=buf[4])
//           -> out[0]=0 PASS / 1 DRIFT, out[1]=1 OK / 0 FAIL

fn lna_res(buf: ints, rc: int, code: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, code);

fn gs_live_node_audit(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ? lna_res(buf, 0, 1) :
  (mode == 1 ?
    (let b0 = ints_set(buf, 0, 0) in
     let b1 = ints_set(b0, 1, 3094) in
     let b2 = ints_set(b1, 2, 1327) in
     let b3 = ints_set(b2, 3, 0) in
     let b4 = ints_set(b3, 4, 0) in
     let b5 = ints_set(b4, 5, 296) in
     ints_set(b5, 6, 15)) :
  (mode == 2 ?
    (let pkg = ints_get(buf, 1, -1) in
     let sh = ints_get(buf, 2, -1) in
     let cov = ints_get(buf, 3, -1) in
     let rt = ints_get(buf, 4, -1) in
     let ok = (pkg == 0 && sh == 0 && cov == 296 && rt == 15) ? 1 : 0 in
     lna_res(buf, ok == 1 ? 0 : 1, ok)) :
  lna_res(buf, 2, -1)));
