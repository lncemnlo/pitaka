# Building the Android app

The app is built on Expo's servers (EAS), so no Android Studio is needed. It needs a free
[Expo account](https://expo.dev/signup). Run everything from `mobile/`.

## First time only

```bash
npx eas-cli@latest login
npx eas-cli@latest init       # links this folder to a project in your account; commit app.json after
```

## Build and install

```bash
npx eas-cli@latest build --platform android --profile preview
```

The first build asks to create a signing key: let EAS make and keep it. Android only updates an
app signed with the same key, so don't delete it. When the build is done, open the link it prints
on the phone, download the APK and allow the browser to install it.

| Profile | Makes | For |
|---|---|---|
| `preview` | APK | Installing directly on a phone |
| `production` | AAB, with a new version code each time | Google Play |

Both are the offline-only app. To include accounts and sync, the API has to be hosted first. Then
add its address to the profile in `eas.json`:

```json
"env": { "EXPO_PUBLIC_API_URL": "https://your-api.example" }
```

## Check on the phone

- [ ] The icon looks right on the home screen, also with themed icons on (Android 13 and later)
- [ ] The splash shows the wallet on a dark background, then the app opens in under 2 seconds
- [ ] Airplane mode: add an expense, close the app fully, open it again: the expense is still there
- [ ] App lock: turn it on, leave for over a minute, come back: it asks for a fingerprint or PIN
- [ ] Bills: turn on reminders, add a bill due in two days with 1 day's notice. The notification
      comes tomorrow at about 9 AM; tapping it opens Bills
- [ ] Export: share a month to another app and open the CSV
- [ ] Backup: save one to Google Drive, add an expense, restore the file: the expense is gone
- [ ] Demo mode on and off: the real data is back
- [ ] TalkBack: add an expense without looking at the screen
- [ ] Largest font size in Android's settings: nothing important is cut off

## Icons

The wallet mark lives in `mobile/assets/icon-source/` as SVG. After editing, run
`node scripts/render-icons.mjs` in `mobile/` to redraw the PNGs (uses Chrome).
