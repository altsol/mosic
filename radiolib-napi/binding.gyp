{
  "targets": [
    {
      "target_name": "radiolib",
      "sources": [
        "radiolib_wrapper.cc",
        "radiolib_module.cpp",
        "./Radiolib/src/RadioLib.h",
        "./Radiolib/src/hal/RPi/PiHal.h",
        "./Radiolib/src/Hal.cpp",
        "./Radiolib/src/Module.cpp",
        "./Radiolib/src/modules/SX126x/SX126x.cpp",
        "./Radiolib/src/modules/SX126x/SX126x_config.cpp",
        "./Radiolib/src/modules/SX126x/SX126x_commands.cpp",
        "./Radiolib/src/modules/SX126x/SX126x_LR_FHSS.cpp",
        "./Radiolib/src/modules/SX126x/SX1262.cpp",
        "./Radiolib/src/protocols/LoRaWAN/LoRaWAN.cpp",
        "./Radiolib/src/protocols/LoRaWAN/LoRaWANBands.cpp",
        "./Radiolib/src/protocols/PhysicalLayer/PhysicalLayer.cpp",
        "./Radiolib/src/utils/Cryptography.cpp",
        "./Radiolib/src/utils/CRC.cpp",
        "./Radiolib/src/utils/FEC.cpp",
        # "<!@(find ./Radiolib/src -name '*.cpp' | sort)"
      ],
      "include_dirs": [
        "<!(node -p \"require('node-addon-api').include\")",
        "<!(node -p \"require('node-addon-api').include_dir\")",
        "./Radiolib/src",
        "./Radiolib/src/hal",
        "./Radiolib/src/modules",
        "./Radiolib/src/protocols",
        "/usr/local/include",
        "/usr/include/lgpio"
      ],
      "libraries": [
      "-llgpio",      
      "-lpthread"
    ],
      "dependencies": ["<!(node -p \"require('node-addon-api').gyp\")"],
      "cflags_cc": ["-std=c++17"],
      "cflags!": [ "-fno-exceptions" ],
      "cflags_cc!": ["-fno-exceptions"],
      "defines": [
        "NAPI_DISABLE_CPP_EXCEPTIONS",
      ],
      "conditions": [
        ["OS==\"linux\"", {
          "libraries": ["-lrt"]
        }]
      ]

    }
  ]
}

