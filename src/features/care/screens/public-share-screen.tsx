import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getPublicShare, type PublicShareRead } from '@/api/endpoints/care-share';
import { ApiError } from '@/api/errors';
import { Avatar } from '@/components/ui/avatar';
import { CallPill, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function whenLabel(value: string | null | undefined): string {
  if (!value) return '';
  const when = new Date(value);
  if (Number.isNaN(when.getTime())) return '';
  return when.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function EndedShare() {
  const layout = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 24, paddingHorizontal: layout.pad }}>
      <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Little Lights</Text>
      <WhiteCard>
        <View style={{ padding: 20, marginTop: 16 }}>
          <Text style={{ ...geist('600'), fontSize: 11, letterSpacing: 0.8, color: parent.color.ink3 }}>LIGHTHOUSE</Text>
          <Text style={{ ...geist('700'), marginTop: 8, fontSize: 26, lineHeight: 32, color: parent.color.ink }}>
            This share link has ended
          </Text>
          <Text variant="t2" style={{ marginTop: 10, color: parent.color.ink2 }}>
            For privacy, no child or family details are shown here.
          </Text>
        </View>
      </WhiteCard>
      <View
        style={{
          marginTop: 16,
          minHeight: 48,
          borderRadius: 999,
          backgroundColor: parent.color.danger,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
        }}>
        <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.onPrimary, textAlign: 'center' }}>
          If this is an emergency, call 911 right away.
        </Text>
      </View>
    </View>
  );
}

function Chip({ children, danger }: { children: string; danger?: boolean }) {
  return (
    <View
      style={{
        minHeight: 32,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: danger ? parent.pill.red.bg : parent.color.surface2,
        justifyContent: 'center',
      }}>
      <Text style={{ ...geist('600'), fontSize: 13, color: danger ? parent.pill.red.fg : parent.color.ink }}>{children}</Text>
    </View>
  );
}

function Section({
  id,
  kicker,
  title,
  tint,
  children,
  onLayout,
}: {
  id: string;
  kicker: string;
  title: string;
  tint?: string;
  children: ReactNode;
  onLayout: (id: string, y: number) => void;
}) {
  return (
    <View
      onLayout={(event) => onLayout(id, event.nativeEvent.layout.y)}
      style={{ marginBottom: 12 }}>
      <WhiteCard tint={tint}>
        <View style={{ padding: 16 }}>
          <Text style={{ ...geist('700'), fontSize: 11, letterSpacing: 0.8, color: parent.color.ink3 }}>{kicker}</Text>
          <Text style={{ ...geist('700'), marginTop: 4, marginBottom: 10, fontSize: 18, color: parent.color.ink }}>{title}</Text>
          {children}
        </View>
      </WhiteCard>
    </View>
  );
}

