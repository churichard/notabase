import { store } from 'lib/store';

describe('store', () => {
  it('works when IndexedDB is not available', async () => {
    expect(typeof indexedDB).toBe('undefined');

    store.getState().setIsSidebarOpen(false);
    store.persist.clearStorage();
    await store.persist.rehydrate();

    expect(store.getState().isSidebarOpen).toBe(false);
  });
});
