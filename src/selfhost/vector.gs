/// Coordinates in a bounded logical viewport. Clamp before platform conversion.
fn vector_coord(value:int,limit:int) -> int
  requires limit >= 0
  ensures result >= 0 && result <= limit
  ensures value < 0 ? result == 0 : (value > limit ? result == limit : result == value)
  = value < 0 ? 0 : (value > limit ? limit : value);
/// Return componentwise minimum bound of two values.
fn vector_lower(a:int,b:int) -> int
  ensures result <= a && result <= b
  ensures result == a || result == b
  = a <= b ? a : b;
/// Return componentwise maximum bound of two values.
fn vector_upper(a:int,b:int) -> int
  ensures result >= a && result >= b
  ensures result == a || result == b
  = a >= b ? a : b;
