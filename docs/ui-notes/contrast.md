# Contrast check — design tokens (step 1)

Checked 10 Dec 2026 with the WCAG 2.x relative-luminance formula (computed, not estimated).
Target: every text and background pair at 4.5:1 or more. Tokens are in [globals.css](/Users/hugohader/dev/munich-team-2-wt-muse-ui/app/globals.css).

| Text | Background | Ratio | Result |
|---|---|---|---|
| Ink `#14213D` | Paper `#FAF8F3` | 15.05:1 | Pass |
| Ink `#14213D` | Panel `#FFFFFF` | 15.97:1 | Pass |
| Muted `#5B6475` | Paper `#FAF8F3` | 5.61:1 | Pass |
| Muted `#5B6475` | Panel `#FFFFFF` | 5.96:1 | Pass |
| Accent `#1F3F8F` | Paper `#FAF8F3` | 9.14:1 | Pass |
| Accent `#1F3F8F` | Panel `#FFFFFF` | 9.70:1 | Pass |
| White `#FFFFFF` | Accent `#1F3F8F` (main button) | 9.70:1 | Pass |
| White `#FFFFFF` | Accent hover `#18306B` | 12.55:1 | Pass |
| Green `#1F6F43` | Paper `#FAF8F3` | 5.80:1 | Pass |
| Green `#1F6F43` | Panel `#FFFFFF` | 6.15:1 | Pass |
| Green `#1F6F43` | Met background `#E5F0E6` | 5.26:1 | Pass |
| Amber `#8A5A00` | Paper `#FAF8F3` | 5.58:1 | Pass |
| Amber `#8A5A00` | Panel `#FFFFFF` | 5.93:1 | Pass |
| Amber `#8A5A00` | Ask background `#FBF0D9` | 5.24:1 | Pass |
| Amber dark `#5C3D00` (notes body) | Ask background `#FBF0D9` | 8.75:1 | Pass |
| Red `#9B2C2C` | Paper `#FAF8F3` | 7.09:1 | Pass |
| Red `#9B2C2C` | Panel `#FFFFFF` | 7.53:1 | Pass |
| Red `#9B2C2C` | Miss background `#F8E3E1` | 6.12:1 | Pass |
| Ink `#14213D` | Accent-soft `#E9EDF6` | 13.62:1 | Pass |
| Muted `#5B6475` | Accent-soft `#E9EDF6` | 5.08:1 | Pass |

## Non-text colour

Rule `#D9D5C9` on paper `#FAF8F3` is 1.38:1. It is used only for hairline dividers and borders.
No information is carried by the rule alone, so the 4.5:1 text target does not apply to it.
Status is never shown by colour alone: every mark also carries a symbol and a word.

## Verdict

All text pairs pass 4.5:1. No token had to change.

## Red-team fix, 10 Dec 2026: inactive progress steps

The inactive steps in the header ("Profile", "Matrix" before you reach them) used `#B9BDC9` on paper `#FAF8F3`: **1.77:1, fail**.
They now use Muted `#5B6475` on paper: **5.61:1, pass** (same pair as the table above). The current step stays Ink, bold and underlined, so the three states still differ by weight and underline, not by colour alone.
