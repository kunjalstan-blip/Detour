# Detour

A travel companion that lives on your phone: where you are, where you sleep, what's nearby if you feel like it, and a book that fills itself. A web app for the iPhone Home Screen, hosted as plain files on GitHub Pages.

**There is no trip in this repository.** Bookings, hotels, dates, private pictures, photos, notes and voice clips come from a trip file you load on the phone, and stay there. There is no server of ours, no account and no tracking. A content security policy stops the app from contacting anything but GitHub.

## Put it on the phone

1. Open the site in Safari. Share, **Add to Home Screen**, then open it from there. (Safari and the Home Screen app don't share storage, so load the file in the Home Screen one.)
2. Save your trip file to Files, then choose it on the first screen.
3. Booked, the sliders icon, **Add to Calendar** for reminders.
4. Book, **Quick backup**, every couple of days. Deleting the app deletes the book.

## Live flights

A job in this repository (`.github/workflows/live.yml`) asks FlightAware about your flights and leaves the answer, encrypted, on a branch called `live`. Only the phone that made the setup code can read it. Changes also go straight to the phone as an alert, and the alert carries the new times.

Repository secrets, added by you (Settings, Secrets and variables, Actions):

- `AERO_KEY`: a FlightAware AeroAPI key, Personal plan.
- `TRIP`: the code the app gives you in Setup, Live flights. It holds flight numbers, airports, dates, sleeping hours and the key to the answers. Treat it like a password.
- `VARIFLIGHT_KEY`, optional: a [VariFlight](https://ai.variflight.com) key, for flights FlightAware can't find. A new account has 100 lookups and needs no card.

Then Actions, Live flights, **Run workflow**, leaving the box empty. A test alert says it works. The job never prints anything about the trip, stops at 700 FlightAware lookups a month, and switches itself off after the last flight.

**The pause.** GitHub's own timer often skips new repositories, so each run lines up the next. Between runs it waits in an environment called `pause`, made by the first run. Give it a 30 minute wait timer (Settings, Environments, pause), so waiting uses no machine. When a flight is close the job stays awake and looks every 10 to 30 minutes.

**Suggestions while the app is closed.** In China and Sydney, the same job wakes the phone around lunch, as the evening starts, after a landing, before meeting someone, and when a moved flight changes the time to set off. All of it follows the live flight times, and so does which town the app thinks you're in. The job sends no words and doesn't know the plan. The phone picks one thing from the trip, the time, the light, the forecast, what's booked and what was kept (`src/lib/wake.ts`). Calendar reminders, flight alerts and suggestions together stay within five a day, none while asleep.

## In the air and on foot

- **The view.** During a flight the map becomes a 3D scene: the plane, a cabin window, or the whole route, lit by the real position of the sun. It runs offline. Your place comes from the phone's GPS, marked GPS, or from takeoff time and route, marked Estimated.
- **Out of the window.** Towns, seas and mountains coming up, and which side to look.
- **English and 中文.** One switch in Setup. Text is turned into Chinese on its way to the screen (`src/i18n`), alerts, maps, films and the walking voice included. Your own words for the trip travel in the trip file, not in this code.
- **Share with a friend.** One tap, off until then. Bookings, hearts, ticks, moments and evening words stay in step on both phones (`src/lib/pair.ts`, `src/lib/relay.ts`). Each phone keeps one note, locked with AES-256 before it leaves, on four public Nostr relays (NIP-78), and only phones with the trip file have the key. Photos, recordings and positions are never in it. The friend's phone only reads until they choose to share back. For flight alerts on their phone too, save the code they send back as a secret called `FRIEND`, one per line.
- **Battery.** The GPS is switched on for a few seconds at a time and then off: every 12 seconds or so while you move, stretching to minutes when you don't, about once a minute in the air (`src/lib/follow.ts`). The 3D flight draws one frame every few seconds unless touched, and nothing animates after 20 seconds untouched (`src/lib/rest.ts`). Walk with me is the exception.
- **Right around you.** About 47,000 real places across Brisbane, greater Sydney, Kunming, Dali, Jinghong and Chengdu ship with the app (`public/near`, made by `scripts/near.py`), so it can say what's 40 m away with no signal and without sending your position anywhere. Opening hours, daylight, rain by the hour and the next departure decide what comes first (`src/lib/spot.ts`). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. **Walk with me** keeps the screen awake and speaks up when something good is close.
- **Around you.** With location on, nearby ideas ranked by distance, time, light, what's booked, and what you've kept or waved away. Plain rules in `src/lib/smart.ts`; nothing is sent anywhere. The buttons under it open Apple Maps or Google Maps with your position, only when tapped.

## Can we?

`src/lib/can.ts` works out what still fits: time, distance, light, opening hours, the next booking and every connection. The forecast for the four towns comes with the flight job, from Open-Meteo (CC BY 4.0, no key).

## Detours

`src/lib/detours.ts` compares the plan with where the photos were taken, finds the biggest thing nobody planned, and asks one question about it in the evening. The answer goes in the book. All of it runs on the phone.

## Day maps

Each day plays as a flight over real terrain, with photos and videos lifted out at the spot. A solid line is a path the phone recorded or a booked train. Dots are a guess between photos.

The pictures in `public/maps` come from the *Make maps* workflow (`maps/make.py`, then `maps/grade.py`). The picture behind the long flights is NASA Blue Marble (`maps/world.py`). Contains modified Copernicus Sentinel data 2021–2026. Heights: Copernicus DEM, © DLR 2010–2014 and © Airbus Defence and Space 2014–2018, provided under Copernicus by the European Union and ESA. The phone fetches them once from this site and keeps them.

## The book and the film

- **Catch a moment.** The + button keeps a line, a mood, a photo or fifteen seconds of voice.
- **The book.** Lays itself out from photos, moments and evenings. Swap a photo or a layout from Change. Prints as a 210 mm square PDF with 3 mm bleed at 300 dpi.
- **The film.** About a minute, with music made on the phone. Each day has its own short one. Save it as a video by letting it play through.

## What it can't do

- Follow you while it's closed. iPhones only give web apps a position while they're on screen.

- Calendar reminders stay at ticket times. Live flights tell you if something moves; "It's changed" lets you type it in.
- Hotel positions are approximate, so distances are a straight-line guide. Sunrise and sunset ignore mountains.

## Work on it

`npm ci`, `npm run dev`. Pushing to `main` builds and publishes (Settings, Pages, Source: GitHub Actions). `src/content` holds the places, lines and photo credits; `src/lib` the engine; `src/ui` the screens; `live` the flight job. Keep trip files in `private/`, which git ignores.

## Photos and fonts

Earth imagery: NASA Blue Marble and Black Marble via NASA GIBS (public domain). Towns: GeoNames, CC BY 4.0. Clouds are generated.

Place photos come from Wikimedia Commons; authors and licences are listed in the app under Setup, Photos, and in `src/content/pics.ts`. Fonts: Archivo, ZCOOL QingKe HuangYou and Patrick Hand, SIL Open Font License.
