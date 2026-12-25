# BlueDevilDraft

A backup planner for Duke students. Pick the section you lost and see which parts of your week would have to move to make each alternative fit.

**Working prototype with fictional classes.** There is no connection to DukeHub, no real seat feed and no enrollment action. This is an independent student project.

## Run it locally

From the repository root, start a static server with Python 3.

    python -m http.server 8000 --bind 127.0.0.1

Visit [localhost:8000](http://localhost:8000). No API key or package installation is needed. Run the tests with Node.js 20 or later.

    node --test

## Try a swap

Studio S1 is full. Preview S2, which meets during Design lab L1.

1. With all sections visible, the planner moves the lab to L3. That lab is full.
2. Select **Only use open sections for swaps**. Now the lab moves to L2, which forces Algorithms to move from A1 to A2. Lab L2 also requires Design D2, so three other components move.
3. Lock Design lab. S2 becomes unavailable while S4 still fits directly.

Use **Before swap** to compare weeks and **Undo** to reverse a change. The demo resets when you refresh.

## How the search works

The solver fixes the requested replacement and picks one section for every other component. It tries the components with the fewest options first, keeps existing choices where possible and stops exploring a branch when it already costs more moves than the best solution. A held section can stay in place even if it has since filled.

The test suite compares the minimum number of additional moves against an independent exhaustive minute-by-minute calendar for 10 alternatives, 7 lock configurations and 2 seat filters. The UI test uses simulated controls.

## Known limits

The demo checks weekly meeting conflicts and explicit partner rules. A section can list the allowed IDs for each required component in its optional `requires` field. A missing partner blocks that choice. It assumes one section per component and ignores travel time, prerequisites, reserved seats and real enrollment rules. Verify any real schedule in DukeHub.

## Development priorities

- Validate linked lecture and lab rules against an authorized Duke source.
- Validate section imports and show when availability was last checked.
- Compare scheduling decisions with students using real registration scenarios.

Keep student schedules, credentials and original course exports outside the public repository. Use fictional examples for new tests.

## Build your own week

Choose **Build my schedule** to start a separate plan. Give lectures, labs and discussions separate names. Each group needs one primary choice. Add backups within that group. Section codes can repeat across groups.

- Each section has a single start and end time shared across its selected weekdays. Times use your entered campus clock values without timezone conversion.
- Mark a section full manually. Open status is a planning assumption until a live source is connected.
- Select a specific required partner on a lab or discussion when applicable. **Any section** adds no restriction. The editor supports one explicit partner per section.
- Save checks the primary schedule for conflicts. Backups can conflict because the solver looks for other sections to move.
- Custom schedules and applied swaps persist in local storage on this browser. Locks, filters and undo history are temporary. Saving edits clears those temporary choices. Cancel discards unsaved edits. Delete schedule returns to the demo after confirmation.

The app stores one personal plan at a time. Clearing site data removes it. Avoid entering sensitive information on shared devices.

## Understand a blocked backup

With open swaps enabled, lock Design in the demo. S2 now suggests unlocking Design because the only open lab requires a different lecture. S3 would need a full Writing section. The planner retries the search with one restriction removed before recommending a single change. It leaves your locks and filters in place. A preview that moves into a full section shows a warning.

## Compare the alternatives

Pick a course and select **See all backups**. The dark block is your current section. Alternatives share the calendar with your existing week. Blocks that overlap use separate lanes. Choose a backup to preview the complete repaired week before applying it.

The list orders alternatives by fewest additional moves, then favors plans with no new full sections. The time preference breaks remaining ties by the backup's first start time. Blocked sections appear last. Filters, locks and time preference are temporary.

## Check backup coverage

Expand **Check backup coverage** to simulate losing each current section separately. The report counts distinct replacement sections with at least one feasible open plan, starting with the fewest options. A class with three possible backup sections counts as three even if several schedules work for each.

Each simulation ignores the lost section's own lock and preserves all other locks. Selecting an unlocked row switches the planner to open-only comparisons. These counts describe manually entered options. They do not predict registration odds, handle simultaneous losses or verify live seats.

## Paste sections from Class Search (experimental)

In **Build my schedule** or **Edit schedule**, expand **Paste DukeHub sections**. Enter one course name and paste that course's section rows. Select **Add to draft** and compare the detected count with the original. Check the chosen primary in each group, manually set required pairings, and save. The first row in each component is selected initially, even if full.

Example fictional rows

    001 - LEC (1001) MoWe 9:30 am 10:45 am 01/08 - 04/24 Open 4/30
    02L - LAB (1002) Fr 12:00 pm 1:20 pm 01/08 - 04/24 Open 0/20

The parser recognizes LEC, LAB and DIS with one weekday time range and a common date range per paste. It keeps section codes, weekday times and a full/open flag. It does not retain the pasted text, course topics, instructors, dates or seat counts. Check term, topics and links manually. Unsupported clipboard formats may leave out rows. This is a snapshot, with no automatic refresh or enrollment action.

## Performance checks

Run `node bench/repair.mjs` for two synthetic cases with seven forced moves and six alternatives per affected group. The second case has two mutually incompatible groups. The benchmark reports medians over seven runs and verifies each answer. Results depend on hardware and schedule structure. Search may still take exponential time.
