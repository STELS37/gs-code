// A nonlinear recurrence. The next total uses the square of the
// previous index, not an authored summation or a host-language loop.
state total:int = 0;
state index:int = 1;
view next_index:int = state.index;
op accumulate()
  set total = before.total + before.index * before.index
  set index = before.index + 1;
