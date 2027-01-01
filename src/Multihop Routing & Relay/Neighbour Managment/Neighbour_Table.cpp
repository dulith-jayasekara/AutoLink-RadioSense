/**
 * @file Neighbour_Table.cpp
 * @brief Fixed neighbour-table storage, lifecycle and public coordination.
 * @details Owns the private static table and slot occupancy state. Individual
 * entry fields are delegated to Neighbour_GPS.cpp and
 * Neighbour_Link_Statistics.cpp through internal interfaces.
 */

#include "Neighbour_Management.h"

#include <Arduino.h>
#include <freertos/FreeRTOS.h>
#include <freertos/semphr.h>
#include <math.h>
#include <string.h>

#include "Config.h"
#include "../../Core/GPS Management/GPS_Manager.h"

/** Fixed neighbour storage. External modules cannot access this array directly. */
static NeighbourEntry neighbourTable[MAX_NEIGHBOURS];

/** Most recently applied Beacon GPS freshness results for each neighbour. */
static BeaconGPSFreshnessInfo neighbourGPSFreshness[MAX_NEIGHBOURS];

/** One independent occupancy flag for each fixed table slot. */
static bool occupied[MAX_NEIGHBOURS] = {false};

/** Number of occupied table slots. */
static uint8_t neighbourCount = 0;
static SemaphoreHandle_t neighbourTableMutex = nullptr;

namespace
{
    class NeighbourTableLock
    {
    public:
        NeighbourTableLock()
            : locked(
                  neighbourTableMutex != nullptr &&
                  xSemaphoreTake(neighbourTableMutex, portMAX_DELAY) == pdTRUE)
        {
        }

        ~NeighbourTableLock()
        {
            if (locked)
            {
                xSemaphoreGive(neighbourTableMutex);
            }
        }

        bool IsLocked() const
        {
            return locked;
        }

    private:
        bool locked;
    };

    int FindFreeSlot()
    {
        for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
        {
            if (!occupied[i])
            {
                return i;
            }
        }
        return -1;
    }

    int FindLeastRecentlyUpdatedSlot()
    {
        int oldestIndex = -1;
        uint32_t oldestAge = 0;

        for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
        {
            if (!occupied[i])
            {
                continue;
            }

            const uint32_t age = millis() - neighbourTable[i].lastSeen;
            if (oldestIndex < 0 || age > oldestAge)
            {
                oldestIndex = i;
                oldestAge = age;
            }
        }

        return oldestIndex;
    }

    void ClearSlot(uint8_t index)
    {
        if (index >= MAX_NEIGHBOURS)
        {
            return;
        }

        occupied[index] = false;
        memset(&neighbourTable[index], 0, sizeof(NeighbourEntry));
        neighbourGPSFreshness[index] = {
            static_cast<uint8_t>(GPS_UNAVAILABLE),
            static_cast<uint8_t>(GPS_UNAVAILABLE),
            static_cast<uint8_t>(GPS_UNAVAILABLE),
            false};
    }

    void UpdateAllDisplacementsUnlocked(
        int32_t currentLatitude,
        int32_t currentLongitude)
    {
        for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
        {
            if (!occupied[i])
            {
                continue;
            }

            NeighbourEntry &entry = neighbourTable[i];
            if (!NeighbourManagementInternal::HasPosition(
                    entry.latitude,
                    entry.longitude) ||
                !NeighbourManagementInternal::HasPosition(
                    currentLatitude,
                    currentLongitude))
            {
                entry.displacement = NAN;
            }
            else
            {
                entry.displacement = calculateDisplacement(
                    currentLatitude,
                    currentLongitude,
                    entry.latitude,
                    entry.longitude);
            }
        }
    }
}

