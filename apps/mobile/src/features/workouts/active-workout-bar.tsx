import { Ionicons } from '@expo/vector-icons';
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useSegments } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale, Text } from '@/components/ui';
import { db } from '@/db/client';
import { exercises, workoutExercises, workoutSets, workouts } from '@/db/schema';
import { haptics } from '@/features/feedback/haptics';
import { useTicker } from '@/hooks/use-ticker';
import { showAlert, showConfirm } from '@/store/dialog';
import { useTimer } from '@/store/timer';
import {
  PRESS_SCALE_SMALL,
  radius,
  spacing,
  stroke,
  TAB_BAR_CONTENT_HEIGHT,
  useColors,
  useLayout,
} from '@/theme';

import { discardWorkout } from './repository';
import { useOpenSession } from './use-open-session';

function formatPillElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}min`;
  return `${minutes}min ${String(seconds).padStart(2, '0')}s`;
}

/**
 * Floating pill anchored above the tab bar (or screen bottom) while a workout
 * is in progress on any screen outside the active workout editor itself.
 */
export function ActiveWorkoutBar() {
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const { isWide } = useLayout();
  const sessionOpen = useOpenSession();

  if (!sessionOpen || segments[0] !== '(tabs)') return null;

  const bottom = !isWide
    ? TAB_BAR_CONTENT_HEIGHT + insets.bottom + spacing.sm
    : insets.bottom + spacing.md;

  return <ActiveWorkoutPill bottom={bottom} />;
}

function ActiveWorkoutPill({ bottom }: { bottom: number }) {
  const colors = useColors();
  const discardingRef = useRef(false);

  const { data: activeRows = [] } = useLiveQuery(
    db
      .select({ id: workouts.id, name: workouts.name, startedAt: workouts.startedAt })
      .from(workouts)
      .where(and(isNull(workouts.finishedAt), isNull(workouts.deletedAt)))
      .orderBy(desc(workouts.startedAt))
      .limit(1),
  );

  const workout = activeRows[0];
  const workoutId = workout?.id ?? '';

  const { data: links = [] } = useLiveQuery(
    db
      .select({
        linkId: workoutExercises.id,
        name: exercises.name,
      })
      .from(workoutExercises)
      .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
      .where(and(eq(workoutExercises.workoutId, workoutId), isNull(workoutExercises.deletedAt)))
      .orderBy(asc(workoutExercises.position)),
    [workoutId],
  );

  const linkIds = links.map((link) => link.linkId);
  const linkKey = linkIds.join(',');

  const { data: sets = [] } = useLiveQuery(
    db
      .select({
        workoutExerciseId: workoutSets.workoutExerciseId,
        isCompleted: workoutSets.isCompleted,
      })
      .from(workoutSets)
      .where(
        and(
          inArray(workoutSets.workoutExerciseId, linkIds.length > 0 ? linkIds : ['__none__']),
          isNull(workoutSets.deletedAt),
        ),
      ),
    [linkKey],
  );

  const now = useTicker(1000, Boolean(workout));

  if (!workout) return null;

  const setsByLink = new Map<string, { total: number; open: number }>();
  for (const set of sets) {
    const entry = setsByLink.get(set.workoutExerciseId) ?? { total: 0, open: 0 };
    entry.total += 1;
    if (!set.isCompleted) entry.open += 1;
    setsByLink.set(set.workoutExerciseId, entry);
  }

  const currentExercise =
    links.find((link) => {
      const counts = setsByLink.get(link.linkId);
      return !counts || counts.total === 0 || counts.open > 0;
    }) ?? links[links.length - 1];

  const subtitle = currentExercise?.name ?? workout.name;
  const elapsed = formatPillElapsed((now - workout.startedAt.getTime()) / 1000);

  const handleResume = () => {
    haptics.selection();
    router.push('/workout/active');
  };

  const handleDiscard = () => {
    if (discardingRef.current) return;

    void (async () => {
      const confirmed = await showConfirm({
        title: 'Discard workout',
        message: 'This session will be deleted permanently.',
        confirmLabel: 'Discard',
      });
      if (!confirmed || discardingRef.current) return;

      discardingRef.current = true;
      try {
        await discardWorkout(workout.id);
        useTimer.getState().stopRest();
        haptics.destructive();
      } catch {
        haptics.rejected();
        void showAlert(
          'Could not discard',
          'The session is still open, and your sets are still here.',
        );
      } finally {
        discardingRef.current = false;
      }
    })();
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutDown.duration(140).reduceMotion(ReduceMotion.System)}
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom }]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          },
        ]}
      >
        <PressableScale
          onPress={handleResume}
          scaleTo={1}
          dimTo={0.75}
          accessibilityRole="button"
          accessibilityLabel="Resume workout in progress"
          style={styles.resumeArea}
        >
          <View style={[styles.circleButton, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="chevron-up" size={20} color={colors.text} />
          </View>
          <View style={styles.copy}>
            <View style={styles.topLine}>
              <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
              <Text variant="bodyMedium">Workout</Text>
              <Text variant="numeric" color="textSecondary" style={styles.elapsed}>
                {elapsed}
              </Text>
            </View>
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </PressableScale>

        <PressableScale
          onPress={handleDiscard}
          scaleTo={PRESS_SCALE_SMALL}
          accessibilityRole="button"
          accessibilityLabel="Discard workout"
          fill={colors.surfaceMuted}
          fillPressed={colors.surfacePressed}
          style={[styles.circleButton, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
        </PressableScale>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    alignItems: 'center',
    zIndex: 20,
  },
  pill: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    gap: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: stroke.outline,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  resumeArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minWidth: 0,
  },
  circleButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  elapsed: {
    marginLeft: 2,
  },
});
