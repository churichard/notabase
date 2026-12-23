import { Descendant } from 'slate';
import loadNotesContent from 'lib/api/loadNotesContent';
import { getUnsavedChanges } from 'lib/noteSaver';
import supabaseMock from '__mocks__/supabase';
import { ElementType } from 'types/slate';

jest.mock('lib/noteSaver');

const getContent = (text: string): Descendant[] => [
  { id: 'paragraph', type: ElementType.Paragraph, children: [{ text }] },
];

describe('loadNotesContent', () => {
  const saved = getContent('saved');
  const unsaved = getContent('unsaved');

  beforeEach(() => {
    jest.mocked(getUnsavedChanges).mockReset();
    supabaseMock.in.mockResolvedValueOnce({
      data: [{ id: 'note', content: saved }],
      error: null,
    });
  });

  it('returns the content in the database', async () => {
    const contents = await loadNotesContent(['note']);

    expect(contents.get('note')).toBe(saved);
  });

  it('returns changes that are still being saved', async () => {
    jest.mocked(getUnsavedChanges).mockReturnValue({ content: unsaved });

    const contents = await loadNotesContent(['note']);

    expect(contents.get('note')).toBe(unsaved);
  });

  it('returns changes that finish saving while the notes load', async () => {
    jest.mocked(getUnsavedChanges).mockReturnValueOnce({ content: unsaved });

    const contents = await loadNotesContent(['note']);

    expect(contents.get('note')).toBe(unsaved);
  });
});
