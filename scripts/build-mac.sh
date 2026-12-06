#!/bin/bash
# Build, sign, notarize and verify the Cockpit desktop app for macOS, with the
# same Developer ID certificate and Apple notarization key as the new UrCash app.
#
#   scripts/build-mac.sh --check   only check that everything needed is in place
#   scripts/build-mac.sh --dmg     only make the .dmg again from the app already built
#   scripts/build-mac.sh           build the universal (Apple Silicon + Intel) .app and .dmg
#
# No secret lives in this repository. They are read from ~/.urcash-signing/mac.env
# (shared with UrCash): APPLE_API_ISSUER, APPLE_API_KEY, APPLE_API_KEY_PATH and,
# when the keychain holds more than one Developer ID certificate, APPLE_SIGNING_IDENTITY.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

NAME=Cockpit
ENV_FILE="${COCKPIT_MAC_ENV:-${URCASH_MAC_ENV:-$HOME/.urcash-signing/mac.env}}"
TARGET=universal-apple-darwin
# On the internal disk: an external volume may leave "._" files that codesign rejects.
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/Library/Caches/cockpit-build}"

problems=0
problem() {
  echo "✗ $1" >&2
  problems=$((problems + 1))
}
ok() { echo "✓ $1"; }

[ "$(uname -s)" = Darwin ] || { echo "This script runs on macOS only." >&2; exit 1; }

if [ -f "$ENV_FILE" ]; then
  if [ -n "$(find "$ENV_FILE" -perm +077)" ]; then
    problem "$ENV_FILE is readable by other users. Run: chmod 600 \"$ENV_FILE\""
  fi
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
  ok "settings: $ENV_FILE"
else
  problem "missing $ENV_FILE (see the top of this script)"
fi
# Cockpit has no in-app updater: the UrCash update key is not needed here.
unset TAURI_SIGNING_PRIVATE_KEY TAURI_SIGNING_PRIVATE_KEY_PASSWORD

# Signing certificate
identities="$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: .*\)"$/\1/p' | sort -u)"
if [ -n "${APPLE_SIGNING_IDENTITY:-}" ]; then
  if printf '%s\n' "$identities" | grep -Fxq -- "$APPLE_SIGNING_IDENTITY"; then
    ok "certificate: $APPLE_SIGNING_IDENTITY"
  else
    problem "APPLE_SIGNING_IDENTITY is not a Developer ID Application certificate in this keychain"
  fi
elif [ -z "$identities" ]; then
  problem "no Developer ID Application certificate (Xcode > Settings > Accounts > Manage Certificates)"
elif [ "$(printf '%s\n' "$identities" | wc -l | tr -d ' ')" -gt 1 ]; then
  problem "more than one Developer ID certificate: set APPLE_SIGNING_IDENTITY in $ENV_FILE"
else
  export APPLE_SIGNING_IDENTITY="$identities"
  ok "certificate: $APPLE_SIGNING_IDENTITY"
fi

# Notarization key
for name in APPLE_API_ISSUER APPLE_API_KEY APPLE_API_KEY_PATH; do
  [ -n "${!name:-}" ] || problem "$name is not set"
done
if [ -n "${APPLE_API_KEY_PATH:-}" ]; then
  if [ -f "$APPLE_API_KEY_PATH" ]; then
    ok "notarization key file found"
  else
    problem "notarization key file not found: $APPLE_API_KEY_PATH"
  fi
fi

# Tools
for tool in notarytool stapler; do
  xcrun --find "$tool" >/dev/null 2>&1 || problem "$tool not found: install Xcode"
done
targets="$(rustup target list --installed)"
for t in aarch64-apple-darwin x86_64-apple-darwin; do
  printf '%s\n' "$targets" | grep -qx "$t" || problem "missing Rust target. Run: rustup target add $t"
done

if [ "$problems" -gt 0 ]; then
  echo "$problems problem(s) to fix first." >&2
  exit 1
fi
case "${1:-}" in
  --check) ok "ready to build"; exit 0 ;;
  ""|--dmg) ;;
  *) echo "Unknown option: $1" >&2; exit 1 ;;
esac

BUNDLE="$CARGO_TARGET_DIR/$TARGET/release/bundle"
APP="$BUNDLE/macos/$NAME.app"
if [ "${1:-}" != --dmg ]; then
  rm -rf "$BUNDLE/macos" "$BUNDLE/dmg"
  # Tauri signs the app with APPLE_SIGNING_IDENTITY and notarizes it with the APPLE_API_* key.
  npx tauri build --target "$TARGET" --bundles app
fi
[ -d "$APP" ] || { echo "App not found: $APP" >&2; exit 1; }
xcrun stapler validate "$APP"

# The disk image is made here and not by Tauri: its script lays the window out through Finder,
# and fails ("Resource busy") whenever something else is looking at the mounted volume.
VERSION="$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$APP/Contents/Info.plist")"
DMG="$BUNDLE/dmg/${NAME}_${VERSION}_universal.dmg"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$BUNDLE/dmg"
ditto "$APP" "$STAGE/$NAME.app"
ln -s /Applications "$STAGE/Applications"
if hdiutil info | grep -q "/Volumes/$NAME"; then
  echo "! a volume named $NAME is still mounted: eject it in Finder (or hdiutil detach) and run --dmg again" >&2
fi
made=0
for attempt in 1 2; do
  rm -f "$DMG"
  if out="$(hdiutil create -volname "$NAME" -srcfolder "$STAGE" -fs HFS+ -format UDZO "$DMG" 2>&1)"; then
    made=1
    break
  fi
  echo "! hdiutil create failed: $(printf '%s' "$out" | tail -1)" >&2
  sleep 10
done
if [ "$made" = 0 ]; then
  echo "! trying without a temporary volume" >&2
  RAW="$STAGE.raw.dmg"
  rm -f "$RAW" "$DMG"
  if out="$(hdiutil makehybrid -hfs -hfs-volume-name "$NAME" -o "$RAW" "$STAGE" 2>&1)" &&
    out="$(hdiutil convert "$RAW" -format UDZO -o "$DMG" 2>&1)"; then
    made=1
  else
    echo "✗ $(printf '%s' "$out" | tail -1)" >&2
  fi
  rm -f "$RAW"
fi
[ "$made" = 1 ] || { echo "Could not make the disk image" >&2; exit 1; }
codesign --force --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$DMG"

# Tauri notarizes the app; notarize the disk image too, since that is what gets downloaded.
xcrun notarytool submit "$DMG" --wait \
  --key "$APPLE_API_KEY_PATH" --key-id "$APPLE_API_KEY" --issuer "$APPLE_API_ISSUER"
xcrun stapler staple "$DMG"

codesign --verify --deep --strict "$APP"
xcrun stapler validate "$APP"
xcrun stapler validate "$DMG"
spctl --assess --type execute --verbose=2 "$APP"
spctl --assess --type open --context context:primary-signature --verbose=2 "$DMG"
lipo -archs "$APP/Contents/MacOS/"*

# A copy next to the project, where it is easy to find (release/ is not committed).
mkdir -p "$ROOT/release"
cp "$DMG" "$ROOT/release/"
ok "done: $ROOT/release/$(basename "$DMG")"
