import test from "node:test";
import assert from "node:assert/strict";
import { newMeeting, attendeeIds } from "../src/lib/meetingDraft.ts";
test("system administrator can select the secretary without being invited automatically", () => {
  const meeting = newMeeting("Group", 7, true);
  assert.equal(meeting.ownerId, 7);
  const { draft } = meeting.doc;
  assert.equal(draft.secretary, null);
  assert.deepEqual(attendeeIds(draft), []);
  assert.deepEqual(attendeeIds({ ...draft, secretary: 8 }), [8]);
  assert.deepEqual(attendeeIds({ ...draft, secretary: 7 }), [7]);
});
test("ordinary creators are invited once even with multiple meeting duties", () => {
  const { draft } = newMeeting("Group", 8, false).doc;
  assert.equal(draft.secretary, 8);
  assert.equal(draft.observer,8);
  assert.deepEqual(
    attendeeIds({
      ...draft,
      observer: 8,
      agenda: [{ presenter: 8 }, { presenter: 9 }],
    }),
    [8, 9],
  );
});

test("all presenters are invited once across both old and new agenda items", () => {
  const { draft } = newMeeting("Group", 7, false).doc;
  const agenda = [
    { presenter: 9 },
    { presenter: 7, presenters: [7, 9, 10] },
    { presenter: 10, presenters: [10, 11] },
  ];
  assert.deepEqual(attendeeIds({ ...draft, agenda }), [7, 9, 10, 11]);
  assert.deepEqual(attendeeIds({ ...draft, agenda: agenda.slice(0, 2) }), [7, 9, 10]);
});
