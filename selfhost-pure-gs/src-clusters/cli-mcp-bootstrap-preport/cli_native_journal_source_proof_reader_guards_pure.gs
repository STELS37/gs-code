fn cli_tag() -> int = 30502;

fn committed_slot_match(size: int, expected_bytes: int) -> int =
  size == expected_bytes ? 1 : 0;

fn proof_block_dir_ok(file_bytes: int, block_bytes: int, actual_len: int) -> int =
  (file_bytes == 0 || block_bytes == 0) ? 0 :
  (actual_len == (((file_bytes + block_bytes - 1) / block_bytes) * 32) ? 1 : 0);

fn proof_envelope_ok(from_rev: int, through_rev: int, files_len: int, runs_len: int) -> int =
  (through_rev >= from_rev && files_len > 0 && runs_len > 0) ? 1 : 0;

fn proof_run_ok(run_len: int, run_id: int, files_len: int, next_file: int, prev_id_p1: int, remaining: int) -> int =
  (run_len == 0 || run_id >= files_len || run_id > next_file || (prev_id_p1 > 0 && run_id == (prev_id_p1 - 1)) || run_len > remaining) ? 0 : 1;

fn next_file_advance(run_id: int, next_file: int) -> int =
  run_id == next_file ? (next_file + 1) : next_file;

fn reader_close_ok(at: int, through_rev: int, next_file: int, files_len: int, digest_ok: int) -> int =
  (at == (through_rev + 1) && next_file == files_len && digest_ok == 1) ? 1 : 0;

fn proof_runs_coalesce(last_id_p1: int, new_id_p1: int, last_len: int) -> int =
  (last_id_p1 > 0 && last_id_p1 == new_id_p1) ? (last_len + 1) : 1;

fn cache_capacity_ok(cache_size: int, capacity: int) -> int =
  cache_size < capacity ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? committed_slot_match(a, b) :
  op == 2 ? proof_block_dir_ok(a, b, c) :
  op == 3 ? proof_envelope_ok(a, b, c, d) :
  op == 4 ? proof_run_ok(a, b, c, d, e, f) :
  op == 5 ? next_file_advance(a, b) :
  op == 6 ? reader_close_ok(a, b, c, d, e) :
  op == 7 ? proof_runs_coalesce(a, b, c) :
  op == 8 ? cache_capacity_ok(a, b) :
  0;
