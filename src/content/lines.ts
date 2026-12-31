// Everything Detour says. All written before the trip: no live AI, no network.
export type CityId = 'home' | 'sky' | 'kunming' | 'dali' | 'banna' | 'chengdu';
export interface Place { name: string; hz: string; field: string; ink: string; pop: string; popInk: string; day: string[]; night: string[]; lat: number; lon: number }
/** One look per place. The whole app, Detour included, changes into it. */
export const PLACE: Record<CityId, Place> = {
  home: { name: 'Yunnan', hz: '出发', field: '#ffc21a', ink: '#1a1200', pop: '#1a1200', popInk: '#ffc21a', day: ['lake', 'stone', 'temple'], night: ['pagoda-night'], lat: -27.47, lon: 153.03 },
  sky: { name: 'In the air', hz: '天空', field: '#a9d5f5', ink: '#06213c', pop: '#ff4f2e', popInk: '#200500', day: ['gulls'], night: ['gulls'], lat: 0, lon: 125 },
  kunming: { name: 'Kunming', hz: '昆明', field: '#c4164f', ink: '#ffffff', pop: '#ffc9d6', popInk: '#3d0016', day: ['gulls', 'dam', 'greenlake', 'stone'], night: ['greenlake', 'gulls'], lat: 25.04, lon: 102.71 },
  dali: { name: 'Dali', hz: '大理', field: '#1a3cc0', ink: '#ffffff', pop: '#ffdf45', popInk: '#201a00', day: ['lake', 'pagodas', 'xizhou', 'cangshan'], night: ['southgate', 'oldtown'], lat: 25.69, lon: 100.16 },
  banna: { name: 'Xishuangbanna', hz: '西双版纳', field: '#07583f', ink: '#ffffff', pop: '#ff9d52', popInk: '#2b1100', day: ['temple', 'forest', 'dai-temple'], night: ['pagoda-night', 'market', 'mekong'], lat: 22.0, lon: 100.79 },
  chengdu: { name: 'Chengdu', hz: '成都', field: '#b3190f', ink: '#ffffff', pop: '#ffd0ad', popInk: '#330500', day: ['panda', 'hotpot'], night: ['anshun', 'hotpot'], lat: 30.65, lon: 104.08 },
};

/** Said when you tap the mark. */
export const IDLE: Record<CityId, string[]> = {
  home: ['Passport. Phone. The rest is sold everywhere.', 'You’ve repacked that bag twice. It’s fine.', 'Left at the airport. Then trust me less and less.', 'Nothing to do yet. Enjoy it.'],
  sky: ['Nobody can email you up here.', 'Sleep now. Thank yourself on Tuesday.', 'I’d recommend the window. I always do.', 'Somewhere below, someone is looking up at you.'],
  kunming: ['Nearly 1,900 metres up. Blame the stairs on that.', 'The gulls came from Siberia. You can manage the walk.', 'Any noodle shop with a queue. That’s the whole method.', 'City of Eternal Spring. Bring a jumper anyway.', 'The long way round is the lake.'],
  dali: ['Mountain one side, lake the other. Hard to get lost. I’ve managed.', 'Erhai means “ear-shaped sea”. I feel seen.', 'Follow the water down any lane. It knows.', 'If a courtyard has a cat, sit down.', 'Skip one thing today. The day gets better.', 'The good bar is the one after the loud one.'],
  banna: ['I walked from here to Kunming once. You took the plane. Fair.', 'It’s 25 degrees in January. Act normal.', 'Pineapple, with rice in it. No further questions.', 'Smoke means dinner. Head for the smoke.', 'The Mekong isn’t in a hurry either.'],
  chengdu: ['Ask for mild. Receive opinions.', 'You land at one airport and leave from the other. Tianfu. Even I checked.', 'One evening. Order the second plate.', 'Your mouth isn’t broken. That’s the pepper.'],
};

/** Reminder text. */
export const NUDGE = {
  flight180: ['{no} in three hours. A calm person would leave about now.', 'Three hours to {no}. Passport, phone, go.', '{no} leaves in three hours. The airport has snacks too.'],
  leave: ['Time to set off. {no} goes from {from}, and it’s a long drive.'],
  flight60: ['{no} in an hour. Phone charged, window seat claimed.', 'One hour to {no}. Open me once you’re on board.', '{no}, 60 minutes. Gate first, shopping second.'],
  train90: ['Train in 90 minutes. Traffic is not on our side.', 'Train in 90. Bags, passports, one last look under the bed.'],
  train30: ['Train in 30. Passports out for the gate.', 'Train in 30. Find the platform, then the window seat.'],
  idea: ['{what}, if you feel like it. Coffee is also a plan.', 'If the day has a gap in it: {what}.', 'Someone should go and look at {what}. Could be you.', '{what} is there. So is doing nothing. Both excellent.', 'Thinking out loud: {what}.', 'The light’s about right for {what}. Just saying.'],
  move: ['Moving day: {from}, then {to}. Have a look under the pillows.', 'New bed tonight: {to}. Out of {from} by checkout.'],
  cancel: ['Last day to cancel {what} for free. If you’re happy, ignore me.'],
  ritual: ['One photo, one bite, one thing that made you laugh. Then sleep.', 'What happened today? One minute, before it blurs.', 'Today’s page is blank. You were there. Go on.', 'Before you sleep: the best bit, in your own voice.'],
};
export type NudgeKind = keyof typeof NUDGE;

/** Live changes. {no} flight, {m} minutes, {g} gate, {t} new time. */
export const LIVE = {
  delay: ['{no} is now {t}, {m} minutes later. Second coffee.', '{m} extra minutes: {no} goes at {t}.', '{no} has slipped to {t}. I once took a year to reach Kunming, so, perspective.'],
  held: ['{no} is marked delayed, with no new time yet. Snacks first, questions later.'],
  earlier: ['{no} moved earlier, to {t}. Go now, ask questions later.'],
  gate: ['{no}: gate {g}. Follow the signs, not me.', 'Gate {g} for {no}.'],
  cancelled: ['{no} shows as cancelled. Check with the airline now.'],
  hello: ['Live flights are on. This is how I’ll tell you.'],
};
/** A suggestion sent while the app is closed. */
export const NOW = ['If you’ve got a gap: {what}. {why}', '{what}, if you feel like it. {why}', 'Thinking out loud: {what}. {why}', 'No plan? {what}. {why}'];
/** Short replies inside the app. */
export const REACT = {
  want: ['Kept. No pressure.', 'On the maybe pile.', 'Good taste.'],
  been: ['That one’s in the book.', 'Done. How was it?'],
  ritual: ['It’s in the book. Goodnight.'],
  saved: ['Saved. Works without signal now.'],
  moved: ['Got it. Times updated.'],
  tookOff: ['Wheels up.'],
  photos: ['Sorted by day and place.'],
};
export const pick = <T,>(a: T[], seed?: number): T => a[seed === undefined ? Math.floor(Math.random() * a.length) : ((seed % a.length) + a.length) % a.length];
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
