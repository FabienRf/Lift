import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { haptics } from '@/features/feedback/haptics';
import { font, radius, spacing, useColors } from '@/theme';

import { Button } from './button';
import { Text } from './text';

const ITEM_HEIGHT = 48;
const VISIBLE_ROWS = 5;
const PAD_ROWS = Math.floor(VISIBLE_ROWS / 2);
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;

const MAX_MINUTES = 59;
const MAX_SECONDS = 59;
const MAX_DURATION_SECONDS = MAX_MINUTES * 60 + MAX_SECONDS;

const MINUTE_ITEMS = Array.from({ length: MAX_MINUTES + 1 }, (_, index) => index);
const SECOND_ITEMS = Array.from({ length: MAX_SECONDS + 1 }, (_, index) => index);

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function clampDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return Math.max(0, Math.min(MAX_DURATION_SECONDS, Math.round(seconds)));
}

function splitDuration(totalSeconds: number): { minutes: number; seconds: number } {
  const clamped = clampDuration(totalSeconds);
  return {
    minutes: Math.floor(clamped / 60),
    seconds: clamped % 60,
  };
}

function rowOpacity(distance: number): number {
  if (distance === 0) return 1;
  if (distance === 1) return 0.45;
  return 0.18;
}

interface WheelColumnProps {
  label: string;
  items: readonly number[];
  value: number;
  onChange: (next: number) => void;
}

function WheelColumn({ label, items, value, onChange }: WheelColumnProps) {
  const colors = useColors();
  const scrollRef = useRef<ScrollView>(null);
  const lastReported = useRef(value);

  const syncScroll = useCallback((target: number, animated: boolean) => {
    scrollRef.current?.scrollTo({ y: target * ITEM_HEIGHT, animated });
  }, []);

  useEffect(() => {
    lastReported.current = value;
  }, [value]);

  const commitOffset = useCallback(
    (offsetY: number) => {
      const index = Math.max(0, Math.min(items.length - 1, Math.round(offsetY / ITEM_HEIGHT)));
      const next = items[index] ?? 0;
      if (next !== lastReported.current) {
        lastReported.current = next;
        haptics.selection();
        onChange(next);
      }
    },
    [items, onChange],
  );

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    commitOffset(event.nativeEvent.contentOffset.y);
  };

  const handleScrollEndDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const velocityY = event.nativeEvent.velocity?.y ?? 0;
    if (Math.abs(velocityY) < 0.05) {
      commitOffset(event.nativeEvent.contentOffset.y);
    }
  };

  return (
    <View style={styles.column} accessibilityLabel={label}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        bounces={false}
        contentContainerStyle={styles.wheelContent}
        onLayout={() => syncScroll(value, false)}
        onMomentumScrollEnd={handleMomentumEnd}
        onScrollEndDrag={handleScrollEndDrag}
      >
        {items.map((item) => {
          const distance = Math.abs(item - value);
          const selected = distance === 0;
          return (
            <Pressable
              key={item}
              onPress={() => {
                syncScroll(item, true);
                if (item !== lastReported.current) {
                  lastReported.current = item;
                  haptics.selection();
                  onChange(item);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={`${padTwo(item)} ${label}`}
              accessibilityState={{ selected }}
              style={styles.wheelItem}
            >
              <Text
                style={[
                  styles.wheelDigit,
                  {
                    color: selected ? colors.text : colors.textSecondary,
                    opacity: rowOpacity(distance),
                  },
                ]}
              >
                {padTwo(item)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export interface DurationPickerModalProps {
  visible: boolean;
  title: string;
  message?: string;
  /** Current duration in seconds (clamped to 00:00..59:59). */
  value: number;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (seconds: number) => void;
}

/**
 * Picks a `MM:SS` duration up to `59:59` with two vertical drum wheels.
 *
 * The backdrop is a sibling of the card rather than an ancestor so touch
 * gestures on the `ScrollView` wheels never contend with a parent `Pressable`.
 */
export function DurationPickerModal({
  visible,
  title,
  message,
  value,
  confirmLabel = 'Save',
  onCancel,
  onConfirm,
}: DurationPickerModalProps) {
  const colors = useColors();
  const [draft, setDraft] = useState(() => splitDuration(value));
  const [seed, setSeed] = useState({ visible, value });

  if (seed.visible !== visible || seed.value !== value) {
    setSeed({ visible, value });
    if (visible) setDraft(splitDuration(value));
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable
          accessible={false}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onCancel}
        />

        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: colors.surfaceElevated }]}
        >
          <Text variant="subheading" accessibilityRole="header">
            {title}
          </Text>
          {message && (
            <Text variant="label" color="textSecondary">
              {message}
            </Text>
          )}

          <View style={styles.wheelsRow}>
            <WheelColumn
              label="minutes"
              items={MINUTE_ITEMS}
              value={draft.minutes}
              onChange={(minutes) => setDraft((current) => ({ ...current, minutes }))}
            />
            <Text style={[styles.colon, { color: colors.text }]}>:</Text>
            <WheelColumn
              label="seconds"
              items={SECOND_ITEMS}
              value={draft.seconds}
              onChange={(seconds) => setDraft((current) => ({ ...current, seconds }))}
            />
          </View>

          <View style={styles.actions}>
            <Button
              title="Cancel"
              accessibilityLabel={`Cancel, ${title}`}
              variant="ghost"
              onPress={onCancel}
              style={styles.action}
            />
            <Button
              title={confirmLabel}
              accessibilityLabel={`${confirmLabel}, ${title}`}
              onPress={() => onConfirm(draft.minutes * 60 + draft.seconds)}
              style={styles.action}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  wheelsRow: {
    height: WHEEL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    marginVertical: spacing.sm,
  },
  column: {
    width: 84,
    height: WHEEL_HEIGHT,
    overflow: 'hidden',
  },
  wheelContent: {
    paddingVertical: ITEM_HEIGHT * PAD_ROWS,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelDigit: {
    fontSize: 34,
    lineHeight: 40,
    ...font('medium'),
    fontVariant: ['tabular-nums'],
  },
  colon: {
    fontSize: 30,
    lineHeight: 36,
    ...font('medium'),
    paddingBottom: 2,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  action: {
    minWidth: 88,
  },
});
