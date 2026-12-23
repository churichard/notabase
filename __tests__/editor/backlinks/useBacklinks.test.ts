import {
  computeLinkedBacklinks,
  computeUnlinkedBacklinks,
} from 'editor/backlinks/useBacklinks';
import { block, externalLink, noteLink, paragraph } from '__fixtures__/content';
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

  it('returns the line and path of each match', () => {
    const line = paragraph([
      { text: 'An apple, ' },
      { text: 'Apple apple', bold: true },
      // Links to the note are linked matches
      noteLink('titled', 'Apple'),
    ]);
    const link = externalLink('https://example.com', 'apple');
    const notes = createNotes('Apple', '');
    notes.other.content = [
      block(ElementType.BulletedList, [line]),
      paragraph([{ text: '' }, link]),
    ];

    const [backlink] = computeUnlinkedBacklinks(notes, 'Apple');
    expect(backlink.matches).toEqual([
      { lineElement: line, linePath: [0, 0], path: [0, 0, 0] },
      { lineElement: line, linePath: [0, 0], path: [0, 0, 1] },
      { lineElement: line, linePath: [0, 0], path: [0, 0, 1] },
      { lineElement: link, linePath: [1, 1], path: [1, 1, 0] },
    ]);
    expect(backlink.matches[0].lineElement).toBe(line);
  });
});

describe('computeLinkedBacklinks', () => {
  it('returns the line and path of each link to the note', () => {
    const first = paragraph([noteLink('titled', 'Apple')]);
    const second = block(ElementType.ListItem, [
      { text: 'See ' },
      noteLink('titled', 'Apple', { customText: 'this' }),
      noteLink('other', 'Other'),
      noteLink('titled', 'Apple', { text: '' }),
    ]);
    const notes = createNotes('Apple', '');
    notes.other.content = [first, block(ElementType.BulletedList, [second])];

    expect(computeLinkedBacklinks(notes, 'titled')).toEqual([
      {
        id: 'other',
        type: 'linked',
        title: 'Other',
        matches: [
          { lineElement: first, linePath: [0], path: [0, 0] },
          { lineElement: second, linePath: [1, 0], path: [1, 0, 1] },
        ],
      },
    ]);
  });
});
