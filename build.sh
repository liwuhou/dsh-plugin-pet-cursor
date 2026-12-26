#!/bin/zsh
set -eu
cd "${0:A:h}"
universal_only=0
if [[ "${1:-}" == "--universal-only" ]]; then
    universal_only=1
fi
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

# Build macOS Universal Binary (arm64 + x86_64) for DSH companion mode.
xcrun swiftc -O -target arm64-apple-macosx14.0 main.swift -o "$stage/catcursor-arm64"
xcrun swiftc -O -target x86_64-apple-macosx14.0 main.swift -o "$stage/catcursor-x86_64"
strip -x "$stage/catcursor-arm64" "$stage/catcursor-x86_64"
mkdir -p bin/darwin
lipo -create "$stage/catcursor-arm64" "$stage/catcursor-x86_64" -output "bin/darwin/catcursor"
chmod 0755 "bin/darwin/catcursor"
codesign --force --sign - "bin/darwin/catcursor"
codesign --verify --strict "bin/darwin/catcursor"

if [[ $universal_only -eq 1 ]]; then
    exit 0
fi

app="$stage/猫猫光标.app"
icons="$stage/AppIcon.iconset"
mkdir -p "$app/Contents/"{MacOS,Resources} "$icons" dist
for size in 16 32 128 256 512; do
    sips -z $size $size Assets/AppIcon.png --out "$icons/icon_${size}x${size}.png" >/dev/null
    sips -z $((size*2)) $((size*2)) Assets/AppIcon.png --out "$icons/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$icons" -o "$app/Contents/Resources/AppIcon.icns"
cp Resources/{index.html,cat.js,yarn.js,roam.js,desktop.js} LICENSE "$app/Contents/Resources/"
cp Info.plist "$app/Contents/"
cp bin/darwin/catcursor "$app/Contents/MacOS/CatCursor"
chmod 0755 "$app/Contents/MacOS/CatCursor"
arch=$(uname -m)
xattr -cr "$app"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto -c -k --norsrc --noextattr --keepParent "$app" "$stage/CatCursor.zip"
mv "$stage/CatCursor.zip" "dist/CatCursor-macOS-$arch.zip"
rm -rf "dist/猫猫光标.app"
ditto --norsrc --noextattr "$app" "dist/猫猫光标.app"
codesign --verify --strict "dist/猫猫光标.app"
