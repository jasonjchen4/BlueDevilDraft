const weekdays = { Mo:'Mon', Tu:'Tue', We:'Wed', Th:'Thu', Fr:'Fri' };
const types = new Map([['LEC','Lecture'], ['LAB','Lab'], ['DIS','Discussion']]);

// Parse only meeting and availability fields. Never store raw clipboard text.
export function parseSections(text) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const headers = [...normalized.matchAll(/\b([a-z0-9]+)\s*[-–]\s*([a-z]+)\s*\((\d+)\)/gi)];
  if (!headers.length) throw Error('Copy section rows including the section code, component and class number.');
  const seen = new Set();
  const dates = new Set();
  return headers.map((header,i) => {
    const [,code,type,number] = header;
    const component = types.get(type.toUpperCase());
    const body = normalized.slice(header.index + header[0].length, headers[i+1]?.index);
    const fail = reason => { throw Error('Section ' + code + ' — ' + reason); };
    const key = component + code.toLowerCase();
    if (!component) fail('only lectures, labs and discussions are supported.');
    if (seen.has(number) || seen.has(key)) fail('duplicate section. Paste one course at a time.');
    seen.add(number);
    seen.add(key);

    const pattern = [...body.matchAll(/\b(?:Mo|Tu|We|Th|Fr|Sa|Su)+\b/g)];
    if (pattern.length !== 1 || /Sa|Su/.test(pattern[0][0]) || /\b(Saturday|Sunday|TBA)\b/i.test(body)) {
      fail('expected one weekday pattern such as MoWe.');
    }
    const days = pattern[0][0].match(/../g).map(d => weekdays[d]);
    const times = new Set();
    for (const [,hour,minute,period] of body.matchAll(/\b(\d{1,2}):(\d\d)\s*([ap])m\b/gi)) {
      if (+hour < 1 || +hour > 12 || +minute > 59) fail('invalid time.');
      times.add(((+hour % 12) + (period.toLowerCase() === 'p' ? 12 : 0)) * 60 + +minute);
    }
    const [start,end] = times;
    if (times.size !== 2 || start >= end) fail('expected a single start and end time with am or pm.');
    const ranges = body.match(/\b\d\d\/\d\d\s*[-–]\s*\d\d\/\d\d\b/g) ?? [];
    for (const range of ranges) dates.add(range.replace(/\s/g,'').replace('–','-'));
    if (!ranges.length || dates.size !== 1) fail('include one common date range for all rows.');
    const seats = [...body.matchAll(/\b(\d+) of (\d+) seats available\b|\bOpen\s+(\d+)\/(\d+)\b/gi)];
    if (!seats.length) fail('missing seat count. Waitlist space does not count.');
    const counts = seats.map(m => [Number(m[1] ?? m[3]),Number(m[2] ?? m[4])]);
    if (counts.some(([n,cap]) => n > cap || n !== counts[0][0] || cap !== counts[0][1])) {
      fail('inconsistent seat counts.');
    }
    return {component,code,days,start,end,full: counts[0][0] === 0};
  });
}
