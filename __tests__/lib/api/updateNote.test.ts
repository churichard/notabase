import updateNote from 'lib/api/updateNote';
import supabase from 'lib/supabase';

jest.mock('lib/supabase', () => ({
  __esModule: true,
  default: { from: jest.fn() },
}));

type Request = {
  update: { id: string; title?: string };
  finish: (response: unknown) => void;
};

describe('updateNote', () => {
  let requests: Request[];

  beforeEach(() => {
    requests = [];
    (supabase.from as jest.Mock).mockImplementation(() => {
      const query = {
        update: (update: Request['update']) => {
          requests.push({ update, finish: () => {} });
          return query;
        },
        eq: () => query,
        select: () => query,
        abortSignal: () => query,
        single: () =>
          new Promise((finish) => {
            requests[requests.length - 1].finish = finish;
          }),
      };
      return query;
    });
  });

  const flush = () => new Promise((resolve) => setTimeout(resolve));
  const getTitles = () => requests.map(({ update }) => update.title);

  it('sends updates to a note one at a time and in order', async () => {
    const updates = ['1', '2', '3'].map((title) =>
      updateNote({ id: 'a', title })
    );
    await flush();
    expect(getTitles()).toEqual(['1']);

    requests[0].finish({ data: null, error: { message: 'failed' } });
    await flush();
    expect(getTitles()).toEqual(['1', '2']);

    requests[1].finish({ data: null, error: null });
    await flush();
    requests[2].finish({ data: null, error: null });
    await Promise.all(updates);
    expect(getTitles()).toEqual(['1', '2', '3']);
  });

  it('sends updates to different notes at the same time', async () => {
    void updateNote({ id: 'b', title: 'b' });
    void updateNote({ id: 'c', title: 'c' });
    await flush();
    expect(getTitles()).toEqual(['b', 'c']);
  });
});
