// Pillar 5 enum + exhaustive match lowered reference: EcsArchetype
// Variants (zero-cost int lowering, +0 B):
//   0 = STATIC_PROP, 1 = ACTOR, 2 = PROJECTILE, 3 = SENSOR, 4 = LIGHT, 5 = PARTICLE
//   Unknown discriminant (< 0 or > 5) -> fail-closed (-1)
// args: [0]=archetype
// out:  [0]=valid(1|-1), [1]=component_mask(-1 if invalid), [2]=tick_prio(-1 if invalid)

fn enum_ecs_archetype(args:ints, out:ints, mode:int) -> ints =
    let arch = ints_get(args, 0, 0) in
    let known = (arch >= 0 && arch <= 5) ? 1 : 0 in
    let mask =
        arch == 0 ? 1 :
        arch == 1 ? 15 :
        arch == 2 ? 7 :
        arch == 3 ? 9 :
        arch == 4 ? 17 :
        arch == 5 ? 3 : -1 in
    let prio =
        arch == 0 ? 0 :
        arch == 1 ? 10 :
        arch == 2 ? 20 :
        arch == 3 ? 15 :
        arch == 4 ? 5 :
        arch == 5 ? 1 : -1 in
    let r0 = ints_set(out, 0, known == 1 ? (mode >= 0 ? 1 : 1) : -1) in
    let r1 = ints_set(r0, 1, known == 1 ? mask : -1) in
    ints_set(r1, 2, known == 1 ? prio : -1);
