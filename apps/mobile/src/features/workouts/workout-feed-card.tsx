import { Ionicons } from '@expo/vector-icons';
import { formatDurationShort, formatVolume, type WeightUnit } from '@lift/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Divider, PressableScale, Text } from '@/components/ui';
import { ExerciseThumbnail } from '@/features/exercises/exercise-thumbnail';
import { haptics } from '@/features/feedback/haptics';
import { showDialog } from '@/store/dialog';
import { HIT_SLOP, PRESS_SCALE_SMALL, radius, spacing, useColors } from '@/theme';

import type { WorkoutFeedItem } from './repository';

const PREVIEW_LIMIT = 3;

export interface WorkoutFeedCardProps {
  workout: WorkoutFeedItem;
  weightUnit: WeightUnit;
  onDelete: (workout: WorkoutFeedItem) => void;
}

/**
 * Scrollable feed card for a completed workout, showing session totals and the
 * first three exercises with a shortcut into the full detail screen.
 */
export function WorkoutFeedCard({ workout, weightUnit, onDelete }: WorkoutFeedCardProps) {
  const colors = useColors();

  const dateLabel = workout.startedAt.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const preview = workout.exercises.slice(0, PREVIEW_LIMIT);
  const remaining = workout.exercises.length - preview.length;

  const openWorkout = () => {
    router.push({ pathname: '/workout/[id]', params: { id: workout.id } });
  };

  const openMenu = () => {
    haptics.selection();
    void showDialog({
      title: workout.name,
      actions: [
        { label: 'Open workout', onPress: openWorkout },
        {
          label: 'Edit workout',
          onPress: () =>
            router.push({ pathname: '/workout/edit/[id]', params: { id: workout.id } }),
        },
        {
          label: 'Delete workout',
          style: 'destructive',
          onPress: () => onDelete(workout),
        },
        { label: 'Cancel', style: 'cancel' },
      ],
    });
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        onPress={openWorkout}
        accessibilityRole="button"
        accessibilityLabel={`${workout.name}, ${dateLabel}`}
        style={({ pressed }) => [styles.body, pressed && { opacity: 0.85 }]}
      >
        <View style={styles.headerRow}>
          <Text variant="caption" color="textTertiary" numberOfLines={1} style={styles.flex}>
            {dateLabel}
          </Text>
          <PressableScale
            scaleTo={PRESS_SCALE_SMALL}
            hitSlop={HIT_SLOP}
            onPress={openMenu}
            accessibilityRole="button"
            accessibilityLabel={`Options for ${workout.name}`}
            style={styles.menuButton}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textTertiary} />
          </PressableScale>
        </View>

        <Text variant="subheading" numberOfLines={2}>
          {workout.name}
        </Text>

        <View style={styles.metrics}>
          <View style={styles.metric}>
            <Text variant="caption" color="textTertiary">
              Time
            </Text>
            <Text variant="bodyMedium">
              {formatDurationShort(workout.durationSeconds ?? 0)}
            </Text>
          </View>
          <View style={styles.metric}>
            <Text variant="caption" color="textTertiary">
              Volume
            </Text>
            <Text variant="bodyMedium">
              {formatVolume(workout.totalVolumeKg, weightUnit)}
            </Text>
          </View>
          {workout.prCount > 0 && (
            <View style={styles.metric}>
              <Text variant="caption" color="textTertiary">
                Records
              </Text>
              <View style={styles.recordValue}>
                <Ionicons name="trophy" size={14} color={colors.record} />
                <Text variant="bodyMedium">{workout.prCount}</Text>
              </View>
            </View>
          )}
        </View>

        {preview.length > 0 && (
          <>
            <Divider style={styles.divider} />
            <View style={styles.exercises}>
              {preview.map((exercise) => (
                <View key={exercise.id} style={styles.exerciseRow}>
                  <ExerciseThumbnail
                    name={exercise.name}
                    url={exercise.thumbnailUrl}
                    size={40}
                    style={styles.avatar}
                  />
                  <Text variant="bodyMedium" numberOfLines={2} style={styles.exerciseLabel}>
                    {`${exercise.setCount} ${exercise.setCount === 1 ? 'set' : 'sets'} ${exercise.name}`}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        {remaining > 0 && (
          <Text variant="caption" color="textTertiary" align="center" style={styles.more}>
            {`See ${remaining} more ${remaining === 1 ? 'exercise' : 'exercises'}`}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  body: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  menuButton: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metrics: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xxl,
    marginTop: spacing.xs,
  },
  metric: {
    gap: 2,
  },
  recordValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  divider: {
    marginVertical: spacing.xs,
  },
  exercises: {
    gap: spacing.md,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    borderRadius: 20,
  },
  exerciseLabel: {
    flex: 1,
  },
  more: {
    marginTop: spacing.xs,
  },
});
