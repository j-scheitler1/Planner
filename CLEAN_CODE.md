# Clean Code

The standards for all code in this project. If a rule makes a specific piece of
code worse, break it and leave a comment saying why.

## Principles

- Optimize for the reader. Clear beats clever.
- Build what is needed now, not what might be needed later.
- Prefer the simplest design that works, and delete code that is no longer used.
- Follow the patterns already in the codebase before introducing new ones.

## Naming

- Names say what a thing is or does: `overdueTasks`, not `data` or `list2`.
- Functions are verbs (`scheduleTask`); booleans read as questions (`isComplete`).
- Avoid abbreviations unless they are universal (`id`, `url`).
- Use one word per concept. Don't mix `fetch`, `get` and `load` for the same thing.
- Include units when the type doesn't: `durationMinutes`, `timeoutMs`.

## Functions

- Do one thing. If describing it needs "and", consider splitting it.
- Return early instead of nesting conditionals.
- Aim for three parameters or fewer; group related ones into an object.
- Avoid boolean flag parameters. Write two functions or use a named option.
- Either change state or return an answer; avoid surprising side effects.

## Structure

- Give each file one clear purpose, and keep related code together.
- Keep business logic separate from UI, storage and network code.
- Pass dependencies in rather than reaching for global state.
- Extract shared code when the duplication represents the same idea, usually by
  the third occurrence. Similar-looking code is not always the same idea.
- Replace magic numbers and strings with named constants.

## Comments

- Explain why, not what. If the what is unclear, improve the code first.
- Don't commit commented-out code; git keeps the history.
- Update or remove comments when the code they describe changes.

## Errors

- Never swallow an error silently. Handle it, or let it propagate.
- Validate external input at the boundary, then trust it inside.
- Write messages that say what failed and include useful context, never secrets.

## Dates and times

Planning code depends on these being right.

- Store instants in UTC and convert to local time only for display.
- Store calendar dates (such as a due date with no time) as dates, not timestamps.
- Store the time zone with future or recurring local-time events.
- Pass the current time into logic that depends on it, so it can be tested.

## Tests

- Test behavior, not implementation details.
- Cover the normal path, the edge cases and the failure cases.
- Every bug fix comes with a test that fails without the fix.
- Tests are fast, independent and deterministic, with names that state the
  expected behavior.

## Dependencies and secrets

- Add a dependency only when it clearly beats writing the code ourselves.
- Never commit secrets. Read them from the environment.

## Commits

- Make each commit one logical change that leaves the project working.
- Write subjects in the imperative: "Add recurring tasks".
- Keep refactoring separate from behavior changes.

## Before calling work done

- [ ] The formatter, linter and tests pass, where configured.
- [ ] New behavior is tested.
- [ ] No debug output, dead code or unexplained TODOs remain.
- [ ] The diff contains only what the task needed.
