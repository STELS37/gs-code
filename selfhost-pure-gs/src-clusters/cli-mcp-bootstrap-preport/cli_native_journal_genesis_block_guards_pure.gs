fn cli_tag() -> int = 30302;

fn genesis_eligible(rev: int, is_program_objects: int) -> int =
  (rev == 0 && is_program_objects != 0) ? 1 : 0;

fn genesis_smaller(has_encoded: int, encoded_len: int, file_size: int) -> int =
  (has_encoded != 0 && encoded_len < file_size) ? 1 : 0;

fn genesis_verify_ok(hash_match: int, target_is_file: int) -> int =
  (hash_match != 0 && target_is_file != 0) ? 1 : 0;

fn fp_cache_set_allowed(max_files: int) -> int =
  max_files > 0 ? 1 : 0;

fn fp_cache_should_evict(entries_size: int, max_files: int) -> int =
  entries_size > max_files ? 1 : 0;

fn verified_block_coords_ok(length: int, digests_len: int, idx: int) -> int =
  (digests_len == ((((length + 65535) / 65536) * 32)) && (idx * 32) < digests_len) ? 1 : 0;

fn verified_block_read_len(length: int, idx: int) -> int =
  length <= (idx * 65536) ? 0 :
  (length - (idx * 65536)) < 65536 ? (length - (idx * 65536)) :
  65536;

fn digest_rev_valid(from_rev: int, revision: int) -> int =
  from_rev <= revision ? 1 : 0;

fn proof_conflict_check(bytes_eq: int, blocks_eq: int) -> int =
  (bytes_eq != 0 && blocks_eq != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? genesis_eligible(a, b) :
  op == 2 ? genesis_smaller(a, b, c) :
  op == 3 ? genesis_verify_ok(a, b) :
  op == 4 ? fp_cache_set_allowed(a) :
  op == 5 ? fp_cache_should_evict(a, b) :
  op == 6 ? verified_block_coords_ok(a, b, c) :
  op == 7 ? verified_block_read_len(a, b) :
  op == 8 ? digest_rev_valid(a, b) :
  op == 9 ? proof_conflict_check(a, b) :
  999;
