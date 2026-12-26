import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),

  // ---------------------------------------------------------------------------
  // Design tokens are not a style preference — they are the theming mechanism.
  //
  // A colour written as an arbitrary hex (bg-[#2F8E86]) compiles to a literal, so
  // that element silently stops following the palette and dark mode. The fp-*
  // utilities compile to var(--fp-*) and keep working. This rule exists because the
  // codebase had drifted to ~6,400 such literals, which is what made the theme
  // picker look broken: it was switching variables nothing read.
  //
  // Escape hatch: if a colour genuinely must not move (a printed document, a white
  // knob on a coloured track), add the token to globals.css or disable this rule on
  // the line with a comment saying why.
  // ---------------------------------------------------------------------------
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "warn",
        {
          selector:
            "Literal[value=/(?:^|\\s)(?:[a-z-]+:)*(?:bg|text|border|ring|divide|accent|from|via|to|fill|stroke|placeholder|outline|decoration|caret|shadow)(?:-[trblxyse])?-\\[#(?:2F8E86|25776F|E7F1F2|F7F8F8|111827|64748B|94A3B8|D9E2E3|E5EAEB|D95C5C|2F9E8F|4A90E2|F4A261)\\]/i]",
          message:
            "Use the design token utility (bg-fp-primary, text-fp-text-secondary, border-fp-border-light, …) instead of a hard-coded hex. A literal hex ignores the palette and dark mode. Tokens are defined in src/app/globals.css.",
        },
        {
          selector:
            "TemplateElement[value.raw=/(?:^|\\s)(?:[a-z-]+:)*(?:bg|text|border|ring|divide|accent|from|via|to|fill|stroke|placeholder|outline|decoration|caret|shadow)(?:-[trblxyse])?-\\[#(?:2F8E86|25776F|E7F1F2|F7F8F8|111827|64748B|94A3B8|D9E2E3|E5EAEB|D95C5C|2F9E8F|4A90E2|F4A261)\\]/i]",
          message:
            "Use the design token utility (bg-fp-primary, text-fp-text-secondary, border-fp-border-light, …) instead of a hard-coded hex. A literal hex ignores the palette and dark mode. Tokens are defined in src/app/globals.css.",
        },
      ],
    },
  },
]);

export default eslintConfig;
