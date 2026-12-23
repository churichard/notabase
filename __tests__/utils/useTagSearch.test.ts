import { renderHook } from '@testing-library/react';
import { block, noteLink, paragraph, tag } from '__fixtures__/content';
import notes from '__fixtures__/notes';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import useTagSearch from 'utils/useTagSearch';

const [note] = Object.values(notes);

describe('useTagSearch', () => {
  it('finds each tag once, at any depth', () => {
    store.getState().setIsBacklinkIndexLoaded(true);
    store.getState().setBacklinkNotes({
      '1': {
        ...note,
        id: '1',
        content: [
          paragraph([{ text: '' }, tag('recipe'), { text: '' }]),
          block(ElementType.BulletedList, [
            block(ElementType.ListItem, [tag('recipes'), tag('recipe')]),
          ]),
        ],
      },
      '2': {
        ...note,
        id: '2',
        content: [
          paragraph([tag('recipe'), tag('other')]),
          paragraph('#recipe-text'),
          paragraph([noteLink('1', '#recipe-link')]),
        ],
      },
    });

    const { result } = renderHook(() => useTagSearch());
    expect(result.current('recipe').map(({ item }) => item)).toEqual([
      'recipe',
      'recipes',
    ]);
  });
});
