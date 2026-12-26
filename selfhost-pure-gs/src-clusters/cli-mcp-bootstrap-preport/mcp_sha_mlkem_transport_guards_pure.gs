fn words(n: int) -> int = n > 0 ? (n + 3) / 4 : 0;

fn sha_bind_ok(header: int, cap_bytes: int, ws_len: int) -> int =
  header >= 192 && cap_bytes >= (4 * header) && ws_len == 96 ? 1 : 0;

fn sha_record_words(header: int, out_len: int, key_len: int, data_len: int, info_len: int) -> int =
  header + words(out_len) + words(key_len) + words(data_len) + 8 + words(info_len + 1);

fn hkdf_len_ok(out_len: int) -> int = out_len >= 0 && out_len <= 8160 ? 1 : 0;

fn mlkem_geom_ok(words_n: int, ws_len: int, input_base: int, extra_base: int, init_budget: int) -> int =
  words_n >= 1 && ws_len <= input_base && input_base >= 0
  && extra_base >= (input_base + 792) && words_n >= (extra_base + 392)
  && init_budget >= 1 ? 1 : 0;

fn mlkem_resp_class(status: int, out_len: int, code: int, extent: int) -> int =
  status != 0 || out_len < 4 ? 10
  : code == 0 && out_len == (4 + extent) ? 0
  : code == 2 && out_len == 4 ? 2
  : code == 1 && out_len == 4 ? 1
  : 11;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? sha_bind_ok(a, b, c)
  : mode == 2 ? hkdf_len_ok(a)
  : mode == 3 ? sha_record_words(a, b, c, d, e)
  : mode == 4 ? (hkdf_len_ok(b) == 1 && (sha_record_words(a, b, c, d, e) * 4) <= f ? 1 : 0)
  : mode == 5 ? mlkem_geom_ok(a, b, c, d, e)
  : mode == 6 ? mlkem_resp_class(a, b, c, d)
  : mode == 7 ? (
      sha_bind_ok(a, b, c) == 0 ? 201
      : hkdf_len_ok(d) == 0 ? 202
      : (sha_record_words(a, d, e, f, g) * 4) > b ? 203
      : 0
    )
  : 999999;
