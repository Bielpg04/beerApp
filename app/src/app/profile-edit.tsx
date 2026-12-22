import { DeleteAccountButton, ExportDataButton } from '@/features/account';
import { signOut } from '@/features/auth';
import { forgetThisDevice } from '@/features/notifications';
import { usePostDraft } from '@/features/posts';
import { EditProfileScreen } from '@/features/profile';

export default function ProfileEdit() {
  return (
    <EditProfileScreen
      onSignOut={() => {
        // The draft lives on the device: the next person to sign in here must not inherit it.
        usePostDraft.getState().reset();
        // This device must stop getting the pushes of the account that leaves.
        void forgetThisDevice()
          .catch(() => undefined)
          .finally(() => void signOut());
      }}
      accountActions={
        <>
          <ExportDataButton />
          <DeleteAccountButton
            onDeleted={() => {
              // The server already deleted everything (push tokens included): just leave.
              usePostDraft.getState().reset();
              void signOut();
            }}
          />
        </>
      }
    />
  );
}
