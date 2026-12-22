import { computeUnlinkedBacklinks } from 'editor/backlinks/useBacklinks';
import type { Notes } from 'lib/store';
import { ElementType } from 'types/slate';
import { Note, Visibility } from 'types/supabase';

const createNote = (id: string, title: string, text: string): Note => ({
  id,
  title,
  content: [
    { id: `${id}-0`, type: ElementType.Paragraph, children: [{ text }] },
  ],
  user_id: 'user',
  created_at: '',
  updated_at: '',
  visibility: Visibility.Private,
});

const createNotes = (title: string, text: string): Notes => ({
  titled: createNote('titled', title, ''),
  other: createNote('other', 'Other', text),
});

describe('computeUnlinkedBacklinks', () => {
  it.each(['C++', 'Ideas (draft', '[todo', 'a\\'])(
    'finds a title with regex characters: %s',
    (title) => {
      const [backlink] = computeUnlinkedBacklinks(
        createNotes(title, `See ${title} and ${title.toUpperCase()}`),
        title
      );

      expect(backlink.id).toBe('other');
      expect(backlink.matches).toHaveLength(2);
    }
  );

  it('matches regex characters literally', () => {
    const [backlink] = computeUnlinkedBacklinks(
      createNotes('v1.0', 'v1.0 is not v1x0'),
      'v1.0'
    );

    expect(backlink.matches).toHaveLength(1);
  });
});
