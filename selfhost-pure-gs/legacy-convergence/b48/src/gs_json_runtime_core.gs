// Pure-GS deterministic core for integration/native-json/runtime.mjs
// Batch 48 (legacy-convergence/b48)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn padded_words(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (raw_len + 3) / 4;

fn align4(x:int) -> int =
  x <= 0 ? 0 : ((x + 3) / 4) * 4;

fn input_base(base:int, state_len:int) -> int =
  align4(base + state_len * 4 + 64);

fn grow_pages(cur_bytes:int, needed_bytes:int) -> int =
  needed_bytes <= cur_bytes ? 0 : ((needed_bytes - cur_bytes + 65535) / 65536);

fn is_valid_entry_id(id:int) -> int =
  (id >= 1 && id <= 8) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 4802 :
  s0 == 1 ? padded_words(s1) :
  s0 == 2 ? align4(s1) :
  s0 == 3 ? input_base(s1, s2) :
  s0 == 4 ? grow_pages(s1, s2) :
  s0 == 5 ? is_valid_entry_id(s1) :
  0 - 1;
