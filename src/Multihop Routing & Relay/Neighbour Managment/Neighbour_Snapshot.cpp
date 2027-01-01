#include "Neighbour_Snapshot.h"

#include <Arduino.h>
#include <math.h>
#include <stdio.h>
#include <WebServer.h>

#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

namespace
{
    constexpr uint16_t NEIGHBOUR_SNAPSHOT_PORT = 8082;
    constexpr uint32_t SERVICE_TASK_STACK_SIZE = 8192;
    constexpr UBaseType_t SERVICE_TASK_PRIORITY = 1;
    constexpr BaseType_t SERVICE_TASK_CORE = 0;
    constexpr size_t MAX_ENTRY_JSON_SIZE = 512;
    constexpr size_t RESPONSE_HEADER_SIZE = 128;

    WebServer neighbourSnapshotServer(NEIGHBOUR_SNAPSHOT_PORT);

    bool FormatFloat(float value, char output[], size_t outputSize)
    {
        if (!isfinite(value))
        {
            const int length = snprintf(output, outputSize, "null");
            return length > 0 && static_cast<size_t>(length) < outputSize;
        }

        const int length = snprintf(output, outputSize, "%.7g", value);
        return length > 0 && static_cast<size_t>(length) < outputSize;
    }

    bool AppendEntry(String &json, const NeighbourEntry &entry)
    {
        char nodeId[18];
        snprintf(
            nodeId,
            sizeof(nodeId),
            "%02X:%02X:%02X:%02X:%02X:%02X",
            entry.nodeID[0],
            entry.nodeID[1],
            entry.nodeID[2],
            entry.nodeID[3],
            entry.nodeID[4],
            entry.nodeID[5]);

        char snr[24];
        char displacement[24];
        char pdr[24];
        if (!FormatFloat(entry.SNR, snr, sizeof(snr)) ||
            !FormatFloat(entry.displacement, displacement, sizeof(displacement)) ||
            !FormatFloat(entry.pdr, pdr, sizeof(pdr)))
        {
            return false;
        }

        char buffer[MAX_ENTRY_JSON_SIZE];
        const int length = snprintf(
            buffer,
            sizeof(buffer),
            "{\"nodeId\":\"%s\",\"lastSeen\":%lu,\"rssi\":%d,"
            "\"snr\":%s,\"latitude\":%ld,\"longitude\":%ld,"
            "\"heading\":%u,\"speed\":%u,\"timestamp\":%lu,"
            "\"lastReceivedTimestampMs\":%llu,"
            "\"lastGpsMeasurementTimestamp\":%lu,\"displacement\":%s,"
            "\"lastSequence\":%u,\"packetsReceived\":%lu,"
            "\"packetsLost\":%lu,\"pdr\":%s,\"pdrAvailable\":%s}",
            nodeId,
            static_cast<unsigned long>(entry.lastSeen),
            static_cast<int>(entry.RSSI),
            snr,
            static_cast<long>(entry.latitude),
            static_cast<long>(entry.longitude),
            static_cast<unsigned int>(entry.heading),
            static_cast<unsigned int>(entry.speed),
            static_cast<unsigned long>(entry.timestamp),
            static_cast<unsigned long long>(
                entry.lastReceivedTimestampMilliseconds),
            static_cast<unsigned long>(entry.lastGpsMeasurementTimestamp),
            displacement,
            static_cast<unsigned int>(entry.lastSequence),
            static_cast<unsigned long>(entry.packetsReceived),
            static_cast<unsigned long>(entry.packetsLost),
            pdr,
            entry.pdrAvailable ? "true" : "false");

        return length > 0 &&
               static_cast<size_t>(length) < sizeof(buffer) &&
               json.concat(buffer);
    }

    bool SerializeSnapshot(const NeighbourSnapshot &snapshot, String &json)
    {
        if (snapshot.count > MAX_NEIGHBOURS)
        {
            return false;
        }

        const size_t responseCapacity =
            RESPONSE_HEADER_SIZE +
            snapshot.count * (MAX_ENTRY_JSON_SIZE + 1);
        if (!json.reserve(responseCapacity) ||
            !json.concat("{\"success\":true,\"complete\":true,\"count\":") ||
            !json.concat(static_cast<unsigned long>(snapshot.count)) ||
            !json.concat(",\"neighbours\":["))
        {
            return false;
        }

        for (uint8_t index = 0; index < snapshot.count; ++index)
        {
            if ((index > 0 && !json.concat(",")) ||
                !AppendEntry(json, snapshot.entries[index]))
            {
                return false;
            }
        }

        return json.concat("]}");
    }

    void SendError(int statusCode, const char *error)
    {
        neighbourSnapshotServer.sendHeader("Cache-Control", "no-store");
        neighbourSnapshotServer.sendHeader("Access-Control-Allow-Origin", "*");
        neighbourSnapshotServer.send(
            statusCode,
            "application/json",
            String("{\"success\":false,\"complete\":false,\"error\":\"") +
                error + "\"}");
    }

    void HandleNeighbourSnapshot()
    {
        NeighbourSnapshot snapshot = {};
        if (!NeighbourSnapshot_Get(snapshot))
        {
            SendError(503, "snapshot_unavailable");
            return;
        }

        String response;
        if (!SerializeSnapshot(snapshot, response))
        {
            SendError(500, "snapshot_serialization_failed");
            return;
        }

        neighbourSnapshotServer.sendHeader("Cache-Control", "no-store");
        neighbourSnapshotServer.sendHeader("Access-Control-Allow-Origin", "*");
        neighbourSnapshotServer.send(200, "application/json", response);
    }

    void HandleUnknownRequest()
    {
        SendError(404, "not_found");
    }

    void NeighbourSnapshotServiceTask(void *)
    {
        for (;;)
        {
            neighbourSnapshotServer.handleClient();
            vTaskDelay(pdMS_TO_TICKS(1));
        }
    }
}

bool NeighbourSnapshot_Get(NeighbourSnapshot &snapshot)
{
    snapshot.count = 0;
    return copyNeighbourTableEntries(
        snapshot.entries,
        MAX_NEIGHBOURS,
        snapshot.count);
}

bool NeighbourSnapshot_Initialization()
{
    neighbourSnapshotServer.on(
        "/api/neighbours",
        HTTP_GET,
        HandleNeighbourSnapshot);
    neighbourSnapshotServer.onNotFound(HandleUnknownRequest);
    neighbourSnapshotServer.begin();

    const BaseType_t taskCreated = xTaskCreatePinnedToCore(
        NeighbourSnapshotServiceTask,
        "neighbour-snapshot",
        SERVICE_TASK_STACK_SIZE,
        nullptr,
        SERVICE_TASK_PRIORITY,
        nullptr,
        SERVICE_TASK_CORE);
    if (taskCreated != pdPASS)
    {
        Serial.println(
            "ERROR: Neighbour snapshot HTTP service task could not start.");
        return false;
    }

    Serial.printf(
        "Read-only neighbour snapshot service started on port %u.\r\n",
        NEIGHBOUR_SNAPSHOT_PORT);
    return true;
}
