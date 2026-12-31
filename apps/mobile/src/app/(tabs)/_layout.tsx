import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router/js-tabs";
import { allGolferTabs, golferTabs } from "@/lib/golfer-tabs";
import { hasActiveRound } from "@/lib/round-context";
import { colors, fonts, neutral, touchTarget } from "@/theme";

/**
 * Golfer tab bar, mirroring the web golfer shell: forest bar, active tab in gold-on-forest,
 * inactive tabs in the muted on-forest tone, Geist labels at 11 px, every tab at least 44 px tall.
 * During an active round the context Score route replaces Course; both routes are always declared
 * here, and the one not in the bar is hidden with `href: null`.
 */
export default function TabsLayout() {
  const activeRound = hasActiveRound();
  const visibleRoutes = new Set(golferTabs(activeRound).map((tab) => tab.route));

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.goldOnForest,
        tabBarInactiveTintColor: neutral.onForestMuted,
        tabBarStyle: {
          backgroundColor: colors.forest,
          borderTopColor: colors.gold,
          borderTopWidth: 1,
        },
        tabBarItemStyle: {
          minHeight: touchTarget,
          paddingVertical: 4,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyStrong,
          fontSize: 11,
          lineHeight: 14,
        },
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.ivory },
      }}
    >
      {allGolferTabs.map((tab) => (
        <Tabs.Screen
          key={tab.route}
          name={tab.route}
          options={{
            title: tab.label,
            href: visibleRoutes.has(tab.route) ? undefined : null,
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={tab.icon}
                color={focused ? colors.goldOnForest : neutral.onForestMuted}
                size={size}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
