// Pure-GS extraction: src/evolution.mjs:7246-7345 (createNativeWorkCoordinator lane/slot/round-robin guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn default_slots(avail_par: int) -> int =
  avail_par < 1 ? 1 : avail_par;

fn io_slots_cap(avail_par: int) -> int =
  avail_par < 1 ? 1 : (avail_par > 4 ? 4 : avail_par);

fn coord_opts_ok(enabled: int, is_obj: int, is_arr: int) -> int =
  enabled == 0 ? 1 : ((is_obj == 1 && is_arr == 0) ? 1 : 0);

fn round_next(round: int, slots: int) -> int =
  slots == 0 ? 0 : ((round + 1) % slots);

fn permit_slot(start: int, idx: int, slots: int) -> int =
  slots == 0 ? 0 : ((start + idx) % slots);

fn domain_init(enabled: int, has_dir: int, dir_ok: int) -> int =
  (enabled == 1 && has_dir == 1) ? (dir_ok == 1 ? 1 : 2) : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? default_slots(a) :
  op == 1 ? io_slots_cap(a) :
  op == 2 ? coord_opts_ok(a, b, c) :
  op == 3 ? round_next(a, b) :
  op == 4 ? permit_slot(a, b, c) :
  op == 5 ? domain_init(a, b, c) :
  99;
