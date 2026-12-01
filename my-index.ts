import { writeToProfile } from "karabiner.ts";
import { parameters, rules } from "./config.ts";
import { withRolloverFix } from "./rollover-fix.ts";

writeToProfile("Default profile", rules.map(withRolloverFix), parameters);
