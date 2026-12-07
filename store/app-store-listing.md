# App Store Connect: what to paste where

## App information
- **Name** (must be unique on the App Store; "ClockIn" is almost certainly taken): e.g. `ClockIn – Shop Time Log`
- **Subtitle** (30 chars): `Auto-log when you arrive`
- **Category**: Productivity (secondary: Business)
- **Privacy Policy URL**: https://github.com/HiItsMe2117/ClockInClockOut-app/blob/main/PRIVACY.md
- **Age rating**: answer "None" to everything → 4+

## App Privacy (the "nutrition label")
- "Do you or your third-party partners collect data from this app?" → **No, we do not collect data from this app.**
  (Everything stays on the device. Nothing is sent to a server.)

## Description
Forget to clock in? ClockIn keeps a private backup log of when you actually got to work and when you got back,
so you can fix your timesheet with the real times.

Save your shop (or any place) once. ClockIn notices when you arrive and when you come back, even with the app closed
and the phone in your pocket, and reminds you to clock in.

• Arrived = your first arrival each day. Back = your last return after leaving. A midday run for supplies won't end your day early.
• Week and month history with totals, so you can catch missed punches at a glance.
• Tap any time to fix it, or log one by hand.
• Share a week or month as text, or export everything as a spreadsheet.
• Add other places like home or the gym to log your comings and goings there too.

100% private: no account, no sign-up, no server. Everything stays on your phone.

ClockIn is a personal log, not an official time clock.

## Keywords (100 chars)
`timesheet,time log,clock in,work hours,geofence,arrival,shift,job site,hours tracker,attendance`

## Promotional text (optional, 170 chars)
Never lose track of when you got to work. ClockIn logs your arrival and return automatically and privately, so fixing your timesheet takes seconds.

## App Review: Notes
ClockIn requires no login. All data is stored locally on the device; there is no server.

Background location: ClockIn uses region monitoring (geofencing via CLLocationManager startMonitoring(for:)) on places
the user saves, so it can record the time they arrive at or leave their workplace while the app is closed. It does not
use continuous location updates and never records a route. "Always" permission is needed only for this; the app
explains this before the system prompt and shows a warning card if it isn't granted.

How to test:
1. Open the app and enter any name.
2. Tap "Add my shop", then "Put pin where I'm standing", then Save.
3. On Today, switch on "Automatic logging" and allow location "Always".
4. To see a logged arrival without travelling: tap "Log arrival now" on Today (or walk out of and back into the zone,
   about 150 m around the pin).
5. History shows the week/month views; tap a time to edit it.

## Screenshots
Required: 6.9" iPhone set (an iPhone 16 Plus/Pro Max screenshot, 1290 × 2796, is accepted).
Suggested: Today (with a logged day), History → Month, a place on the map, the Me tab.
