#include "SerialSection.h"
/**
 * @file Neighbour_Diagnostics.cpp
 * @brief Serial Monitor diagnostics for neighbour entries.
 * @details Formats unavailable data explicitly and preserves existing table
 * output fields while keeping all lengthy printing operations out of table logic.
 */

#include "Neighbour_Management.h"

#include <Arduino.h>
#include <math.h>

#include "Config.h"
#include "../../Core/GPS Management/GPS_Manager.h"

namespace
{
    const char *UnavailableGpsState(uint8_t state)
    {
        switch (state)
        {
        case GPS_FRESH:
            return "fresh";
        case GPS_STALE:
            return "stale";
        case GPS_EXPIRED:
            return "expired";
        case GPS_UNAVAILABLE:
        default:
            return "unavailable";
        }
    }
}

namespace NeighbourManagementInternal
{
    void PrintNeighbourTable(
        const NeighbourEntry neighbourTable[],
        const BeaconGPSFreshnessInfo neighbourGPSFreshness[],
        const bool occupied[],
        uint8_t neighbourCount)
    {
        Serial.println();
        Serial.println();
        Serial.println("=========== NEIGHBOUR TABLE ============");
        Serial.print("Active neighbours: ");
        Serial.println(neighbourCount);

        for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
        {
            if (!occupied[i])
            {
                continue;
            }

            Serial.println();
            SerialSection::divider();
            const NeighbourEntry &entry = neighbourTable[i];
            const BeaconGPSFreshnessInfo &freshness =
                neighbourGPSFreshness[i];

            Serial.printf(
                "Node ID: %02X:%02X:%02X:%02X:%02X:%02X\r\n",
                entry.nodeID[0],
                entry.nodeID[1],
                entry.nodeID[2],
                entry.nodeID[3],
                entry.nodeID[4],
                entry.nodeID[5]);
            Serial.printf(
                "Last seen: %lu ms ago\r\n",
                static_cast<unsigned long>(millis() - entry.lastSeen));
            Serial.printf("RSSI: %d dBm\r\n", entry.RSSI);
            Serial.printf("SNR: %.2f dB\r\n", entry.SNR);

            if (NeighbourManagementInternal::HasPosition(
                    entry.latitude,
                    entry.longitude))
            {
                Serial.printf(
                    "Latitude: %.7f (%s)\r\n",
                    entry.latitude / 10000000.0,
                    UnavailableGpsState(freshness.positionState));
                Serial.printf(
                    "Longitude: %.7f\r\n",
                    entry.longitude / 10000000.0);
            }
            else
            {
                Serial.printf(
                    "Position: unavailable (%s)\r\n",
                    UnavailableGpsState(freshness.positionState));
            }

            if (entry.heading == GPS_HEADING_UNAVAILABLE)
            {
                Serial.printf(
                    "Heading: unavailable (%s)\r\n",
                    UnavailableGpsState(freshness.headingState));
            }
            else
            {
                Serial.printf(
                    "Heading: %u degrees (%s)\r\n",
                    static_cast<unsigned int>(entry.heading),
                    UnavailableGpsState(freshness.headingState));
            }

            if (entry.speed == GPS_SPEED_UNAVAILABLE)
            {
                Serial.printf(
                    "Speed: unavailable (%s)\r\n",
                    UnavailableGpsState(freshness.speedState));
            }
            else
            {
                Serial.printf(
                    "Speed: %.2f m/s (%s)\r\n",
                    entry.speed / 100.0f,
                    UnavailableGpsState(freshness.speedState));
            }

            if (entry.timestamp == GPS_TIMESTAMP_UNAVAILABLE)
            {
                Serial.println("GPS timestamp: unavailable");
            }
            else
            {
                Serial.printf(
                    "Beacon timestamp: %lu Unix seconds\r\n",
                    static_cast<unsigned long>(entry.timestamp));
            }

            if (isnan(entry.displacement))
            {
                Serial.println("Displacement: unavailable");
            }
            else
            {
                Serial.printf(
                    "Displacement: %.2f metres\r\n",
                    entry.displacement);
            }

            if (entry.pdrAvailable)
            {
                Serial.printf("PDR: %.2f%%\r\n", entry.pdr);
            }
            else
            {
                Serial.println("PDR: Not available");
            }
            SerialSection::divider();
        }
    }
}
