#pragma once
#include <Arduino.h>
#ifndef STUDY_ROUND
#define STUDY_ROUND 0
#endif
#ifndef STUDY_CAM
#define STUDY_CAM 0
#endif
#if STUDY_CAM
#if STUDY_ROUND || !defined(CONFIG_IDF_TARGET_ESP32) || !defined(ARDUINO_ESP32_DEV) || !defined(BOARD_HAS_PSRAM) || !defined(ARDUINO_PARTITION_huge_app)
#error "Select AI Thinker ESP32-CAM with Huge APP and STUDY_ROUND=0"
#endif
#else
#if !defined(ARDUINO_XIAO_ESP32S3) || !defined(BOARD_HAS_PSRAM)
#error "Select XIAO_ESP32S3, PSRAM: OPI PSRAM"
#endif
#if !ARDUINO_USB_CDC_ON_BOOT || !ARDUINO_USB_MODE
#error "Use Hardware CDC and JTAG, CDC On Boot enabled for setup over USB"
#endif
#endif
namespace study {
constexpr bool roundPanel = STUDY_ROUND;
constexpr const char *boardName = STUDY_CAM ? "cam" : (roundPanel ? "round" : "oled");
constexpr int columns = roundPanel ? 16 : 21;
constexpr int rows = roundPanel ? 6 : 4;
constexpr int width = roundPanel ? 240 : 128;
constexpr int height = roundPanel ? 240 : 64;
constexpr size_t maxJpeg = 512 * 1024;
constexpr uint32_t holdMs = 800;
constexpr uint32_t expireMs = 45000;
#if STUDY_CAM
constexpr int buttonPin = 12, displaySda = 13, displayScl = 14, cameraPwdn = 32;
#else
static_assert(D1 == 2 && D4 == 5 && D5 == 6 && D6 == 43 && D7 == 44 && D8 == 7 && D9 == 8 && D10 == 9);
constexpr int buttonPin = D1, displaySda = D4, displayScl = D5;
#endif
}  // namespace study
