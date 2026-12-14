// Two logical objects with independent lifetimes, one shared physical arena.
arena = 536870912 count 2048;
local first count 1024;
local second count 1024;
physical reuse(i:index(1024),j:index(1024),x)->word32
  store first(i)=x;
  store first(j)=x+1;
  load v=first(i);
  store second(i)=v;
  store second(j)=v+2;
  load w=second(i);
  return w;
