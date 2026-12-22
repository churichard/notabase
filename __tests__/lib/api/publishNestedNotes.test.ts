import publishNestedNotes from 'lib/api/publishNestedNotes';
import updateNote from 'lib/api/updateNote';
import { NoteTreeItem, store } from 'lib/store';
import { Visibility } from 'types/supabase';

jest.mock('lib/api/updateNote', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const updateNoteMock = jest.mocked(updateNote);

const treeItem = (id: string, children: NoteTreeItem[] = []): NoteTreeItem => ({
  id,
  children,
  collapsed: true,
});

describe('publishNestedNotes', () => {
  beforeEach(() => {
    updateNoteMock.mockReset();
    store
      .getState()
      .setNoteTree([
        treeItem('root', [
          treeItem('parent', [
            treeItem('child-1', [treeItem('grandchild')]),
            treeItem('child-2'),
          ]),
          treeItem('sibling'),
        ]),
        treeItem('other-root'),
      ]);
  });

  it.each([
    {
      name: 'a top-level note and all of its descendants',
      noteId: 'root',
      expected: [
        'root',
        'parent',
        'child-1',
        'grandchild',
        'child-2',
        'sibling',
      ],
    },
    {
      name: 'a nested note without its ancestors or siblings',
      noteId: 'parent',
      expected: ['parent', 'child-1', 'grandchild', 'child-2'],
    },
    {
      name: 'only the note when it has no children',
      noteId: 'grandchild',
      expected: ['grandchild'],
    },
    {
      name: 'only the note when it is not in the tree',
      noteId: 'missing',
      expected: ['missing'],
    },
  ])('publishes $name, once each', async ({ noteId, expected }) => {
    await publishNestedNotes(noteId);

    const updates = updateNoteMock.mock.calls.map(([note]) => note);
    expect(updates).toHaveLength(expected.length);
    expect(updates).toEqual(
      expect.arrayContaining(
        expected.map((id) => ({ id, visibility: Visibility.Public }))
      )
    );
  });
});
