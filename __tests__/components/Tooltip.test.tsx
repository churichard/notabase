import { render, screen, act, fireEvent } from '@testing-library/react';
import Tooltip from 'components/Tooltip';

describe('Tooltip', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const renderTooltip = (touch?: boolean) =>
    render(
      <Tooltip content="Tooltip text" touch={touch}>
        <span>Target</span>
      </Tooltip>
    );

  it('shows on a long press and hides when the press ends', async () => {
    renderTooltip();
    const target = screen.getByText('Target');

    fireEvent.touchStart(target);
    await act(async () => {
      jest.advanceTimersByTime(499);
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Tooltip text');

    fireEvent.touchEnd(target);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('does not show on a short tap or a scroll', async () => {
    renderTooltip();
    const target = screen.getByText('Target');

    fireEvent.touchStart(target);
    fireEvent.touchEnd(target);
    fireEvent.touchStart(target);
    fireEvent.touchMove(target);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('ignores long presses when touch is off', async () => {
    renderTooltip(false);

    fireEvent.touchStart(screen.getByText('Target'));
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});
