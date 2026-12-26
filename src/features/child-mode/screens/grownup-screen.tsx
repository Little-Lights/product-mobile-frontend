import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { createCoinRequest, decideCoinRequest } from '@/api/endpoints/coins';
import { postOccurrence } from '@/api/endpoints/routine';
import { ApiError, messageFor } from '@/api/errors';
import { useToast } from '@/components/ui/toast';
import { Icon } from '@/components/ui/icon';
import { wordsFor } from '@/constants/profile-catalog';
import { CoinMark } from '@/features/today/components/coins-ui';
import { ChildOnly } from '@/features/child-mode/components/kit';
import { coinHold, earns, helpCode, markCoinCreated, occurrenceHelp, setCoinHelp, type HelpPick } from '@/features/child-mode/lib/hold';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function capital(word: string) {
  if (!word) return 'They';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const choices: { id: HelpPick; title: (pronouns: string | null | undefined) => string; detail: string }[] = [
  {
    id: 'self',
    title: (pronouns) => {
      if (pronouns === 'SHE') return 'None, she did it by herself';
      if (pronouns === 'THEY' || pronouns === 'OTHER' || pronouns === 'UNSAID') return 'None, they did it by themselves';
      return 'None, he did it by himself';
    },
    detail: 'Gets the by-himself bonus',
  },
  { id: 'little', title: () => 'A little help', detail: 'A reminder or a point' },
  { id: 'together', title: () => 'We did it together', detail: 'Hand over hand is fine too' },
];

export function ForAGrownUp() {
  const params = useLocalSearchParams<{ routineId?: string; itemId?: string; date?: string; title?: string; coins?: string; bonus?: string }>();
  const routineId = Number(one(params.routineId) ?? 0);
  const itemId = Number(one(params.itemId) ?? 0);
  const date = one(params.date) ?? '';
  const title = one(params.title) ?? 'this';
  const coins = Number(one(params.coins) ?? 0);
  const bonus = Number(one(params.bonus) ?? 0);
  const session = useSession();
  const child = session.activeChild;
  const childId = child?.id ?? 0;
  const hold = itemId > 0 && date ? coinHold(itemId, date) : { id: '', help: 'self' as HelpPick, created: false };
  const [help, setHelp] = useState<HelpPick>(hold.help);
  const [busy, setBusy] = useState(false);
  const layout = useLayout();
  const online = useOnline();
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const words = wordsFor(child?.pronouns, firstWord(child?.name));
  const who = firstWord(child?.name);
  const total = earns(coins, bonus, help);
  const gets = words.subject === 'they' ? 'get' : 'gets';

  function choose(next: HelpPick) {
    if (hold.created) return;
    setHelp(next);
    if (itemId > 0 && date) setCoinHelp(itemId, date, next);
  }

  async function give() {
    if (!childId || !itemId || !date || !hold.id) return;
    setBusy(true);
    try {
      await postOccurrence({
        child_id: childId,
        day_item_id: itemId,
        on_date: date,
        state: 'DONE',
        help: occurrenceHelp(help),
        win: help === 'self',
      });
      const created = await createCoinRequest({
        id: hold.id,
        child_id: childId,
        routine_id: routineId || undefined,
        day_item_id: itemId,
        on_date: date,
        help_choice: helpCode(help),
      });
      markCoinCreated(itemId, date);
      const paid = created.request.status === 'APPROVED' ? created : await decideCoinRequest(hold.id, {
        child_id: childId,
        decision: 'APPROVED',
        via: 'TABLET_HOLD',
      });
      void client.invalidateQueries({ queryKey: ['day', childId] });
      void client.invalidateQueries({ queryKey: ['coins', childId] });
      router.replace({
        pathname: '/child/coins',
        params: {
          earned: String(paid.request.earns),
          self: help === 'self' ? '1' : '0',
          from: firstWord(session.me?.profile.name),
        },
      });
    } catch (caught) {
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    } finally {
      setBusy(false);
    }
  }

  async function later() {
    if (!childId || !itemId || !date || !hold.id) {
      router.back();
      return;
    }
    setBusy(true);
    try {
      await createCoinRequest({
        id: hold.id,
        child_id: childId,
        routine_id: routineId || undefined,
        day_item_id: itemId,
        on_date: date,
        help_choice: helpCode(help),
      });
      markCoinCreated(itemId, date);
      router.replace('/child/day');
    } catch (caught) {
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ChildOnly>
      <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 8 }}>
        <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', flex: 1, paddingHorizontal: layout.pad }}>
          <View style={{ height: 52, flexDirection: 'row', alignItems: 'center' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close-x" size={20} color={parent.color.ink} />
            </Pressable>
            <Text style={{ flex: 1, textAlign: 'center', ...geist('600'), fontSize: 17, color: parent.color.ink }}>For a grown-up</Text>
            <View style={{ width: 44 }} />
          </View>
          {!online ? (
            <Text style={{ textAlign: 'center', fontFamily: fontFamily.geist400, color: parent.color.ink2, marginBottom: 8 }}>
              You're offline. Coins can be given when this phone is back online.
            </Text>
          ) : null}
          <ScrollView contentContainerStyle={{ paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
            <Text style={{ ...geist('600'), fontSize: 20, letterSpacing: -0.4, color: parent.color.ink, marginTop: 8 }}>
              {who ? `${who} says ${words.subject} did ${title.toLowerCase()}` : title}
            </Text>
            <Text style={{ marginTop: 4, fontFamily: fontFamily.geist400, fontSize: 14, color: parent.color.ink3 }}>Just now</Text>
            <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink, marginTop: 22 }}>
              {`How much help did ${words.subject} need?`}
            </Text>
            {choices.map((choice) => {
              const on = help === choice.id;
              const detail = choice.id === 'self' && bonus <= 0 ? 'On their own' : choice.id === 'self' ? selfBonus(child?.pronouns) : choice.detail;
              return (
                <Pressable
                  key={choice.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled: hold.created }}
                  disabled={hold.created}
                  onPress={() => choose(choice.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingHorizontal: 14,
                    paddingVertical: 14,
                    borderRadius: 18,
                    backgroundColor: '#FFFFFF',
                    borderWidth: on ? 1.5 : 1,
                    borderColor: on ? parent.color.ink : parent.color.border,
                    marginTop: 8,
                    minHeight: 62,
                  }}>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? parent.color.ink : 'transparent',
                      borderWidth: on ? 0 : 1.5,
                      borderColor: parent.color.border2,
                    }}>
                    {on ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#FFFFFF' }} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...geist('600'), fontSize: 16, letterSpacing: -0.3, color: parent.color.ink }}>{choice.title(child?.pronouns)}</Text>
                    <Text style={{ marginTop: 2, fontFamily: fontFamily.geist400, fontSize: 13.5, color: parent.color.ink3 }}>{detail}</Text>
                  </View>
                  {choice.id === 'self' && bonus > 0 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: parent.color.goldSoft, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.goldInk }}>{`+${bonus}`}</Text>
                      <Icon name="star-gold" size={14} color={parent.color.goldInk} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, backgroundColor: parent.color.goldSoft }}>
              <Text style={{ ...geist('500'), fontSize: 15, color: parent.color.goldInk }}>{`${capital(words.subject)} ${gets}`}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CoinMark size={22} />
                <Text style={{ ...geist('700'), fontSize: 17, color: '#5A3A0A' }}>{`${total} coins`}</Text>
              </View>
            </View>
            <Text style={{ marginTop: 12, fontFamily: fontFamily.geist400, fontSize: 13.5, lineHeight: 18, color: parent.color.ink3 }}>
              Coins are only ever added. Nothing is taken away on a hard day.
            </Text>
          </ScrollView>
          <View style={{ paddingBottom: Math.max(layout.insets.bottom, 8) }}>
            <HoldToGive label={`Hold to give ${total} coins`} disabled={!online || busy || total < 1} busy={busy} onDone={() => void give()} />
            <Pressable accessibilityRole="button" accessibilityLabel="Not now, the coins will wait" disabled={busy} onPress={() => void later()} style={{ height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
              <Text style={{ ...geist('500'), fontSize: 14.5, color: parent.color.ink2 }}>Not now, the coins will wait</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ChildOnly>
  );
}

function selfBonus(pronouns: string | null | undefined) {
  if (pronouns === 'SHE') return 'Gets the by-herself bonus';
  if (pronouns === 'THEY' || pronouns === 'OTHER' || pronouns === 'UNSAID') return 'Gets the by-themselves bonus';
  return 'Gets the by-himself bonus';
}

function HoldToGive({ label, onDone, disabled, busy }: { label: string; onDone: () => void; disabled?: boolean; busy?: boolean }) {
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  function start() {
    if (disabled || timer.current) return;
    const begun = Date.now();
    timer.current = setInterval(() => {
      const next = Math.min(1, (Date.now() - begun) / 1400);
      setProgress(next);
      if (next >= 1) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setProgress(0);
        onDone();
      }
    }, 40);
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Press and hold"
      disabled={disabled}
      onPressIn={start}
      onPressOut={stop}
      style={{ opacity: disabled ? 0.45 : 1 }}>
      <View style={{ height: 64, borderRadius: 32, backgroundColor: '#1B1815', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(progress * 100)}%`, backgroundColor: '#3A342C' }} />
        <Text style={{ ...geist('600'), fontSize: 17, color: '#FFFFFF' }}>{busy ? 'One moment' : label}</Text>
      </View>
    </Pressable>
  );
}
