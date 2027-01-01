import { Ionicons } from '@expo/vector-icons';
import type { WeightUnit } from '@lift/shared';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '@/components/ui';
import { HIT_SLOP, radius, spacing, useColors } from '@/theme';

import { PlateCalculatorView } from './plate-calculator-view';

export interface PlateCalculatorModalProps {
  visible: boolean;
  targetKg: number | null;
  weightUnit: WeightUnit;
  onClose: () => void;
}

/**
 * Lightweight centered popup showing the plate breakdown for a selected set.
 */
export function PlateCalculatorModal({
  visible,
  targetKg,
  weightUnit,
  onClose,
}: PlateCalculatorModalProps) {
  const colors = useColors();

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable
          accessible={false}
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        >
          <Pressable
            accessible={false}
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: colors.surfaceElevated }]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.header}>
              <Text variant="subheading" accessibilityRole="header" style={styles.flex}>
                Plate calculator
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close plate calculator"
                hitSlop={HIT_SLOP}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.close,
                  pressed && { backgroundColor: colors.surfacePressed },
                ]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
              showsVerticalScrollIndicator={false}
            >
              <PlateCalculatorView
                initialTargetKg={targetKg}
                unit={weightUnit}
                autoFocusTarget={false}
              />
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
});
