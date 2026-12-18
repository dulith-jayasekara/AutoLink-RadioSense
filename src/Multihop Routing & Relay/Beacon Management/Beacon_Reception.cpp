#include "beacon.h"

#include <Arduino.h>
#include <WiFi.h>
#include <string.h>

#include "Config.h"
#include "../../Core/GPS Management/GPS_Manager.h"
#include "../../Core/Timestamp Management/Time_Manager.h"
#include "../Neighbour Managment/Neighbour_Management.h"

namespace
{
    void MarkGpsFieldsUnavailable(BeaconPacket &packet)
    {
        packet.latitude = GPS_LATITUDE_UNAVAILABLE;
        packet.longitude = GPS_LONGITUDE_UNAVAILABLE;
        packet.speed = GPS_SPEED_UNAVAILABLE;
        packet.heading = GPS_HEADING_UNAVAILABLE;
        packet.timestamp = GPS_TIMESTAMP_UNAVAILABLE;
    }

    void SetFreshnessUnavailable(BeaconGPSFreshnessInfo &freshnessInfo)
    {
        freshnessInfo.positionState =
            static_cast<uint8_t>(GPS_UNAVAILABLE);
        freshnessInfo.speedState =
            static_cast<uint8_t>(GPS_UNAVAILABLE);
        freshnessInfo.headingState =
            static_cast<uint8_t>(GPS_UNAVAILABLE);
        freshnessInfo.measurementAgeAvailable = false;
    }

    bool validateBeaconNodeID(const uint8_t *nodeID)
    {
        if (nodeID == nullptr)
        {
            Serial.println("Ignored beacon with a missing Node ID.");
            return false;
        }

        uint8_t ownNodeID[BEACON_MAC_SIZE] = {};
        WiFi.macAddress(ownNodeID);
        if (memcmp(nodeID, ownNodeID, sizeof(ownNodeID)) == 0)
        {
            Serial.println("Ignored beacon from this node.");
            return false;
        }

        // All-zero and broadcast addresses are not individual node IDs.
        bool allZero = true;
        bool allBroadcast = true;
        for (uint8_t index = 0; index < BEACON_MAC_SIZE; ++index)
        {
            allZero = allZero && nodeID[index] == 0x00;
            allBroadcast = allBroadcast && nodeID[index] == 0xFF;
        }
        if (allZero)
        {
            Serial.println("Ignored beacon with an all-zero Node ID.");
            return false;
        }
        if (allBroadcast)
        {
            Serial.println("Ignored beacon with a broadcast Node ID.");
            return false;
        }

        // The least-significant bit of the first octet is the Individual/
        // Group bit; locally administered unicast addresses remain valid.
        if ((nodeID[0] & 0x01) != 0)
        {
            Serial.println("Ignored beacon with a multicast Node ID.");
            return false;
        }

        return true;
    }
}

