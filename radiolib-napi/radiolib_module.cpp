// radiolibmodule.c
// Modular Radiolib integration for Node.js via N-API
#include "radiolib_module.h"
#include "hal/RPi/PiHal.h"
#include "modules/SX126x/SX1262.h"
#include "protocols/LoRaWAN/LoRaWAN.h"
#include <cstring>
#include <fstream>
#include <stdio.h>
#include <unistd.h>
#include <vector>

#include <filesystem>
namespace fs = std::filesystem;

uint16_t bootCountSinceUnsuccessfulJoin = 0;
const std::string filepathPersist = "./persist";
const std::string filenameNonces = filepathPersist + "/nonces.bin";

PiHal *hal;
Module *mod;
SX1262 *lora;
LoRaWANNode *lorawan;

// ---- OTAA keys storage ----
// uint64_t JOINEUI = 0x1111111111111111ULL;
// uint64_t DEVEUI = 0xb827eb026c9b0001ULL;
// uint8_t APPKEY[] = {0x2B, 0x5E, 0x44, 0x54, 0x60, 0xA1, 0x4C, 0xC9, 0xA9, 0x8C, 0x81, 0x9F, 0x79, 0x20, 0x9C, 0xD8};
uint64_t JOINEUI;
uint64_t DEVEUI;
uint8_t APPKEY[];

// Display a Key
// =============
void printKey(const char *name, const uint8_t *key, uint8_t len, bool lsb)
{
  const uint8_t *p;

  printf("%s : ", name);
  for (uint8_t i = 0; i < len; i++) {
    p = lsb ? key + len - i - 1 : key + i;
    printf("%02X", *p);
  }
  printf("\n");
}

// Display OTAA Keys
// =================
void printKeys(void)
{
  uint8_t buffer[32];
  std::memcpy(buffer, &DEVEUI, sizeof(uint64_t));
  printKey("DevEUI", buffer, 8, true);
  std::memcpy(buffer, &JOINEUI, sizeof(uint64_t));
  printKey("AppEUI", buffer, 8, true);
  printKey("AppKey", APPKEY, 16, false);
}

static bool is_started = false;

void radiolib_start()
{
  if (is_started)
    return;

  // Show board config
  printKeys();

  hal = new PiHal(0, 2000000);
  mod = new Module(hal, 21, 16, 18, 20);
  lora = new SX1262(mod);
  const LoRaWANBand_t *band = &EU868;

  int state;
  do {
    state = lora->begin();
    if (state != RADIOLIB_ERR_NONE)
      printf("[SX1262] init failed, code %d\n", state);
  } while (state != RADIOLIB_ERR_NONE);
  printf("[SX1262] init success! with state [%d]\n", state);

  lorawan = new LoRaWANNode(lora, band, 0);

  do {
    state = lorawan->beginOTAA(JOINEUI, DEVEUI, nullptr, APPKEY);
    if (state != RADIOLIB_ERR_NONE)
      printf("[LoRaWAN] beginOTAA failed, code %d\n", state);
  } while (state != RADIOLIB_ERR_NONE);

  // if we have previously saved nonces, restore them
  std::ifstream in(filenameNonces, std::ios::binary);
  if (in) {
    printf("[LoRaWAN] Restoring nonces\n");
    uint8_t buffer[RADIOLIB_LORAWAN_NONCES_BUF_SIZE]; // create somewhere to store nonces
    // in.seekg(0);
    in.read(reinterpret_cast<char *>(buffer), RADIOLIB_LORAWAN_NONCES_BUF_SIZE);
    state = lorawan->setBufferNonces(buffer); // send them to LoRaWAN
    if (state != RADIOLIB_ERR_NONE)
      printf("[LoRaWAN] Restoring nonces - failed, with state : %d\n", state);
    else
      printf("[LoRaWAN] Restoring nonces - succeeded, with state : %d\n", state);
  }

  // start trying to join
  state = RADIOLIB_ERR_NETWORK_NOT_JOINED;
  while (state != RADIOLIB_LORAWAN_NEW_SESSION) {
    printf("[LoRaWAN] Join ('login') to the LoRaWAN Network\n");
    state = lorawan->activateOTAA();

    // save the join counters (nonces) to permanent store
    printf("[LoRaWAN] Saving nonces to file\n");
    uint8_t buffer[RADIOLIB_LORAWAN_NONCES_BUF_SIZE];          // create somewhere to store nonces
    uint8_t *persist = lorawan->getBufferNonces();             // get pointer to nonces
    memcpy(buffer, persist, RADIOLIB_LORAWAN_NONCES_BUF_SIZE); // copy in to buffer
    // write nonces to file
    fs::create_directories(filepathPersist); // Creates parents if needed, ignores if exists
    std::ofstream out(filenameNonces, std::ios::binary);
    out.write(reinterpret_cast<char *>(buffer), RADIOLIB_LORAWAN_NONCES_BUF_SIZE);
    out.close();

    if (state != RADIOLIB_LORAWAN_NEW_SESSION) {
      printf("[LoRaWAN] Join failed with state: [%d]\n", state);

      // how long to wait before join attempts. This is an interim solution pending
      // implementation of TS001 LoRaWAN Specification section #7 - this doc applies to v1.0.4 & v1.1
      // it sleeps for longer & longer durations to give time for any gateway issues to resolve
      // or whatever is interfering with the device <-> gateway airwaves.
      uint32_t sleepForSeconds = std::min((bootCountSinceUnsuccessfulJoin++ + 1UL) * 60UL, 3UL * 60UL);
      printf("Boots since unsuccessful join: %d \n", bootCountSinceUnsuccessfulJoin);
      printf("Retrying join in %d seconds\n", sleepForSeconds);

      sleep(sleepForSeconds);
    } // if activateOTAA state
  } // while join

  printf("[LoRaWAN] joined! with state [%d]\n", state);

  // reset the failed join count
  bootCountSinceUnsuccessfulJoin = 0;

  // declare that Radiolib has started
  is_started = true;
}

downlink_t radiolib_sendAndReceive(uint8_t *data, int length, uint8_t port, bool confirm)
{
  if (!is_started) {
    printf("[Radiolib-native] Uplink send cancelled! - not started!!!\n");
    return {NULL, 0};
  }

  uint8_t* downlinkData = (uint8_t*)malloc(64);
  size_t downlinkLen = 0;
  LoRaWANEvent_t eventUp, eventDown;

  int state = lorawan->sendReceive(data, length, port, downlinkData, &downlinkLen, confirm, &eventUp, &eventDown); // Use base class transmit
  printf("[Radiolib-native] ✅ Data sent to ChirpStack! (with returned state: %d)\n", state);

  // Print received downlink
  if (downlinkLen > 0) {
    // DEBUG
    printf("Downlink data: ");
    for (size_t i = 0; i < downlinkLen; i++)
      printf("%02X ", downlinkData[i]);
    printf(" (len=%d, fPort=%d)\n", downlinkLen, eventDown.fPort);

    return {downlinkData, downlinkLen};
  }

  return {NULL, 0};
}

void radiolib_usleep(useconds_t useconds)
{
  usleep(useconds);
}
