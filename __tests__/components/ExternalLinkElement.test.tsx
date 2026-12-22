import { fireEvent, render, screen } from '@testing-library/react';
import { RenderElementProps } from 'slate-react';
import ExternalLinkElement from 'components/editor/elements/ExternalLinkElement';
import nextRouterMock from '__mocks__/next-router';
import { ElementType, ExternalLink } from 'types/slate';

const element: ExternalLink = {
  id: 'link-1',
  type: ElementType.ExternalLink,
  url: 'https://example.com',
  children: [{ text: 'Example' }],
};

const renderLinkAt = (pathname: string, url = element.url) => {
  nextRouterMock.useRouter.mockImplementation(() => ({
    pathname,
    query: {},
    asPath: '',
    push: jest.fn(),
  }));
  render(
    <ExternalLinkElement
      element={{ ...element, url }}
      attributes={{} as RenderElementProps['attributes']}
    >
      Example
    </ExternalLinkElement>
  );
  return screen.getByText('Example');
};

describe('ExternalLinkElement', () => {
  it('sets rel on published pages', () => {
    expect(renderLinkAt('/publish/[siteId]/note/[noteId]')).toHaveAttribute(
      'rel',
      'nofollow ugc noopener noreferrer'
    );
  });

  it('does not set rel in the app', () => {
    expect(renderLinkAt('/app/note/[id]')).not.toHaveAttribute('rel');
  });

  it('opens a web link in a new tab', () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    fireEvent.click(renderLinkAt('/publish/[siteId]/note/[noteId]'));

    expect(open).toHaveBeenCalledWith(
      'https://example.com',
      '_blank',
      'noopener noreferrer'
    );
    open.mockRestore();
  });

  it('does not open a javascript: link', () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    const link = renderLinkAt(
      '/publish/[siteId]/note/[noteId]',
      'javascript:alert(1)'
    );
    fireEvent.click(link);

    expect(link).not.toHaveAttribute('href');
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });
});
