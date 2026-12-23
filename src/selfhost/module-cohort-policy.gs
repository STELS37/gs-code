// Compiler-native publication policy. Module paths are interned external
// coordinates; an absent owner, match or rejected input uses -1.
// This scalar rule has a first-order contract independently checkable by
// the native proof kernel. It ignores absent coordinates and keeps a minimum.
fn gsc_choose(best:int,x:int)->int
  ensures x<0 ? result==best : best<0 ? result==x : result<=best && result<=x && (result==best || result==x)
  = x<0 || (best>=0 && best<=x) ? best : x;
// The first failure wins. Later observations cannot overwrite its position.
fn gsc_gate(bad:int,i:int,ok:bool)->int
  ensures bad>=0 ? result==bad : ok ? result==-1 : result==i
  = bad>=0 ? bad : ok ? -1 : i;
fn gsc_member_step(best:int,i:int,users:ints)->int
  = gsc_choose(best,ints_get(users,i,-1));
fn gsc_owner(pinned:int,users:ints)->int
  ensures pinned>=0 ? result==pinned : result>=-1
  = pinned>=0 ? pinned : iterate(gsc_member_step,ints_len(users),-1,users);
fn gsc_import_step(bad:int,i:int,used:ints,allow:ints)->int
  = gsc_gate(bad,i,ints_get(allow,ints_get(used,i,-1),0)==1);
fn gsc_first_missing(used:ints,allow:ints)->int
  = iterate(gsc_import_step,ints_len(used),-1,used,allow);
fn gsc_anchor_step(bad:int,i:int,before:ints,after:ints)->int
  = gsc_gate(bad,i,i<ints_len(after) && ints_get(before,i,-1)==ints_get(after,i,-1));
fn gsc_prefix_change(before:ints,after:ints)->int
  = iterate(gsc_anchor_step,ints_len(before),-1,before,after);
