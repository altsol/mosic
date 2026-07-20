✅ To Build & Run LMIC Native Addon on Raspberry Pi

1. Install Build Tools & Dependencies

sudo apt update
sudo apt install build-essential python3
npm install -g node-gyp

2. Install Required Node Modules

npm install node-addon-api

3. Build the Native Addon

node-gyp configure build

4. Test the App

source test.sh

ℹ️ Make sure all .o files and source files are in the correct folder as per binding.gyp.
Also ensure your user has access to GPIO/SPI or run the app with sudo if needed.

