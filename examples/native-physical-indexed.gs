// One canonical array, two overlapping views, and bounded dynamic indices.
// The two observable reads must remain separate, even at the same address.
cell data: exclusive = 536870912 count 1024;
cell tail: exclusive = 536870916 count 1023;
cell sample: observable = 536875008 count 512;
physical indexed_update(i:index(512),j:index(512),x)->word32
  load old = data(2*i);
  store data(i+i) = x;
  store tail(2*i) = x+1;
  load next = data(2*i);
  store data(2*i) = next+old;
  store data(2*j) = x+3;
  load last = data(2*i);
  load first = sample(i);
  load second = sample(i);
  return last+first+second;
