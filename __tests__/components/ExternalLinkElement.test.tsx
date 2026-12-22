import { render, screen } from '@testing-library/react';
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

const renderLinkAt = (pathname: string) => {
  nextRouterMock.useRouter.mockImplementation(() => ({
    pathname,
    query: {},
    asPath: '',
    push: jest.fn(),
  }));
  render(
    <ExternalLinkElement
      element={element}
      attributes={{} as RenderElementProps['attributes']}
    >
      Example
    </ExternalLinkElement>
  );
  return screen.getByRole('link', { name: 'Example' });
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
});
