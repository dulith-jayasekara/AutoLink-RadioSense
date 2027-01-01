/**
 * @file Neighbour_Management.h
 * @brief Public and internal interfaces for the Neighbour Management subsystem.
 * @details This is the only dedicated header for neighbour management. Beacon
 * validation supplies already-decided GPS update operations and freshness
 * results; this module stores and maintains the resulting neighbour state.
 * Table storage is intentionally private to Neighbour_Table.cpp.
 */

#pragma once

#include <stdint.h>

#include "../Beacon Management/beacon.h"

/**
 * Maximum number of neighbours retained in the fixed-size static table.
 * When capacity is reached, a new neighbour replaces the entry with the oldest
 * lastSeen update; there is no first-in-first-out assumption.
 */
constexpr uint8_t MAX_NEIGHBOURS = 20;

/** Local reception inactivity interval for connectivity entries, in milliseconds. */
constexpr uint32_t NEIGHBOUR_TIMEOUT_MS = 120000UL;

/**
 * @brief State snapshot for one discovered neighbour.
 *
 * All GPS coordinate fields use the shared beacon representation: degrees
 * multiplied by 10^7. Timestamp fields use Unix seconds. RSSI is in dBm, SNR
 * is in dB, speed is in centimetres per second, displacement is in metres,
 * and link counters are packet counts.
 */
struct NeighbourEntry
{
    /// Six-byte Wi-Fi MAC address; unavailable only for cleared table slots.
    uint8_t nodeID[6];

    /// Local millis() value from the latest accepted beacon.
    uint32_t lastSeen;

    /// Phone-synchronized receiver time in Unix milliseconds, or zero if unavailable.
    uint64_t lastReceivedTimestampMilliseconds;

    /// Latest received signal strength in dBm.
    int16_t RSSI;

    /// Latest signal-to-noise ratio in dB.
    float SNR;

    /// Latitude in degrees * 10^7, or GPS_LATITUDE_UNAVAILABLE.
    int32_t latitude;

    /// Longitude in degrees * 10^7, or GPS_LONGITUDE_UNAVAILABLE.
    int32_t longitude;

    /// Course in degrees 0-359, or GPS_HEADING_UNAVAILABLE.
    uint16_t heading;

    /// Neighbour-reported speed in cm/s, or GPS_SPEED_UNAVAILABLE.
    uint16_t speed;

    /// Timestamp of the currently stored GPS measurement, or unavailable.
    uint32_t timestamp;

    /// Historical newest GPS timestamp retained as an ordering guard after expiry.
    uint32_t lastGpsMeasurementTimestamp;

    /// Geographic distance from the local node in metres, or NAN.
    float displacement;

    /// Most recently accepted beacon sequence number.
    uint16_t lastSequence;

    /// Cumulative number of accepted received beacons.
    uint32_t packetsReceived;

    /// Cumulative estimated missing packets from sequence differences.
    uint32_t packetsLost;

    /// Cumulative received / (received + estimated lost) * 100.
    float pdr;

    /// True after the first PDR calculation on an existing neighbour entry.
    bool pdrAvailable;
};

// Public Neighbour Management interface.

/** Initialize fixed table storage, occupancy, freshness metadata and counts. */
void initializeNeighbourTable();

/** Find an occupied neighbour by six-byte Node ID; returns index or -1. */
int findNeighbour(const uint8_t nodeID[6]);

/** Retrieve beacon-validation sequence and GPS timestamp history. */
bool getNeighbourValidationHistory(
    const uint8_t nodeID[6],
    uint16_t &lastSequence,
    uint32_t &lastGpsMeasurementTimestamp);

/** Retrieve the latest receiver-side GPS freshness metadata for a neighbour. */
bool getNeighbourGPSFreshnessInfo(
    const uint8_t nodeID[6],
    BeaconGPSFreshnessInfo &freshnessInfo);

/** Create or update an entry from an already validated received beacon. */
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
    int32_t currentLongitude);

/** Calculate metres between two 10^7-scaled positions, or NAN on invalid input. */
float calculateDisplacement(
    int32_t latitude1,
    int32_t longitude1,
    int32_t latitude2,
    int32_t longitude2);

/** Recalculate stored neighbour distances after a local GPS update. */
void updateAllDisplacements(
    int32_t currentLatitude,
    int32_t currentLongitude);

/** Remove connectivity-expired neighbours and refresh stored GPS lifecycles. */
void removeExpiredNeighbours();

/** Return the number of currently occupied neighbour slots. */
uint8_t getNeighbourCount();

/** Copy all occupied entries as one consistent read-only table snapshot. */
bool copyNeighbourTableEntries(
    NeighbourEntry entries[],
    uint8_t capacity,
    uint8_t &entryCount);

/** Print the complete active table to the Serial Monitor. */
void printNeighbourTable();

/**
 * Internal helpers shared between responsibility-oriented implementation files.
 * These declarations are not public neighbour-table storage access.
 */
namespace NeighbourManagementInternal
{
    bool HasPosition(int32_t latitude, int32_t longitude);
    void InitializeReceptionStatistics(NeighbourEntry &entry);
    void UpdateReceptionStatistics(NeighbourEntry &entry, uint16_t sequenceDifference);
    void InitializeNeighbourGPS(NeighbourEntry &entry);
    void InvalidateNeighbourGPS(NeighbourEntry &entry);
    
    void UpdateNeighbourGPS(
        NeighbourEntry &entry,
        BeaconGPSFreshnessInfo &storedFreshness,
        BeaconGPSUpdate updateMode,
        const BeaconGPSFreshnessInfo &freshnessInfo,
        uint32_t timestamp,
        int32_t latitude,
        int32_t longitude,
        uint16_t heading,
        uint16_t speed,
        int32_t currentLatitude,
        int32_t currentLongitude);
    
    void RefreshNeighbourGPS(NeighbourEntry &entry, BeaconGPSFreshnessInfo &storedFreshness);
    void PrintNeighbourTable(
        const NeighbourEntry neighbourTable[],
        const BeaconGPSFreshnessInfo neighbourGPSFreshness[],
        const bool occupied[],
        uint8_t neighbourCount);
}
