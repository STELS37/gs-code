fn min2(a: int, b: int) -> int = a < b ? a : b;

fn compared_rows_add(j: int, count: int) -> int =
  min2(j + 1, count);

fn share_law_entry_eligible(law_count: int, can_share: int) -> int =
  law_count >= 2 ? (can_share == 1 ? 1 : 0) : 0;

fn share_law_leader_match(same_detailed: int, same_repair: int, read_varies: int, other_varies: int, same_driver: int) -> int =
  same_detailed == 1 ? (same_repair == 1 ? ((read_varies == 0 ? (other_varies == 0 ? 1 : 0) : 0) == 1 ? 1 : (same_driver == 1 ? 1 : 0)) : 0) : 0;

fn block_shared_row_needed(missing_len: int, any_repeated: int) -> int =
  missing_len > 1 ? 1 : (any_repeated == 1 ? 1 : 0);

fn share_laws_active(share_laws_flag: int, live_len: int) -> int =
  share_laws_flag == 1 ? (live_len > 1 ? 1 : 0) : 0;

fn repair_avoided_rows(count: int, visited: int) -> int =
  visited >= count ? 0 : (count - visited);

fn reused_within_block(count: int, visited: int, live_len: int) -> int =
  visited >= count ? 0 : ((count - visited) * live_len);

fn basis_row_inc(is_basis: int, ran: int) -> int =
  is_basis == 1 ? (ran == 1 ? 1 : 0) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? compared_rows_add(a1, a2) :
  (op == 2 ? share_law_entry_eligible(a1, a2) :
  (op == 3 ? share_law_leader_match(a1, a2, a3, a4, a5) :
  (op == 4 ? block_shared_row_needed(a1, a2) :
  (op == 5 ? share_laws_active(a1, a2) :
  (op == 6 ? repair_avoided_rows(a1, a2) :
  (op == 7 ? reused_within_block(a1, a2, a3) :
  (op == 8 ? basis_row_inc(a1, a2) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
