import { useEffect, useState } from "react";
// React Native's own Text on purpose: the timer often sits INSIDE another text ("Push day ·
// 12:04 · 3 sets"), and nested native text inherits its parent's font and colour, where our
// Text would reset them to the body style.
// eslint-disable-next-line no-restricted-imports -- nested text must inherit its parent's style
import { Text, type TextStyle } from "react-native";
import { formatElapsed } from "./format";

// Shows time since the workout started, updated every second.
// It is ALWAYS computed from startedAt (not by counting ticks), so it is still right after
// the app was backgrounded or killed, when JavaScript timers don't run.
export function ElapsedTimer({ startedAt, style }: { startedAt: string; style?: TextStyle }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return <Text style={[{ fontVariant: ["tabular-nums"] }, style]}>{formatElapsed(now - Date.parse(startedAt))}</Text>;
}
