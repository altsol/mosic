// lmic_wrapper.cc
// N-API bindings to expose LMIC functions to Node.js

#include <napi.h>

#include <array>
#include <cstdint>
#include <cstring>

#include "radiolib_module.h"

// uint64_t bytes_to_uint64(const uint8_t* buffer) {
//     uint64_t value;
//     std::memcpy(&value, buffer, sizeof(uint64_t));
//     return value;
// }

// Threadsafe function to call back into JS
static Napi::ThreadSafeFunction tsfn;

Napi::Value Start(const Napi::CallbackInfo &info)
{
  radiolib_start();
  return info.Env().Undefined();
}

Napi::Value Shutdown(const Napi::CallbackInfo &info)
{
  if (tsfn)
    tsfn.Release();
  return info.Env().Undefined();
}

Napi::Value SendUplink(const Napi::CallbackInfo &info)
{
  Napi::Env env = info.Env();

  if (info.Length() < 3 || !info[0].IsBuffer() || !info[1].IsNumber() || !info[2].IsBoolean()) {
    Napi::TypeError::New(env, "Expected: Buffer, Number (port), Boolean (confirm)").ThrowAsJavaScriptException();
    return env.Null();
  }

  Napi::Buffer<uint8_t> buffer = info[0].As<Napi::Buffer<uint8_t>>();
  uint8_t port = info[1].As<Napi::Number>().Uint32Value();
  bool confirm = info[2].As<Napi::Boolean>();

  downlink_t downlink = radiolib_sendAndReceive(buffer.Data(), buffer.Length(), port, confirm);
  handleEvent(EV_TXCOMPLETE, downlink);
  return env.Undefined();
}

// Helper to copy Buffer data to key value
void SetKeyValue(const Napi::Env &env, const Napi::Buffer<uint8_t> &buffer, uint64_t &key, size_t len)
{
  if (buffer.Length() != len)
    Napi::TypeError::New(env, "Invalid key length").ThrowAsJavaScriptException();
  else
    std::memcpy(&key, buffer.Data(), len);
}

// Helper to copy Buffer data to key buffer
void SetKeyBuffer(const Napi::Env &env, const Napi::Buffer<uint8_t> &buffer, uint8_t *key, size_t len)
{
  if (buffer.Length() != len)
    Napi::TypeError::New(env, "Invalid key length").ThrowAsJavaScriptException();
  else
    memcpy(key, buffer.Data(), len);
}

// Set OTAA keys
Napi::Value SetOTAAKeys(const Napi::CallbackInfo &info)
{
  Napi::Env env = info.Env();

  if (info.Length() != 3 || !info[0].IsBuffer() || !info[1].IsBuffer() || !info[2].IsBuffer()) {
    Napi::TypeError::New(env, "Expected 3 Buffer arguments: APPEUI, DEVEUI, APPKEY").ThrowAsJavaScriptException();
    return env.Undefined();
  }

  // Cast to Napi::Buffer
  Napi::Buffer<uint8_t> joinEUI = info[0].As<Napi::Buffer<uint8_t>>();
  Napi::Buffer<uint8_t> devEUI = info[1].As<Napi::Buffer<uint8_t>>();
  Napi::Buffer<uint8_t> appKey = info[2].As<Napi::Buffer<uint8_t>>();

  // Define expected sizes
  const size_t expectedJoinEUISize = sizeof(uint64_t);
  const size_t expectedDevEUISize = sizeof(uint64_t);
  const size_t expectedAppKeySize = 16;

  // Check lengths
  if (joinEUI.Length() != expectedJoinEUISize || devEUI.Length() != expectedDevEUISize || appKey.Length() != expectedAppKeySize) {
    Napi::TypeError::New(env, "Buffer lengths are incorrect. Expected sizes: APPEUI=8, DEVEUI=8, APPKEY=16").ThrowAsJavaScriptException();
    return env.Undefined();
  }

  SetKeyValue(env, joinEUI, JOINEUI, expectedJoinEUISize);
  SetKeyValue(env, devEUI, DEVEUI, expectedDevEUISize);
  SetKeyBuffer(env, appKey, APPKEY, expectedAppKeySize);
  return env.Undefined();
}

// Start join process
Napi::Value SetOnEventCallback(const Napi::CallbackInfo &info)
{
  Napi::Env env = info.Env();

  if (info.Length() != 1 || !info[0].IsFunction()) {
    Napi::TypeError::New(env, "Expected a callback function").ThrowAsJavaScriptException();
    return env.Undefined();
  }

  Napi::Function jsCallback = info[0].As<Napi::Function>();
  tsfn = Napi::ThreadSafeFunction::New(env, jsCallback, "JoinEventCallback", 0, 1);

  return env.Undefined();
}

void handleEvent(ev_t ev, downlink_t downlink)
{
  if (!tsfn)
    return; // No JS callback setup

  std::string event;
  uint8_t *payloadCopy = NULL;
  size_t len = 0;
  switch (ev) {
  case EV_JOINING:
    event = "EV_JOINING";
    break;
  case EV_JOINED:
    event = "EV_JOINED";
    break;
  case EV_TXCOMPLETE:
    event = "EV_TXCOMPLETE";
    printf("[Radiolib-native] handleEvent: ");
    if (downlink.downlinkLen) {
      printf("Received %d bytes of payload\n", downlink.downlinkLen);
      // Copy payload to heap buffer
      payloadCopy = new uint8_t[downlink.downlinkLen];
      memcpy(payloadCopy, downlink.downlinkData, downlink.downlinkLen);
      // reclaim memory
      free(downlink.downlinkData);
      len = downlink.downlinkLen;
    } else {
      printf("EV_TXCOMPLETE with no payload\n");
    }
    break;
  default:
    event = "UNKNOWN_EVENT-" + std::to_string(ev);
    break;
  }

  // Make a copy of the event string on the heap to ensure proper lifetime
  // (C++ string is not safe to capture by value in async callback)
  std::string *eventCopy = new std::string(event);

  // Call JS callback asynchronously
  napi_status status = tsfn.BlockingCall(
      // Capture raw pointers since lambda may outlive stack variables
      [payloadCopy, len, eventCopy](Napi::Env env, Napi::Function jsCallback) {
        // Create a JavaScript object to hold event string and payload buffer
        Napi::Object result = Napi::Object::New(env);
        result.Set("event", Napi::String::New(env, *eventCopy));
        if (payloadCopy) {
          Napi::Buffer<uint8_t> buffer = Napi::Buffer<uint8_t>::Copy(env, payloadCopy, len);
          result.Set("payload", buffer);
        } else
          result.Set("payload", env.Null());

        // Call the JS callback with the object
        jsCallback.Call({result});

        // Clean up native heap allocations
        if (payloadCopy)
          delete[] payloadCopy;
        delete eventCopy;
      });

  if (status != napi_ok) {
    // Cleanup memory on error
    if (payloadCopy)
      delete[] payloadCopy;
    delete eventCopy;
  }
}

Napi::Object Init(Napi::Env env, Napi::Object exports)
{
  exports.Set("start", Napi::Function::New(env, Start));
  exports.Set("shutdown", Napi::Function::New(env, Shutdown));
  exports.Set("sendUplink", Napi::Function::New(env, SendUplink));
  exports.Set("setOTAAKeys", Napi::Function::New(env, SetOTAAKeys));
  exports.Set("setOnEventCallback", Napi::Function::New(env, SetOnEventCallback));
  return exports;
}

NODE_API_MODULE(radiolib, Init)
