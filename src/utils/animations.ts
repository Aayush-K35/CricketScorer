import { Animated, Easing } from 'react-native';

// ─── Easing Curves ────────────────────────────────────────────────────────────

export const Ease = {
  /** Smooth spring-like overshoot — good for entrances */
  springOut: Easing.bezier(0.34, 1.56, 0.64, 1),
  /** iOS-style decelerate — good for slide-in from edges */
  decelerate: Easing.bezier(0.0, 0.0, 0.2, 1),
  /** Material-style accelerate — good for exits */
  accelerate: Easing.bezier(0.4, 0.0, 1, 1),
  /** Standard "ease in out" */
  standard: Easing.bezier(0.4, 0.0, 0.2, 1),
  /** Gentle bounce */
  bounce: Easing.bezier(0.175, 0.885, 0.32, 1.275),
};

// ─── Fade In ──────────────────────────────────────────────────────────────────

export const fadeIn = (
  anim: Animated.Value,
  duration = 350,
  delay = 0,
): Animated.CompositeAnimation =>
  Animated.timing(anim, {
    toValue: 1,
    duration,
    delay,
    easing: Ease.decelerate,
    useNativeDriver: true,
  });

// ─── Fade Out ─────────────────────────────────────────────────────────────────

export const fadeOut = (
  anim: Animated.Value,
  duration = 220,
  delay = 0,
): Animated.CompositeAnimation =>
  Animated.timing(anim, {
    toValue: 0,
    duration,
    delay,
    easing: Ease.accelerate,
    useNativeDriver: true,
  });

// ─── Slide + Fade In ──────────────────────────────────────────────────────────

export const slideUpFadeIn = (
  fadeAnim: Animated.Value,
  slideAnim: Animated.Value,
  { duration = 400, fromY = 30, delay = 0 } = {},
): Animated.CompositeAnimation =>
  Animated.parallel([
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration,
      delay,
      easing: Ease.decelerate,
      useNativeDriver: true,
    }),
    Animated.timing(slideAnim, {
      toValue: 0,
      duration,
      delay,
      easing: Ease.decelerate,
      useNativeDriver: true,
    }),
  ]);

// ─── Staggered Children Fade ─────────────────────────────────────────────────

export const staggerFadeIn = (
  anims: Animated.Value[],
  { duration = 350, stagger = 60, fromY = 20, delay = 0 } = {},
): Animated.CompositeAnimation =>
  Animated.stagger(
    stagger,
    anims.map((a) =>
      Animated.timing(a, {
        toValue: 1,
        duration,
        delay,
        easing: Ease.decelerate,
        useNativeDriver: true,
      }),
    ),
  );

// ─── Pulse Scale ─────────────────────────────────────────────────────────────

export const pulse = (
  anim: Animated.Value,
  toScale = 1.1,
  duration = 120,
): Animated.CompositeAnimation =>
  Animated.sequence([
    Animated.timing(anim, {
      toValue: toScale,
      duration,
      easing: Ease.springOut,
      useNativeDriver: true,
    }),
    Animated.timing(anim, {
      toValue: 1,
      duration: duration * 1.2,
      easing: Ease.standard,
      useNativeDriver: true,
    }),
  ]);

// ─── Score Pop ───────────────────────────────────────────────────────────────
/** Quick pop animation for score changes */
export const scorePop = (anim: Animated.Value): Animated.CompositeAnimation =>
  Animated.sequence([
    Animated.timing(anim, {
      toValue: 1.25,
      duration: 100,
      easing: Ease.springOut,
      useNativeDriver: true,
    }),
    Animated.timing(anim, {
      toValue: 1,
      duration: 200,
      easing: Ease.standard,
      useNativeDriver: true,
    }),
  ]);

// ─── Spring In ───────────────────────────────────────────────────────────────

export const springIn = (
  anim: Animated.Value,
  { friction = 8, tension = 100 } = {},
): Animated.CompositeAnimation =>
  Animated.spring(anim, {
    toValue: 1,
    friction,
    tension,
    useNativeDriver: true,
  });

// ─── Shake (error) ───────────────────────────────────────────────────────────

export const shake = (anim: Animated.Value): Animated.CompositeAnimation =>
  Animated.sequence([
    Animated.timing(anim, { toValue: 8, duration: 60, useNativeDriver: true }),
    Animated.timing(anim, { toValue: -8, duration: 60, useNativeDriver: true }),
    Animated.timing(anim, { toValue: 6, duration: 60, useNativeDriver: true }),
    Animated.timing(anim, { toValue: -4, duration: 60, useNativeDriver: true }),
    Animated.timing(anim, { toValue: 0, duration: 60, useNativeDriver: true }),
  ]);

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Reset animation value to 0 silently */
export const reset = (anim: Animated.Value, to = 0) => anim.setValue(to);

/** Useful transforms for AnimatedView */
export const transforms = {
  fadeSlideUp: (fade: Animated.Value, slide: Animated.Value, fromY = 24) => ({
    opacity: fade,
    transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [fromY, 0] }) }],
  }),
  scale: (anim: Animated.Value) => ({
    transform: [{ scale: anim }],
  }),
  scaleAndFade: (scale: Animated.Value, fade: Animated.Value) => ({
    opacity: fade,
    transform: [{ scale }],
  }),
};
