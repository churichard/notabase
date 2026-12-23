import { render, screen, act } from '@testing-library/react';
import { noteLink, paragraph } from '__fixtures__/content';
import ForceGraph from 'components/ForceGraph';
import { Notes, store } from 'lib/store';
import Graph from 'pages/app/graph';
import notes from '__fixtures__/notes';
import { ElementType } from 'types/slate';
import { Visibility } from 'types/supabase';

jest.mock('components/ForceGraph', () => {
  const { default: ForceGraph } = jest.requireActual('components/ForceGraph');
  return { __esModule: true, default: jest.fn(ForceGraph) };
});

describe('Graph', () => {
  it('renders graph canvas', () => {
    act(() => {
      store.getState().setNotes(notes);
    });

    render(<Graph />);

    const canvas = screen.getByTestId('graph-canvas');
    expect(canvas).toBeInTheDocument();
  });

  it('renders graph canvas if a note links to a nonexistent note', () => {
    act(() => {
      const notes: Notes = {};

      notes['note-1'] = {
        id: 'note-1',
        title: `Note`,
        content: [
          {
            id: 'node-1',
            type: ElementType.Paragraph,
            children: [
              {
                id: 'node-2',
                type: ElementType.Paragraph,
                children: [
                  {
                    text: 'This is a paragraph',
                  },
                ],
              },
              {
                id: 'node-3',
                type: ElementType.Paragraph,
                children: [
                  {
                    text: 'Linking to ',
                  },
                  {
                    id: 'node-4',
                    type: ElementType.NoteLink,
                    noteId: 'note-2',
                    children: [
                      {
                        text: 'new note',
                      },
                    ],
                    noteTitle: 'new note',
                  },
                  {
                    text: '. ',
                  },
                ],
              },
            ],
          },
        ],
        user_id: '1',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        visibility: Visibility.Private,
      };

      store.getState().setNotes(notes);
    });

    render(<Graph />);

    const canvas = screen.getByTestId('graph-canvas');
    expect(canvas).toBeInTheDocument();
  });

  it('links notes in both directions', () => {
    const [note] = Object.values(notes);
    const createNote = (id: string, content: typeof note.content) => ({
      ...note,
      id,
      title: `Note ${id}`,
      content,
    });
    act(() => {
      store.getState().setBacklinkNotes({
        '1': createNote('1', [
          paragraph([noteLink('2', 'Note 2'), noteLink('2', 'Note 2')]),
          paragraph([noteLink('3', 'Note 3', { text: '' })]),
          paragraph([noteLink('missing', 'Missing')]),
        ]),
        '2': createNote('2', [paragraph('Text')]),
        '3': createNote('3', [paragraph('Text')]),
      });
    });

    render(<Graph />);

    expect(jest.mocked(ForceGraph).mock.lastCall?.[0].data).toEqual({
      nodes: [
        { id: '1', name: 'Note 1', radius: 3.5 },
        { id: '2', name: 'Note 2', radius: 3.5 },
        { id: '3', name: 'Note 3', radius: 3 },
      ],
      links: [
        { source: '1', target: '2' },
        { source: '2', target: '1' },
      ],
    });
  });
});
