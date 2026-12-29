/**
 * @file Device_Api.cpp
 * @brief HTTP API used by the AutoLink mobile application.
 */

#include "Device_Api.h"

#include <Arduino.h>
#include <WebServer.h>

#include "../GPS Management/GPS_Manager.h"
#include "../LoRa Management/LoRa_Manager.h"
#include "../Timestamp Management/Time_Manager.h"
#include "../WiFi Management/Wifi_Manager.h"

namespace
{
    constexpr uint16_t DEVICE_API_HTTP_PORT = 80;
    WebServer deviceApiServer(DEVICE_API_HTTP_PORT);

    void HandleDeviceInfo()
    {
        const LoRaConfiguration configuration = LoRa_GetConfiguration();
        const String json =
            String("{\"deviceType\":\"AutoLink RadioSense\",\"nodeId\":\"") +
            NODE_ID +
            "\",\"lora\":{\"available\":true,\"status\":\"" +
            LoRa_StatusName(LoRa_GetStatus()) +
            "\",\"configuration\":{\"frequencyHz\":" +
            String(configuration.frequencyHz) +
            ",\"bandwidthHz\":" +
            String(configuration.bandwidthHz) +
            ",\"spreadingFactor\":" +
            String(configuration.spreadingFactor) +
            ",\"codingRateDenominator\":" +
            String(configuration.codingRateDenominator) +
            ",\"txPowerDbm\":" +
            String(configuration.txPowerDbm) +
            ",\"syncWord\":" +
            String(configuration.syncWord) +
            ",\"preambleLength\":" +
            String(configuration.preambleLength) +
            ",\"crcEnabled\":" +
            (configuration.crcEnabled ? "true" : "false") +
            "}}}";

        deviceApiServer.sendHeader("Cache-Control", "no-store");
        deviceApiServer.send(200, "application/json", json);
    }

    void HandleLocation()
    {
        if (!deviceApiServer.hasArg("latitude") ||
            !deviceApiServer.hasArg("longitude") ||
            !deviceApiServer.hasArg("accuracy") ||
            !deviceApiServer.hasArg("fixTimestamp"))
        {
            deviceApiServer.send(
                400,
                "text/plain",
                "Missing location, accuracy, or fix timestamp field");
            return;
        }

        const GPS_ProcessResult result = GPS_ProcessLocation(
            deviceApiServer.arg("latitude"),
            deviceApiServer.arg("longitude"),
            deviceApiServer.arg("accuracy"),
            deviceApiServer.hasArg("speed")
                ? deviceApiServer.arg("speed")
                : String(),
            deviceApiServer.hasArg("heading")
                ? deviceApiServer.arg("heading")
                : String(),
            deviceApiServer.arg("fixTimestamp"));

        switch (result)
        {
        case GPS_PROCESS_INVALID:
            deviceApiServer.send(400, "text/plain", "Invalid location or fix data");
            return;
        case GPS_PROCESS_OUT_OF_RANGE:
            deviceApiServer.send(400, "text/plain", "Location or motion value out of range");
            return;
        case GPS_PROCESS_STALE:
            deviceApiServer.send(409, "text/plain", "Stale location fix");
            return;
        case GPS_PROCESS_ACCEPTED:
            deviceApiServer.send(200, "text/plain", "Location received");
            return;
        }
    }

    void HandlePhoneTimestamp()
    {
        if (!deviceApiServer.hasArg("timestamp"))
        {
            deviceApiServer.send(400, "text/plain", "Missing timestamp field");
            return;
        }

        uint64_t timestampMilliseconds = 0;
        if (!Time_ParsePhoneTimestamp(
                deviceApiServer.arg("timestamp"),
                timestampMilliseconds))
        {
            deviceApiServer.send(
                400,
                "text/plain",
                "Timestamp must be unsigned Unix milliseconds");
            return;
        }

        if (!Time_IsTimestampReasonable(timestampMilliseconds))
        {
            deviceApiServer.send(
                400,
                "text/plain",
                "Timestamp is outside the supported 2020-2100 range");
            return;
        }

        if (!Time_Synchronization(timestampMilliseconds))
        {
            deviceApiServer.send(
                500,
                "text/plain",
                "ESP32 clock synchronization failed");
            return;
        }

        deviceApiServer.send(200, "text/plain", "Clock synchronized");
    }

    void HandleNotFound()
    {
        deviceApiServer.send(404, "application/json", "{\"error\":\"not_found\"}");
    }
}

void DeviceApi_Initialization()
{
    deviceApiServer.on("/api/device-info", HTTP_GET, HandleDeviceInfo);
    deviceApiServer.on("/location", HTTP_POST, HandleLocation);
    deviceApiServer.on("/timestamp", HTTP_POST, HandlePhoneTimestamp);
    deviceApiServer.onNotFound(HandleNotFound);
    deviceApiServer.begin();

    Serial.println("Mobile device HTTP API started on port 80.");
}

void DeviceApi_HandleClient()
{
    deviceApiServer.handleClient();
}
