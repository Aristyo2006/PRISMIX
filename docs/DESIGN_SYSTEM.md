# Design System — PRISMIX Cloud Recall

## 1. Visual Language

PRISMIX Cloud Recall uses a restrained **neumorphic hardware-companion** design system with two first-class themes: **True Black Dark Mode** and **PRISMIX Studio Light Mode**.

### Core Rules
- Raised and inset neumorphic relief is applied selectively to panels, interactive buttons, and recessed input/readout wells.
- No glassmorphism, no neon glows, no decorative charts, and no oversized pill cards.
- Every interactive control provides explicit hover, active/pressed, disabled, and accessible `:focus-visible` ring states (never relying on shadows alone).

---

## 2. Extracted PRISMIX Studio Identity Tokens

Inspected from `AudioCore3/src/ui/theme/theme.h`, `AudioCore3/src/ui/theme/theme_model.cpp`, and `AudioCore3/assets/web/index.html`:

| PRISMIX Studio Source Token | Hex | Cloud Recall Role |
|---|---|---|
| Web UI `--chassis` | `#1A1B17` | Light Mode `--text-primary` / dark logo plate |
| Web UI `--panel` | `#24251F` | Light Mode secondary charcoal ink |
| Web UI `--text-primary` | `#ECEDE7` | Light Mode `--surface-1` (warm ivory panel) |
| Web UI `--knob-pointer` | `#F3F5EF` | Light Mode `--surface-2` (luminous raised control) |
| Web UI `--text-muted` | `#777A71` | Light Mode muted ink base |
| Web UI `--accent-cyan` / Logo SVG | `#38BDF8` / `#00D5E8` | Primary brand accent (contrast-adjusted `#0093A3` on light surfaces) |
| Web UI `--accent-secondary` | `#5EA8B6` | Secondary studio teal accent |
| `LexiconInspired` / Master Bronze | `#C6AE73` | Master / hardware bronze highlight |
| Functional Signals | `#22C55E` / `#F59E0B` / `#EF4444` | Active/running green, caution amber, mute/destructive red |

### Dual-Theme Token Table

| CSS Variable | True Black Dark (`[data-theme="dark"]`) | PRISMIX Studio Light (`[data-theme="light"]`) |
|---|---|---|
| `--background` | `#000000` | `#E6E7E1` |
| `--surface-1` | `#080808` | `#ECEDE7` |
| `--surface-2` | `#0D0D0D` | `#F3F5EF` |
| `--surface-3` | `#121212` | `#DCDDD6` |
| `--border-subtle` | `#1A1A1A` | `#CFD1C8` |
| `--border-strong` | `#282828` | `#B8BBB0` |
| `--text-primary` | `#F5F5F5` | `#1A1B17` |
| `--text-secondary` | `#999999` | `#4A4C43` |
| `--accent-primary` | `#00D5E8` | `#0093A3` |

---

## 3. User-Provided Brand Assets

Copied intact into `public/brand/` from the project root without destructive modification:
- `public/brand/logo-cloud.svg` — Official `Logo Cloud.svg` (`viewBox="0 0 2048 2048"`, Space Grotesk wordmark + PRISMIX prism mark).
- `public/brand/logo-mark.svg` — Official `Logo.svg` (`viewBox="0 0 2048 2048"`, compact prism emblem for collapsed navigation).
- `public/brand/oobe-background.jpg` — Official `Background.jpg` (`1920x1080`, 81 KB, shallow-DOF PRISMIX Studio console backdrop for OOBE).