bool validateReceivedBeacon(BeaconPacket &packet, uint16_t &sequenceDifference, BeaconGPSUpdate &gpsUpdate, BeaconGPSFreshnessInfo &freshnessInfo)
{
    sequenceDifference = 0;
    gpsUpdate = BeaconGPSUpdate::Invalidate;
    SetFreshnessUnavailable(freshnessInfo);

    // Reject invalid node identities before reading or updating neighbour state.
    if (!validateBeaconNodeID(packet.nodeID))
    {
        return false;
    }

    uint16_t previousSequence = 0;
    uint32_t previousGpsTimestamp = GPS_TIMESTAMP_UNAVAILABLE;
    const bool knownNeighbour = getNeighbourValidationHistory(
        packet.nodeID,
        previousSequence,
        previousGpsTimestamp);

    if (knownNeighbour)
    {
        // Unsigned 16-bit subtraction preserves the existing rollover rule:
        // accept forward differences below half the sequence-number space.
        sequenceDifference =
            static_cast<uint16_t>(packet.sequenceNumber - previousSequence);
        if (sequenceDifference == 0 || sequenceDifference >= 32768)
        {
            Serial.println(
                sequenceDifference == 0
                    ? "Ignored duplicate beacon sequence."
                    : "Ignored out-of-order beacon sequence.");
            return false;
        }
    }

    // Missing timestamps cannot be ordered or freshness-checked, so preserve
    // the established behavior of invalidating this packet's GPS fields only.
    if (packet.timestamp == GPS_TIMESTAMP_UNAVAILABLE ||
        packet.timestamp == 0)
    {
        MarkGpsFieldsUnavailable(packet);
        gpsUpdate = BeaconGPSUpdate::Invalidate;
        return true;
    }

    // The packet stores whole Unix seconds; widen before multiplying so the
    // conversion to the Core validators' millisecond units cannot overflow.
    const uint64_t fixTimestampMilliseconds =
        static_cast<uint64_t>(packet.timestamp) * 1000ULL;
    if (!GPS_ValidateFixTimestamp(fixTimestampMilliseconds))
    {
        Serial.println("Beacon GPS timestamp is invalid; retaining link data only.");
        MarkGpsFieldsUnavailable(packet);
        gpsUpdate = BeaconGPSUpdate::Invalidate;
        return true;
    }

    if (knownNeighbour &&
        previousGpsTimestamp != GPS_TIMESTAMP_UNAVAILABLE &&
        packet.timestamp < previousGpsTimestamp)
    {
        // The link packet is still useful, but older GPS measurements must
        // not replace the neighbour's newer location or motion values.
        getNeighbourGPSFreshnessInfo(packet.nodeID, freshnessInfo);
        gpsUpdate = BeaconGPSUpdate::Preserve;
        Serial.println("Beacon GPS timestamp is older than the stored measurement; preserving neighbour GPS data.");
        return true;
    }

    gpsUpdate = knownNeighbour &&
        packet.timestamp == previousGpsTimestamp
        ? BeaconGPSUpdate::MergeUnavailable
        : BeaconGPSUpdate::Replace;

    if (packet.latitude == GPS_LATITUDE_UNAVAILABLE ||
        packet.longitude == GPS_LONGITUDE_UNAVAILABLE)
    {
        packet.latitude = GPS_LATITUDE_UNAVAILABLE;
        packet.longitude = GPS_LONGITUDE_UNAVAILABLE;
    }
    else
    {
        // Decode the packet's degrees-times-10^7 integer representation.
        const double latitude =
            static_cast<double>(packet.latitude) / 10000000.0;
        const double longitude =
            static_cast<double>(packet.longitude) / 10000000.0;
        if (!GPS_ValidatePosition(latitude, longitude))
        {
            Serial.println("Beacon position is invalid; marking coordinates unavailable.");
            packet.latitude = GPS_LATITUDE_UNAVAILABLE;
            packet.longitude = GPS_LONGITUDE_UNAVAILABLE;
        }
    }

    double speedMetersPerSecond = 0.0;
    bool speedAvailable = packet.speed != GPS_SPEED_UNAVAILABLE;
    if (speedAvailable)
    {
        // GPS_ValidateSpeed uses metres per second; the packet uses cm/s.
        speedMetersPerSecond =
            static_cast<double>(packet.speed) / 100.0;
        bool speedWasClamped = false;
        if (!GPS_ValidateSpeed(speedMetersPerSecond, speedWasClamped))
        {
            packet.speed = GPS_SPEED_UNAVAILABLE;
            speedAvailable = false;
        }
        else if (speedWasClamped)
        {
            // The Core validator clamps to its configured maximum. Truncate
            // the converted cm/s value so the integer packet stays at or
            // below that maximum.
            packet.speed = static_cast<uint16_t>(
                speedMetersPerSecond * 100.0);
            Serial.println("Beacon speed exceeded the configured limit and was clamped.");
        }
    }

    // Heading is already represented in degrees in the packet.
    if (packet.heading != GPS_HEADING_UNAVAILABLE &&
        !GPS_ValidateHeading(static_cast<double>(packet.heading)))
    {
        Serial.println("Beacon heading is invalid; marking it unavailable.");
        packet.heading = GPS_HEADING_UNAVAILABLE;
    }

    bool measurementAgeAvailable = false;
    uint64_t measurementAgeMilliseconds = 0;
    if (Time_IsSynchronized())
    {
        uint64_t currentTimestampMilliseconds = 0;
        if (Time_GetCurrentTimestampMilliseconds(
                currentTimestampMilliseconds))
        {
            measurementAgeAvailable = true;
            freshnessInfo.measurementAgeAvailable = true;
            if (fixTimestampMilliseconds > currentTimestampMilliseconds)
            {
                const uint64_t futureOffsetMilliseconds =
                    fixTimestampMilliseconds - currentTimestampMilliseconds;
                if (futureOffsetMilliseconds >
                    GPS_FUTURE_TIMESTAMP_TOLERANCE_MS)
                {
                    Serial.println("Beacon GPS timestamp is too far in the future; retaining link data only.");
                    MarkGpsFieldsUnavailable(packet);
                    gpsUpdate = BeaconGPSUpdate::Invalidate;
                    return true;
                }

                measurementAgeMilliseconds =
                    futureOffsetMilliseconds +
                    GPS_TIMESTAMP_AGE_UNCERTAINTY_MS;
            }
            else
            {
                measurementAgeMilliseconds =
                    currentTimestampMilliseconds -
                    fixTimestampMilliseconds +
                    GPS_TIMESTAMP_AGE_UNCERTAINTY_MS;
            }
        }
        else
        {
            Serial.println("Local clock cannot provide GPS age; skipping beacon age checks.");
        }
    }
    // Without a synchronized local clock, absolute age cannot be measured.
    // Keep otherwise valid GPS fields and continue packet/history validation.

    if (measurementAgeAvailable)
    {
        const double positionSpeedMetersPerSecond = speedAvailable
            ? speedMetersPerSecond
            : GPS_POSITION_FALLBACK_SPEED_MPS;
        const uint32_t positionFreshnessThreshold =
            GPS_CalculatePositionFreshnessThresholdMs(
                positionSpeedMetersPerSecond);
        const uint32_t positionExpirationThreshold =
            GPS_CalculatePositionExpirationThresholdMs(
                positionSpeedMetersPerSecond);

        const GPS_FreshnessState positionState =
            GPS_DetermineFreshnessState(
            packet.latitude != GPS_LATITUDE_UNAVAILABLE &&
                packet.longitude != GPS_LONGITUDE_UNAVAILABLE,
            measurementAgeMilliseconds,
            positionFreshnessThreshold,
            positionExpirationThreshold);
        freshnessInfo.positionState =
            static_cast<uint8_t>(positionState);
        if (positionState == GPS_EXPIRED)
        {
            Serial.println("Beacon position has expired; marking coordinates unavailable.");
            packet.latitude = GPS_LATITUDE_UNAVAILABLE;
            packet.longitude = GPS_LONGITUDE_UNAVAILABLE;
        }

        const uint32_t speedExpirationThreshold =
            speedMetersPerSecond == GPS_MIN_SPEED_MPS
            ? GPS_ZERO_SPEED_EXPIRE_MS
            : GPS_SPEED_EXPIRE_MS;
        const GPS_FreshnessState speedState =
            GPS_DetermineFreshnessState(
            speedAvailable,
            measurementAgeMilliseconds,
            GPS_SPEED_FRESH_MS,
            speedExpirationThreshold);
        freshnessInfo.speedState = static_cast<uint8_t>(speedState);
        if (speedState == GPS_EXPIRED)
        {
            Serial.println("Beacon speed has expired; marking it unavailable.");
            packet.speed = GPS_SPEED_UNAVAILABLE;
        }

        const GPS_FreshnessState headingState =
            GPS_DetermineFreshnessState(
            packet.heading != GPS_HEADING_UNAVAILABLE,
            measurementAgeMilliseconds,
            GPS_HEADING_FRESH_MS,
            GPS_HEADING_EXPIRE_MS);
        freshnessInfo.headingState =
            static_cast<uint8_t>(headingState);
        if (headingState == GPS_EXPIRED)
        {
            Serial.println("Beacon heading has expired; marking it unavailable.");
            packet.heading = GPS_HEADING_UNAVAILABLE;
        }
    }
    else
    {
        // Without a verifiable age, GPS_UNAVAILABLE means "freshness unknown"
        // here; the valid packet fields are retained and are not called fresh.
        Serial.println("Beacon GPS freshness is unverified; retaining valid fields.");
    }

    return true;
}
