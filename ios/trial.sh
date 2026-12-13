#!/bin/bash
set -euo pipefail
mkdir -p trial-output
for variant in Basic Widgets; do
  dir=$(mktemp -d)
  cp -R App Widgets project.yml "$dir/"
  (
    cd "$dir"
    if [ "$variant" = Basic ]; then
      ruby -ryaml -e '
        spec=YAML.load_file("project.yml")
        app=spec.fetch("targets").fetch("Fan4545")
        app.delete("entitlements")
        app.delete("dependencies")
        app["sources"]=[{"path"=>"App","excludes"=>["FanBridge.swift"]}]
        app["settings"]["base"]["SWIFT_ACTIVE_COMPILATION_CONDITIONS"]="TRIAL_BASIC"
        app["settings"]["base"].delete("INFOPLIST_KEY_NSSupportsLiveActivities")
        app["info"]["properties"].delete("NSSupportsLiveActivities")
        spec["targets"].delete("FanWidgets")
        File.write("project.yml",YAML.dump(spec))'
    fi
    xcodegen generate
    xcodebuild -quiet -scheme Fan4545 -project Fan4545.xcodeproj -configuration Release -destination 'generic/platform=iOS' -derivedDataPath build CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO ARCHS=arm64 build 2>&1 | tee build.log || { grep 'error:' build.log | head -10 | sed 's/^/::error::/'; exit 1; }
    mkdir Payload
    ditto build/Build/Products/Release-iphoneos/Fan4545.app Payload/Fan4545.app
    app=Payload/Fan4545.app
    # Keep trial display names alphanumeric for AltServer App ID registration.
    plutil -replace CFBundleDisplayName -string Fan4545 "$app/Info.plist"
    if [ "$variant" = Widgets ]; then
      plutil -replace CFBundleDisplayName -string Fan4545Widgets "$app/PlugIns/FanWidgets.appex/Info.plist"
    fi
    test "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" = il.co.fan4545.app
    test "$(plutil -extract CFBundleSupportedPlatforms.0 raw "$app/Info.plist")" = iPhoneOS
    xcrun lipo "$app/Fan4545" -verify_arch arm64
    if [ "$variant" = Basic ]; then
      test ! -e "$app/PlugIns/FanWidgets.appex"
    else
      ext="$app/PlugIns/FanWidgets.appex"
      test -f "$ext/FanWidgets"
      # Ad hoc signatures carry the App Group request into the device signing step.
      codesign --force --sign - --entitlements Generated/FanWidgets.entitlements "$ext"
      codesign --force --sign - --entitlements Generated/Fan4545.entitlements "$app"
      for target in "$ext" "$app"; do
        codesign -d --entitlements - "$target" > rights.plist
        test "$(/usr/libexec/PlistBuddy -c 'Print :com.apple.security.application-groups:0' rights.plist)" = group.il.co.fan4545.app
      done
    fi
    /usr/bin/zip -qry "$OLDPWD/trial-output/4545-$variant.ipa" Payload
  )
done
cd trial-output
shasum -a 256 *.ipa > SHA256.txt
