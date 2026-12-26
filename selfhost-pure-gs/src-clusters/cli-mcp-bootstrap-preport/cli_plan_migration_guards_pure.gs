fn lang_supported(lang: int) -> int = lang == 1 || lang == 2 ? 1 : 0;

fn kind_supported(lang: int, kind: int) -> int =
  lang == 1 ? (kind == 1 ? 1 : 0)
  : lang == 2 ? (kind == 2 || kind == 3 ? 1 : 0)
  : 0;

fn file_status(lang: int, hash_ok: int, ws_ok: int, diag_err: int) -> int =
  lang_supported(lang) == 0 ? 101
  : hash_ok == 0 ? 102
  : ws_ok == 0 ? 103
  : diag_err == 1 ? 104
  : 0;

fn entry_status(cand_ok: int, has_node: int) -> int =
  cand_ok == 1 && has_node == 1 ? 0 : 1;

fn verify_ready(snap_ok: int, lang: int, kind: int, hash_ok: int, cases_len: int) -> int =
  snap_ok == 1 && kind_supported(lang, kind) == 1 && hash_ok == 1 && cases_len > 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? lang_supported(a)
  : mode == 2 ? kind_supported(a, b)
  : mode == 3 ? file_status(a, b, c, d)
  : mode == 4 ? entry_status(a, b)
  : mode == 5 ? verify_ready(a, b, c, d, e)
  : mode == 6 ? (a >= b ? a - b : 0)
  : mode == 7 ? (
      a == 0 ? 201
      : file_status(b, c, d, e) != 0 ? file_status(b, c, d, e)
      : kind_supported(b, f) == 0 ? 202
      : g == 0 ? 203
      : 0
    )
  : 999999;
