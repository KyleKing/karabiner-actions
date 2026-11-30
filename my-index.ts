import { writeToProfile } from "karabiner.ts";
import { parameters, rules } from "./config.ts";
import { withRolloverFix } from "./rollover-fix.ts";

const useRolloverFix = process.env.KE_ROLLOVER_FIX === "1";

writeToProfile(
  "Default profile",
  useRolloverFix ? rules.map(withRolloverFix) : rules,
  parameters,
);