void initializeNeighbourTable()
{
    if (neighbourTableMutex == nullptr)
    {
        neighbourTableMutex = xSemaphoreCreateMutex();
    }
    if (neighbourTableMutex == nullptr)
    {
        Serial.println("ERROR: Neighbour table mutex could not be created.");
        return;
    }

    NeighbourTableLock lock;
    if (!lock.IsLocked())
    {
        Serial.println("ERROR: Neighbour table could not be initialized.");
        return;
    }

    memset(neighbourTable, 0, sizeof(neighbourTable));
    memset(occupied, 0, sizeof(occupied));

    for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
    {
        neighbourGPSFreshness[i] = {
            static_cast<uint8_t>(GPS_UNAVAILABLE),
            static_cast<uint8_t>(GPS_UNAVAILABLE),
            static_cast<uint8_t>(GPS_UNAVAILABLE),
            false};
    }
    neighbourCount = 0;
}

int findNeighbour(const uint8_t nodeID[6])
{
    if (nodeID == nullptr)
    {
        return -1;
    }

    for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
    {
        if (occupied[i] &&
            memcmp(neighbourTable[i].nodeID, nodeID, 6) == 0)
        {
            return i;
        }
    }
    return -1;
}

bool getNeighbourValidationHistory(
    const uint8_t nodeID[6],
    uint16_t &lastSequence,
    uint32_t &lastGpsMeasurementTimestamp)
{
    lastSequence = 0;
    lastGpsMeasurementTimestamp = GPS_TIMESTAMP_UNAVAILABLE;

    const int index = findNeighbour(nodeID);
    if (index < 0)
    {
        return false;
    }

    lastSequence = neighbourTable[index].lastSequence;
    lastGpsMeasurementTimestamp =
        neighbourTable[index].lastGpsMeasurementTimestamp;
    return true;
}

bool getNeighbourGPSFreshnessInfo(
    const uint8_t nodeID[6],
    BeaconGPSFreshnessInfo &freshnessInfo)
{
    freshnessInfo = {
        static_cast<uint8_t>(GPS_UNAVAILABLE),
        static_cast<uint8_t>(GPS_UNAVAILABLE),
        static_cast<uint8_t>(GPS_UNAVAILABLE),
        false};

    const int index = findNeighbour(nodeID);
    if (index < 0)
    {
        return false;
    }

    freshnessInfo = neighbourGPSFreshness[index];
    return true;
}

bool addOrUpdateNeighbour(
    const uint8_t nodeID[6],
    uint16_t sequence,
    uint16_t sequenceDifference,
    BeaconGPSUpdate gpsUpdate,
    const BeaconGPSFreshnessInfo &freshnessInfo,
    uint32_t timestamp,
    uint64_t lastReceivedTimestampMilliseconds,
    int32_t latitude,
    int32_t longitude,
    uint16_t heading,
    uint16_t speed,
    int16_t rssi,
    float snr,
    int32_t currentLatitude,
    int32_t currentLongitude)
{
    if (nodeID == nullptr)
    {
        return false;
    }

    NeighbourTableLock lock;
    if (!lock.IsLocked())
    {
        return false;
    }

    int index = findNeighbour(nodeID);
    const bool isNew = index < 0;
    bool replacingOldest = false;
    if (index < 0)
    {
        index = FindFreeSlot();
        if (index < 0)
        {
            // The table is at capacity. Replace the occupied entry whose
            // lastSeen timestamp is the oldest; unsigned millis() subtraction
            // also preserves this comparison across millis() rollover.
            index = FindLeastRecentlyUpdatedSlot();
            if (index < 0)
            {
                Serial.println("Neighbour table full; no occupied entry to replace.");
                return false;
            }

            Serial.printf(
                "Neighbour table full; replacing oldest Node ID %02X:%02X:%02X:%02X:%02X:%02X.\n",
                neighbourTable[index].nodeID[0],
                neighbourTable[index].nodeID[1],
                neighbourTable[index].nodeID[2],
                neighbourTable[index].nodeID[3],
                neighbourTable[index].nodeID[4],
                neighbourTable[index].nodeID[5]);

            ClearSlot(index);
            replacingOldest = true;
        }

        NeighbourEntry &entry = neighbourTable[index];
        memset(&entry, 0, sizeof(entry));
        memcpy(entry.nodeID, nodeID, 6);
        NeighbourManagementInternal::InitializeNeighbourGPS(entry);
        NeighbourManagementInternal::InitializeReceptionStatistics(entry);
        entry.lastSequence = sequence;
        occupied[index] = true;
        if (!replacingOldest)
        {
            ++neighbourCount;
        }
    }

    NeighbourEntry &entry = neighbourTable[index];
    if (!isNew)
    {
        // New entries are initialized with their first packet; existing entries
        // apply cumulative received/lost packet accounting here.
        NeighbourManagementInternal::UpdateReceptionStatistics(
            entry,
            sequenceDifference);
        entry.lastSequence = sequence;
    }

    memcpy(entry.nodeID, nodeID, 6);
    entry.lastSeen = millis();
    entry.lastReceivedTimestampMilliseconds =
        lastReceivedTimestampMilliseconds;
    entry.RSSI = rssi;
    entry.SNR = snr;

    NeighbourManagementInternal::UpdateNeighbourGPS(
        entry,
        neighbourGPSFreshness[index],
        gpsUpdate,
        freshnessInfo,
        timestamp,
        latitude,
        longitude,
        heading,
        speed,
        currentLatitude,
        currentLongitude);
    return true;
}

