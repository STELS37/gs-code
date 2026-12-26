// Pure-GS zero-libc guard for tools/gs-symbol-store/verify_corpus.sh
// buf[0]=mode (0=corpus_gate, 1=selftest)
// buf[1]=bins_ok (1=store+core+kern+oracle), buf[2]=tool_rows (>=1),
// buf[3]=apps_rows (>=100), buf[4]=wrap_elf_match (1), buf[5]=idx_elf_match (1)
// Out: (0, apps_rows) PASS | (1, fail_code) | (2, -1)
fn vc_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn vc_eval(bo: int, tr: int, ar: int, we: int, ie: int) -> int =
  bo != 1 ? 801 :
  (tr < 1 ? 802 :
  (ar < 100 ? 803 :
  (we != 1 ? 804 :
  (ie != 1 ? 805 : 0))));

fn tools_gs_verify_corpus_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let ar = ints_get(buf, 3, 0) in
     let fc = vc_eval(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ar,
       ints_get(buf, 4, 0), ints_get(buf, 5, 0)) in
     fc == 0 ? vc_res(buf, 0, ar) : vc_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (vc_eval(1, 5, 100, 1, 1) == 0 ? 1 : 0) +
              (vc_eval(1, 5, 99, 1, 1) == 803 ? 1 : 0) +
              (vc_eval(1, 5, 120, 0, 1) == 804 ? 1 : 0) in
     ok == 3 ? vc_res(buf, 0, 3) : vc_res(buf, 1, ok)) :
  vc_res(buf, 2, -1));
