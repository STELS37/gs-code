// Pure-GS zero-libc guard for tools/gs-symbol-store/gs-symstore-repl.sh
// buf[0]=mode (0=dispatch_check, 1=selftest)
// buf[1]=cas_exec (1), buf[2]=subcmd (1=sync-local, 2=sync-ssh, other=err),
// buf[3]=argc (>=2 for local, >=3 for ssh)
// Out: (0, subcmd) PASS | (1, fail_code) | (2, -1)
fn ssr_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ssr_eval(ce: int, cmd: int, argc: int) -> int =
  ce != 1 ? 701 :
  (cmd == 1 ? (argc >= 2 ? 0 : 702) :
  (cmd == 2 ? (argc >= 3 ? 0 : 703) : 704));

fn tools_gs_symstore_repl_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let cmd = ints_get(buf, 2, 0) in
     let fc = ssr_eval(ints_get(buf, 1, 0), cmd, ints_get(buf, 3, 0)) in
     fc == 0 ? ssr_res(buf, 0, cmd) : ssr_res(buf, 1, fc)) :
  (mode == 1 ?
    (let ok = (ssr_eval(1, 1, 2) == 0 ? 1 : 0) +
              (ssr_eval(1, 2, 3) == 0 ? 1 : 0) +
              (ssr_eval(1, 2, 2) == 703 ? 1 : 0) +
              (ssr_eval(1, 9, 4) == 704 ? 1 : 0) in
     ok == 4 ? ssr_res(buf, 0, 4) : ssr_res(buf, 1, ok)) :
  ssr_res(buf, 2, -1));
