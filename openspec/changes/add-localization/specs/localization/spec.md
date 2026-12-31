# Spec Delta

## Purpose

Lets every visitor use the app in Ukrainian or English, while everything people write stays exactly as they wrote it.

## ADDED Requirements

### Requirement: The app is available in Ukrainian and English
Every text the app itself shows SHALL be available in Ukrainian and in English, including screen reader labels, pop-ups, notices, errors, validation messages, game terms and permission descriptions. A screen SHALL never mix the two or show a text's internal name. The brand names "Meridian" and "New Heroes" and the headquarters' reply in the home page's "Signal check" are the only exceptions.

#### Scenario: Screen in Ukrainian
- **WHEN** a player with Ukrainian chosen opens their sheet
- **THEN** headings, stat names, buttons and the power reserve title and line are in Ukrainian, using the paper sheet's words

#### Scenario: Refusal in Ukrainian
- **WHEN** a player with Ukrainian chosen saves a sheet that someone else saved in the meantime
- **THEN** the message saying so is in Ukrainian, their unsaved input stays, and nothing is overwritten

#### Scenario: Form validation in Ukrainian
- **WHEN** a user with Ukrainian chosen submits a required field empty
- **THEN** the message under the field is in Ukrainian and nothing is saved

#### Scenario: Permissions in Ukrainian
- **WHEN** a user with Ukrainian chosen who may create campaigns opens the Account page
- **THEN** that permission is described in Ukrainian

### Requirement: First visit follows the browser
Until a language is chosen on a device, the app SHALL use the first of the browser's preferred languages that is Ukrainian or English, and English when neither is listed. Regional variants count as their language.

#### Scenario: Ukrainian browser
- **WHEN** a visitor whose browser prefers "uk-UA" opens the app for the first time
- **THEN** the app is in Ukrainian

#### Scenario: Ukrainian further down the list
- **WHEN** a visitor's browser prefers German, then Ukrainian, then English
- **THEN** the app is in Ukrainian

#### Scenario: Unsupported browser language
- **WHEN** a visitor's browser lists only German
- **THEN** the app is in English

### Requirement: Switching the language
Every screen SHALL offer a switch to the other language, to signed-in and signed-out visitors. Switching SHALL change the texts at once, without reloading, leaving the page or losing what was typed. The switch SHALL be named in the language it leads to.

#### Scenario: Signed-out visitor switches
- **WHEN** a signed-out visitor on the sign-in screen in English uses the switch
- **THEN** the same screen is shown in Ukrainian and the switch now offers English

#### Scenario: Switching keeps unsaved input
- **WHEN** a player types into the sheet edit form and then switches the language
- **THEN** the labels change, the typed text stays, and nothing is saved

### Requirement: The choice is remembered on the device
A chosen language SHALL be used on that browser for later visits, including after signing out, whatever the browser prefers. It SHALL NOT change the language on other devices. If the browser does not allow remembering, the choice SHALL last until the page is closed or reloaded.

#### Scenario: Choice survives a reload and sign-out
- **WHEN** a user with an English browser chooses Ukrainian, signs out and reloads
- **THEN** the app is in Ukrainian

#### Scenario: Another device is unaffected
- **WHEN** a user who chose Ukrainian on their phone signs in on a desktop with an English browser and no choice made there
- **THEN** the desktop shows English

#### Scenario: Browser refuses to remember
- **WHEN** a visitor whose browser blocks storage switches the language
- **THEN** the app changes language and keeps working

### Requirement: What people write is shown as written
Names, campaign names, sheet texts and reasons SHALL be shown exactly as written in either language, and SHALL be read aloud by screen readers in the language of their script, not the app's.

#### Scenario: English content in the Ukrainian app
- **WHEN** a user with Ukrainian chosen opens a sheet of a hero named "Sketch"
- **THEN** the name is shown as "Sketch" and is read as English

#### Scenario: Ukrainian content in the English app
- **WHEN** a user with English chosen opens a campaign named "Нові герої"
- **THEN** the name is shown as written and is read as Ukrainian

### Requirement: Numbers and times follow the language
Counts SHALL use the correct word forms of the chosen language, and times SHALL be written in its format.

#### Scenario: Ukrainian plural forms
- **WHEN** campaigns with 1, 2, 5 and 21 members are listed in Ukrainian
- **THEN** they read "1 учасник", "2 учасники", "5 учасників" and "21 учасник"

#### Scenario: Time format
- **WHEN** a user with Ukrainian chosen runs the home page's signal check
- **THEN** the time of the answer is written in the Ukrainian format

### Requirement: Both languages fit the screens
Every screen SHALL work in either language on a 360 px wide phone and on desktop, without sideways scrolling or cut-off actions. The Users screen keeps its desktop-only layout.

#### Scenario: Ukrainian on a phone
- **WHEN** the GM with Ukrainian chosen opens the header, the campaign screen and a sheet at 360 px
- **THEN** every label is readable and every action can be reached by touch
