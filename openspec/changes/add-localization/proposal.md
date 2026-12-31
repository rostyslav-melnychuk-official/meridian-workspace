# Proposal

## Why

The group plays in Ukrainian and writes its heroes and lore in Ukrainian, but every button, label and message of the app is in English. Players should be able to use the app at the table in Ukrainian, with English still available.

Phase: 1 (character management). Phase 2 lore screens follow the same rules when they arrive.

## What Changes

- The whole app is available in Ukrainian and in English: screens, buttons, forms, error and validation messages, game terms and permission descriptions.
- A first visit follows the browser's preferred languages; English when neither language is among them.
- A language switch in the header, for signed-in and signed-out visitors. The choice is remembered on that device.
- Ukrainian game terms are the ones on the campaign's paper sheet ("Таран", "Резерв сили", "Коронні прийоми").
- What people write (names, sheet texts, later lore) is never translated.

Recommended choices that can still be changed before implementation:

- The language is remembered per device, not on the account. Nothing the app sends outside the browser needs to know it (no emails, no notifications).
- Addresses stay the same in both languages: a shared link opens in the reader's language.
- "Meridian" and "New Heroes" stay as they are, as a brand.

Out of scope: machine or manual translation of player or vault content; a third language; saving the choice to the account; language-specific addresses; Google's own sign-in screens; the headquarters' reply text in the home page's "Signal check"; the phase 2 wiki.

## Capabilities

### New Capabilities
- `localization`: which language the app is shown in, how it is chosen and remembered, what is translated and what is shown as written.

### Modified Capabilities
- `campaigns`: "Campaign screens work at the table" no longer requires English text.
- `character-sheets`: the sheet screens and power reserve lines follow the chosen language instead of being English.

## Impact

- Users: players, the GM and signed-out visitors.
- Screens: all of them (header, sign-in, account, users, home, campaigns, join, campaign, sheet, error pages).
- Existing capabilities: `campaigns` and `character-sheets` change as above. Access rules and sign-in behave as before.
- Ongoing: every later feature ships its texts in both languages.
