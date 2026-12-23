import { Descendant, Node } from 'slate';
import updateBacklinks from 'editor/backlinks/updateBacklinks';
import updateNote from 'lib/api/updateNote';
import loadNotesContent from 'lib/api/loadNotesContent';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

jest.mock('lib/api/updateNote');
jest.mock('lib/api/loadNotesContent');
jest.mock('lib/api/loadBacklinkIndex');

describe('updateBacklinks', () => {
  it('keeps text that is outside of a block', async () => {
    const [note] = Object.values(notes);
    const content: Descendant[] = [
      { text: 'loose' },
      {
        id: 'paragraph',
        type: ElementType.Paragraph,
        children: [
          { text: 'see ' },
          {
            id: 'link',
            type: ElementType.NoteLink,
            noteId: 'renamed',
            noteTitle: 'Old title',
            children: [{ text: 'Old title' }],
          },
          { text: '' },
        ],
      },
    ];
    store.getState().setBacklinkNotes({ [note.id]: { ...note, content } });
    jest
      .mocked(loadNotesContent)
      .mockResolvedValue(new Map([[note.id, content]]));

    jest.mocked(updateNote).mockResolvedValue({
      data: null,
      error: { code: '', message: '' },
    });

    await updateBacklinks('New title', 'renamed');

    expect(updateNote).toHaveBeenCalledTimes(1);
    const saved = jest.mocked(updateNote).mock.calls[0][0].content ?? [];
    expect(saved).toHaveLength(2);
    expect(Node.string(saved[0])).toBe('loose');
    expect(saved[1]).toMatchObject({
      children: [{ text: 'see ' }, { noteTitle: 'New title' }, { text: '' }],
    });
  });
});
