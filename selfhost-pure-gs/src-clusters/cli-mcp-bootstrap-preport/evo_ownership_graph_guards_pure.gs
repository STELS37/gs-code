// Pure-GS extraction: src/evolution.mjs:9146-9245 (demand scope storage/evidence ownership guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bucket_action(is_add: int, bucket_size: int) -> int =
  is_add != 0 ? 1 : (bucket_size <= 1 ? 3 : 2);

fn evidence_entry_size(key_bytes: int) -> int =
  key_bytes + 128;

fn obs_max_bytes(budget: int) -> int =
  budget < 65536 ? budget : 65536;

fn ownership_kind_route(is_storage: int) -> int =
  is_storage != 0 ? 1 : 2;

fn evidence_intern_hit(has_bucket: int, exact_eq: int) -> int =
  (has_bucket != 0 && exact_eq != 0) ? 1 : 0;

fn retain_targets_mask(has_storage: int, evidence_len: int) -> int =
  (has_storage != 0 ? 1 : 0) + (evidence_len > 0 ? 2 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bucket_action(a, b) :
  op == 1 ? evidence_entry_size(a) :
  op == 2 ? obs_max_bytes(a) :
  op == 3 ? ownership_kind_route(a) :
  op == 4 ? evidence_intern_hit(a, b) :
  op == 5 ? retain_targets_mask(a, b) :
  99;
