# Runs the app on the emulator: as it is, with a camera that cannot work twice, and after leaving and coming back.
A=io.github.emisembe.cameracheck
adb shell settings put global hide_error_dialogs 1
sleep 20
adb install Camera-Check.apk
wait_result() { for i in $(seq 1 60); do R=$(adb logcat -d -s CameraCheck:I | grep RESULT | tail -1); [ -n "$R" ] && break; sleep 2; done; echo "$1: ${R:-no result}"; }
adb shell am start -W -n $A/.MainActivity; sleep 4; adb exec-out screencap -p > shot-0-question.png
adb shell pm grant $A android.permission.CAMERA; adb shell am force-stop $A; adb logcat -c
adb shell am start -W -n $A/.MainActivity; wait_result "AS IT IS"; sleep 1; adb exec-out screencap -p > shot-1-as-it-is.png; ONE="$R"
adb logcat -c; adb shell input keyevent HOME; sleep 3; adb shell am start -W -n $A/.MainActivity; wait_result "AFTER COMING BACK"; TWO="$R"
adb shell am force-stop $A; adb logcat -c
adb shell am start -W -n $A/.MainActivity --ez same true; wait_result "ONE CAMERA TWICE"; sleep 1; adb exec-out screencap -p > shot-2-no.png; THREE="$R"
adb logcat -d | grep -A12 "FATAL EXCEPTION" | head -40
[ -n "$ONE" ] && [ -n "$TWO" ] && echo "$THREE" | grep -q "RESULT NO"
