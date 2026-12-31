#pragma once

#include <Arduino.h>

namespace SerialSection
{
    inline void divider()
    {
        Serial.println("========================================");
    }

    inline void begin()
    {
        Serial.println();
        Serial.println();
        divider();
    }
}
