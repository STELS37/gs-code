// Pure-GS extraction: src/evolution.mjs:7646-7745 (stream fusion sink/demand selection + pass removal guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn comp_direct_ok(has_comp: int, removed: int) -> int =
  (has_comp == 1 && removed == 0) ? 1 : 0;

fn plan_accept(removed: int, has_rec: int, has_abs: int, ops_len: int) -> int =
  ((removed > 0 || has_rec == 1 || has_abs == 1) && ops_len <= 64) ? 1 : 0;

fn demand_kind(sink_kind: int, has_rec: int) -> int =
  sink_kind == 1 ? 1 : (sink_kind == 2 ? 2 : (has_rec == 1 ? 3 : 4));

fn is_dynamic(has_abs: int, has_af: int) -> int =
  (has_abs == 1 || has_af == 1) ? 1 : 0;

fn removed_passes(dyn_flag: int, is_ler: int, removed: int, has_rec: int) -> int =
  (dyn_flag == 1 && is_ler == 1) ? (removed > 0 ? removed - 1 : 0) :
  (removed + (has_rec == 1 ? 1 : 0));

fn final_mat(sink_kind: int) -> int =
  (sink_kind == 3 || sink_kind == 4) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? comp_direct_ok(a, b) :
  op == 1 ? plan_accept(a, b, c, d) :
  op == 2 ? demand_kind(a, b) :
  op == 3 ? is_dynamic(a, b) :
  op == 4 ? removed_passes(a, b, c, d) :
  op == 5 ? final_mat(a) :
  99;
