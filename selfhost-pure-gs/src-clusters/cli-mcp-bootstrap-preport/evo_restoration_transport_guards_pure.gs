// evo_restoration_transport_guards_pure.gs — pure-GS guards from src/evolution.mjs:4846-4950 (W104)
// Deterministic zero-libc ELF64, 8x uint32/int64 LE stdin -> 1x int64 LE stdout.

fn restoration_transport_emit_ok(seen_id: int, decoded_ok: int) -> int =
  (seen_id == 0 && decoded_ok == 1) ? 1 : 0;

fn restoration_reused_coords(total_coords: int, gen_coords: int) -> int =
  gen_coords > total_coords ? 0 : (total_coords - gen_coords);

fn restoration_alt_applicable(step_ok: int, applicable_ok: int) -> int =
  (step_ok == 1 && applicable_ok == 1) ? 1 : 0;

fn restoration_verify_decoded_ok(decoded_ok: int) -> int =
  decoded_ok == 1 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? restoration_transport_emit_ok(a, b) :
  mode == 1 ? restoration_reused_coords(a, b) :
  mode == 2 ? restoration_alt_applicable(a, b) :
  mode == 3 ? restoration_verify_decoded_ok(a) :
  0;
