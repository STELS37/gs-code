// Word32 operation with canonical aliasing, exclusive RAM and observable I/O.
cell counter: exclusive = 536870912;
cell mirror: exclusive = 536870912;
cell scratch: exclusive = 536870916;
cell sample: observable = 536870920;
cell tx: observable = uart0.data;
physical update(x,y)->word32
  load previous = counter;
  load previousAgain = mirror;
  store counter = x;
  load pending = counter;
  store counter = pending+y;
  load latest = mirror;
  store scratch = previous+previousAgain;
  store scratch = latest+previous;
  load unused = scratch;
  load first = sample;
  store tx = 65;
  load second = sample;
  store tx = 65;
  store tx = 66;
  return latest+first+second;
