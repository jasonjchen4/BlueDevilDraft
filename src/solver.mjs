// Intervals are half-open. Two meetings can share an endpoint.
export function overlaps(a, b) {
  return a.meetings.some(x => b.meetings.some(y =>
    x.day === y.day && x.start < y.end && y.start < x.end
  ));
}

// Each optional requires entry lists the permitted IDs of one partner group.
// Test both directions so the order of search never changes the rule.
function permits(a, b) {
  const ids = a.requires?.[b.group];
  return ids === undefined || ids.includes(b.id);
}

export function compatible(a, b) {
  return !overlaps(a, b) && permits(a, b) && permits(b, a);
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
    for (const partner of Object.keys(section.requires ?? {})) {
      if (!previous.has(partner) || partner === section.group) return false;
    }
    if (locked.has(section.group) && !held) return false;
    return held || !openOnly || section.seats > 0;
  }
  if (!allowed(target)) return null;

  const variables = current.filter(s => s.group !== target.group).map(old => {
    const options = sections.filter(candidate =>
      candidate.group === old.group && allowed(candidate) && compatible(candidate, target)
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
      if (chosen.some(other => !compatible(section, other))) continue;
      chosen.push(section);
      search(index + 1, moves + Number(section.id !== old.id),
        preferred + Number(favorites.has(section.id)));
      chosen.pop();
    }
  }
  search(0, 0, 0);
  return best;
}

// Call only for a failed repair. Each suggestion must produce a complete plan.
// Relax one setting at a time so the advice is sufficient on its own.
export function explainBlock(sections, current, target, options = {}) {
  const { locked = new Set(), openOnly } = options;
  const attempt = changes => repair(sections, current, target, { ...options, ...changes });
  const relevant = current.filter(s => locked.has(s.group) && s.group !== target.group);
  // If the target itself conflicts with a locked choice, unrelated unlocks cannot help.
  const direct = relevant.filter(s => !compatible(s, target));
  if (direct.length > 1) return 'Conflicts with locked classes: ' + direct.map(s => s.group).join(', ') + '.';
  for (const section of direct.length ? direct : relevant) {
    const remaining = new Set(locked);
    remaining.delete(section.group);
    if (attempt({ locked: remaining })) return 'Unlock ' + section.group + ' to make this swap possible.';
  }
  if (openOnly && !direct.length && attempt({ openOnly: false })) {
    return 'A full section is needed. Turn off the open-only filter to preview it.';
  }
  if (direct.length) return 'Conflicts with locked ' + direct[0].group + ' and has other constraints.';
  if (locked.size && attempt({ locked: new Set() })) return 'More than one class needs to be unlocked.';
  if (locked.size && openOnly && attempt({ locked: new Set(), openOnly: false })) {
    return 'Requires both unlocking classes and allowing full sections.';
  }
  return 'No combination fits the times and section requirements.';
}
