import { render, screen, within } from '@testing-library/react';
import colors from 'tailwindcss/colors';
import {
  block,
  externalLink,
  noteLink,
  paragraph,
  tag,
} from '__fixtures__/content';
import notes from '__fixtures__/notes';
import PublishNoteContent from 'components/publish/PublishNoteContent';
import { store } from 'lib/store';
import { ElementType } from 'types/slate';
import type { FormattedText, NotabaseElement } from 'types/slate';
import { ProvideCurrentNote } from 'utils/useCurrentNote';

const { BulletedList, NumberedList, ListItem } = ElementType;
const [note] = Object.values(notes);

const renderContent = (
  content: Array<NotabaseElement | FormattedText>,
  highlightedPath?: number[]
) => {
  store.getState().setNotes({ [note.id]: { ...note, content } });
  return render(
    <ProvideCurrentNote value={{ id: note.id }}>
      <PublishNoteContent noteId={note.id} highlightedPath={highlightedPath} />
    </ProvideCurrentNote>
  );
};

describe('PublishNoteContent', () => {
  it('shows headings, quotes and code', () => {
    const { container } = renderContent([
      block(ElementType.HeadingOne, 'One'),
      block(ElementType.HeadingTwo, 'Two'),
      block(ElementType.HeadingThree, 'Three'),
      block(ElementType.Blockquote, 'Quote'),
      block(ElementType.CodeBlock, 'a\n  b'),
    ]);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('One');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Two');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Three'
    );
    expect(container.querySelector('blockquote')).toHaveTextContent('Quote');
    expect(container.querySelector('pre')?.textContent).toBe('a\n  b');
  });

  it('shows nested lists', () => {
    const { container } = renderContent([
      block(BulletedList, [
        block(ListItem, 'A'),
        block(NumberedList, [block(ListItem, 'B')]),
      ]),
    ]);

    expect(container.querySelector('ul > li')).toHaveTextContent('A');
    expect(container.querySelector('ul > ol > li')).toHaveTextContent('B');
  });

  it('shows checklists that cannot be changed', () => {
    renderContent([
      block(ElementType.CheckListItem, 'Done', { checked: true }),
      block(ElementType.CheckListItem, 'To do', { checked: false }),
    ]);

    const [done, toDo] = screen.getAllByRole('checkbox');
    expect(done).toBeChecked();
    expect(toDo).not.toBeChecked();
    toDo.click();
    expect(toDo).not.toBeChecked();
  });

  it('shows marks', () => {
    renderContent([
      paragraph([
        { text: 'all', bold: true, italic: true, code: true, underline: true },
        { text: 'both', strikethrough: true, highlight: true },
      ]),
    ]);

    for (const tagName of ['strong', 'em', 'code', 'u']) {
      expect(screen.getByText('all').closest(tagName)).toBeInTheDocument();
    }
    for (const tagName of ['s', 'mark']) {
      expect(screen.getByText('both').closest(tagName)).toBeInTheDocument();
    }
  });

  it('shows links and tags once', () => {
    renderContent([
      paragraph([
        noteLink('1', 'Note'),
        { text: ' ' },
        noteLink('1', 'Note', { customText: 'Custom' }),
        { text: ' ' },
        tag('tag'),
        { text: ' ' },
        externalLink('https://example.com', 'Site'),
      ]),
    ]);

    const line = screen.getByTestId('paragraph');
    expect(line).toHaveTextContent(/^Note Custom #tag Site$/);
    expect(within(line).getByText('Site').closest('a')).toHaveAttribute(
      'href',
      'https://example.com'
    );
  });

  it('shows images and dividers', () => {
    const { container } = renderContent([
      block(ElementType.Image, '', { url: 'https://a.co/b.png', caption: 'B' }),
      block(ElementType.ThematicBreak),
    ]);

    expect(screen.getByRole('img', { name: 'B' })).toHaveAttribute(
      'src',
      'https://a.co/b.png'
    );
    expect(container.querySelector('.bg-gray-200')).toBeInTheDocument();
  });

  it('gives empty lines a height', () => {
    renderContent([paragraph(), paragraph('Text')]);

    const [empty, text] = screen.getAllByTestId('paragraph');
    expect(empty.querySelector('br')).toBeInTheDocument();
    expect(text.querySelector('br')).not.toBeInTheDocument();
  });

  it('keeps a line break at the end of a block', () => {
    // Browsers don't show the last line break in a block
    const { container } = renderContent([block(ElementType.CodeBlock, 'a\n')]);
    expect(container.querySelector('pre')?.textContent).toBe('a\n\n');
  });

  it('shows text that is outside of a block', () => {
    renderContent([{ text: 'Loose' }, paragraph('Text')]);
    expect(screen.getByText('Loose')).toBeInTheDocument();
  });

  it("doesn't show the saved text of a leftover block reference", () => {
    const { container } = renderContent([
      paragraph('Public'),
      block('block-reference' as ElementType, 'Private', { blockId: '3' }),
    ]);

    expect(container).toHaveTextContent('Public');
    expect(container).not.toHaveTextContent('Private');
  });

  it.each([
    ['block', [0], 'First'],
    ['nested block', [1, 1, 0], 'Nested'],
    ['link', [2, 1], 'Site'],
  ])('scrolls to and highlights a %s', (_name, path, text) => {
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderContent(
      [
        paragraph('First'),
        block(BulletedList, [
          block(ListItem, 'Second'),
          block(BulletedList, [block(ListItem, 'Nested')]),
        ]),
        paragraph([{ text: '' }, externalLink('https://example.com', 'Site')]),
      ],
      path
    );

    const highlighted = scrollIntoView.mock.contexts[0] as HTMLElement;
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(highlighted).toHaveTextContent(text);
    const highlight = { backgroundColor: colors.yellow[200] };
    expect(highlighted).toHaveStyle(highlight);

    highlighted.click();
    expect(highlighted).not.toHaveStyle(highlight);
  });

  it('ignores a path that is not in the note', () => {
    renderContent([paragraph('First')], [4, 2]);
    expect(screen.getByText('First')).toBeInTheDocument();
  });
});
