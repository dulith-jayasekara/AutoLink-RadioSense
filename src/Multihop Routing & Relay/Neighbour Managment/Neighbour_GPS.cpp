/**
 * @file Neighbour_GPS.cpp
 * @brief Stored neighbour GPS values, freshness and geographic distance.
 * @details Applies decisions supplied by Beacon Validation. Independent
 * expiration is reassessed using Core GPS threshold and freshness functions.
 */

#include "Neighbour_Management.h"

#include <math.h>

#include "Config.h"
#include "../../Core/GPS Management/GPS_Manager.h"
#include "../../Core/Timestamp Management/Time_Manager.h"

namespace
{
    void UpdateStoredTimestamp(NeighbourEntry &entry)
    {
        if (entry.latitude == GPS_LATITUDE_UNAVAILABLE &&
            entry.longitude == GPS_LONGITUDE_UNAVAILABLE &&
            entry.speed == GPS_SPEED_UNAVAILABLE &&
            entry.heading == GPS_HEADING_UNAVAILABLE)
        {
            entry.timestamp = GPS_TIMESTAMP_UNAVAILABLE;
            entry.displacement = NAN;
        }
    }
}

namespace NeighbourManagementInternal
{
    bool HasPosition(int32_t latitude, int32_t longitude)
    {
        return latitude != GPS_LATITUDE_UNAVAILABLE &&
               longitude != GPS_LONGITUDE_UNAVAILABLE;
    }

    void InitializeNeighbourGPS(NeighbourEntry &entry)
    {
        entry.latitude = GPS_LATITUDE_UNAVAILABLE;
        entry.longitude = GPS_LONGITUDE_UNAVAILABLE;
        entry.speed = GPS_SPEED_UNAVAILABLE;
        entry.heading = GPS_HEADING_UNAVAILABLE;
        entry.timestamp = GPS_TIMESTAMP_UNAVAILABLE;
        entry.lastGpsMeasurementTimestamp = GPS_TIMESTAMP_UNAVAILABLE;
        entry.displacement = NAN;
    }

