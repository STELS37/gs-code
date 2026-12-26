// evo_arena_layout_dispatch_guards_pure.gs — src/evolution.mjs:16146-16245
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: collection_layout(var_header, rec_dir, compact, has_kind, has_text) -> 1..4 (v1..v4)
// mode 2: target_route(is_linux_elf, has_image) -> 0=fail, 1=linux_compile, 2=linux_verify, 3=record_buf
// mode 3: validate_opts(grow_mem, is_wasm, mult_ok, karatsuba_th, compact_ok) -> 1=ok, 0=fail
// mode 4: dispatch_route(dyn_sig, compact_nonempty) -> 0=fail, 1=collections, 2=fixed_arena
// mode 5: fallback_route(unsupported, needs_coll_proj) -> 1=fallback, 0=rethrow
// mode 6: peak_live_words(peak, has_ws, result_words)
fn evo_coll_layout(var_hdr: int, rec_dir: int, compact: int, has_kind: int, has_text: int) -> int =
  (var_hdr != 0 || rec_dir != 0) ? 4
  : compact != 0 ? 3
  : (has_kind != 0 || has_text != 0) ? 2
  : 1;

fn evo_target_route(is_linux: int, has_image: int) -> int =
  is_linux != 0 ? (has_image != 0 ? 2 : 1)
  : (has_image != 0 ? 0 : 3);

fn evo_validate_opts(grow_mem: int, is_wasm: int, mult_ok: int, kt: int, compact_ok: int) -> int =
  (grow_mem != 0 && is_wasm == 0) ? 0
  : (mult_ok == 0 || kt < 4 || compact_ok == 0) ? 0
  : 1;

fn evo_dispatch_route(dyn_sig: int, compact_nonempty: int) -> int =
  dyn_sig != 0 ? 1 : (compact_nonempty != 0 ? 0 : 2);

fn evo_fallback_route(unsupported: int, needs_coll: int) -> int =
  (unsupported != 0 && needs_coll != 0) ? 1 : 0;

fn evo_peak_live(peak: int, has_ws: int, result_words: int) -> int =
  has_ws != 0 && result_words > 0 ? peak + result_words - 1 : peak;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_coll_layout(a, b, c, d, e)
  : mode == 2 ? evo_target_route(a, b)
  : mode == 3 ? evo_validate_opts(a, b, c, d, e)
  : mode == 4 ? evo_dispatch_route(a, b)
  : mode == 5 ? evo_fallback_route(a, b)
  : mode == 6 ? evo_peak_live(a, b, c)
  : 0;
