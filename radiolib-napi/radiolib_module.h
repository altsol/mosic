// lmic_module.h
// Header file declaring LMIC control functions for Node.js integration via N-API

#ifndef RADIOLIB_MODULE_H
#define RADIOLIB_MODULE_H

#include <stdbool.h>
#include <stdint.h>

#include <unistd.h>

// Event types for event callback
enum _ev_t { EV_SCAN_TIMEOUT=1, EV_BEACON_FOUND,
             EV_BEACON_MISSED, EV_BEACON_TRACKED, EV_JOINING,
             EV_JOINED, EV_RFU1, EV_JOIN_FAILED, EV_REJOIN_FAILED,
             EV_TXCOMPLETE, EV_LOST_TSYNC, EV_RESET,
             EV_RXCOMPLETE, EV_LINK_DEAD, EV_LINK_ALIVE };

typedef enum _ev_t ev_t;

typedef struct {
  uint8_t *downlinkData;
  size_t downlinkLen;
} downlink_t;

extern uint64_t JOINEUI;
extern uint64_t DEVEUI;
extern uint8_t APPKEY[16];

// Initializes and joins LoRaWAN
void radiolib_start();

// Sends an uplink message using Radiolib (called by JS via N-API)
downlink_t radiolib_sendAndReceive(uint8_t *data, int length, uint8_t port, bool confirm);

// Handles an event produced by radiolib wrapper or module // TODO: currently handles events produced only my wrapper
void handleEvent(ev_t ev, downlink_t downlink);

/**
 * @brief Sleeps for a specified number of microseconds.
 *
 * This function suspends the execution of the calling thread 
 * for at least the given number of microseconds.
 *
 * @param useconds The number of microseconds to sleep.
 *
 * @note The actual sleep time may be longer due to system scheduler 
 * behavior and timer resolution.
 */
void radiolib_usleep(useconds_t useconds);

#endif // RADIOLIB_MODULE_H
