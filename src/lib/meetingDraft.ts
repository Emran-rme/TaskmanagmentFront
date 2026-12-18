import type { Row, Draft, Item } from "../pages/meetings/model";
export function newMeeting(
  company: string,
  ownerId: number,
  systemAdmin: boolean,
): Row {
  const secretary = systemAdmin ? null : ownerId;
  return {
    company,
    ownerId,
    id: crypto.randomUUID(),
    revision: 0,
    published: false,
    doc: {
      draft: {
        title: "",
        description: "",
        start: null,
        end: null,
        mode: "onsite",
        place: "",
        link: "",
        observer:secretary,
        secretary,
        members: secretary === null ? [] : [secretary],
        agenda: [],
      },
      minutes: [],
      signatures: [],
      history: [],
    },
  };
}

export function presenterIds(item: Pick<Item, "presenter" | "presenters">): number[] {
  return item.presenters ?? (item.presenter ? [item.presenter] : []);
}

export function attendeeIds(draft: Draft) {
  const ids = [
    ...draft.members,
    draft.secretary,
    draft.observer,
    ...draft.agenda.flatMap(presenterIds),
  ];
  return [
    ...new Set(
      ids.filter(
        (id): id is number => id !== null && id !== undefined && id > 0,
      ),
    ),
  ];
}
