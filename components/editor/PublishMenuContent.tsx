import { useCallback, useEffect, useState } from 'react';
import {
  IconAlertCircle,
  IconArrowUpCircle,
  IconCircleCheck,
} from '@tabler/icons-react';
import publishNestedNotes from 'lib/api/publishNestedNotes';
import updateNote from 'lib/api/updateNote';
import { Visibility, type Site } from 'types/supabase';
import { useStore } from 'lib/store';
import { useAuth } from 'utils/useAuth';
import Tooltip from 'components/Tooltip';
import supabase from 'lib/supabase';
import Spinner from 'components/Spinner';
import { CONTACT_EMAIL } from 'constants/contact';

type Props = {
  hasPublishingFeature: boolean;
  noteId: string;
  isNotePrivate: boolean;
  onClose: () => void;
};

export default function PublishMenuContent(props: Props) {
  const { hasPublishingFeature, noteId, isNotePrivate, onClose } = props;
  const { user } = useAuth();
  const openUpgradeModal = useStore((state) => state.openUpgradeModal);
  const onUpgradeClick = useCallback(() => {
    // Otherwise the popover would stay open under the modal
    onClose();
    openUpgradeModal('publish');
  }, [onClose, openUpgradeModal]);

  const [isNestedNotesInputChecked, setIsNestedNotesInputChecked] =
    useState<boolean>(false);

  const onPublishClick = useCallback(async () => {
    if (hasPublishingFeature) {
      if (isNestedNotesInputChecked) {
        await publishNestedNotes(noteId);
      } else {
        await updateNote({ id: noteId, visibility: Visibility.Public });
      }
    } else {
      onUpgradeClick();
    }
  }, [noteId, hasPublishingFeature, onUpgradeClick, isNestedNotesInputChecked]);

  const onUnpublishClick = useCallback(async () => {
    await updateNote({ id: noteId, visibility: Visibility.Private });
  }, [noteId]);

  const [site, setSite] = useState<Pick<Site, 'id' | 'suspended_at'> | null>(
    null
  );
  useEffect(() => {
    const fetchSite = async (userId: string) => {
      const { data } = await supabase
        .from('sites')
        .select('id, suspended_at')
        .eq('user_id', userId)
        .maybeSingle();

      if (data) {
        setSite(data);
      }
    };
    if (user?.id) {
      fetchSite(user.id);
    }
  }, [user?.id]);

  const publicUrl = `${window.location.protocol}//${window.location.host}/publish/${site?.id}/note/${noteId}`;

  if (hasPublishingFeature && !isNotePrivate && site === null) {
    return (
      <div className="flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (site?.suspended_at) {
    return (
      <div className="dark:text-white">
        <h1 className="text-center text-lg font-medium">Publish to the web</h1>
        <p className="mt-4 flex items-center">
          <IconAlertCircle
            size={20}
            className="shrink-0 text-yellow-600 dark:text-yellow-300"
          />
          <span className="ml-2">
            We suspended your published site, so nobody can see your published
            notes. If you think this is a mistake, email{' '}
            <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            .
          </span>
        </p>
      </div>
    );
  }

  if (isNotePrivate) {
    return (
      <div className="dark:text-white">
        <h1 className="text-center text-lg font-medium">Publish to the web</h1>
        <p className="mt-4">
          Publish a read-only version of this note to the web. It will be
          publicly accessible by anyone with the link.
        </p>
        <span className="mt-4 flex items-center">
          <input
            id="nestedNotesInput"
            type="checkbox"
            checked={isNestedNotesInputChecked}
            onChange={(e) => setIsNestedNotesInputChecked(e.target.checked)}
            className="mr-2 rounded-sm text-primary-500"
          />
          <label htmlFor="nestedNotesInput" className="cursor-pointer">
            Include all nested notes
          </label>
        </span>
        <Tooltip
          content="Get Notabase Pro to publish your notes on the web."
          disabled={hasPublishingFeature}
        >
          <button
            className="btn mt-4 flex w-full items-center justify-center px-4 py-2"
            onClick={onPublishClick}
          >
            {!hasPublishingFeature && (
              <IconArrowUpCircle size={18} className="mr-1 shrink-0" />
            )}
            {!hasPublishingFeature ? 'Upgrade to publish' : 'Publish to web'}
          </button>
        </Tooltip>
      </div>
    );
  } else if (hasPublishingFeature) {
    return (
      <div className="dark:text-white">
        <h1 className="text-center text-lg font-medium">Publish to the web</h1>
        <p className="mt-4 flex items-center">
          <IconCircleCheck
            size={20}
            className="text-primary-600 dark:text-primary-300"
          />
          <span className="ml-1">
            This page is live on the web. Share it with anyone!
          </span>
        </p>
        <input
          type="text"
          className="mt-4 block w-full rounded-sm border-gray-300 text-sm focus:ring-0 dark:bg-gray-800 dark:text-gray-200"
          value={publicUrl}
          disabled
        />
        <div className="mt-4 flex items-center">
          <button
            className="btn-secondary w-full px-4 py-1 text-center"
            onClick={onUnpublishClick}
          >
            Unpublish
          </button>
          <a
            className="btn ml-2 w-full px-4 py-1 text-center"
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View site
          </a>
        </div>
      </div>
    );
  } else {
    return (
      <div className="dark:text-white">
        <h1 className="text-center text-lg font-medium">Publish to the web</h1>
        <p className="mt-4 flex items-center">
          <IconAlertCircle
            size={20}
            className="shrink-0 text-yellow-600 dark:text-yellow-300"
          />
          <span className="ml-2">
            You don&apos;t have an active Notabase Pro subscription, so this
            note is{' '}
            <span className="font-medium">not live on the web anymore</span>.
            Please{' '}
            <button className="link" onClick={onUpgradeClick}>
              renew your subscription
            </button>{' '}
            to fix this.
          </span>
        </p>
      </div>
    );
  }
}
