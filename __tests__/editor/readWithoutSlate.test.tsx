jest.mock('slate', () => {
  throw new Error('slate was loaded');
});
jest.mock('slate-react', () => {
  throw new Error('slate-react was loaded');
});
// The app's layout keeps track of the open editors, so it needs Slate
jest.mock('components/AppLayout', () => ({ getAppLayout: jest.fn() }));

describe('code that only reads notes', () => {
  it.each([
    ['search', () => import('utils/useNoteSearch')],
    ['tag search', () => import('utils/useTagSearch')],
    ['backlinks', () => import('components/editor/backlinks/Backlinks')],
    ['the graph', () => import('pages/app/graph')],
    ['export', () => import('editor/serialization/serialize')],
    ['published notes', () => import('pages/publish/[siteId]/note/[noteId]')],
  ])("doesn't load Slate for %s", async (_name, load) => {
    await expect(load()).resolves.toHaveProperty('default');
  });
});
