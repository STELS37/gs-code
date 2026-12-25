compose;
use accumulator "native-accumulator-component.gs";

flow accumulate_many(times:int)
  call accumulator.accumulate repeat arg.times
  ensures after.accumulator__index == before.accumulator__index + arg.times
  ensures 6*(after.accumulator__total-before.accumulator__total) ==
    6*arg.times*before.accumulator__index*before.accumulator__index +
    6*before.accumulator__index*arg.times*(arg.times-1) +
    arg.times*(arg.times-1)*(2*arg.times-1);

screen "Exact nonlinear accumulation";
grid totals "Result" 2 gap 12;
  value total "Accumulated squares" state.accumulator__total tone hero;
  value index "Next index" view.accumulator__next_index;
end;
action accumulate "Accumulate squares" accumulate_many;
end;
