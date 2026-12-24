// Pure-GS Native Zero-Libc CAS Integrity & LRU Eviction Guard v1 (8-scalar)
// Decides whether a CAS artifact should be kept (0), evicted (1), or rejected (501..506):
//   0   : KEEP (valid entry within LRU budget)
//   1   : EVICT (valid entry beyond max_keep rank)
//   501 : rank < 1
//   502 : max_keep < 1
//   503 : entry_bytes <= 0 or entry_bytes > 4194304
//   504 : elf_guard_rc != 0 (corrupt entry -> heal/purge)
//   505 : hash_match != 1 (key/digest mismatch)
//   506 : total_entries < 0 or max_bytes <= 0 or total_bytes < 0

fn gs_cas_guard_eval(
  rank:int,
  max_keep:int,
  entry_bytes:int,
  elf_guard_rc:int,
  hash_match:int,
  total_entries:int,
  total_bytes:int,
  max_bytes:int
) -> int
  ensures result == 0 || result == 1 || (result >= 501 && result <= 506)
  = rank < 1 ? 501 :
    (max_keep < 1 ? 502 :
    (entry_bytes <= 0 || entry_bytes > 4194304 ? 503 :
    (elf_guard_rc != 0 ? 504 :
    (hash_match != 1 ? 505 :
    (total_entries < 0 || max_bytes <= 0 || total_bytes < 0 ? 506 :
    (rank > max_keep || total_bytes > max_bytes ? 1 : 0))))));
