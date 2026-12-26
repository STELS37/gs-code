// Pure-GS extraction: src/cli.mjs:18926-19025 (version lineage, binding & generation gate guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn initial_version_ok(origin_null: int, gen_match: int, adopted: int, rev: int) -> int =
  (origin_null != 0 && gen_match != 0 && (adopted != 0 || rev == 0)) ? 1 : 0;

fn evolved_lineage_ok(model_eq: int, rev_ge: int, id_ok: int, gen_match: int) -> int =
  (model_eq != 0 && rev_ge != 0 && id_ok != 0 && gen_match != 0) ? 1 : 0;

fn retained_gen_ok(gen_eq: int, model_eq: int, genesis_eq: int, id_eq: int, rev_ge: int) -> int =
  (gen_eq != 0 && model_eq != 0 && genesis_eq != 0 && id_eq != 0 && rev_ge != 0) ? 1 : 0;

fn binding_location_ok(is_dot: int, host_eq_root: int, gen_path_eq: int) -> int =
  is_dot != 0 ? (host_eq_root != 0 ? 1 : 0) : (gen_path_eq != 0 ? 1 : 0);

fn gen_gate_writable_ok(has_binding: int, genesis_eq: int, gen_eq: int, rec_genesis_eq: int) -> int =
  has_binding == 0 ? 1 : ((genesis_eq != 0 && gen_eq != 0 && rec_genesis_eq != 0) ? 1 : 0);

fn gen_store_is_root(is_adopted_gen: int) -> int =
  is_adopted_gen != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? initial_version_ok(a, b, c, d) :
  op == 1 ? evolved_lineage_ok(a, b, c, d) :
  op == 2 ? retained_gen_ok(a, b, c, d, e) :
  op == 3 ? binding_location_ok(a, b, c) :
  op == 4 ? gen_gate_writable_ok(a, b, c, d) :
  op == 5 ? gen_store_is_root(a) : 0;
