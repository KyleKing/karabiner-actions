import { type BuildContext, type Rule, toSetVar } from "karabiner.ts";

type RuleBuilder = { build(context?: BuildContext): Rule };

// Remove, with KE_ROLLOVER_FIX, once https://github.com/pqrs-org/Karabiner-Elements/issues/4633 is fixed.
export function withRolloverFix(builder: RuleBuilder): RuleBuilder {
  return {
    build(context) {
      const rule = builder.build(context);
      return {
        ...rule,
        manipulators: rule.manipulators.map((m) =>
          m.type === "basic" && !m.to && (m.to_if_alone || m.to_if_held_down)
            ? // A tap-hold key only cancels an earlier key's to_if_alone if it emits an event.
              { ...m, to: [toSetVar("rollover_fix", 1)] }
            : m,
        ),
      };
    },
  };
}
