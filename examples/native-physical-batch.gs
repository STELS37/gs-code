// Independent invocations can run simultaneously; repeated indices are ordered.
cell counters: exclusive = 536870912 count 1024;
physical increment(i:index(1024),delta)->word32
  load old=counters(i);
  store counters(i)=old+delta;
  return old+delta;
