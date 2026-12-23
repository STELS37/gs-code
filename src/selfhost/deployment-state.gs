// Release identity, generation and byte authentication are handled by the
// existing journal and content store. The release floor and active version
// are one GS transition system, independent of the physical backend.
state highest:int;
state active:int;
invariant before.highest >= -1;
invariant before.active >= -1;
invariant before.active <= before.highest;

op activate(revision:int)
  requires arg.revision >= 0
  requires arg.revision > before.highest
  set highest
  set active
  ensures after.highest == arg.revision
  ensures after.active == arg.revision
  ensures after.highest > before.highest;

op recover(revision:int)
  requires arg.revision >= 0
  requires arg.revision <= before.highest
  requires arg.revision != before.active
  set active
  ensures after.active == arg.revision
  ensures after.highest == before.highest;
