import { renderHook } from '@testing-library/react';
import { store } from 'lib/store';
import useNoteSearch from 'utils/useNoteSearch';
import {
  block,
  externalLink,
  noteLink,
  paragraph,
  tag,
} from '__fixtures__/content';
import { ElementType } from 'types/slate';
import { type Note, Visibility } from 'types/supabase';

const createNote = (id: string, title: string, text: string): Note => ({
  id,
  user_id: '1',
  title,
  content: [
    { id: `${id}-block`, type: ElementType.Paragraph, children: [{ text }] },
  ],
  created_at: '',
  updated_at: '',
  visibility: Visibility.Private,
});

const notes = {
  '1': createNote('1', 'Apples', 'red fruit'),
  '2': createNote('2', 'Carrots', 'orange vegetable'),
};

describe('useNoteSearch', () => {
  beforeEach(() => {
    store.getState().setNotes(notes);
    store.getState().setBacklinkNotes(notes);
    store.getState().setIsBacklinkIndexLoaded(true);
  });

  describe.each([
    ['titles', { numOfResults: 10 }, 'apples'],
    ['content', { searchContent: true, extendedSearch: true }, 'red'],
  ])('searching %s', (_name, options, query) => {
    it.each(['', '   '])(
      'returns no notes for the blank query "%s"',
      (blank) => {
        const { result } = renderHook(() => useNoteSearch(options));
        expect(result.current(blank)).toEqual([]);
      }
    );

    it('returns matching notes', () => {
      const { result } = renderHook(() => useNoteSearch(options));
      expect(result.current(query).map(({ item }) => item.id)).toEqual(['1']);
    });
  });

  it('splits the content into lines with their paths', () => {
    const { BulletedList, ListItem, ThematicBreak } = ElementType;
    const content = [
      paragraph([
        { text: 'red ' },
        externalLink('https://example.com', 'link'),
        { text: ' and ' },
        noteLink('2', 'Carrots'),
        tag('tag'),
      ]),
      block(ThematicBreak),
      block(BulletedList, [
        block(ListItem, 'one'),
        block(BulletedList, [block(ListItem, 'red nested')]),
        // Only the innermost blocks are lines
        block(ListItem, [{ text: 'two' }, paragraph('three')]),
      ]),
    ];
    store.getState().setBacklinkNotes({ '1': { ...notes['1'], content } });

    const { result } = renderHook(() => useNoteSearch({ searchContent: true }));
    const [{ item, matches }] = result.current('red');
    expect(item.blocks).toEqual([
      { text: 'red link and Carrots#tag', path: [0] },
      { text: '', path: [1] },
      { text: 'one', path: [2, 0] },
      { text: 'red nested', path: [2, 1, 0] },
      { text: 'three', path: [2, 2, 1] },
    ]);
    expect(matches?.map(({ refIndex }) => refIndex)).toEqual([0, 3]);
  });
});
