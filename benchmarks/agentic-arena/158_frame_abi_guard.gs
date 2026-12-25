import std/frame-abi

// Zero-MD Pillar 5: Frame ABI v1 header word count + canonical error enum guard.
fn solve(hdr_words:int, version:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == version && fabi_ok() == 0 in
  let neg = fabi_err_bad_magic() == 1 && fabi_err_bad_version() == 2 in
  (pos && neg) ? (hdr_words * 10 + version) : -1;
