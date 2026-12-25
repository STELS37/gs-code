import std/row-page

fn solve(a:int, b:int) -> int =
  std_row_page_count(a) * std_row_page_words() + std_max(0, b);
