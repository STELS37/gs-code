// Pure-GS deterministic core for bindings/gse4/gse4_unix_sock_client.mjs
// Batch 54 (legacy-convergence/b54)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn max_path_len() -> int = 107;
fn o_nofollow() -> int = 131072;
fn prefix_bytes() -> int = 4;
fn max_frame_bytes() -> int = 4096;

fn validate_path_len(len:int) -> int =
  (len >= 1 && len <= 107) ? len : (0 - 1);

fn unix_frame_total_bytes(req_len:int, auth_len:int) -> int =
  (req_len < 0 || req_len > 64 || auth_len < 5 || auth_len > 16) ? (0 - 1) :
  let total = 4 + (8 + req_len + auth_len) * 4 in
  total <= 4096 ? total : (0 - 1);

fn is_valid_reply_len(plen:int, raw_len:int) -> int =
  (plen >= 16 && plen <= 4096 && ((plen - ((plen / 4) * 4)) == 0) && raw_len == (4 + plen)) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5402 :
  s0 == 1 ? max_path_len() :
  s0 == 2 ? o_nofollow() :
  s0 == 3 ? prefix_bytes() :
  s0 == 4 ? max_frame_bytes() :
  s0 == 5 ? validate_path_len(s1) :
  s0 == 6 ? unix_frame_total_bytes(s1, s2) :
  s0 == 7 ? is_valid_reply_len(s1, s2) :
  0 - 1;
