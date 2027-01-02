import { useRouter } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import {
  describeLocalHostError,
  LOCAL_SAMPLE_LOGIN_HINT,
  validateSignInInput,
} from "@/lib/personal-helpers";
import { usePersonalSession } from "@/lib/personal-session";
import { colors, fonts, neutral, radii, spacing, textStyles, touchTarget } from "@/theme";

/**
 * Personal sign-in against the laptop local sample host. It is a sample sign-in, not the club's
 * official member system: the screen says so, shows the sample credential hint, disables the form
 * when EXPO_PUBLIC_SUPABASE_URL is missing and returns to the tabs after success.
 */
export default function SignInScreen() {
  const router = useRouter();
  const { configured, signIn } = usePersonalSession();
  const pinInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const handleSubmit = async () => {
    if (!configured || submitting) return;
    const validation = validateSignInInput(email, pin);
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    setError(null);
    setSubmitting(true);
    const result = await signIn(validation.email, validation.pin);
    setSubmitting(false);
    if (!result.ok) {
      setError(describeLocalHostError(result.error));
      return;
    }
    close();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Screen
        eyebrow="Personal sign-in"
        title="Sign in to TeeLine"
        headerAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sign in"
            onPress={close}
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        }
      >
        {!configured ? (
          <View style={styles.noticeCard}>
            <StatusPill label="Not configured" />
            <Text style={textStyles.cardTitle}>Laptop local host not configured</Text>
            <Text style={textStyles.bodyMuted}>
              This build has no laptop local host address. Set EXPO_PUBLIC_SUPABASE_URL to the
              laptop local host (for example http://192.168.1.142:54321), then restart or rebuild
              the app. Guest view still works.
            </Text>
            <ActionButton label="Back to guest view" onPress={close} />
          </View>
        ) : (
          <View style={styles.noticeCard}>
            <StatusPill label="Local sample host" />
            <Text style={textStyles.bodyMuted}>
              Sign in to the laptop-hosted sample club to see your personal tee-off, profile and
              scorecard. This is sample data on your laptop, not the official IGCC member system or
              live club data.
            </Text>
            <Text style={styles.hint} accessibilityLabel={LOCAL_SAMPLE_LOGIN_HINT} selectable>
              {LOCAL_SAMPLE_LOGIN_HINT}
            </Text>
          </View>
        )}

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (error) setError(null);
              }}
              editable={configured && !submitting}
              accessibilityLabel="Email address"
              accessibilityState={{ disabled: !configured || submitting }}
              placeholder="you@example.com"
              placeholderTextColor={colors.inkMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              returnKeyType="next"
              onSubmitEditing={() => pinInputRef.current?.focus()}
              style={[styles.input, !configured && styles.inputDisabled]}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>PIN</Text>
            <TextInput
              ref={pinInputRef}
              value={pin}
              onChangeText={(value) => {
                setPin(value);
                if (error) setError(null);
              }}
              editable={configured && !submitting}
              accessibilityLabel="PIN"
              accessibilityState={{ disabled: !configured || submitting }}
              placeholder="4-digit PIN"
              placeholderTextColor={colors.inkMuted}
              secureTextEntry
              keyboardType="number-pad"
              maxLength={8}
              textContentType="password"
              autoComplete="password"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmit();
              }}
              style={[styles.input, !configured && styles.inputDisabled]}
            />
          </View>

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            accessibilityState={{ disabled: !configured || submitting, busy: submitting }}
            disabled={!configured || submitting}
            onPress={() => {
              void handleSubmit();
            }}
            style={({ pressed }) => [
              styles.submitButton,
              (!configured || submitting) && styles.submitDisabled,
              pressed && configured && !submitting && styles.pressed,
            ]}
          >
            <Text style={styles.submitText}>{submitting ? "Signing in…" : "Sign in"}</Text>
          </Pressable>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  closeButton: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: spacing[1],
  },
  closeText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.goldOnForest,
  },
  pressed: {
    opacity: 0.85,
  },
  noticeCard: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.gold,
    padding: spacing[6],
    gap: spacing[3],
  },
  hint: {
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 22,
    color: colors.goldInk,
  },
  form: {
    marginTop: spacing[2],
    gap: spacing[4],
  },
  field: {
    gap: spacing[2],
  },
  label: {
    fontFamily: fonts.title,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
  input: {
    minHeight: 48,
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: neutral.line,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  inputDisabled: {
    opacity: 0.55,
  },
  error: {
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    backgroundColor: colors.goldSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.gold,
    padding: spacing[3],
  },
  submitButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[2],
    borderRadius: radii.pill,
    backgroundColor: colors.forest,
  },
  submitDisabled: {
    opacity: 0.55,
  },
  submitText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ivory,
  },
});
