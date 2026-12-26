// Pure-GS extraction: src/cli.mjs:19526-19625 (native preview body, task fingerprint & handoff guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn preview_body_guard(handoff_forgotten: int, task_forgotten: int, is_selected: int, has_handoff: int) -> int =
  (handoff_forgotten == 1 || task_forgotten == 1) ? 1 :
  is_selected == 1 ? 2 :
  has_handoff == 0 ? 3 : 4;

fn preview_reconstruct_guard(rec_eq_rev: int, merged_ok: int, hash_eq: int) -> int =
  (rec_eq_rev == 0 && merged_ok == 0) ? 1 :
  hash_eq == 0 ? 2 : 3;

fn task_record_guard(kind_is_task: int, base_eq: int, hash_eq: int, id_eq: int) -> int =
  (kind_is_task == 0 || base_eq == 0) ? 1 :
  (hash_eq == 0 || id_eq == 0) ? 2 : 3;

fn current_task_action(is_forgotten: int, in_map: int, has_mem: int, rec_ok: int, rec_eq_rev: int) -> int =
  is_forgotten == 1 ? 1 :
  in_map == 1 ? 2 :
  (has_mem == 1 && rec_ok == 1 && rec_eq_rev == 1) ? 3 :
  (has_mem == 1 && rec_ok == 1) ? 4 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? preview_body_guard(a, b, c, d) :
  op == 1 ? preview_reconstruct_guard(a, b, c) :
  op == 2 ? task_record_guard(a, b, c, d) :
  op == 3 ? current_task_action(a, b, c, d, e) :
  op == 4 ? (a == 0 ? 0 : (b == 1 ? 2 : 1)) : 9;
