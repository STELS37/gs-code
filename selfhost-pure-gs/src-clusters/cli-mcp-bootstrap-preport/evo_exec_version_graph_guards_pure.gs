// evo_exec_version_graph_guards_pure.gs — src/evolution.mjs:17346-17445
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: avoided_iters_admit(avoided_iters) -> 1 if >= 64 else 0
// mode 2: bytes_admit(is_safe, bytes) -> 1 if safe && bytes <= 4294967296 else 0
// mode 3: pressure_match(req_bytes, peak_slots, bytes, peak_live) -> 1/0
// mode 4: acquire_pages(req_bytes) -> ceil(req_bytes / 65536)
// mode 5: host_calls(stages, scalar_consumers, capture_calls) -> sum
// mode 6: err_route(is_range_err, is_wasm_rt_err) -> 1=continue, 0=rethrow
fn evo_avoided_admit(n: int) -> int =
  n >= 64 ? 1 : 0;

fn evo_bytes_admit(is_safe: int, bytes: int) -> int =
  is_safe != 0 && bytes <= 4294967296 ? 1 : 0;

fn evo_pressure_match(req_b: int, slots: int, bytes: int, peak_live: int) -> int =
  req_b == slots * ((bytes + 7) / 8 * 8) && peak_live == req_b ? 1 : 0;

fn evo_acquire_pages(req_b: int) -> int =
  req_b == 0 ? 0 : (req_b + 65535) / 65536;

fn evo_host_calls(stages: int, scal: int, cap: int) -> int =
  stages + scal + cap;

fn evo_err_route(is_range: int, is_rt: int) -> int =
  is_range != 0 || is_rt != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_avoided_admit(a)
  : mode == 2 ? evo_bytes_admit(a, b)
  : mode == 3 ? evo_pressure_match(a, b, c, d)
  : mode == 4 ? evo_acquire_pages(a)
  : mode == 5 ? evo_host_calls(a, b, c)
  : mode == 6 ? evo_err_route(a, b)
  : 0;
