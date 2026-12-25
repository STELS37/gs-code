import std/timezone

// Timezone metadata words + ok/err status enum guard.
fn solve(words:int, ok_st:int) -> int =
  (std_tz_meta_words() == words && std_tz_status_ok() == ok_st && std_tz_status_err() == 4) ? (words + ok_st + std_tz_status_err()) : -1;
