"""Smoke test on a dedicated emulator, using the same launcher and controls as a user."""
import re
import shlex
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

adb, serial = sys.argv[1:3]
if not re.fullmatch(r"emulator-\d+", serial):
    raise SystemExit("This test changes the emulator location and requires an emulator serial.")
def call(*args):
    return subprocess.check_output([adb, "-s", serial, *args], encoding="utf-8", errors="replace", timeout=25)
def until(fn, label, seconds=45):
    deadline=time.monotonic()+seconds
    while time.monotonic()<deadline:
        result=fn()
        if result:return result
        time.sleep(1)
    raise AssertionError(label)
def app():
    call("shell","input","keyevent","KEYCODE_WAKEUP")
    call("shell","wm","dismiss-keyguard")
    call("shell","am","start","-W","-n","kr.bloomatlas.walk/.MainActivity")
def button(label):
    call("shell","uiautomator","dump","/data/local/tmp/bloom-ui.xml")
    tree=ET.fromstring(call("shell","cat","/data/local/tmp/bloom-ui.xml").strip())
    for node in tree.iter("node"):
        if label in (node.get("text"),node.get("content-desc"),node.get("resource-id")):
            a,b,c,d=map(int,re.findall(r"\d+",node.get("bounds")))
            if c>a and d>b:return (str((a+c)//2),str((b+d)//2))
def notification(number):
    keys=call("shell","cmd","notification","list").splitlines()
    key=next((s.strip() for s in keys if "|kr.bloomatlas.walk|"+str(number)+"|" in s),None)
    return call("shell","cmd","notification","get",shlex.quote(key)) if key else ""
def move(lng,lat):
    call("emu","geo","fix",str(lng),str(lat))

call("shell","am","force-stop","kr.bloomatlas.walk")
if "--permissions" in sys.argv:
    for perm in ("ACCESS_FINE_LOCATION","ACCESS_COARSE_LOCATION","POST_NOTIFICATIONS"):
        call("shell","pm","revoke","kr.bloomatlas.walk","android.permission."+perm)
app()
move(125.60,35.54)
call("shell","input","tap",*until(lambda:button("산책 시작"),"start button"))
if "--permissions" in sys.argv:
    def grant():
        if notification(1):return True
        for action in ("permission_allow_foreground_only_button","permission_allow_button"):
            target=button("com.android.permissioncontroller:id/"+action)
            if target:
                call("shell","input","tap",*target)
                break
        return False
    until(grant,"location and notification permission flow",60)
    print("PASS: runtime location and notification permissions",flush=True)
until(lambda:notification(1),"ongoing notification")
call("shell","input","keyevent","KEYCODE_HOME")
def entry_at(lng,lat,name):
    move(lng,lat)
    until(lambda:name in notification(2),"candidate notification: "+name,60)
entry_at(127.077570,37.516415,"잠실")
print("PASS: entered a verified stadium from Home",flush=True)
call("shell","input","keyevent","KEYCODE_SLEEP")
entry_at(126.865352,37.498478,"고척")
print("PASS: new stadium notification while screen is off",flush=True)
app()
def stop_from_app():
    if not notification(1):return True
    # The entry notification can cover the top action briefly after unlocking.
    target=button("산책 종료")
    if target:call("shell","input","tap",*target)
    return False
until(stop_from_app,"ongoing notification should stop")
assert "ServiceRecord{" not in call("shell","dumpsys","activity","services","kr.bloomatlas.walk/.WalkService")
print("PASS: stopped the foreground service",flush=True)
