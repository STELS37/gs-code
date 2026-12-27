/// Exact scalar rules shared by the native linear algebra and projection engine.
fn integer_abs(value:int) -> int
  ensures result >= 0
  ensures result == value || result == -value
  = value < 0 ? -value : value;

/// Compute linear combination a*x + b*y.
fn linear_combination(a:int,b:int,x:int,y:int) -> int
  ensures result == (a*x + b*y)
  = a*x + b*y;

/// Pick the integer nearest zero inside the known interval, when it is feasible.
/// Missing endpoints are represented by flags rather than artificial infinities.
fn choose_interval_value(has_lower:bool,lower:int,has_upper:bool,upper:int) -> int
  ensures !has_lower || (has_upper && lower > upper) || result >= lower
  ensures !has_upper || (has_lower && lower > upper) || result <= upper
  ensures (!has_lower || lower <= 0) && (!has_upper || upper >= 0) ? result == 0 : true
  = has_lower && lower > 0 ? lower : has_upper && upper < 0 ? upper : 0;
