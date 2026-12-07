# Skindex app

The Skindex mobile app: React Native with Expo, one codebase for iPhone, Android and web. It talks to the Skindex API (`skindex-api`).

```
app/                       screens (Expo Router: the file name is the route)
  index.tsx                splash + welcome
  auth.tsx                 sign up / log in
  quiz.tsx                 skin quiz
  journey.tsx              home: today's skin, aloe, recent entries
  scan.tsx                 face scan (camera, oval guide, scan sweep)
  checkin.tsx              feel, products used, note
  entry/[id].tsx           a check-in and its skin analysis
  cabinet.tsx              tab 2: Derm Cabinet (tappable artwork) <-> Your Cabinet (arched shelves)
  aloe.tsx                 your aloe: growth stages, milestones, pots
  compare.tsx              before/after slider + what changed between two check-ins
  community.tsx            tab 4: join flow, Nearby map + people, local Circles, Chats
  chat/[id].tsx            one-to-one chat with block/report
  profile.tsx              stats, training consent, log out, delete account
src/components/            Aloe, Button, Chip, NavBar, ProductCallout, ProductArt, Segmented, ...
src/lib/productArt.ts      product photos + where each product sits in the cabinet artwork
assets/products/           product cutouts taken from the Derm Cabinet artwork
src/lib/                   api client, auth (Supabase or dev), theme, haptics
```

Animation is Reanimated throughout: springs on every press, a sliding nav indicator, a breathing scan guide and sweep, staggered entrances, an aloe that grows a leaf every five check-ins, and findings that reveal one by one. All of it respects the phone's Reduce Motion setting.

## Run it

You need **Node.js 20 or newer** (nodejs.org, LTS) and the backend running.

**1. Start the backend so your phone can reach it.** In the `skindex-api` folder, add your computer's Wi-Fi IP to its `.env` (find it with `ipconfig` on Windows, under "IPv4 Address"):
```
PUBLIC_BASE_URL=http://192.168.1.23:8000
```
Then start it listening on your network, not just your laptop:
```
uvicorn app.main:app --reload --host 0.0.0.0
```
If Windows asks about the firewall, click **Allow**.

**2. Set up the app** (first time). In this folder:
```
npm install
copy .env.example .env        (Mac: cp .env.example .env)
```
Open `.env` and set `EXPO_PUBLIC_API_URL` to the same address, e.g. `http://192.168.1.23:8000`.

**3. Run it:**
```
npx expo start
```
- **On your phone:** install **Expo Go** from the App Store or Play Store, then scan the QR code in the terminal (iPhone: use the Camera app). The phone and laptop must be on the same Wi-Fi.
- **In a browser:** press `w`. Here `localhost` works for the API URL.

With the Supabase values left blank, sign-up and log-in use the backend's development sign-in: any email works, and the same email always returns the same account. When you add your Supabase URL and **publishable** key (`sb_publishable_...`, never the secret one) to `.env`, it switches to real accounts.

## Community map

`src/components/SkinMap.tsx` draws OpenStreetMap's standard map tiles with our own pins, so it works on iOS, Android and web with no native map SDK. Those tiles are fine for development and demos; before launch, switch `TILE_URL` to a keyed provider (MapTiler, Stadia or Mapbox) under their terms. Members appear at city level, shifted a few kilometers, never at their real location.

## Notes

- **Restart after editing `.env`:** run `npx expo start` again after changing it.
- **Camera:** the live camera works in Expo Go on a real phone. Simulators and some browsers don't have one, so use **Upload** there.
- **Derm Cabinet:** the shelf is your artwork (`assets/images/derm-cabinet.png`) with an invisible tap target over each product (`src/lib/productArt.ts`). To change the lineup, update the artwork, the cutouts in `assets/products/`, the boxes, and the catalog in the backend's `app/seed.py` (slugs must match). Products without a photo fall back to a drawn bottle.
- **Shipping to the stores:** use EAS Build (`npx eas build`). Set the production API URL and Supabase keys as EAS environment variables.
