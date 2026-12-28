# Detour

A travel companion that lives on your phone: where you are, where you sleep, what's nearby if you feel like it, and a book that fills itself. A web app for the iPhone Home Screen, hosted as plain files on GitHub Pages.

**There is no trip in this repository.** Bookings, hotels, dates, private pictures, photos, notes and voice clips come from a trip file you load on the phone, and stay there. There is no server, account, key or tracking. A content security policy stops the app from contacting anything but its own page.

## Put it on the phone

1. Open the site in Safari. Share, **Add to Home Screen**, then open it from there. (Safari and the Home Screen app don't share storage, so load the file in the Home Screen one.)
2. Save your trip file to Files, then choose it on the first screen.
3. Booked, the sliders icon, **Add to Calendar** for reminders.
4. Book, **Quick backup**, every couple of days. Deleting the app deletes the book.

## What it can't do

- Live flight data. That needs a server to keep a key secret. "Check it live" opens FlightAware; "It's changed" updates the app.
- Reminders can't follow a delay. Change the flight, then add a fresh set.
- Hotel positions are approximate, so distances are a straight-line guide. Sunrise and sunset ignore mountains.

## Work on it

`npm ci`, `npm run dev`. Pushing to `main` builds and publishes. `src/content` holds the places, lines and photo credits; `src/lib` the engine; `src/ui` the screens. Keep trip files in `private/`, which git ignores.

## Photos and fonts

Place photos come from Wikimedia Commons; authors and licences are listed in the app under Setup, Photos, and in `src/content/pics.ts`. Fonts: Archivo and ZCOOL QingKe HuangYou, SIL Open Font License.
