// XIAO ESP32S3 Sense with OPI PSRAM, or AI Thinker ESP32-CAM.
// In board.h set STUDY_ROUND=1 for B or STUDY_CAM=1 for C. Both zero for A.
#include "app.h"

void setup() { study::begin(); }
void loop() { study::tick(); }
