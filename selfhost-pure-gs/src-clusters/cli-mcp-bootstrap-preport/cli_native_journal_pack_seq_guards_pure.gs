fn cli_tag() -> int = 30902;

fn pack_beneficial(staged_alloc: int, before_alloc: int, staged_size: int, before_stored: int) -> int =
  (staged_alloc > before_alloc || (staged_alloc == before_alloc && staged_size >= before_stored)) ? 0 : 1;

fn wide_bytes(bits: int) -> int =
  24 + ((bits + 7) / 8);

fn packed_info_est_bytes(bytes: int) -> int =
  96 + bytes;

fn packed_cells(values_len: int, wide: int) -> int =
  wide > values_len ? 0 : (values_len - wide);

fn branch_len_valid(left_len: int, right_len: int) -> int =
  (left_len + right_len) <= 4294967295 ? 1 : 0;

fn branch_height(left_h: int, right_h: int) -> int =
  1 + (left_h > right_h ? left_h : right_h);

fn branch_est_bytes(left_est: int, right_est: int) -> int =
  96 + left_est + right_est;

fn branch_nodes(left_nodes: int, right_nodes: int) -> int =
  1 + left_nodes + right_nodes;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cli_tag() :
  op == 1 ? pack_beneficial(a, b, c, d) :
  op == 2 ? wide_bytes(a) :
  op == 3 ? packed_info_est_bytes(a) :
  op == 4 ? packed_cells(a, b) :
  op == 5 ? branch_len_valid(a, b) :
  op == 6 ? branch_height(a, b) :
  op == 7 ? branch_est_bytes(a, b) :
  op == 8 ? branch_nodes(a, b) :
  0;
