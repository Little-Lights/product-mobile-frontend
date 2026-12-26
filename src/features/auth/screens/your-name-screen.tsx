import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { ApiError, messageFor } from '@/api/errors';
import { updateProfileName } from '@/api/endpoints/me';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { peekInvite } from '@/session/invite-hold';
import { finishHeldInvite } from '@/session/finish-invite';
import { useSession } from '@/providers/session-provider';
import { AuthBody, Paper } from '@/features/auth/components/auth-chrome';

export function YourNameScreen() {
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const joining = peekInvite();
  const [name, setName] = useState(session.me?.profile.name?.trim() || joining?.label || '');
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= 80;

  return (
    <Paper>
      <AuthBody
        band={196}
        title="What should we call you?"
        sub={joining ? 'This is the name the family will see.' : 'This is the name family members will see when you invite them.'}
        footer={
          <Button
            label="Continue"
            disabled={!valid || saving}
            loading={saving}
            onPress={() => {
              void (async () => {
                setSaving(true);
                try {
                  const profile = await updateProfileName(trimmed);
                  if (session.me) {
                    session.applyMe({
                      ...session.me,
                      profile: {
                        ...session.me.profile,
                        name: profile.name,
                        avatar_url: profile.avatar_url ?? session.me.profile.avatar_url,
                        referral_code: profile.referral_code ?? session.me.profile.referral_code,
                      },
                    });
                  }
                  if (peekInvite()) {
                    await finishHeldInvite(session);
                    router.replace('/(tabs)/today' as Href);
                  } else router.replace('/(setup)/privacy' as Href);
                } catch (caught) {
                  toast.show({
                    title: caught instanceof ApiError ? caught.message : messageFor('internal_error'),
                  });
                } finally {
                  setSaving(false);
                }
              })();
            }}
          />
        }>
        <TextField
          label="Your name"
          value={name}
          onChangeText={setName}
          autoFocus
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="done"
          maxLength={80}
        />
      </AuthBody>
    </Paper>
  );
}
