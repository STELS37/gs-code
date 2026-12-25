import std/png-decode

// PNG decoder workspace topology + status enum witness.
fn solve(scanline:int, ok_st:int) -> int =
  let pos = std_png_dec_status_ok() == ok_st && std_png_dec_status_bad_sig() == 2 in
  pos ? std_png_dec_workspace_words(scanline) : -1;
