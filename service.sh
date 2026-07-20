#!/bin/sh
GPIO_BTN=17
WSS_SERVICE= "sudo node --force-node-api-uncaught-exceptions-policy=true ./server.js &"

# --- find onboard ACT LED (usually /sys/class/leds/led0) ---
LED=""
for p in /sys/class/leds/led0 /sys/class/leds/ACT /sys/class/leds/*act*; do
  [ -d "$p" ] && LED="$p" && break
done

blink() {
  [ -z "$LED" ] && return 0
  OLDTRIG=$(cat "$LED/trigger" 2>/dev/null | sed -n 's/.*\[\(.*\)\].*/\1/p')
  echo none > "$LED/trigger" 2>/dev/null

  i=0
  while [ $i -lt 3 ]; do
    echo 1 > "$LED/brightness" 2>/dev/null
    sleep 0.12
    echo 0 > "$LED/brightness" 2>/dev/null
    sleep 0.12
    i=$((i+1))
  done

  [ -n "$OLDTRIG" ] && echo "$OLDTRIG" > "$LED/trigger" 2>/dev/null
}

# Button input + pull-up (2 wires: GPIO->GND)
raspi-gpio set $GPIO_BTN ip pu

# Wi-Fi OFF on startup
nmcli radio wifi off
systemctl stop $WSS_SERVICE 2>/dev/null

echo "Wi-Fi + WSS button service running (GPIO$GPIO_BTN)."

while true; do
  if [ "$(gpioget gpiochip0 $GPIO_BTN)" = "0" ]; then
    if [ "$(nmcli radio wifi)" = "enabled" ]; then
      systemctl stop $WSS_SERVICE
      nmcli radio wifi off
      echo "Wi-Fi OFF / WSS OFF"
    else
      nmcli radio wifi on
      systemctl start $WSS_SERVICE
      echo "Wi-Fi ON / WSS ON"
    fi
    blink
    sleep 0.7
  fi
  sleep 0.05
done