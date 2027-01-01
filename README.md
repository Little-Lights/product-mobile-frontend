# Little Lights

Little Lights is the family mobile app for daily routines, care notes, lessons, and child mode. This repository is the Expo client.

## Requirements

- Node.js 22.13 or newer
- npm
- A development build for native modules (`expo-dev-client`). Expo Go is not enough for this app.

## Setup

1. Copy the environment template and set the API URL.

   ```bash
   copy .env.example .env
   ```

2. Install dependencies.

   ```bash
   npm install
   ```

3. Start Metro.

   ```bash
   npx expo start
   ```

4. Create a native development build when you need to run on a device or emulator.

   ```bash
   npx expo prebuild
   npx expo run:android
   ```

   iOS local builds need macOS. Use EAS for cloud builds:

   ```bash
   npx eas-cli build --profile development --platform android
   ```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run android` | Compile and run the Android development build |
| `npm run ios` | Compile and run the iOS development build |
| `npm run web` | Start the web bundler |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript checker |
| `npm run test:games` | Check game content, progress and round generation |
| `npm run optimize:art` | Rebuild local WebP artwork from the source PNGs and check transparency |

## Bundled illustrations

Keep the original PNG in `assets/images`. For example, to ship a new game tile
from `assets/images/games/item-pear.png`, reference `assets/optimized/games/item-pear.webp`
with a static `require` in the app, then run `npm run optimize:art`. Check in both
files. Reuse the same WebP path where screens share artwork. Only the referenced
files go into the app bundle.

The command uses a temporary copy of Sharp from npm. Game items and the Memory
Garden card back fit within 512 × 512 pixels. Other illustrations keep their
source dimensions. Keep small flat shapes, app icons and splash images as PNGs.

## Project structure

Expo Router owns navigation. Every file in `src/app` is a route. Screens, data access, and UI live outside that folder.

```
src/
  app/                 Expo Router routes and layouts only
  api/                 HTTP client, endpoint functions, and Zod schemas
  components/
    ui/                Shared design-system components
    navigation/        Tab bar and other app chrome
  constants/           Shared catalogs used by more than one feature
  features/            Product features, grouped by domain
    auth/
    invite/
    onboarding/
    today/
    care/
    learn/
    family/
    child/             Parent-facing child profile
    child-mode/        Child-facing home, games, and PIN handover
    add/
    routines/
    rewards/
    notifications/
    photo/
    profile/
    together/
  offline/             Local queue for writes made while offline
  providers/           App-wide React providers
  queries/             TanStack Query hooks and cache keys
  session/             Session storage, invite hold, and preferences
  theme/               Colors, type, spacing, and layout helpers
  utils/               Small shared helpers
assets/                Fonts, icons, and images
```

Each feature folder uses the same internal layout when it needs it:

- `screens/` — full screens rendered by route files
- `components/` — UI used only by that feature
- `hooks/` — feature hooks
- `stores/` — feature state that is not a server query
- `lib/` — formatting, artwork maps, and other feature helpers
- `games/` — child-mode games

Route files stay thin. They read params if needed and render a feature screen.

## Architecture rules

- Call the backend through `src/api`. Screens and components do not call `fetch` directly.
- Keep server state in TanStack Query (`src/queries`).
- Keep auth and child-mode state in `SessionProvider`.
- Put shared visual primitives in `src/components/ui`.
- Configure native permissions and plugins in `app.json`. Do not edit generated `android/` or `ios/` folders by hand.

## Environment

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Base URL of the Little Lights API |
| `EXPO_PUBLIC_INVITE_LINK_BASE` | Public site used for invite links, currently `https://www.littlelights.space` |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | Expo project id used for push tokens |

See `.env.example` for local and emulator API URLs.

Production EAS builds read these from the Expo `production` environment. Set them with:

```bash
npx eas-cli env:set --name EXPO_PUBLIC_API_URL --value https://product-backend-82ea.onrender.com --environment production --visibility plaintext
npx eas-cli env:set --name EXPO_PUBLIC_INVITE_LINK_BASE --value https://www.littlelights.space --environment production --visibility plaintext
```
