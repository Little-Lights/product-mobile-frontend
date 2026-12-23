import { Pressable, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { usePathname, useRouter, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Circle, Defs, RadialGradient, Stop, Svg } from 'react-native-svg';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const tabs: { href: string; label: string; icon: IconName; iconOn: IconName }[] = [
  { href: '/(tabs)/today', label: 'Today', icon: 'sun-morning-outline', iconOn: 'sun-afternoon-orange' },
  { href: '/(tabs)/learn', label: 'Learn', icon: 'lessons-book', iconOn: 'lessons-book-active' },
  { href: '/add', label: 'Add', icon: 'plus', iconOn: 'plus' },
  { href: '/(tabs)/care', label: 'Care', icon: 'help-hand-heart', iconOn: 'help-hand-heart' },
  { href: '/(tabs)/family', label: 'Family', icon: 'family-group', iconOn: 'family-group-active' },
];

export function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const layout = useLayout();
  const keyboard = useKeyboardState((state) => state.isVisible);
  const show =
    pathname === '/today' ||
    pathname === '/learn' ||
    pathname === '/care' ||
    pathname === '/family' ||
    pathname === '/profile' ||
    pathname.startsWith('/today/') ||
    pathname.startsWith('/learn/') ||
    pathname.startsWith('/care/') ||
    pathname.startsWith('/family/') ||
    pathname.startsWith('/profile/');
  const bare =
    pathname === '/today/story' ||
    pathname === '/today/recap' ||
    pathname.startsWith('/today/observations') ||
    pathname.startsWith('/today/routine/') ||
    pathname === '/learn/browse' ||
    pathname.startsWith('/learn/lesson') ||
    pathname.startsWith('/learn/together') ||
    pathname === '/learn/child-lessons' ||
    pathname === '/learn/progress' ||
    pathname.startsWith('/learn/progress/') ||
    pathname.startsWith('/care/');
  if (!show || keyboard || bare) return null;
  const bottom = Math.max(layout.insets.bottom - 10, 14);
  const width = layout.device === 'tablet' ? Math.min(520, layout.width - 28) : layout.width - 28;
  const active = (href: string) => {
    if (href.includes('add')) return false;
    const key = href.split('/').pop() ?? '';
    return pathname === `/${key}` || pathname.startsWith(`/${key}/`);
  };

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(245,242,236,0)', parent.color.bg]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 }}
      />
      <View
        style={{
          width,
          height: 74,
          marginBottom: bottom,
          borderRadius: 37,
          backgroundColor: 'rgba(255,255,255,0.97)',
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          paddingHorizontal: 4,
          ...shadow('tabBar'),
        }}>
        {tabs.map((tab) => {
          const on = active(tab.href);
          const careOn = on && tab.label === 'Care';
          if (tab.label === 'Add') {
            return (
              <Pressable
                key={tab.label}
                accessibilityRole="button"
                accessibilityLabel="Add"
                onPress={() => router.push('/add' as Href)}
                style={{ width: 62, alignItems: 'center', gap: 4, transform: [{ translateY: -15 }] }}>
                <View
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 30,
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow:
                      '0px 0px 0px 5px #FFFFFF, 0px 0px 0px 6px ' +
                      parent.color.border +
                      ', 0px 14px 24px -6px rgba(181,124,20,0.55)',
                  }}>
                  <Svg width={60} height={60} style={{ position: 'absolute' }}>
                    <Defs>
                      <RadialGradient id="addGold" cx="35%" cy="28%" r="80%">
                        <Stop offset="0" stopColor="#FFE6A8" />
                        <Stop offset="0.52" stopColor="#F6C866" />
                        <Stop offset="1" stopColor="#E7AC45" />
                      </RadialGradient>
                    </Defs>
                    <Circle cx={30} cy={30} r={30} fill="url(#addGold)" />
                  </Svg>
                  <View style={{ zIndex: 1 }}>
                    <Icon name="plus" size={26} color={parent.color.ink} />
                  </View>
                </View>
                <Text variant="tabLabel" style={{ marginTop: 5, fontFamily: 'Geist-SemiBold', color: parent.color.ink }}>
                  Add
                </Text>
              </Pressable>
            );
          }
          return (
            <Pressable
              key={tab.label}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: on }}
              onPress={() => router.navigate(tab.href as Href)}
              android_ripple={{ color: 'rgba(27,24,21,0.08)', borderless: true, radius: 28 }}
              style={{ width: 66, alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: 52,
                  height: 32,
                  borderRadius: 16,
                  overflow: 'hidden',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? parent.color.tabActivePill : 'transparent',
                }}>
                <Icon
                  name={on ? tab.iconOn : tab.icon}
                  size={24}
                  color={careOn ? parent.color.accent : on ? parent.color.ink : parent.color.tabInactive}
                />
              </View>
              <Text
                variant="tabLabel"
                style={{
                  color: careOn ? parent.color.accent : on ? parent.color.ink : parent.color.tabInactive,
                  fontFamily: on ? 'Geist-Bold' : 'Geist-Medium',
                  letterSpacing: -0.05,
                }}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
