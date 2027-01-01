import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme';

export function Screen({ children, noScroll = false, style }: { children: React.ReactNode; noScroll?: boolean; style?: ViewStyle }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const content = noScroll ? (
    <View style={[{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }, style]}>{children}</View>
  ) : (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[{ paddingTop: insets.top, paddingBottom: 32 }, style]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
  return content;
}

export function Header({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 14, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 }}>{title}</Text>
        {subtitle ? <Text style={{ color: colors.textMuted, marginTop: 3, fontSize: 13 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme();
  return (
    <View style={[{
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    }, style]}>
      {children}
    </View>
  );
}

export function IconButton({ name, onPress, size = 20, badge }: {
  name: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  size?: number;
  badge?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <Ionicons name={name} size={size} color={colors.text} />
      {badge ? <View style={{ position: 'absolute', right: 8, top: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: '#E98A15' }} /> : null}
    </Pressable>
  );
}

export function RefreshButton({ onPress, loading = false, accessibilityLabel }: {
  onPress: () => void;
  loading?: boolean;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: loading, disabled: loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: loading ? 0.65 : 1,
      })}
    >
      {loading
        ? <ActivityIndicator size="small" color={colors.text} />
        : <Ionicons name="refresh-outline" size={20} color={colors.text} />}
    </Pressable>
  );
}

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const { colors } = useTheme();
  const styles = {
    neutral: { background: colors.primarySoft, color: colors.primary },
    success: { background: colors.successSoft, color: colors.success },
    warning: { background: colors.warningSoft, color: colors.warning },
    danger: { background: colors.dangerSoft, color: colors.danger },
  }[tone];
  return (
    <View style={{ backgroundColor: styles.background, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 }}>
      <Text style={{ color: styles.color, fontSize: 11, fontWeight: '800' }}>{label}</Text>
    </View>
  );
}

export function Row({ label, value, icon }: { label: string; value: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      {icon ? <Ionicons name={icon} size={18} color={colors.textMuted} style={{ marginRight: 10 }} /> : null}
      <Text style={{ flex: 1, color: colors.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

export function PrimaryButton({ title, onPress, danger = false }: { title: string; onPress: () => void; danger?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        height: 52,
        borderRadius: 16,
        backgroundColor: pressed ? (danger ? '#B42318' : colors.primaryStrong) : (danger ? colors.danger : colors.primary),
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>{title}</Text>
    </Pressable>
  );
}
