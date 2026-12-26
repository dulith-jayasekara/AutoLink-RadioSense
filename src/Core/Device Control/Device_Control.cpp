#include "Device_Control.h"

#include <Arduino.h>
#include <ESPWebServer.hpp>

namespace
{
    constexpr uint16_t DEVICE_CONTROL_PORT = 8081;
    constexpr uint32_t RESTART_DELAY_MS = 500;

    ESPWebServer deviceControlServer(DEVICE_CONTROL_PORT);
    bool restartPending = false;
    uint32_t restartAt = 0;

    void HandleRestartRequest()
    {
        if (restartPending)
        {
            deviceControlServer.send(
                503,
                "application/json",
                "{\"accepted\":false,\"reason\":\"restart already pending\"}"
            );
            return;
        }

        deviceControlServer.sendHeader("Cache-Control", "no-store");
        deviceControlServer.send(
            202,
            "application/json",
            "{\"accepted\":true,\"action\":\"restart\"}"
        );
        restartPending = true;
        restartAt = millis() + RESTART_DELAY_MS;
    }

    void HandleUnknownRequest()
    {
        deviceControlServer.send(
            404,
            "application/json",
            "{\"error\":\"not found\"}"
        );
    }
}

void DeviceControl_Initialization()
{
    deviceControlServer.on("/api/restart", HTTP_POST, HandleRestartRequest);
    deviceControlServer.onNotFound(HandleUnknownRequest);
    deviceControlServer.begin();
    Serial.println("Device control service started on port 8081.");
}

void DeviceControl_HandleClient()
{
    deviceControlServer.handleClient();

    if (restartPending &&
        static_cast<int32_t>(millis() - restartAt) >= 0)
    {
        Serial.println("Restart command accepted; restarting ESP32.");
        ESP.restart();
    }
}
