import sys
import time
import RPi.GPIO as GPIO

# Latching solenoids change state with a brief current pulse.
# One polarity pulse opens the valve, the reverse polarity pulse closes it.
# After the pulse, no power is needed—the valve mechanically holds its last state.

# exit if value missing
if len(sys.argv) < 3:
    sys.exit(1)
    
# args
pin_on  = int(sys.argv[1])  # open / latch direction (this is the base pin)
pin_off = pin_on + 1  # close / reset direction (always should get connected to the next gpio pin)
value   = int(sys.argv[2])  # 1=open, 0=close

# timing (from your Arduino reference)
PULSE_SEC = 0.080     # 80 ms (if valve is not fully closed/open this value should increased)
LOCKOUT_SEC = 0.250   # safety delay

GPIO.setmode(GPIO.BCM)
GPIO.setup(pin_on, GPIO.OUT, initial=GPIO.LOW)
GPIO.setup(pin_off, GPIO.OUT, initial=GPIO.LOW)

def all_low():
    GPIO.output(pin_on, GPIO.LOW)
    GPIO.output(pin_off, GPIO.LOW)

try:
    # safety: never allow both HIGH
    all_low()
    time.sleep(0.01)

    if value == 1:
        # OPEN valve
        GPIO.output(pin_on, GPIO.HIGH)
        time.sleep(PULSE_SEC)

    elif value == 0:
        # CLOSE valve
        GPIO.output(pin_off, GPIO.HIGH)
        time.sleep(PULSE_SEC)

    else:
        raise ValueError("value must be 0 (close) or 1 (open)")

    all_low()
    time.sleep(LOCKOUT_SEC)

    print(value)

finally:
    all_low()
    GPIO.cleanup()
