import { renderHook } from '@testing-library/react';
import { store } from 'lib/store';
import useNoteSearch from 'utils/useNoteSearch';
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
});
