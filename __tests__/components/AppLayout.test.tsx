import type { ContextType } from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { useRouter, type NextRouter } from 'next/router';
import { toast } from 'react-toastify';
import AppLayout from 'components/AppLayout';
import { PlanId } from 'constants/pricing';
import activeEditorsStore from 'lib/activeEditorsStore';
import { store } from 'lib/store';
import supabase from 'lib/supabase';
import supabaseMock from '__mocks__/supabase';
import { AuthContext } from 'utils/useAuth';
import notes from '__fixtures__/notes';
import { Subscription, SubscriptionStatus } from 'types/supabase';

describe('AppLayout', () => {
  const createAuth = (userId = '1') => ({
    isLoaded: true,
    user: {
      id: userId,
      app_metadata: {},
      user_metadata: {},
      aud: '',
      created_at: new Date().toISOString(),
    },
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
  });

  const mockRouter = (getRouter: () => Partial<NextRouter>) =>
    jest.mocked(useRouter).mockImplementation(
      () =>
        ({
          query: {},
          asPath: '',
          push: jest.fn(),
          ...getRouter(),
        }) as unknown as NextRouter
    );

  const renderAppLayout = () =>
    render(
      <AuthContext.Provider value={createAuth()}>
        <AppLayout>
          <div>Test</div>
        </AppLayout>
      </AuthContext.Provider>
    );

  beforeEach(() => {
    act(() => {
      store.getState().setNotes(notes);
    });
  });

  it('renders children', async () => {
    renderAppLayout();

    expect(screen.getByTestId('spinner')).toBeInTheDocument();
    expect(supabase.from).toHaveBeenCalledWith('notes');
    expect(supabaseMock.select).toHaveBeenCalledWith(
      'id, user_id, title, created_at, updated_at, visibility'
    );
    expect(supabaseMock.select).not.toHaveBeenCalledWith('*');

    expect(await screen.findByText('Test')).toBeInTheDocument();
  });

  it('shows one toast after a checkout while the user is loading', async () => {
    const toastSuccess = jest.spyOn(toast, 'success');
    const query = { checkout_session_id: '1', planId: PlanId.Pro };
    const router = { pathname: '/app', query, push: jest.fn() };
    jest
      .mocked(useRouter)
      .mockImplementation(() => router as unknown as NextRouter);
    const getLayout = (auth: ContextType<typeof AuthContext>) => (
      <AuthContext.Provider value={auth}>
        <AppLayout>
          <div>Test</div>
        </AppLayout>
      </AuthContext.Provider>
    );

    const { rerender } = render(
      getLayout({ ...createAuth(), isLoaded: false, user: null })
    );
    rerender(getLayout(createAuth()));

    expect(await screen.findByText('Test')).toBeInTheDocument();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    toastSuccess.mockRestore();
    mockRouter(() => ({ pathname: '/app' }));
  });

  describe('while the notes are loading', () => {
    const [note, otherNote] = Object.values(notes);
    const replace = jest.fn();
    let pathname: string;
    // Resolves each request for the notes, in the order they were made
    let resolveNotes: ((data: unknown[]) => Promise<void>)[];

    const getLayout = (userId?: string) => (
      <AuthContext.Provider value={createAuth(userId)}>
        <AppLayout>
          <div>Test</div>
        </AppLayout>
      </AuthContext.Provider>
    );

    beforeEach(() => {
      pathname = '/app/note/[noteId]';
      resolveNotes = [];
      replace.mockClear();
      mockRouter(() => ({ pathname, replace }));
      supabaseMock.order.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveNotes.push((data) => act(async () => resolve({ data })));
          })
      );
    });

    afterEach(() => {
      mockRouter(() => ({ pathname: '/app' }));
      supabaseMock.order.mockReset().mockReturnThis();
    });

    it('loads them once if the user object or the page changes', async () => {
      const { rerender } = render(getLayout());
      rerender(getLayout());
      pathname = '/app/graph';
      rerender(getLayout());

      expect(resolveNotes).toHaveLength(1);
      await resolveNotes[0]([note]);

      expect(await screen.findByText('Test')).toBeInTheDocument();
      expect(Object.keys(store.getState().notes)).toEqual([note.id]);
    });

    it("ignores the previous user's notes", async () => {
      const { rerender } = render(getLayout('1'));
      rerender(getLayout('2'));
      await resolveNotes[1]([note]);
      await resolveNotes[0]([otherNote]);

      expect(await screen.findByText('Test')).toBeInTheDocument();
      expect(Object.keys(store.getState().notes)).toEqual([note.id]);
    });

    it('loads the notes of the next user after the page has loaded', async () => {
      const { rerender } = render(getLayout('1'));
      await resolveNotes[0]([note]);
      expect(await screen.findByText('Test')).toBeInTheDocument();

      rerender(getLayout('2'));
      expect(screen.queryByText('Test')).not.toBeInTheDocument();
      await resolveNotes[1]([otherNote]);

      expect(await screen.findByText('Test')).toBeInTheDocument();
      expect(Object.keys(store.getState().notes)).toEqual([otherNote.id]);
    });

    it('keeps loading until /app has redirected to a note', async () => {
      pathname = '/app';
      const { rerender } = render(getLayout());
      await resolveNotes[0]([note, otherNote]);

      await waitFor(() =>
        expect(replace).toHaveBeenCalledWith(`/app/note/${note.id}`)
      );
      expect(screen.queryByText('Test')).not.toBeInTheDocument();

      pathname = '/app/note/[noteId]';
      rerender(getLayout());

      expect(await screen.findByText('Test')).toBeInTheDocument();
      expect(resolveNotes).toHaveLength(1);
    });
  });

  describe('when a note is updated on another device', () => {
    const [note] = Object.values(notes);

    const receiveUpdate = async () => {
      renderAppLayout();
      await screen.findByText('Test');
      act(() => {
        store.getState().setNotes(notes);
        store.getState().setLoadedNoteContent({ [note.id]: true });
        // This keeps the last open notes when the user goes to the graph page
        store.getState().setOpenNoteIds([note.id]);
      });

      const [, , onUpdate] = supabaseMock.on.mock.calls.findLast(
        ([, { event }]) => event === 'UPDATE'
      );
      act(() => onUpdate({ new: { ...note, title: 'Edited elsewhere' } }));
      return store.getState();
    };

    it('reloads the note the next time it is opened', async () => {
      const { notes, loadedNoteContent } = await receiveUpdate();

      expect(notes[note.id].title).toBe('Edited elsewhere');
      expect(loadedNoteContent[note.id]).toBe(false);
    });

    it('leaves the note alone if it is open', async () => {
      const closeNote = activeEditorsStore.markAsOpen(note.id);

      const { notes, loadedNoteContent } = await receiveUpdate();
      closeNote();

      expect(notes[note.id].title).toBe(note.title);
      expect(loadedNoteContent[note.id]).toBe(true);
    });
  });

  describe('subscription', () => {
    let setBillingDetailsSpy: jest.SpyInstance;

    const mockSubscription = (data: Partial<Subscription>) => {
      supabaseMock.maybeSingle.mockImplementation(() => ({ data }));
    };

    beforeEach(() => {
      setBillingDetailsSpy = jest.spyOn(store.getState(), 'setBillingDetails');
    });

    it('sets basic plan by default', async () => {
      renderAppLayout();

      await waitFor(() => {
        expect(supabaseMock.maybeSingle).toHaveBeenCalled();
      });

      await waitFor(() => {
        const billingDetails = store.getState().billingDetails;
        expect(billingDetails.planId).toBe(PlanId.Basic);
      });
    });

    it("sets the pro plan if the user is on pro, their subscription is active, and they haven't passed their current period end", async () => {
      mockSubscription({
        plan_id: PlanId.Pro,
        subscription_status: SubscriptionStatus.Active,
        current_period_end: new Date(Date.now() + 1000).toISOString(),
      });

      renderAppLayout();

      await waitFor(() => {
        expect(supabaseMock.maybeSingle).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(setBillingDetailsSpy).toHaveBeenCalled();
      });
      expect(store.getState().billingDetails.planId).toBe(PlanId.Pro);
    });

    it("sets the basic plan if the user is on pro, their subscription is inactive, and they haven't passed their current period end", async () => {
      mockSubscription({
        plan_id: PlanId.Pro,
        subscription_status: SubscriptionStatus.Inactive,
        current_period_end: new Date(Date.now() + 1000).toISOString(),
      });

      renderAppLayout();

      await waitFor(() => {
        expect(supabaseMock.maybeSingle).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(setBillingDetailsSpy).toHaveBeenCalled();
      });
      expect(store.getState().billingDetails.planId).toBe(PlanId.Basic);
    });

    it("sets the basic plan if the user is on pro, their subscription is active, and they've passed their current period end", async () => {
      mockSubscription({
        plan_id: PlanId.Pro,
        subscription_status: SubscriptionStatus.Active,
        current_period_end: new Date(Date.now() - 1000).toISOString(),
      });

      renderAppLayout();

      await waitFor(() => {
        expect(supabaseMock.maybeSingle).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(setBillingDetailsSpy).toHaveBeenCalled();
      });
      expect(store.getState().billingDetails.planId).toBe(PlanId.Basic);
    });

    it('sets the basic plan if the user is on basic', async () => {
      mockSubscription({
        plan_id: PlanId.Basic,
        subscription_status: SubscriptionStatus.Active,
        current_period_end: new Date(Date.now() + 1000).toISOString(),
      });

      renderAppLayout();

      await waitFor(() => {
        expect(supabaseMock.maybeSingle).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(setBillingDetailsSpy).toHaveBeenCalled();
      });
      expect(store.getState().billingDetails.planId).toBe(PlanId.Basic);
    });

    it('keeps the app loading until billing details are available', async () => {
      let resolveSubscription: (value: { data: Partial<Subscription> }) => void;
      const subscription = new Promise<{ data: Partial<Subscription> }>(
        (resolve) => {
          resolveSubscription = resolve;
        }
      );
      supabaseMock.maybeSingle.mockImplementation(() => subscription);

      renderAppLayout();

      await waitFor(() => {
        expect(supabaseMock.maybeSingle).toHaveBeenCalled();
      });
      expect(screen.getByTestId('spinner')).toBeInTheDocument();
      expect(screen.queryByText('Test')).not.toBeInTheDocument();

      resolveSubscription!({
        data: {
          plan_id: PlanId.Pro,
          subscription_status: SubscriptionStatus.Active,
          current_period_end: new Date(Date.now() + 1000).toISOString(),
        },
      });

      expect(await screen.findByText('Test')).toBeInTheDocument();
      expect(store.getState().billingDetails.planId).toBe(PlanId.Pro);
    });

    it('stays rendered when the user object identity changes, e.g. on token refresh', async () => {
      mockSubscription({
        plan_id: PlanId.Pro,
        subscription_status: SubscriptionStatus.Active,
        current_period_end: new Date(Date.now() + 1000).toISOString(),
      });

      const { rerender } = renderAppLayout();
      expect(await screen.findByText('Test')).toBeInTheDocument();

      // A token refresh produces a new user object with the same id
      rerender(
        <AuthContext.Provider value={createAuth()}>
          <AppLayout>
            <div>Test</div>
          </AppLayout>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Test')).toBeInTheDocument();
      expect(screen.queryByTestId('spinner')).not.toBeInTheDocument();
    });
  });
});
