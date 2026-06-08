# StitchLens

Built for my father's embroidery business. The shop both designs its own patterns and takes files from clients — and previewing any of those designs used to require either a licensed desktop application (Wilcom, Hatch, PE-Design) or uploading the file to an online parser. Neither option works well in a shop environment where different people need to look at the same file at different points in the workflow.

StitchLens puts that review step on a phone:

- **Clients** can see exactly how their design will look before it goes to the machine — no need to trust a flat image or a verbal description
- **The manager** can review incoming designs and approve them from anywhere, without sitting at the shop's design workstation
- **Machine operators** get the full technical breakdown — stitch count, thread colours, dimensions, jump count, cost estimate — before they load the file

The app parses files directly on-device. No upload, no account, no internet after install. It also registers as the default handler for embroidery file extensions on both Android and iOS, so tapping a `.dst` or `.pes` file from email or a file manager opens it directly in StitchLens.

**Supported formats:** DST (Tajima) · PES (Brother) · JEF (Janome) · VP3 (Husqvarna/Viking) · SEW (Janome) · HUS (Husqvarna) · XXX (Singer)

---

## Running locally

```sh
npm install

# iOS only — install pods after npm install and after any native dep change
cd ios && bundle exec pod install && cd ..
```

```sh
npm run android   # or: npm run ios
```

Metro starts automatically. A physical device is recommended for testing file association (tapping a .dst file from the Files app).

---

## Architecture notes

### Binary parsers — `src/parsers/`

All seven format parsers are written from scratch; there are no parsing libraries involved. Each parser reads raw bytes via `Uint8Array` passed from `react-native-fs`.

The DST parser is the most interesting. Tajima's format stores each stitch as a 3-byte record where coordinate deltas are packed at the individual bit level — bit 0 of byte 0 contributes +1 unit to X, bit 1 contributes −1, bit 2 contributes +9, bit 3 contributes −9, and so on up to ±81 units per axis per byte. The Y axis reverses the sign convention compared to X (bit 4 is negative, bit 5 is positive), which is a documented quirk in the spec. The encoding was cross-referenced against [pyembroidery](https://github.com/EmbroidePy/pyembroidery).

PES, JEF, VP3, SEW, and HUS each have their own header layouts and stitch encodings, but all produce the same `DstParseResult` shape (`metadata` + per-thread `stitches[]`) that the rest of the app consumes.

### Thumbnail generator — `src/utils/ThumbnailGenerator.ts`

Generates 160×120 PNG thumbnails for the job history view. Entirely pure JavaScript — no native image library, no canvas API, no expo-image. The file implements:

- CRC-32 with a precomputed lookup table
- zlib stored-block deflate with an Adler-32 checksum
- PNG chunk encoding (IHDR, IDAT, IEND)
- Bresenham's integer line algorithm for rasterising stitch segments

A two-pass approach finds the design bounding box and counts drawable segments in pass 1, then samples uniformly to hit roughly 5,000 segments in pass 2. This keeps the thumbnail representative of the actual thread colour distribution without drawing every stitch.

`btoa` is not used anywhere in this file. Hermes (React Native's JS engine) silently truncates binary data containing `\r` or `\n` bytes when passed through the native `atob`/`btoa` implementation. The encoder chunks output in multiples of 3 bytes and builds the base64 string manually to avoid this.

### Stitch canvas — `src/components/StitchCanvas.tsx`

SVG path strings are computed once in a `useMemo` — one `<path d="...">` per thread colour. Moving this work outside the render cycle matters because a typical design has 40,000–100,000 coordinate points.

Gesture handling (pinch-to-zoom up to 20×, pan, double-tap reset) runs entirely on the UI thread via Reanimated shared values and worklets. Stroke width is driven by an `animatedProps` worklet that keeps it at `1 / scale` — so stitches stay 1 visual pixel wide at any zoom level rather than scaling up and obscuring the design.

### File association

When a user taps an embroidery file in the Files app or opens one from Mail, the OS should offer StitchLens as the handler.

**Android** — `AndroidManifest.xml` declares `android.intent.action.VIEW` intent filters for all seven extensions under both `file://` and `content://` URI schemes. Once the user selects StitchLens from the "Open with" sheet and picks "Always", Android routes those files directly to the app going forward.

**iOS** — `Info.plist` declares custom UTI identifiers (`com.stitchlens.dst`, etc.) under `UTExportedTypeDeclarations` — Apple has no registered UTI for any of these formats. `CFBundleDocumentTypes` maps each UTI to StitchLens with `LSHandlerRank = Owner`, which puts the app first in the share sheet. `LSSupportsOpeningDocumentsInPlace = YES` lets iOS open files in-place rather than copying them into the sandbox. `AppDelegate.swift` forwards the URL to `RCTLinkingManager`.

On both platforms, `AppNavigator.tsx` receives the file URI via `Linking.getInitialURL()` (cold start) or `Linking.addEventListener` (warm start) and navigates directly to the viewer.

---

## Project structure

```
src/
  parsers/        binary format parsers (one file per format)
  components/     StitchCanvas, AppLogo, EmptyState, Skeleton, MiniCanvas
  screens/        Home, Viewer, Estimator, PricingSettings, JobHistory
  navigation/     AppNavigator (stack navigator + file-open Linking handler)
  estimator/      thread consumption and cost calculation logic
  store/          AsyncStorage wrapper for recent files
  utils/          ThumbnailGenerator
  theme/          colors, typography, spacing, radius, shadows
```

---

## Dependencies worth noting

| Package | Used for |
|---|---|
| `react-native-svg` | Stitch canvas — SVG path rendering |
| `react-native-reanimated` | UI-thread gesture animations, adaptive stroke width |
| `react-native-gesture-handler` | Pinch, pan, and tap gesture recognition |
| `react-native-fs` | Binary file I/O; reads design files as base64 |
| `@react-native-documents/picker` | File picker (in-app file selection) |
| `@react-native-async-storage/async-storage` | Job history persistence |
