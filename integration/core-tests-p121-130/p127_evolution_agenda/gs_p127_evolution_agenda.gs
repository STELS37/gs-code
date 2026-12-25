// Pure-GS contract for p127_evolution_agenda (replaces gs_p127_evolution_agenda.c)
// agenda_step: linked==0 -> 3; st 0..3 -> 0 (design-experiment), 1 (verify), 0 (measure), 0 (closed)
fn p127_agenda_step(st:int, linked:int) -> int =
  linked == 0 ? 3 :
  st == 0 ? 0 :
  st == 1 ? 1 :
  st == 2 ? 0 :
  st == 3 ? 0 : 3;

// area_matches: filter 0=all, 1=compiler, 2=proof, 3=storage, 4=agent
fn p127_area_matches(filter:int, mask:int) -> int =
  filter == 0 ? (mask != 0 ? 1 : 0) :
  filter == 1 ? ((mask % 2) == 1 ? 1 : 0) :
  filter == 2 ? (((mask / 2) % 2) == 1 ? 1 : 0) :
  filter == 3 ? (((mask / 4) % 2) == 1 ? 1 : 0) :
  filter == 4 ? (((mask / 8) % 2) == 1 ? 1 : 0) : 0;

fn gs_p127_evolution_agenda() -> int =
  let c0 = p127_agenda_step(0, 1) == 0 && p127_agenda_step(1, 1) == 1 && p127_agenda_step(2, 1) == 0 && p127_agenda_step(3, 1) == 0 ? 1 : 0 in
  let c1 = c0 + (p127_agenda_step(1, 0) == 3 && p127_agenda_step(9, 1) == 3 ? 1 : 0) in
  let c2 = c1 + (p127_area_matches(0, 1) == 1 && p127_area_matches(0, 0) == 0 && p127_area_matches(1, 5) == 1 && p127_area_matches(2, 5) == 0 && p127_area_matches(3, 4) == 1 && p127_area_matches(4, 8) == 1 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
