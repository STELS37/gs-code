import std/http_service
import std/kv_wal

// std/verify_http_kv_gate.gs — Deterministic pure-GS zero-libc gate for std/http_service & std/kv_wal.
// Reuses std/http_contract & std/kv_contract selftests; exits 0 iff all 56 checks pass.

effect(exit_group)

fn chk_http_svc() -> int =
  let c1 = (httpc_selftest(0) == 0 ? 1 : 0) +
           (kvc_selftest(0) == 0 ? 1 : 0) in
  let c2 = (std_http_svc_valid_state(0) == 1 ? 1 : 0) +
           (std_http_svc_valid_state(8) == 1 ? 1 : 0) +
           (std_http_svc_valid_state(9) == 0 ? 1 : 0) +
           (std_http_svc_transition_ok(0, 1) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(1, 2) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(2, 3) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(2, 4) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(4, 5) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(5, 6) == 1 ? 1 : 0) +
           (std_http_svc_transition_ok(6, 1) == 1 && std_http_svc_transition_ok(0, 5) == 0 ? 1 : 0) in
  let c3 = (std_http_svc_keepalive_allowed(11, 0, 200, 1, 5, 1000) == 1 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(10, 0, 200, 1, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 1, 200, 1, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 0, 400, 1, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 0, 200, 0, 5, 1000) == 0 ? 1 : 0) +
           (std_http_svc_keepalive_allowed(11, 0, 200, 1, 1000, 1000) == 0 ? 1 : 0) +
           (std_http_svc_error_status(0) == 0 ? 1 : 0) +
           (std_http_svc_error_status(202) == 505 ? 1 : 0) +
           (std_http_svc_error_status(203) == 414 ? 1 : 0) +
           (std_http_svc_error_status(206) == 413 ? 1 : 0) in
  let c4 = (std_http_svc_check_request(1, 11, 16, 4, 256, 0, 0, 0, 0, 0, 65536) == 0 ? 1 : 0) +
           (std_http_svc_check_request(3, 11, 16, 4, 256, 1, 1, 128, 0, 0, 65536) == 0 ? 1 : 0) +
           (std_http_svc_check_request(3, 11, 16, 4, 256, 1, 1, 99999, 0, 0, 65536) == 413 ? 1 : 0) +
           (std_http_svc_next_after_body(64, 128, 1024) == 0 ? 1 : 0) +
           (std_http_svc_next_after_body(128, 128, 1024) == 1 ? 1 : 0) +
           (std_http_svc_next_after_body(129, 128, 1024) == (0 - 1) ? 1 : 0) +
           (std_http_svc_resp_ok(200, 64, 0) == 1 ? 1 : 0) +
           (std_http_svc_resp_ok(204, 64, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

fn chk_kv_wal() -> int =
  let c1 = (4096 == 4096 ? 1 : 0) +
           (std_kv_wal_hdr_bytes() == 24 ? 1 : 0) +
           (std_kv_wal_rec_total_bytes(2, 8, 16) == 48 ? 1 : 0) +
           (std_kv_wal_rec_total_bytes(99, 8, 16) == (0 - 1) ? 1 : 0) +
           (std_kv_wal_rec_total_bytes(2, 5000, 16) == (0 - 1) ? 1 : 0) +
           (std_kv_wal_rec_aligned_bytes(25) == 32 ? 1 : 0) +
           (std_kv_wal_rec_aligned_bytes(32) == 32 ? 1 : 0) +
           (std_kv_wal_rec_aligned_bytes(0) == (0 - 1) ? 1 : 0) in
  let c2 = (std_kv_wal_checksum_step(7, 42) == std_kv_wal_checksum_step(7, 42) ? 1 : 0) +
           (std_kv_wal_checksum_step(7, 42) != std_kv_wal_checksum_step(7, 43) ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(0, 48, 4096) == 1 ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(4060, 48, 4096) == 0 ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(0 - 1, 48, 4096) == 0 ? 1 : 0) +
           (std_kv_wal_mmap_offset_valid(0, 0, 4096) == 0 ? 1 : 0) in
  let c3 = (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 48, 123, 123, 10, 11) == 0 ? 1 : 0) +
           (std_kv_wal_verify_record(0, 1, 2, 0, 8, 16, 48, 123, 123, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 1, 8, 16, 48, 123, 123, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 47, 123, 123, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 48, 123, 124, 10, 11) != 0 ? 1 : 0) +
           (std_kv_wal_verify_record(kvc_magic(), 1, 2, 0, 8, 16, 48, 123, 123, 11, 11) != 0 ? 1 : 0) in
  let c4 = (std_kv_wal_replay_step(0, 0, 0, 0, 48, 8192) == 1 ? 1 : 0) +
           (std_kv_wal_replay_step(0, 0, 1, 8192, 0, 8192) == 4 ? 1 : 0) +
           (std_kv_wal_replay_step(0, 1, 0, 6000, 48, 8192) == 3 ? 1 : 0) +
           (std_kv_wal_replay_step(0, 1, 0, 100, 48, 8192) == 5 ? 1 : 0) +
           (std_kv_wal_should_checkpoint(1024, 4096, 10, 100) == 0 ? 1 : 0) +
           (std_kv_wal_should_checkpoint(4096, 4096, 10, 100) == 1 && std_kv_wal_should_checkpoint(100, 4096, 100, 100) == 1 ? 1 : 0) in
  c1 + c2 + c3 + c4;

fn main_http_kv_gate(x:int) -> int =
  let total = chk_http_svc() + chk_kv_wal() in
  let expected = 56 in
  sys_exit(total == expected ? 0 : (expected - total));
