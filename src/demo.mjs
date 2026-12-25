// Fictional courses and seat counts. No university or student records.
function section(group, id, days, start, duration, seats = 4) {
  const meetings = days.split(' ').map(day => ({ day, start, end: start + duration }));
  return { group, id, meetings, seats };
}

export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const sections = [
  section('Studio', 'S1', 'Mon Wed', 540, 75, 0),
  section('Studio', 'S2', 'Tue Thu', 600, 75),
  section('Studio', 'S3', 'Tue Thu', 750, 75),
  section('Studio', 'S4', 'Mon Wed', 900, 75),
  section('Studio', 'S5', 'Fri', 600, 75, 0),
  section('Studio', 'S6', 'Mon Fri', 720, 75),
  section('Design lab', 'L1', 'Tue', 600, 120),
  // Only the second Design lecture may be paired with lab L2.
  { ...section('Design lab', 'L2', 'Wed', 720, 120), requires: { Design: ['D2'] } },
  section('Design lab', 'L3', 'Fri', 840, 120, 0),
  section('Algorithms', 'A1', 'Mon Wed Fri', 720, 60),
  section('Algorithms', 'A2', 'Tue Thu', 855, 75),
  section('Writing', 'W1', 'Thu', 750, 75),
  section('Writing', 'W2', 'Fri', 540, 60, 0),
  section('Design', 'D1', 'Tue Thu', 540, 60),
  section('Design', 'D2', 'Mon Wed', 630, 75),
  section('Seminar', 'R1', 'Tue Thu', 960, 60)
];
export const initial = ['S1', 'L1', 'A1', 'W1', 'D1', 'R1'];
