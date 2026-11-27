# Open Hardware Documentation

## 1. Hardware Identification

**Hardware Title**  
MOSIC – Modular Open-Source Irrigation Controller

**Short Description**  
MOSIC is a modular, low-cost, open-hardware irrigation controller for adapting existing field irrigation systems. It provides a flexible interface for connecting solenoid valves and supported irrigation peripherals through an extendable I/O rack, allowing each unit to be configured according to the layout and needs of a specific field.

**Keywords / Tags**  
open hardware, MOSIC, modular irrigation controller, precision irrigation, smart irrigation, olive groves, water supply reliability, solenoid valve control, LoRaWAN, low-power IoT, digital agriculture

**Author(s) / Designer(s)**  
- Markos Fragkopoulos  
- Eleftherios Kosmas  
- Stelios Petrakis

**Organization**  
Altsol

**Contact Email**  
[ma.fragkopoulos@gmail.com](mailto:ma.fragkopoulos@gmail.com)

**Repository URL**  
[https://github.com/altsol/mosic](https://github.com/altsol/mosic)

**Version**  
v0.1

**Release Date**  
TBD

## 2. Purpose and Scope

MOSIC is intended to help farmers and technicians automate irrigation control in existing agricultural fields without replacing the full irrigation infrastructure. Its purpose is to support field-level actuation, mainly through solenoid valve control, while allowing the hardware configuration to be extended according to the number of water outlets, sensor inlets, and irrigation zones required by each field.

The hardware targets farmers, irrigation technicians, farm advisors, and developers who need an affordable and reproducible controller for precision irrigation applications. It is especially relevant for farms in remote or water-stressed areas where irrigation must be adapted to local field conditions, limited power availability, and variable water supply.

## 3. System Overview

MOSIC is a cloud-assisted edge node based on a single-board computing unit connected to a modular I/O rack for interfacing with irrigation actuators and supported sensors. The device is installed near field-level irrigation valves and is designed to receive irrigation commands, control connected solenoid valves, and support local interaction during installation, testing, and maintenance.

The system includes the main controller, modular input/output interfaces, communication components, valve-control circuitry, and a power subsystem suitable for photovoltaic and battery-based operation. Its modular design allows the same hardware concept to be reused across different field layouts, while its low-power operation supports deployment in remote agricultural environments.

MOSIC consists of the following main subsystems and functions:

- **Controller Unit**  
Executes local control logic and coordinates connected devices.

- **Power subsystem**  
Manages photovoltaic charging, battery-based operation and voltage regulation.

- **Communication subsystem**  
Exchange status, measurements and control messages with the broader system.

- **Modular I/O rack**  
Connects supported sensors and actuators through configurable slots.

- **Actuation interface**  
Controls connected solenoid valves for irrigation line operation.

- **Sensing interface**  
Interfaces with supported measurement peripherals, such as pressure sensors.

- **Remote configuration mechanism**  
Applies device configurations and workflow parameters received from the cloud or edge gateway.

- **Short-range local control**  
Enables on-site initialization and diagnostics through a nearby mobile device.

## 4. System Architecture

The Block schematic illustrates the current autonomous  irrigation system. It integrates renewable energy generation, battery storage, embedded control, wireless communication and finally, Irrigation valve actuation. 


<img src="images/architecture.png" alt="MOSIC controller">
<!-- <img src="images/architecture.png" alt="MOSIC controller" height="250"> -->
<!-- ![MOSIC controller front view](images/architecture.png) -->

## 5. Functional Requirements

- Control connected solenoid valves for irrigation actuation.
- Support connection of selected sensors and actuators through a modular I/O rack.
- Allow configuration of connected devices and workflows without firmware changes.
- Support remote configuration assignment based on specific messages.
- Support short-range control for initialization and troubleshooting.
- Exchange field data, status updates, and control messages through LoRaWAN.

## 6. Non-Functional Requirements
- Operate reliably under field conditions with limited power and intermittent connectivity.
- Maintain consistent handling of operational, valve-status, and water-supply data.
- Support extension to multiple irrigation zones, outlets, and supported peripherals without redesign.
- Be maintainable through modular hardware/software structure and clear documentation.
- Minimize energy consumption to support extended autonomous operation.
- Use cost-effective components to support affordable deployment and replication.
- Support deployment in remote agricultural environments using photovoltaic charging and battery-based power.

## 7. Electronics Design
- **Power supply subsystem**  
A 10W solar panel serves as the main and primary source for the system. It is connected to a Maximum Power Point Tracking solar power manager, which optimizes solar power extraction, while charging the 18650 li-ion batteries. The batteries provide energy storage for time periods of no solar irradiance.  
The MPPT solar controller also provides a regulated 5V DC output which supplies both the Raspberry Pi Zero W with the LoRa SX1262 HAT and a boost converter which is used to step the 5V DC  to a regulated 9V DC supply, to be used from the L298N H-Bridge and the solenoid valves.

- **Control and Communication Subsystem**  
The central processing unit is a Raspberry Pi Zero W which performs the system monitoring and valve control. The LoRaWAN SX1262 HAT is interfaced via the SPI protocol to the Raspberry Pi and it’s connected via an UMCC connector to the appropriate EU 868mhz antenna. There is also a momentary ON/OFF push button switch, attached between a single GPIO pin of the raspberry and the power/signal ground used for toggling the Rpi’s Wi-Fi on and off.

- **Irrigation Actuation Subsystem**  
The L298N H-bridge module is powered by the regulated 9V from the Step-up (Booster) module. It is interfaced using four(4) GPIO pins of the Raspberry Pi zero. 

### PCB layout description

No custom PCB layout is used in the current MOSIC version. The hardware is assembled from off-the-shelf electronic modules mounted and interconnected through the modular I/O rack, interface components, and wiring.

### Main MOSIC components

<table style="border-collapse: collapse; border: 1px solid black;">
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Raspberry Pi Zero W with Headers</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/raspi.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Waveshare SX1262 LoRaWAN HAT – 868 MHz</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/hat.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Hunter PGV100 G-9V Solenoid Valves</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/valves.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Waveshare Solar Power Manager (D) 6-24V</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/power.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Battery Holder - 4x18650 (wire leads)</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/battery_holder.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Waveshare Solar Panel 10W 340x232mm</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/panel.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Adafruit DIN Rail Mount – 2×20 IDC</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/mount.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">L298N Dual H-Bridge Stepper Motor Driver Module</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/motor.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">SX1308 DC–DC Step-Up Converter (2–24 V, 2 A)</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/converter.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">PCF8563 Real-Time Clock (RTC) Module</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/clock.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">16 mm Momentary Push Button – Panel Mount</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/button.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">LoRa Outdoor Waterproof Antenna 868MHz - LPWA Antenna 5dBi</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/antenna.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Adapter Cable – SMA Female to U.FL, 20 cm</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/cable.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">SanDisk Ultra microSDHC Card – 32 GB</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/microsd.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">Battery Lithium 18650 3.6V 3400mAh - Samsung INR18650-35E</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/battery.png"></td>
  </tr>
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;">40-Pin GPIO Extension Cable for Raspberry Pi</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px;"><img src="images/extention_cable.png"></td>
  </tr>
</table>

### Electrical characteristics

<table style="border-collapse: collapse; border: 1px solid black;">
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px; font-weight: bold">Characteristic</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px; font-weight: bold">Typical</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Operating Voltage</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">3.9–4.0 V</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Operating Voltage Range</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">3.02–4.20 V</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Average Current</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~228–265 mA</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Peak Current</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~747 mA	</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Average Power</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">0.84–1.06 W</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Peak Power (Radio & System startup spikes)</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~3.32 W</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Maximum Charging Current (mixed/cloudy conditions)</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~818 mA</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Maximum Current supported by the L298N (peak per channel)</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">3 A</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Average single solenoid Current draw </td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~1.2-1.5A</td>
  </tr>
</table>

## 8. Mechanical Design

### Materials
Single ABS thermoplastic enclosure box with dimensions 250x200x90.  
Two (2) M14 ABS Cable glands.  
Ten (10) M3 x 8mm stainless steel self tapping screws.  

### Dimensions
Total external dimensions (inc cable glands) 210mm W * 280mm H * 100mm D.

<img src="images/dimensions.png" alt="Dimensions">

### Enclosure design/ modules positions

<img src="images/design.png" alt="Enclosure design">

## 9. Bill of Materials (BOM)

For one MOSIC we need the following.

---

<table style="border-collapse: collapse; border: 1px solid black;">
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px; font-weight: bold;">Component title</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px; font-weight: bold;">Quantity</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px; font-weight: bold;">Unit cost</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Raspberry Pi Zero W with Headers</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">24.2 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Waveshare SX1262 LoRaWAN HAT – 868 MHz</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">29.9 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Hunter PGV100 G-9V Solenoid Valves</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">14.8 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Battery Holder - 4x18650 (wire leads)</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">2</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">1.2 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Waveshare Solar Panel 10W 340x232mm</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">14.8 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">L298N Dual H-Bridge Stepper Motor Driver Module</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1 (per 2 valves)</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">5.1 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">SX1308 DC–DC Step-Up Converter (2–24 V, 2 A)</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">2.5 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">PCF8563 Real-Time Clock (RTC) Module</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">9.9 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">16 mm Momentary Push Button – Panel Mount</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">2</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">0.6 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">LoRa Outdoor Waterproof Antenna 868MHz - LPWA Antenna 5dBi</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">3.6 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Adapter Cable – SMA Female to U.FL, 20 cm</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">1.8 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">SanDisk Ultra microSDHC Card – 32 GB</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">6.9 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Battery Lithium 18650 3.6V 3400mAh - Samsung INR18650-35E</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">8</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">5.8 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">40-Pin GPIO Extension Cable for Raspberry Pi</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">1</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">2 €</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px; font-weight: bold;">Total BOM</td>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px; font-weight: bold;"></td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px; font-weight: bold;">250.7 €</td>
  </tr>
</table>

## 10. Firmware/Software (If Applicable)
### Firmware description  
MOSIC runs a Node.js-based control application that manages device configuration, LoRaWAN communication, connected peripherals, irrigation actuation, scheduling, and local control functions.

### Programming environment
The software runs on Raspberry Pi OS on the Raspberry Pi Zero. The Node.js application integrates the RadioLib LoRaWAN stack through a native N-API interface, enabling direct interaction with the LoRaWAN communication layer.

### Communication protocols
MOSIC uses LoRaWAN for long-range, low-power field communication. It also provides a short-range local wi-fi interface for temporary on-site setup, initialization, diagnostics, and maintenance through a nearby mobile device.


## 11. Manufacturing and Fabrication
PCB fabrication, panelization, and custom mechanical fabrication are not applicable in the current MOSIC version, as the device is assembled from off-the-shelf electronic modules, interface components, and wiring according to the documented assembly layout.

## 12. Assembly Instructions
Follows a step-by-step assembly procedure.

### 0 - Preparation

Before mounting the electronics in the enclosure, use a step bit to drill two 14mm holes for the cable glands and one 10mm hole for the momentary button at the locations shown on the diagram in Section 8.  Install the button, the glands and route the solenoid cables  as well as the solar panel wires through the glands, and tighten them.

### I - Prepare the following components:
- Raspberry Pi Zero W
- Waveshare SX1262 LoRa HAT and Antenna
- Waveshare Solar Power Manager (D)
- L298N H-Bridge motor driver
- Samsung INR18650-35E Li-ion batteries
- Solar panel
- MicroSD card
- Jumper wires and connectors
- Enclosure and mounting hardware

### II – Prepare the Raspberry Pi
Flash the Raspberry Pi OS image onto the microSD card, enable SSH and configure Wi-Fi credentials. Install required software, enable SPI communication. Enable required services and configure components to reduce power consumption.

Insert the microSD card into the Raspberry Pi.

### III – Install the SX1262 LoRa HAT
Mount the Rpi zero with self tapping screws in the rails of the enclosure at the location shown on the diagram in Section 8. Align the Waveshare SX1262 HAT with the Raspberry Pi GPIO header. Press the HAT firmly onto the GPIO connector.

Attach the LoRa antenna to the SMA connector before powering the board.

### IV – Assemble the Power System
Mount the battery holder with self tapping screws in the rails of the enclosure at the location shown on the diagram in Section 8. Install the FULLY charged  Samsung INR18650-35E battery (or batteries) into the battery holder.

Connect the battery to the Solar Power Manager (D) using the screw terminals

Connect the solar panel to the solar input terminals.

Measure the battery voltage using a multimeter. It should be ~4.2V

### V – Connect Power to the Raspberry Pi
Connect the 5 V regulated output of the Solar Power Manager (D) to the Raspberry Pi power input. *Note: Verify the output voltage is indeed 5V before connecting.

### VI – Connect the L298N H-Bridge module.
Mount the H-bridge module with self tapping screws in the rails of the enclosure at the location shown on the diagram in Section 8.

Connect the 5V supply from the MPPT solar manager to the step-up converter. Make sure the converter’s potentiometer is rotated so that it outputs 9V with 2% error margin.

Connect the 9v booster module output to the power input of the H-Bridge module. 

Connect the two(2)  motor channel outputs to the solenoid valve wires, taking note of the polarity.

Connect the four (4) Raspberry Pi GPIO control pins to the L298N input pins.

**Important**: Connect the grounds of the Raspberry Pi, Solar Power Manager, and L298N together to establish a common reference.


### Required tools

- Phillips head screwdriver for mounting the modules in the enclosure. 
- Power drill with step bit for the cable glands and the momentary switch.
- Flat head screwdriver for removing and re attaching the cover of the enclosure.
- Wire cutter OR pre-cut/pre-stripped wires.
- Smaller flat heat screwdriver used in loosening/tightening on the screw terminals

### Time estimation
<table style="border-collapse: collapse; border: 1px solid black;">
  <tr>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px; font-weight: bold;">Action</td>
    <td style="text-align:center; vertical-align:middle; padding: 8px 12px; font-weight: bold;">Estimation</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Initial micro SD card setup</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~45min</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Mounting the hardware and wiring the modules in the enclosure</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;"> ~1h</td>
  </tr>
  <tr>
    <td style="text-align:left; vertical-align:middle; padding: 8px 12px;">Connecting to the LoRaWAN network and testing all functions</td>
    <td style="text-align:right; vertical-align:middle; padding: 8px 12px;">~30min</td>
  </tr>
</table>

## 13. Calibration and Testing

### Calibration procedures

### Functional testing
- Making sure voltage polarities in the system are correct and ALL batteries are seated correctly.
- Ensure that the Voltage output of the booster module is set within spec (9V  +-2%).
- Test solar charging functionality.
- Test WiFi connectivity and momentary button functionality.
- Ensure good connectivity to the LoRaWAN network. Test device from terminal with WiFi on and making sure the node appears in Chirpstack.
- Test that the Raspberry Pi zero W recovers after power interruption and has consistent logging.
- Test functionality by enabling and disabling the latching system in the solenoid valves. 

### Quality assurance checks
- Visual inspection of the hardware. Verify that all modules are properly mounted and verify cable strain relief.
- All the screw mount terminals should be tight, regardless if they are in use or not.
- Cable glands should be mounted tightly on the case using the supplied o-rings and the wires passing through should be snug.
- The cover of the enclosure should have the weatherproofing flange present and fully seated.
- Making sure the cover is correctly positioned and the four (4) mounting screws are tightened with equal force

## 14. Performance Specifications
Accuracy, resolution, power consumption, throughput, response time.

## 15. Safety and Compliance

### Electrical safety
Operating voltage below hazardous SELV (<12 V DC) limits. Battery charging managed by MPPT controller. There is no mains voltage present. The  Lithium-ion battery safety is ensured with  proper charging, protection, and enclosure.

### EMC compliance
The Raspberry Pi Zero W used, complies with the European Electromagnetic Compatibility Directive (2014/30/EU) and has been tested against EN 55032 (emissions), EN 55024 (immunity), EN 301 489-1, and EN 301 489-17 for its integrated Wi-Fi and Bluetooth radio interfaces.

### Environmental standards
Use of RoHS-compliant commercial modules where available. WEEE recycling and proper lithium-ion battery disposal process  is  followed.  Outdoor deployment of the system,  uses an appropriate Shockproof enclosure with a IK10 rating that is also  weatherproof with an IP67 rating .

## 16. Licensing and Usage Rights

### Chosen open hardware license
The MOSIC software, firmware, documentation, and other eligible project materials are licensed under the European Union Public Licence, version 1.2 (EUPL-1.2).

Hardware design files are covered by the EUPL-1.2 only where the licence is legally applicable to those materials. Any third-party components remain subject to their original licences.
### Attribution requirements
Reuse, modification, and redistribution must preserve all applicable copyright notices, authorship information, licence notices, and references to the EUPL-1.2.

Appropriate attribution should be provided to the original authors and organisation, for example:

“Fragkopoulos, M. et al., AltSol.”

Any modified version should clearly identify the changes made and must not imply endorsement by the original authors or organisation.

### Commercial use permissions
Commercial use is permitted under the EUPL-1.2.

Where the software, firmware, or covered derivative works are distributed or made available in a manner covered by the licence, the corresponding source code and relevant modifications must be made available in accordance with the EUPL-1.2.

Redistributed copies must include the EUPL-1.2 licence text, preserve the required notices, and comply with the licence’s reciprocity and source-availability obligations.

Third-party libraries, hardware components, and other dependencies retain their respective licences and must be used and redistributed in compliance with those separate terms.

## 17. Reproducibility and Validation

### Steps for full reproduction
Reproduce MOSIC by sourcing the listed off-the-shelf components, assembling them according to the hardware layout, installing the required software on the Raspberry Pi Zero, configuring the communication layer, and connecting the selected sensors and actuators through the modular I/O rack.

### Dependencies
MOSIC depends on the specified hardware modules, Raspberry Pi OS, the Node.js control application, the LoRaWAN integration, compatible irrigation peripherals, and a compatible cloud application for configuration, monitoring, and workflow management.

### Validation results

## 18. Versioning and Changelog

### Versioning scheme
MOSIC follows semantic versioning using the format `vMAJOR.MINOR.PATCH`, where major versions indicate hardware or architecture changes, minor versions indicate compatible feature or assembly updates, and patch versions indicate corrections or small documentation/software fixes.

### Changelog
v0.1 – Initial prototype version documented for development and validation; includes the current MOSIC hardware assembly, modular I/O concept, power subsystem, communication setup, and software dependencies.

## 19. Known Limitations
- MOSIC’s battery autonomy can be reduced after several consecutive cloudy days, as photovoltaic charging may not be sufficient to fully recover the battery level. This limitation is considered acceptable for Mediterranean irrigation use cases, where the main irrigation period typically coincides with high solar availability.

- MOSIC cannot function as a fully standalone device. It requires a compatible cloud application or edge gateway to forward configuration, monitoring, and control messages in the expected format.

## 20. Citation and Acknowledgements

### Recommended citation format
Fragkopoulos, M. et al. (2026). *MOSIC – Modular Open-Source Irrigation Controller* (Version 0.1). AltSol. Available at: [https://github.com/altsol/mosic](https://github.com/altsol/mosic).

### Funding acknowledgements
This work was developed in the context of the OpenAgri project and the POIS SIP6 pilot, with support from the OpenAgri Open Call.

## 21. Contact and Support
Maintainer name: Markos Fragkopoulos  
Institution: Altsol  
Support email/Issue tracker: [ma.fragkopoulos@gmail.com](mailto:ma.fragkopoulos@gmail.com)

## License

Original code in this repository is licensed under the European Union
Public Licence, version 1.2 (`EUPL-1.2`).
[![License: EUPL-1.2](https://img.shields.io/badge/License-EUPL--1.2-blue.svg)](LICENSE)

---

---

<p align="center">
  <a href="https://european-union.europa.eu/">
    <img src="https://rea.ec.europa.eu/sites/default/files/styles/embed_medium/public/2026-10/eu_funded_en_0.jpg?itok=fI6Otcjw" alt="Funded by the European Union" width="300">
  </a>
  &nbsp;&nbsp;&nbsp;
  <a href="https://horizon-openagri.eu/">
    <img src="https://raw.githubusercontent.com/agstack/OpenAgri-UserDashboard/main/public/logo.png" alt="OpenAgri" width="180">
  </a>
</p>

---

*This ADS is part of a sub-project that has received funding from the European Union's Horizon Europe research and innovation programme under project OpenAgri (grant agreement No 101134083)*
