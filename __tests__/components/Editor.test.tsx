import { render, screen, act } from '@testing-library/react';
import { Node, Transforms } from 'slate';
import Editor from 'components/editor/Editor';
import activeEditorsStore from 'lib/activeEditorsStore';
import { store } from 'lib/store';
import { AuthContext } from 'utils/useAuth';
import { ElementType } from 'types/slate';
import notes from '__fixtures__/notes';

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
        <Editor noteId={firstNoteId} onChange={jest.fn()} />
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
});
