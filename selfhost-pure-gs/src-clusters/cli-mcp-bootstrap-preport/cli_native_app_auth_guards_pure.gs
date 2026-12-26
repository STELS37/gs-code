// Pure-GS extraction: src/cli.mjs:18226-18325 (openPreparedNativeApplication authority/demand/invoke guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn auth_demand_mode(full_read: int, rev_ok: int, pres_ok: int, all_readable: int) -> int =
  full_read != 0 ? 0 :
  (rev_ok == 0 ? 1 :
  (pres_ok == 0 ? 2 :
  (all_readable == 0 ? 3 : 4)));

fn app_demand_pin_valid(pinned: int, rev_ok: int, hash_ok: int) -> int =
  (pinned == 0 || (rev_ok != 0 && hash_ok != 0)) ? 1 : 0;

fn app_demand_backend(is_tree: int, cold_current: int, pinned: int, stale: int) -> int =
  is_tree != 0 ? 0 :
  (cold_current != 0 ? ((pinned != 0 && stale != 0) ? 2 : 1) :
  ((pinned != 0 && stale != 0) ? 4 : 3));

fn app_invoke_mode_valid(mode_code: int) -> int =
  (mode_code == 0 || mode_code == 1) ? 1 : 0;

fn app_scoped_invoke_ok(full_read: int, has_exp_hash: int, has_resp: int, resp_is_full: int) -> int =
  (full_read != 0 || (has_exp_hash == 0 && (has_resp == 0 || resp_is_full != 0))) ? 1 : 0;

fn app_response_supported(resp_code: int, has_seq: int, has_val: int, has_win: int) -> int =
  (resp_code == 0 || resp_code == 1) ? 1 :
  (resp_code == 2 ? (has_seq != 0 ? 1 : 0) :
  (resp_code == 3 ? (has_val != 0 ? 1 : 0) :
  (resp_code == 4 ? (has_win != 0 ? 1 : 0) : 0)));

fn app_response_contract_ok(has_windows: int, resp_code: int, has_exp_hash: int, is_apply: int) -> int =
  (has_windows != 0 && resp_code != 4) ? 0 :
  (resp_code == 0 ? 1 :
  ((has_exp_hash != 0 && (resp_code == 4 || is_apply != 0)) ? 1 : 0));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? auth_demand_mode(a, b, c, d) :
  op == 1 ? app_demand_pin_valid(a, b, c) :
  op == 2 ? app_demand_backend(a, b, c, d) :
  op == 3 ? app_invoke_mode_valid(a) :
  op == 4 ? app_scoped_invoke_ok(a, b, c, d) :
  op == 5 ? app_response_supported(a, b, c, d) :
  op == 6 ? app_response_contract_ok(a, b, c, d) : 0;
