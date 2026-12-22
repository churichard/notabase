import { Editor, Path } from 'slate';
import { v4 as uuidv4 } from 'uuid';
import { toast } from 'react-toastify';
import { insertImage } from 'editor/formatting';
import { isUrl } from 'utils/url';
import imageExtensions from 'utils/image-extensions';
import supabase from 'lib/supabase';
import { store } from 'lib/store';
import { PlanId } from 'constants/pricing';
import { MAX_IMAGE_SIZE, UPLOADABLE_IMAGE_TYPES } from 'constants/uploads';

const withImages = (editor: Editor) => {
  const { insertData } = editor;

  editor.insertData = (data) => {
    const text = data.getData('text/plain');
    const { files } = data;

    // TODO: there is a bug on iOS Safari where the files array is empty
    // See https://github.com/ianstormtaylor/slate/issues/4491
    if (files && files.length > 0) {
      for (const file of files) {
        const [mime] = file.type.split('/');
        if (mime === 'image') {
          uploadAndInsertImage(editor, file);
        } else {
          toast.error('Only images can be uploaded.');
        }
      }
    } else if (isImageUrl(text)) {
      insertImage(editor, text);
    } else {
      insertData(data);
    }
  };

  return editor;
};

const isImageUrl = (url: string) => {
  if (!url || !isUrl(url)) {
    return false;
  }
  const ext = new URL(url).pathname.split('.').pop();
  if (ext) {
    return imageExtensions.includes(ext);
  }
  return false;
};

export const uploadAndInsertImage = async (
  editor: Editor,
  file: File,
  path?: Path
) => {
  const signedUrl = await uploadImage(file);
  if (signedUrl) insertImage(editor, signedUrl, path);
};

export const uploadImage = async (file: File): Promise<string | null> => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) {
    return null;
  }

  // Enforce upload limits
  const planId = store.getState().billingDetails.planId;

  if (planId === PlanId.Basic) {
    toast.error(
      'Image uploads are only available on the Pro plan. Upgrade to upload images.'
    );
    store.getState().openUpgradeModal('image-upload');
    return null;
  } else if (file.size > MAX_IMAGE_SIZE) {
    toast.error(
      'Your image is over the 20 MB limit. Please upload a smaller image.'
    );
    return null;
  } else if (!UPLOADABLE_IMAGE_TYPES.includes(file.type)) {
    toast.error(
      "This image type isn't supported. Please upload a PNG, JPEG, GIF or WebP."
    );
    return null;
  }

  const uploadingToast = toast.info('Uploading image, please wait...', {
    autoClose: false,
    closeButton: false,
    draggable: false,
  });
  const key = `${user.id}/${uuidv4()}.png`;
  const { error: uploadError } = await supabase.storage
    .from('user-assets')
    .upload(key, file, { upsert: false });

  if (uploadError) {
    toast.dismiss(uploadingToast);
    toast.error(uploadError.message);
    return null;
  }

  const expiresIn = 60 * 60 * 24 * 365 * 100; // 100 year expiry
  const { data, error: signedUrlError } = await supabase.storage
    .from('user-assets')
    .createSignedUrl(key, expiresIn);
  const signedUrl = data?.signedUrl;

  toast.dismiss(uploadingToast);
  if (signedUrl) {
    return signedUrl;
  } else if (signedUrlError) {
    toast.error(signedUrlError.message);
  } else {
    toast.error(
      'There was a problem uploading your image. Please try again later.'
    );
  }
  return null;
};

export default withImages;