function Pair({ title, detail }: { title: string; detail?: string }) {
  if (!title && !detail) return null;
  return (
    <View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: parent.color.border }}>
      {title ? <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{title}</Text> : null}
      {detail ? (
        <Text variant="small" style={{ marginTop: title ? 2 : 0, color: parent.color.ink2 }}>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

function ShareBody({ data }: { data: PublicShareRead }) {
  const layout = useLayout();
  const name = data.child.first_name.trim() || 'Child';
  const sections = data.sections ?? {};
  const about = asRecord(sections.about);
  const talks = asRecord(sections.talks);
  const medical = asRecord(sections.medical);
  const food = asRecord(sections.food);
  const calm = asRecord(sections.calm);
  const daily = asRecord(sections.daily);
  const medicines = asRecord(sections.medicines);
  const allergies = asRecord(sections.allergies);
  const seizure = asRecord(sections.seizure);
  const contacts = asList(medical.emergency_contacts).map(asRecord);
  const loves = asList(about.things_loved).map((item) => asText(asRecord(item).label) || asText(item)).filter(Boolean);
  const foods = asList(food.safe_foods)
    .map((item) => [asText(asRecord(item).name) || asText(item), asText(asRecord(item).note)].filter(Boolean).join(' · '))
    .filter(Boolean);
  const signs = asList(calm.signs).map((item) => asText(asRecord(item).label) || asText(item)).filter(Boolean);
  const phrases = asList(calm.try_saying).map((item) => asText(asRecord(item).phrase) || asText(item)).filter(Boolean);
  const meds = asList(medicines.medicines).map(asRecord).filter((row) => asText(row.name));
  const jumps = [
    Object.keys(medical).length ? { id: 'medical', label: 'Medical' } : null,
    Object.keys(about).length ? { id: 'about', label: 'About' } : null,
    Object.keys(talks).length ? { id: 'talks', label: 'Talks' } : null,
    Object.keys(food).length ? { id: 'food', label: 'Food' } : null,
    Object.keys(calm).length ? { id: 'calm', label: 'Calm' } : null,
    asList(daily.daily_care_and_aids).length ? { id: 'daily', label: 'Daily care' } : null,
    meds.length ? { id: 'medicines', label: 'Medicines' } : null,
    Object.keys(allergies).length ? { id: 'allergies', label: 'Allergies' } : null,
    Object.keys(seizure).length ? { id: 'seizure', label: 'Seizure' } : null,
  ].filter((item): item is { id: string; label: string } => Boolean(item));
  const scrollRef = useRef<{ scrollTo: (opts: { y: number; animated?: boolean }) => void } | null>(null);
  const offsets = useRef<Record<string, number>>({});
  const [jump, setJump] = useState(jumps[0]?.id ?? '');
  const age = typeof data.child.age === 'number' ? `Age ${data.child.age}` : '';
  const expires = whenLabel(data.expires_at);
  const subtitle = [age, data.recipient ? `Shared with ${data.recipient}` : '', expires ? `Until ${expires}` : '']
    .filter(Boolean)
    .join(' · ');

  const remember = (id: string, y: number) => {
    offsets.current[id] = y;
  };

  return (
    <ScrollView
      ref={scrollRef as never}
      style={{ flex: 1, backgroundColor: parent.color.bg }}
      contentContainerStyle={{
        maxWidth: 430,
        width: '100%',
        alignSelf: 'center',
        paddingTop: layout.insets.top + 16,
        paddingHorizontal: 16,
        paddingBottom: 40,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <Text style={{ ...geist('700'), fontSize: 16, letterSpacing: -0.3, color: parent.color.ink }}>Little Lights</Text>
        <View style={{ height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: parent.color.surface, borderWidth: 1, borderColor: parent.color.border, justifyContent: 'center' }}>
          <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.ink3 }}>View only</Text>
        </View>
      </View>

      <LinearGradient
        colors={['#FDF1E7', '#FCE7D8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 24, borderWidth: 1, borderColor: parent.color.border, padding: 18 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Avatar name={name} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 24, lineHeight: 28, color: parent.color.ink }}>{name}&apos;s Lighthouse</Text>
            <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
              {subtitle}
            </Text>
          </View>
        </View>
        {contacts.length ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {contacts.slice(0, 2).map((contact, index) => (
              <View key={`${asText(contact.name)}-${index}`} style={{ flex: 1 }}>
                <CallPill label={`Call ${asText(contact.name) || 'contact'}`} phone={asText(contact.phone)} filled={index === 0} />
              </View>
            ))}
          </View>
        ) : null}
      </LinearGradient>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
        {jumps.map((item) => {
          const on = jump === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                setJump(item.id);
                const y = offsets.current[item.id];
                if (typeof y === 'number') scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
              }}
              style={{
                height: 34,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: on ? parent.color.primary : parent.color.surface,
                borderWidth: 1,
                borderColor: on ? parent.color.primary : parent.color.border,
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('700'), fontSize: 13, color: on ? parent.color.onPrimary : parent.color.ink }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {Object.keys(medical).length ? (
        <Section id="medical" kicker="EMERGENCY" title="Medical & allergies" tint="#FDF1EE" onLayout={remember}>
          {asList(medical.allergies).map((item, index) => {
            const row = asRecord(item);
            return (
              <View key={`allergy-${index}`} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Chip danger>{asText(row.name)}</Chip>
                  {asText(row.severity) ? (
                    <Text style={{ ...geist('700'), fontSize: 13, color: parent.color.danger }}>{asText(row.severity)}</Text>
                  ) : null}
                </View>
                {asText(row.note) ? (
                  <Text variant="small" style={{ color: parent.color.ink2 }}>
                    {asText(row.note)}
                  </Text>
                ) : null}
              </View>
            );
          })}
          {asList(medical.emergency_steps).map((item, index) => (
            <Pair key={`step-${index}`} title={`${index + 1}. ${asText(asRecord(item).text) || asText(item)}`} />
          ))}
        </Section>
      ) : null}

      {Object.keys(about).length ? (
        <Section id="about" kicker="ABOUT" title={`About ${name}`} onLayout={remember}>
          {asText(about.bio) ? (
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              {asText(about.bio)}
            </Text>
          ) : null}
          {loves.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {loves.map((label) => (
                <Chip key={label}>{label}</Chip>
              ))}
            </View>
          ) : null}
          {asList(about.sensory_and_comfort).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`sensory-${index}`} title={asText(row.title)} detail={asText(row.detail)} />;
          })}
        </Section>
      ) : null}

      {Object.keys(talks).length ? (
        <Section id="talks" kicker="HOW THEY TALK" title={`How ${name} talks`} onLayout={remember}>
          {asList(talks.communication).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`talk-${index}`} title={asText(row.title)} detail={asText(row.detail)} />;
          })}
          {asList(talks.phrases).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`phrase-${index}`} title={asText(row.phrase)} detail={asText(row.meaning)} />;
          })}
          {asText(talks.talk_guidance) ? (
            <Text variant="small" style={{ marginTop: 8, color: parent.color.ink2 }}>
              {asText(talks.talk_guidance)}
            </Text>
          ) : null}
        </Section>
      ) : null}

      {Object.keys(food).length ? (
        <Section id="food" kicker="MEALS" title="Food & meals" onLayout={remember}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {foods.map((label) => (
              <Chip key={label}>{label}</Chip>
            ))}
          </View>
          {asList(food.mealtime_tips).map((item, index) => (
            <Pair key={`tip-${index}`} title={asText(asRecord(item).text) || asText(item)} />
          ))}
        </Section>
      ) : null}

      {Object.keys(calm).length ? (
        <Section id="calm" kicker="CALM" title="Calm plan" onLayout={remember}>
          {signs.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {signs.map((label) => (
                <Chip key={label}>{label}</Chip>
              ))}
            </View>
          ) : null}
          {asList(calm.what_helps).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`help-${index}`} title={asText(row.title)} detail={asText(row.detail)} />;
          })}
          {phrases.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {phrases.map((label) => (
                <Chip key={label}>{label}</Chip>
              ))}
            </View>
          ) : null}
          {asText(calm.please_dont) ? (
            <View style={{ marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: parent.color.dangerSoft }}>
              <Text style={{ ...geist('700'), fontSize: 11, letterSpacing: 0.8, color: parent.color.danger }}>PLEASE DON&apos;T</Text>
              <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
                {asText(calm.please_dont)}
              </Text>
            </View>
          ) : null}
        </Section>
      ) : null}

      {asList(daily.daily_care_and_aids).length ? (
        <Section id="daily" kicker="ROUTINE" title="Daily care" onLayout={remember}>
          {asList(daily.daily_care_and_aids).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`daily-${index}`} title={asText(row.title)} detail={asText(row.detail)} />;
          })}
        </Section>
      ) : null}

      {meds.length ? (
        <Section id="medicines" kicker="MEDICINES" title="Medicines" onLayout={remember}>
          {meds.map((row, index) => (
            <Pair
              key={`med-${index}`}
              title={asText(row.name)}
              detail={[asText(row.dose), asText(row.scheduled_time)].filter(Boolean).join(' · ')}
            />
          ))}
        </Section>
      ) : null}

      {Object.keys(allergies).length ? (
        <Section id="allergies" kicker="ALLERGIES" title="Allergies" tint="#FDF1EE" onLayout={remember}>
          {asList(allergies.allergies).map((item, index) => {
            const row = asRecord(item);
            return (
              <Pair
                key={`shared-allergy-${index}`}
                title={asText(row.name)}
                detail={[asText(row.severity), asText(row.note)].filter(Boolean).join(' · ')}
              />
            );
          })}
          {asList(allergies.conditions).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`condition-${index}`} title={asText(row.name)} detail={asText(row.note)} />;
          })}
        </Section>
      ) : null}

      {Object.keys(seizure).length ? (
        <Section id="seizure" kicker="SEIZURE" title="Seizure plan" tint="#FDF1EE" onLayout={remember}>
          {asText(seizure.banner_title) ? <Pair title={asText(seizure.banner_title)} detail={asText(seizure.banner_body)} /> : null}
          {asList(seizure.looks_like).map((item, index) => (
            <Pair key={`look-${index}`} title={asText(item)} />
          ))}
          {asList(seizure.steps).map((item, index) => {
            const row = asRecord(item);
            return <Pair key={`seizure-step-${index}`} title={`${index + 1}. ${asText(row.title)}`} detail={asText(row.detail)} />;
          })}
          {asText(seizure.medicine_location) ? <Pair title="Rescue medicine" detail={asText(seizure.medicine_location)} /> : null}
        </Section>
      ) : null}

      <Text variant="small" style={{ marginTop: 4, color: parent.color.ink3 }}>
        Private notes, documents and journey are never included in this link.
      </Text>
    </ScrollView>
  );
}

export function PublicShareScreen({ token }: { token: string }) {
  const query = useQuery({
    queryKey: ['public-share', token],
    queryFn: ({ signal }) => getPublicShare(token, signal),
    enabled: Boolean(token),
    retry: false,
  });

  if (!token || (query.error instanceof ApiError && (query.error.status === 410 || query.error.code === 'share_link_ended'))) {
    return <EndedShare />;
  }

  if (query.isError) {
    return (
      <View style={{ flex: 1, backgroundColor: parent.color.bg, padding: 24, justifyContent: 'center' }}>
        <Text style={{ ...geist('700'), fontSize: 20, color: parent.color.ink }}>This Lighthouse could not be opened</Text>
        <Text variant="t2" style={{ marginTop: 8, color: parent.color.ink2 }}>
          {query.error instanceof ApiError ? query.error.message : 'Please try the link again in a moment.'}
        </Text>
      </View>
    );
  }

  if (!query.data) {
    return (
      <View style={{ flex: 1, backgroundColor: parent.color.bg, padding: 24, justifyContent: 'center' }}>
        <Text variant="t2">Loading Lighthouse…</Text>
      </View>
    );
  }

  return <ShareBody data={query.data} />;
}
