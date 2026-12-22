import { Element, Node } from 'slate';
import { createOnboardingNotes } from 'constants/onboardingNotes';
import { ElementType, type NoteLink } from 'types/slate';

const getElements = () =>
  createOnboardingNotes().flatMap((note) =>
    note.content.flatMap((node) =>
      Array.from(Node.nodes(node), ([child]) => child).filter((child) =>
        Element.isElement(child)
      )
    )
  );

const getNoteLinks = (content: Node[]) =>
  content.flatMap((node) =>
    Array.from(Node.nodes(node), ([child]) => child).filter(
      (child): child is NoteLink =>
        Element.isElement(child) && child.type === ElementType.NoteLink
    )
  );

describe('createOnboardingNotes', () => {
  it('links each note to the next one by id and title', () => {
    const [gettingStarted, linkedNote, pageStacking] = createOnboardingNotes();

    expect(gettingStarted.title).toBe('Getting Started');
    expect(linkedNote.title).toBe('Linked Note');
    expect(pageStacking.title).toBe('Page Stacking');

    expect(getNoteLinks(gettingStarted.content)).toEqual([
      expect.objectContaining({
        noteId: linkedNote.id,
        noteTitle: linkedNote.title,
      }),
    ]);
    expect(getNoteLinks(linkedNote.content)).toEqual([
      expect.objectContaining({
        noteId: pageStacking.id,
        noteTitle: pageStacking.title,
        customText: 'stack',
      }),
    ]);
    expect(getNoteLinks(pageStacking.content)).toEqual([]);
  });

  it('uses new ids for every note and element on each call', () => {
    const noteIds = [
      ...createOnboardingNotes(),
      ...createOnboardingNotes(),
    ].map((note) => note.id);
    const elementIds = [...getElements(), ...getElements()].map(
      (element) => element.id
    );

    expect(new Set(noteIds).size).toBe(6);
    expect(elementIds.every(Boolean)).toBe(true);
    expect(new Set(elementIds).size).toBe(elementIds.length);
  });
});
