// MentorIA design system (issue #17) — single import surface.
// Identity: ORIGINAL blue + vectorized owl, optimized; light + soft dark.
export { FONT, tokens, ThemeProvider, useTheme } from "./theme";
export { Icon, ICONS } from "./Icon";
export { default as Owl } from "./Owl";
export { default as Shell } from "./Shell";
export {
  Button, Card, Field, Input, Pill, Tag,
  ThemeToggle, RoleChip, Switch, BgShapes, Tabs,
} from "./components";
export { useMediaQuery, useIsMobile, MOBILE_Q } from "./useMediaQuery";