void updateAllDisplacements(
    int32_t currentLatitude,
    int32_t currentLongitude)
{
    NeighbourTableLock lock;
    if (!lock.IsLocked())
    {
        return;
    }
    UpdateAllDisplacementsUnlocked(currentLatitude, currentLongitude);
}

void removeExpiredNeighbours()
{
    NeighbourTableLock lock;
    if (!lock.IsLocked())
    {
        return;
    }

    const uint32_t now = millis();

    for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
    {
        if (!occupied[i])
        {
            continue;
        }

        // Refresh individual remote GPS fields independently of connectivity.
        NeighbourManagementInternal::RefreshNeighbourGPS(
            neighbourTable[i],
            neighbourGPSFreshness[i]);

        const uint32_t elapsed = now - neighbourTable[i].lastSeen;
        if (elapsed >= NEIGHBOUR_TIMEOUT_MS)
        {
            ClearSlot(i);
            if (neighbourCount > 0)
            {
                --neighbourCount;
            }
        }
    }

    // Refresh can invalidate a position, so distances must be cleared/recomputed
    // against the local position without a duplicate GPS interface.
    int32_t currentLatitude = GPS_LATITUDE_UNAVAILABLE;
    int32_t currentLongitude = GPS_LONGITUDE_UNAVAILABLE;
    double latitude = 0.0;
    double longitude = 0.0;
    if (GPS_GetLocation(latitude, longitude))
    {
        currentLatitude = static_cast<int32_t>(latitude * 10000000.0);
        currentLongitude = static_cast<int32_t>(longitude * 10000000.0);
    }
    UpdateAllDisplacementsUnlocked(currentLatitude, currentLongitude);
}

uint8_t getNeighbourCount()
{
    return neighbourCount;
}

bool copyNeighbourTableEntries(
    NeighbourEntry entries[],
    uint8_t capacity,
    uint8_t &entryCount)
{
    entryCount = 0;
    if (entries == nullptr && capacity > 0)
    {
        return false;
    }

    NeighbourTableLock lock;
    if (!lock.IsLocked() || capacity < neighbourCount)
    {
        return false;
    }

    for (uint8_t i = 0; i < MAX_NEIGHBOURS; ++i)
    {
        if (occupied[i])
        {
            entries[entryCount++] = neighbourTable[i];
        }
    }
    return true;
}

void printNeighbourTable()
{
    NeighbourManagementInternal::PrintNeighbourTable(
        neighbourTable,
        neighbourGPSFreshness,
        occupied,
        neighbourCount);
}