    void InvalidateNeighbourGPS(NeighbourEntry &entry)
    {
        entry.latitude = GPS_LATITUDE_UNAVAILABLE;
        entry.longitude = GPS_LONGITUDE_UNAVAILABLE;
        entry.speed = GPS_SPEED_UNAVAILABLE;
        entry.heading = GPS_HEADING_UNAVAILABLE;
        entry.timestamp = GPS_TIMESTAMP_UNAVAILABLE;
        entry.displacement = NAN;
    }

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
        int32_t currentLongitude)
    {
        switch (updateMode)
        {
        case BeaconGPSUpdate::Invalidate:
            InvalidateNeighbourGPS(entry);
            storedFreshness = freshnessInfo;
            return;

        case BeaconGPSUpdate::Preserve:
            return;

        case BeaconGPSUpdate::Replace:
            entry.lastGpsMeasurementTimestamp = timestamp;
            entry.timestamp = timestamp;
            entry.latitude = latitude;
            entry.longitude = longitude;
            entry.heading = heading;
            entry.speed = speed;
            storedFreshness = freshnessInfo;
            break;

        case BeaconGPSUpdate::MergeUnavailable:
            // A same-timestamp beacon may report fields that have become
            // unavailable without refreshing the previously stored values.
            if (latitude == GPS_LATITUDE_UNAVAILABLE ||
                longitude == GPS_LONGITUDE_UNAVAILABLE)
            {
                entry.latitude = GPS_LATITUDE_UNAVAILABLE;
                entry.longitude = GPS_LONGITUDE_UNAVAILABLE;
            }
            if (heading == GPS_HEADING_UNAVAILABLE)
            {
                entry.heading = GPS_HEADING_UNAVAILABLE;
            }
            if (speed == GPS_SPEED_UNAVAILABLE)
            {
                entry.speed = GPS_SPEED_UNAVAILABLE;
            }

            // Expired/unavailable state is latched and cannot revive a field
            // that is already absent.
            if (HasPosition(entry.latitude, entry.longitude) ||
                freshnessInfo.positionState == static_cast<uint8_t>(GPS_EXPIRED) ||
                freshnessInfo.positionState == static_cast<uint8_t>(GPS_UNAVAILABLE))
            {
                storedFreshness.positionState = freshnessInfo.positionState;
            }
            if (entry.speed != GPS_SPEED_UNAVAILABLE ||
                freshnessInfo.speedState == static_cast<uint8_t>(GPS_EXPIRED) ||
                freshnessInfo.speedState == static_cast<uint8_t>(GPS_UNAVAILABLE))
            {
                storedFreshness.speedState = freshnessInfo.speedState;
            }
            if (entry.heading != GPS_HEADING_UNAVAILABLE ||
                freshnessInfo.headingState == static_cast<uint8_t>(GPS_EXPIRED) ||
                freshnessInfo.headingState == static_cast<uint8_t>(GPS_UNAVAILABLE))
            {
                storedFreshness.headingState = freshnessInfo.headingState;
            }
            storedFreshness.measurementAgeAvailable =
                freshnessInfo.measurementAgeAvailable;
            break;

        default:
            return;
        }

        UpdateStoredTimestamp(entry);

        if (!HasPosition(entry.latitude, entry.longitude) ||
            !HasPosition(currentLatitude, currentLongitude))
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

    void RefreshNeighbourGPS(
        NeighbourEntry &entry,
        BeaconGPSFreshnessInfo &storedFreshness)
    {
        if (!storedFreshness.measurementAgeAvailable ||
            entry.timestamp == GPS_TIMESTAMP_UNAVAILABLE ||
            !Time_IsSynchronized())
        {
            // Without a verifiable absolute GPS age, no independent expiration
            // decision is made. This preserves the Beacon Validation boundary.
            return;
        }

        uint64_t currentTimestampMilliseconds = 0;
        if (!Time_GetCurrentTimestampMilliseconds(currentTimestampMilliseconds))
        {
            return;
        }

        const uint64_t fixTimestampMilliseconds =
            static_cast<uint64_t>(entry.timestamp) * 1000ULL;
        uint64_t ageMilliseconds = 0;
        if (fixTimestampMilliseconds > currentTimestampMilliseconds)
        {
            ageMilliseconds =
                fixTimestampMilliseconds - currentTimestampMilliseconds +
                GPS_TIMESTAMP_AGE_UNCERTAINTY_MS;
        }
        else
        {
            ageMilliseconds =
                currentTimestampMilliseconds - fixTimestampMilliseconds +
                GPS_TIMESTAMP_AGE_UNCERTAINTY_MS;
        }

        if (storedFreshness.positionState !=
                static_cast<uint8_t>(GPS_EXPIRED))
        {
            const double positionSpeedMetersPerSecond =
                entry.speed == GPS_SPEED_UNAVAILABLE
                    ? GPS_POSITION_FALLBACK_SPEED_MPS
                    : static_cast<double>(entry.speed) / 100.0;
            const uint32_t freshMs =
                GPS_CalculatePositionFreshnessThresholdMs(
                    positionSpeedMetersPerSecond);
            const uint32_t expireMs =
                GPS_CalculatePositionExpirationThresholdMs(
                    positionSpeedMetersPerSecond);
            const GPS_FreshnessState state =
                GPS_DetermineFreshnessState(
                    HasPosition(entry.latitude, entry.longitude),
                    ageMilliseconds,
                    freshMs,
                    expireMs);
            storedFreshness.positionState =
                static_cast<uint8_t>(state);
            if (state == GPS_EXPIRED)
            {
                entry.latitude = GPS_LATITUDE_UNAVAILABLE;
                entry.longitude = GPS_LONGITUDE_UNAVAILABLE;
                entry.displacement = NAN;
            }
        }
        else
        {
            entry.latitude = GPS_LATITUDE_UNAVAILABLE;
            entry.longitude = GPS_LONGITUDE_UNAVAILABLE;
            entry.displacement = NAN;
        }

        if (storedFreshness.speedState !=
            static_cast<uint8_t>(GPS_EXPIRED))
        {
            const bool speedAvailable =
                entry.speed != GPS_SPEED_UNAVAILABLE;
            const uint32_t expireMs =
                speedAvailable &&
                        static_cast<double>(entry.speed) / 100.0 ==
                            GPS_MIN_SPEED_MPS
                    ? GPS_ZERO_SPEED_EXPIRE_MS
                    : GPS_SPEED_EXPIRE_MS;
            const GPS_FreshnessState state =
                GPS_DetermineFreshnessState(
                    speedAvailable,
                    ageMilliseconds,
                    GPS_SPEED_FRESH_MS,
                    expireMs);
            storedFreshness.speedState =
                static_cast<uint8_t>(state);
            if (state == GPS_EXPIRED)
            {
                entry.speed = GPS_SPEED_UNAVAILABLE;
            }
        }
        else
        {
            entry.speed = GPS_SPEED_UNAVAILABLE;
        }

        if (storedFreshness.headingState !=
            static_cast<uint8_t>(GPS_EXPIRED))
        {
            const bool headingAvailable =
                entry.heading != GPS_HEADING_UNAVAILABLE;
            const GPS_FreshnessState state =
                GPS_DetermineFreshnessState(
                    headingAvailable,
                    ageMilliseconds,
                    GPS_HEADING_FRESH_MS,
                    GPS_HEADING_EXPIRE_MS);
            storedFreshness.headingState =
                static_cast<uint8_t>(state);
            if (state == GPS_EXPIRED)
            {
                entry.heading = GPS_HEADING_UNAVAILABLE;
            }
        }
        else
        {
            entry.heading = GPS_HEADING_UNAVAILABLE;
        }

        UpdateStoredTimestamp(entry);
    }
}

