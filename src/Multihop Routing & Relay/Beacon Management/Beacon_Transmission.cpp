#include "SerialSection.h"
#include "beacon.h"

#include <Arduino.h>
#include <WiFi.h>
#include <math.h>

#include "Config.h"
#include "../../Core/GPS Management/GPS_Manager.h"

namespace
{
    uint16_t sequenceNumber = 0;
}

uint16_t generateSequenceNumber()
{
    sequenceNumber++;
    return sequenceNumber;
}

void generateBeacon(BeaconPacket &packet)
{
    packet.packetType = BEACON_PACKET_TYPE;
    WiFi.macAddress(packet.nodeID);

    packet.latitude = GPS_LATITUDE_UNAVAILABLE;
    packet.longitude = GPS_LONGITUDE_UNAVAILABLE;
    packet.speed = GPS_SPEED_UNAVAILABLE;
    packet.heading = GPS_HEADING_UNAVAILABLE;
    packet.timestamp = GPS_TIMESTAMP_UNAVAILABLE;

    GPSMeasurementSnapshot snapshot = {};
    if (GPS_GetSnapshot(snapshot))
    {
        if (snapshot.positionAvailable)
        {
            packet.latitude =
                static_cast<int32_t>(snapshot.latitude * 10000000.0);
            packet.longitude =
                static_cast<int32_t>(snapshot.longitude * 10000000.0);
        }
        if (snapshot.speedAvailable)
        {
            const double encodedSpeed =
                snapshot.speedMetersPerSecond * 100.0;
            if (isfinite(encodedSpeed) &&
                encodedSpeed >= 0.0 &&
                encodedSpeed < static_cast<double>(GPS_SPEED_UNAVAILABLE))
            {
                packet.speed =
                    static_cast<uint16_t>(encodedSpeed + 0.5);
            }
        }
        if (snapshot.headingAvailable)
        {
            const uint16_t roundedHeading =
                static_cast<uint16_t>(snapshot.headingDegrees + 0.5);
            packet.heading = roundedHeading == 360 ? 0 : roundedHeading;
        }
        if (snapshot.timestampAvailable)
        {
            const uint64_t timestampSeconds =
                snapshot.fixTimestampMilliseconds / 1000ULL;
            if (timestampSeconds < GPS_TIMESTAMP_UNAVAILABLE)
            {
                packet.timestamp =
                    static_cast<uint32_t>(timestampSeconds);
            }
        }
    }
}

uint32_t calculateBeaconInterval(uint16_t speed,bool speedAvailable){
    // Use the default interval if vehicle speed is unavailable.
    if (!speedAvailable || speed == GPS_SPEED_UNAVAILABLE)
    {
        return BEACON_DEFAULT_INTERVAL_MS;
    }

    // Convert speed from centimetres per second to kilometres per hour.
    const float speedKmph = speed * 0.036f;

    // If the vehicle is stationary, use the maximum interval.
    if (speedKmph <= BEACON_STATIONARY_SPEED_KMPH)
    {
        return BEACON_MAX_INTERVAL_MS;
    }

    // If the vehicle reaches or exceeds the reference maximum speed, use the minimum interval.
    if (speedKmph >= BEACON_MAX_SPEED_KMPH)
    {
        return BEACON_MIN_INTERVAL_MS;
    }

    // Calculate the linear interval reduction coefficient.
    const float k =
        static_cast<float>(
            BEACON_MAX_INTERVAL_MS - BEACON_MIN_INTERVAL_MS
        ) / BEACON_MAX_SPEED_KMPH;

    // Calculate the adaptive beacon interval.
    const float interval = BEACON_MAX_INTERVAL_MS - (k * speedKmph);

    // Convert the calculated interval into milliseconds.
    return static_cast<uint32_t>(interval + 0.5f);
}

void handleBeaconTransmission(
    uint16_t speed,
    bool speedAvailable)
{
    static BeaconPacket outgoingBeacon = {};
    static uint32_t lastBeaconTransmit = 0;

    const uint32_t now = millis();
    const uint32_t interval = calculateBeaconInterval(speed, speedAvailable);

    if (now - lastBeaconTransmit >= interval)
    {
        generateBeacon(outgoingBeacon);

        outgoingBeacon.speed =
            speedAvailable && speed != GPS_SPEED_UNAVAILABLE
            ? speed
            : GPS_SPEED_UNAVAILABLE;

        SerialSection::begin();
        Serial.println("Adaptive Beacon Transmission");
        if (speedAvailable && speed != GPS_SPEED_UNAVAILABLE)
        {
            const float speedKmph = speed * 0.036f;
            Serial.print("Vehicle speed: ");
            Serial.print(speedKmph, 2);
            Serial.println(" km/h");
        }
        else
        {
            Serial.println("Vehicle speed: unavailable");
        }
        Serial.print("Beacon interval: ");
        Serial.print(interval);
        Serial.println(" ms");
        SerialSection::divider();

        transmitBeacon(outgoingBeacon);
        lastBeaconTransmit = now;
    }
}
