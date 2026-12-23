import { render, screen, act } from '@testing-library/react';
import { Descendant, Node, Transforms } from 'slate';
import Editor from 'components/editor/Editor';
import updateBacklinks from 'editor/backlinks/updateBacklinks';
import loadNotesContent from 'lib/api/loadNotesContent';
import updateNote from 'lib/api/updateNote';
import activeEditorsStore from 'lib/activeEditorsStore';
import { store } from 'lib/store';
import { AuthContext } from 'utils/useAuth';
import { ProvideCurrentNote } from 'utils/useCurrentNote';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

jest.mock('lib/api/loadBacklinkIndex');
jest.mock('lib/api/loadNotesContent');
jest.mock('lib/api/updateNote');

describe('Editor', () => {
  const renderEditor = () => {
    const auth = {
      isLoaded: true,
      user: {
        id: '1',
        app_metadata: {},
        user_metadata: {},
        aud: '',
        created_at: new Date().toISOString(),
      },
      signIn: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
    };
    const firstNoteId = Object.keys(store.getState().notes)[0];
    return render(
      <AuthContext.Provider value={auth}>
        <ProvideCurrentNote value={{ id: firstNoteId }}>
          <Editor noteId={firstNoteId} onChange={jest.fn()} />
        </ProvideCurrentNote>
      </AuthContext.Provider>
    );
  };

  beforeEach(() => {
    jest.useFakeTimers();

    act(() => {
      store.getState().setNotes(notes);
    });
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('renders editor and placeholder', () => {
    renderEditor();

    const editor = screen.getByRole('textbox');
    expect(editor).toBeInTheDocument();

    act(() => jest.runAllTimers());

    const placeholder = screen.getByText('Start typing here…');
    expect(placeholder).toBeInTheDocument();
  });

  it('keeps text that is outside of a block when the note is edited', async () => {
    const [note] = Object.values(notes);
    act(() => {
      store.getState().setNotes({
        [note.id]: {
          ...note,
          content: [
            { text: 'loose' },
            {
              id: 'paragraph',
              type: ElementType.Paragraph,
              children: [{ text: 'block' }],
            },
          ],
        },
      });
    });
    renderEditor();
    const editor = activeEditorsStore.getActiveEditor(note.id);
    const getSavedLines = () =>
      store.getState().notes[note.id].content.map((node) => Node.string(node));

    await act(async () => {
      Transforms.select(editor, { path: [1, 0], offset: 5 });
      editor.insertText('!');
    });
    expect(getSavedLines()).toEqual(['loose', 'block!']);

    await act(async () => editor.undo());
    expect(getSavedLines()).toEqual(['loose', 'block']);
  });

  it('shows the saved content when reopened after a linked note was renamed', async () => {
    const [note] = Object.values(notes);
    const getContent = (text: string): Descendant[] => [
      {
        id: 'paragraph',
        type: ElementType.Paragraph,
        children: [
          { text },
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
    const openedNote = { ...note, content: getContent('before ') };
    act(() => {
      store.getState().setNotes({ [note.id]: openedNote });
      store.getState().setBacklinkNotes({ [note.id]: openedNote });
      store.getState().setLoadedNoteContent({ [note.id]: true });
      store.getState().setOpenNoteIds([note.id]);
    });
    const { unmount } = renderEditor();
    const editor = activeEditorsStore.getActiveEditor(note.id);
    await act(async () => {
      Transforms.select(editor, { path: [0, 0], offset: 0 });
      editor.insertText('typed ');
    });
    // The graph page closes the note but leaves it in openNoteIds
    unmount();

    jest
      .mocked(loadNotesContent)
      .mockResolvedValue(new Map([[note.id, getContent('edited elsewhere ')]]));
    jest.mocked(updateNote).mockResolvedValue({
      data: null,
      error: { code: '', message: '' },
    });
    await updateBacklinks('New title', 'renamed');
    renderEditor();

    const textbox = screen.getByRole('textbox');
    expect(textbox).toHaveTextContent('edited elsewhere New title');
    expect(textbox).not.toHaveTextContent('typed');
    expect(editor.selection).toBeNull();
    await act(async () => editor.undo());
    expect(textbox).toHaveTextContent('edited elsewhere New title');
  });
});