float calculateDisplacement(
    int32_t latitude1,
    int32_t longitude1,
    int32_t latitude2,
    int32_t longitude2)
{
    if (!NeighbourManagementInternal::HasPosition(
            latitude1,
            longitude1) ||
        !NeighbourManagementInternal::HasPosition(
            latitude2,
            longitude2))
    {
        return NAN;
    }

    constexpr int32_t MAX_LATITUDE = 900000000;
    constexpr int32_t MAX_LONGITUDE = 1800000000;
    if (latitude1 < -MAX_LATITUDE || latitude1 > MAX_LATITUDE ||
        latitude2 < -MAX_LATITUDE || latitude2 > MAX_LATITUDE ||
        longitude1 < -MAX_LONGITUDE || longitude1 > MAX_LONGITUDE ||
        longitude2 < -MAX_LONGITUDE || longitude2 > MAX_LONGITUDE)
    {
        return NAN;
    }

    constexpr double EARTH_RADIUS = 6371000.0;
    constexpr double SCALE = 10000000.0;
    constexpr double RADIANS_PER_DEGREE =
        0.017453292519943295769236907684886;

    const double lat1 =
        (latitude1 / SCALE) * RADIANS_PER_DEGREE;
    const double lon1 =
        (longitude1 / SCALE) * RADIANS_PER_DEGREE;
    const double lat2 =
        (latitude2 / SCALE) * RADIANS_PER_DEGREE;
    const double lon2 =
        (longitude2 / SCALE) * RADIANS_PER_DEGREE;

    const double deltaLat = lat2 - lat1;
    const double deltaLon = lon2 - lon1;
    const double sinLat = sin(deltaLat / 2.0);
    const double sinLon = sin(deltaLon / 2.0);
    double a =
        sinLat * sinLat +
        cos(lat1) * cos(lat2) * sinLon * sinLon;

    if (a < 0.0)
    {
        a = 0.0;
    }
    if (a > 1.0)
    {
        a = 1.0;
    }

    const double c =
        2.0 * atan2(sqrt(a), sqrt(1.0 - a));
    return static_cast<float>(EARTH_RADIUS * c);
}
