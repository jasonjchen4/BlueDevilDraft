// Intervals are half-open. Two meetings can share an endpoint.
export function overlaps(a, b) {
  return a.meetings.some(x => b.meetings.some(y =>
    x.day === y.day && x.start < y.end && y.start < x.end
  ));
}

// A component is one required choice, such as a lecture or its lab.
// The selected target replaces the current section in its own component.
export function repair(sections, current, target, {
  locked = new Set(), excluded = new Set(), favorites = new Set(), openOnly = false
} = {}) {
  const previous = new Map(current.map(section => [section.group, section]));
  if (previous.size !== current.length || !previous.has(target.group)) {
    throw new Error('Expected one current section per component, including the target.');
  }
  function allowed(section) {
    const held = previous.get(section.group)?.id === section.id;
    if (excluded.has(section.id)) return false;
    if (locked.has(section.group) && !held) return false;
    return held || !openOnly || section.seats > 0;
  }
  if (!allowed(target)) return null;

  const variables = current.filter(s => s.group !== target.group).map(old => {
    const options = sections.filter(candidate =>
      candidate.group === old.group && allowed(candidate) && !overlaps(candidate, target)
    );
    // Keep the original first to find a low-cost bound quickly.
    options.sort((a, b) => Number(b.id === old.id) - Number(a.id === old.id)
      || b.seats - a.seats || a.id.localeCompare(b.id));
    return { old, options };
  });
  variables.sort((a, b) => a.options.length - b.options.length);
  const chosen = [target];
  let best = null;

  function search(index, moves, preferred) {
    if (best && moves > best.moves) return;
    if (index === variables.length) {
      if (!best || moves < best.moves || preferred > best.preferred) {
        const plan = current.map(old => chosen.find(s => s.group === old.group));
        best = { plan, moves, preferred };
      }
      return;
    }
    const { old, options } = variables[index];
    for (const section of options) {
      if (chosen.some(other => overlaps(section, other))) continue;
      chosen.push(section);
      search(index + 1, moves + Number(section.id !== old.id),
        preferred + Number(favorites.has(section.id)));
      chosen.pop();
    }
  }
  search(0, 0, 0);
  return best;
}
