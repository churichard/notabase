import { ReactNode } from 'react';
import { RenderElementProps } from 'slate-react';
import classNames from 'classnames';
import { ExternalLink } from 'types/slate';
import Tooltip from 'components/Tooltip';
import useIsPublish from 'utils/useIsPublish';

type ExternalLinkElementProps = {
  element: ExternalLink;
  children: ReactNode;
  attributes: RenderElementProps['attributes'];
  className?: string;
};

export default function ExternalLinkElement(props: ExternalLinkElementProps) {
  const { element, children, attributes, className } = props;
  const isPublish = useIsPublish();
  const linkClassName = classNames('link hover:underline', className);
  return (
    <Tooltip
      content={<span className="wrap-break-word">{element.url}</span>}
      side="bottom"
      align="start"
    >
      <a
        className={linkClassName}
        href={element.url}
        rel={isPublish ? 'nofollow ugc noopener noreferrer' : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          window.open(element.url, '_blank', 'noopener noreferrer');
        }}
        {...attributes}
      >
        {children}
      </a>
    </Tooltip>
  );
}
