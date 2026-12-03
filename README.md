# Five

A phone-first web app to keep track of your five daily prayers and the ones you missed.

## Live site

https://itzazizbek.github.io/prayer-tracker/

This is the static version, hosted free on GitHub Pages. It updates by itself a minute or
two after every push to `main`. It has no server, so reminders there only fire while the
app is open. See "Where it can run" below for hosts that give you reminders when it is closed.

## What it does

- Shows today's prayer times for your place.
- Lets you tick each prayer when you have prayed it.
- Counts the prayers you missed and lets you make them up one by one.
- Works out how many prayers you owe from before you started, based on your birthday
  and the times you did not pray.
- Reminds you when a prayer starts, even when the app is closed.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000 on your phone or in a phone-size browser window.

To check the reminder timing logic:

```bash
npm test
```

## How it is built

- Next.js (App Router) and Tailwind CSS.
- Your prayers are saved in the browser with `localStorage`. There is no account.
- Prayer times come from the [Aladhan API](https://aladhan.com/prayer-times-api). It works the
  times out with the rules that official bodies publish (Umm al-Qura, Diyanet, Muslim World
  League and others) and picks the one closest to your place unless you choose one in Settings.

## Where things live

| Folder | What is in it |
| --- | --- |
| `app/` | The pages: Today, Missed, Days, Settings and the welcome steps. |
| `components/` | The screens and the shared buttons, rows and sheets. |
| `lib/store.ts` | Saving and loading your data. |
| `lib/owed.ts` | The maths for missed prayers. |
| `lib/times.ts` | Getting and saving prayer times. |
| `lib/reminders.ts` | Reminders while the app is open (the fallback). |
| `lib/push.ts` | Signs the phone up for reminders that work with the app closed. |
| `lib/server/` | The server side of reminders: the list of phones, the timer and the sender. |
| `app/api/push/` | The routes the app calls to sign up, sign off and send a test. |
| `public/sw.js` | Shows a reminder when one arrives. |
| `lib/base.ts` | The sub-folder the app is served from, if any. |
| `.github/workflows/pages.yml` | Builds and publishes the live site. |

## Reminders when the app is closed

A web page cannot wake itself up, so the server does it. This is how it works:

1. When you turn reminders on, the browser gives the app a private address for your phone.
2. The app sends that address and your place to the server (`/api/push/subscribe`).
3. Every 30 seconds the server looks at its list. If a prayer has just started for a phone,
   it sends a reminder to that phone's address.
4. The phone shows it, even if the app is closed.

What the server keeps for each phone: the address, your place (rounded to about one
kilometre, or your city name) and your prayer time settings. It keeps no name and no
prayer history. Turning reminders off removes the phone from the list.

### Setting it up

Reminders need three values in `.env.local`. See `.env.example` for the full list.

```bash
npx web-push generate-vapid-keys
```

Put the two keys in `.env.local`, and set `VAPID_SUBJECT` to your own `mailto:` address or
`https:` site. The push services use it to reach you if something goes wrong.

If the keys are missing, the app still works. Reminders then only fire while the app is open.

### Where it can run

- **GitHub Pages or any plain file host:** the app works, but with no server there are no
  background reminders. The deploy in `.github/workflows/pages.yml` builds it this way: it
  sets `STATIC_SITE=1`, sets `NEXT_PUBLIC_BASE_PATH` to the repo name, and leaves out
  `app/api` and `instrumentation.ts`.
- **A computer that stays on** (your own machine, a VPS, Railway, Fly, Render with a disk):
  works as it is. The list of phones is kept in `data/push-subscriptions.json`.
- **Hosts that do not keep files or timers, like Vercel:** two things must change.
  Replace the functions in `lib/server/store.ts` with a real database. Then set
  `PUSH_TIMER=off` and `CRON_SECRET`, and have a cron job call `/api/push/tick` once a minute
  with the header `Authorization: Bearer <CRON_SECRET>`.

Reminders need `https` in real use. `localhost` is the one place they work without it.

## Good to know

- On iPhone, reminders only work after you add the app to your Home Screen.
- A reminder that is more than ten minutes late is dropped instead of sent.
- If someone turns reminders off in their browser, the server notices on the next send and
  forgets that phone.
- Clearing your browser data deletes your prayers. Use "Save a copy" in Settings first.
- Never commit `.env.local` or the `data/` folder. Both are in `.gitignore`.
