# Detour

A travel companion that lives on your phone: where you are, where you sleep, what's nearby if you feel like it, and a book that fills itself. A web app for the iPhone Home Screen, hosted as plain files on GitHub Pages.

**There is no trip in this repository.** Bookings, hotels, dates, private pictures, photos, notes and voice clips come from a trip file you load on the phone, and stay there. There is no server of ours, no account and no tracking. A content security policy stops the app from contacting anything but GitHub.

## Put it on the phone

1. Open the site in Safari. Share, **Add to Home Screen**, then open it from there. (Safari and the Home Screen app don't share storage, so load the file in the Home Screen one.)
2. Save your trip file to Files, then choose it on the first screen.
3. Booked, the sliders icon, **Add to Calendar** for reminders.
4. Book, **Quick backup**, every couple of days. Deleting the app deletes the book.

## Live flights

A scheduled job in this repository (`.github/workflows/live.yml`) asks [VariFlight](https://ai.variflight.com) about your flights and leaves the answer, encrypted, on a branch called `live`. Only the phone that made the setup code can read it. Changes also go straight to the phone as an alert, and the alert carries the new times.

Two repository secrets, both added by you (Settings, Secrets and variables, Actions):

- `VARIFLIGHT_KEY`: a VariFlight AI Open Platform key. Free to make, no card.
- `TRIP`: the code the app gives you in Setup, Live flights. It holds flight numbers, airports, dates, sleeping hours and the key to the answers. Treat it like a password.

Then Actions, Live flights, **Run workflow**. A test alert says it works. The job never prints anything about the trip, and switches itself off after the last flight.

A new VariFlight account comes with 100 lookups, once. The job plans about nine per flight, closer together as departure nears, asks again when a flight is overdue, keeps some back for every flight still to come, and stops at 98. GitHub starts scheduled jobs when it can, often some minutes late; from four hours before a flight the job stays awake.

## What it can't do

- Calendar reminders stay at ticket times. Live flights tell you if something moves; "It's changed" lets you type it in.
- Hotel positions are approximate, so distances are a straight-line guide. Sunrise and sunset ignore mountains.

## Work on it

`npm ci`, `npm run dev`. Pushing to `main` builds and publishes (Settings, Pages, Source: GitHub Actions). `src/content` holds the places, lines and photo credits; `src/lib` the engine; `src/ui` the screens; `live` the flight job. Keep trip files in `private/`, which git ignores.

## Photos and fonts

Place photos come from Wikimedia Commons; authors and licences are listed in the app under Setup, Photos, and in `src/content/pics.ts`. Fonts: Archivo and ZCOOL QingKe HuangYou, SIL Open Font License.
