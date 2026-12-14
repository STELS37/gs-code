// Two independent actions. The preferred alignment is mathematically
// feasible but overlaps full-width forms on a sufficiently wide screen.
state count:int;
op increment(value:int) set count = before.count + arg.value;
op reset(value:int) set count = arg.value;
screen "Repair witness";
compose lab "Independent controls" gap 12;
  action first "Increment" increment;
  action second "Reset" reset layer 1;
  value current "Count" state.count;
  arrange 0;
    current.left == 0;
    prefer overlay 20;
      first.top == second.top;
      first.width >= 400;
      second.width >= 400;
    end;
  end;
end;
end;
