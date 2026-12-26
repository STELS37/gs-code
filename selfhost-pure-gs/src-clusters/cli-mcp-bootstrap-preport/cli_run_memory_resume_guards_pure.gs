// cli_run_memory_resume_guards_pure.gs — src/cli.mjs:21326-21425
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: run_route(has_seq, has_reqs, has_fn, has_args, has_w, reuse_t, max_memo) -> 0..5
// mode 2: seq_req_ok(has_fn, has_args, has_w, has_reqs) -> 1/0
// mode 3: batch_req_ok(any_seq_bind, has_fn, has_args, has_w) -> 1/0
// mode 4: mem_route(has_id, has_rec, task_fg, ho_fg) -> 0=list, 1=rec, 2=task_fg, 3=ho_fg, 4=nf
// mode 5: ckpt_route(has_rec, ho_fg) -> 1=ho, 2=fg, 0=nf
// mode 6: resume_route(state_k) -> 0=load, 1=fg, 2=retired, 99=other
fn cli_run_rt(hs: int, hr: int, hf: int, ha: int, hw: int, rt: int, mm: int) -> int =
  hs != 0 ? (hf == 0 && ha == 0 && hw == 0 && hr != 0 ? 1 : 0)
  : hr != 0 ? (hf == 0 && ha == 0 && hw == 0 ? 2 : 0)
  : mm != 0 && rt == 0 ? 0
  : hf == 0 || ha == 0 ? 0
  : rt != 0 ? (hw == 0 ? 3 : 0)
  : hw != 0 ? 4
  : 5;

fn cli_seq_ok(hf: int, ha: int, hw: int, hr: int) -> int =
  hf == 0 && ha == 0 && hw == 0 && hr != 0 ? 1 : 0;

fn cli_bat_ok(asb: int, hf: int, ha: int, hw: int) -> int =
  asb == 0 && hf == 0 && ha == 0 && hw == 0 ? 1 : 0;

fn cli_mem_rt(hi: int, hr: int, tf: int, hf: int) -> int =
  hi == 0 ? 0
  : hr != 0 ? 1
  : tf != 0 ? 2
  : hf != 0 ? 3
  : 4;

fn cli_ckpt_rt(hr: int, hf: int) -> int =
  hr != 0 ? 1
  : hf != 0 ? 2
  : 0;

fn cli_res_rt(sk: int) -> int =
  sk == 0 ? 0
  : sk == 1 ? 1
  : sk == 2 ? 2
  : 99;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? cli_run_rt(a, b, c, d, e, f, g)
  : mode == 2 ? cli_seq_ok(a, b, c, d)
  : mode == 3 ? cli_bat_ok(a, b, c, d)
  : mode == 4 ? cli_mem_rt(a, b, c, d)
  : mode == 5 ? cli_ckpt_rt(a, b)
  : mode == 6 ? cli_res_rt(a)
  : 0;
