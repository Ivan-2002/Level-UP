import { useWindowDimensions, View } from "react-native";
import { localDate, type Profile } from "@levelup/shared";
import { Avatar } from "@/components/Avatar";
import { Text } from "@/components/Text";
import { createStyles, useTheme } from "@/theme/use-theme";
import { homeLevel } from "@/features/progress/level-card";
import { playerLook } from "./avatar-look";
import { heroAvatarHeight } from "./avatar-sizes";
import { startingShapeLine } from "./starting-shape-line";
import { useAvatar } from "./use-avatar";

/**
 * The top of Home: the avatar (about 45% of the width, avatar-sizes.ts), the username and the level bar as ONE element, not a Card
 * (docs/ARCHITECTURE.md, "Avatar prototype": Home was a stack of identical cards with
 * nothing leading). The level numbers are the server's confirmed ones (profile.level):
 * workouts still waiting to sync don't move them. The avatar draws from the saved copy of
 * GET /v1/avatar at once, offline too, and redraws when it refreshes. While a body part's
 * starting-shape window is open, one quiet line under it says so (starting-shape-line.ts).
 */
export function AvatarHero({ userId, profile }: { userId: string; profile: Profile }) {
  const { data: avatar } = useAvatar(userId);
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { space } = useTheme();
  const level = homeLevel(profile);
  const height = heroAvatarHeight(width - 2 * space[4]); // Home's content is padded by space[4]
  const startingShape = startingShapeLine(avatar, localDate(new Date(), profile.timeZone));

  return (
    <View style={styles.top}>
      <View style={styles.hero}>
        <Avatar look={playerLook(avatar, profile)} height={height} stageName={profile.stage?.name} />
        <View style={styles.side}>
          <Text
            variant="display"
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {profile.username}
          </Text>
          <View accessible accessibilityLabel={level.accessibilityLabel} style={styles.level}>
            <Text variant="labelStrong" tone="purple">
              {level.title}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${level.fraction * 100}%` }]} />
            </View>
            <Text variant="caption" tone="inkMuted" tabular>
              {level.progressText}
            </Text>
          </View>
        </View>
      </View>
      {startingShape ? (
        <Text variant="caption" tone="inkMuted">
          {startingShape}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  top: { gap: t.space[2], paddingBottom: t.space[2] },
  hero: { flexDirection: "row", alignItems: "center", gap: t.space[4] },
  // The name and level sit beside the figure, level with its middle.
  side: { flex: 1, minWidth: 0, gap: t.space[3] },
  level: { gap: 6 },
  track: { height: 8, borderRadius: t.radius.pill, backgroundColor: t.colors.purpleSoft, overflow: "hidden" },
  fill: { height: 8, backgroundColor: t.colors.purple },
}));
