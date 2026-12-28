// Route-aware hazard filtering (individual component, see "Route Aware Hazards Filtering" folder)
#include "Route Aware Hazards Filtering/RouteAware.h"
#include <Arduino.h>
#include <math.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include "../include/Config.h"
#include "Core/Captive Portal/Captive_Portal.h"
#include "Core/Device Control/Device_Control.h"
#include "Core/GPS Management/GPS_Manager.h"
#include "Core/LoRa Management/LoRa_Manager.h"
#include "Core/Timestamp Management/Time_Manager.h"
#include "Core/WiFi Management/Wifi_Manager.h"
#include "Hazard Memory Network/Hazard_Repository.h"
#include "Multihop Routing & Relay/Beacon Management/beacon.h"
#include "Multihop Routing & Relay/Neighbour Managment/Neighbour_Management.h"
#include "Multihop Routing & Relay/Neighbour Managment/Neighbour_Snapshot.h"

HazardRepository hazardRepository;

namespace
{
    constexpr uint32_t CAPTIVE_PORTAL_TASK_STACK_SIZE = 12288;
    constexpr UBaseType_t CAPTIVE_PORTAL_TASK_PRIORITY = 1;
    constexpr BaseType_t CAPTIVE_PORTAL_TASK_CORE = 0;

    void CaptivePortalServiceTask(void *)
    {
        for (;;)
        {
            // HTTPS handshakes can block; keep portal service off the LoRa loop.
            CaptivePortal_HandleClient();
            vTaskDelay(pdMS_TO_TICKS(1));
        }
    }
}

// put your setup code here, to run once:
void setup()
{
    // Start Serial Monitor
    Serial.begin(SERIAL_BAUD_RATE);
    delay(START_DELAY);

    // Time is invalid after every restart until a phone synchronizes it.
    Time_Initialization();

    // Initialize LoRa module
    LoRa_Initialization();

    // Start with an empty neighbour table after every boot.
    initializeNeighbourTable();

    // Initialize Wi-Fi connectivity
    WiFi_Initialization();
    DeviceControl_Initialization();
    NeighbourSnapshot_Initialization();
    CaptivePortal_Initialization();

    // Route-aware hazard filtering: load the stored route and print its information.
    RouteAware_Init();

    // Temporary first-step demonstration: store and retrieve one RAM record.
    const HazardRecord sampleHazard = {
        1,
        HazardType::RoadObstacle,
        6.9271,
        79.8612,
        0,
        0,
        1,
        50,
        HazardStatus::Unverified};

    Serial.println("\nHazard Memory repository test");
    if (hazardRepository.add(sampleHazard))
    {
        const HazardRecord *storedHazard = hazardRepository.findById(sampleHazard.id);
        if (storedHazard != nullptr)
        {
            Serial.print("Stored hazard ID: ");
            Serial.println(storedHazard->id);
            Serial.print("Latitude: ");
            Serial.println(storedHazard->latitude, 6);
            Serial.print("Longitude: ");
            Serial.println(storedHazard->longitude, 6);
            Serial.print("Repository records: ");
            Serial.println(hazardRepository.count());
        }
    }
    else
    {
        Serial.println("Failed to add sample hazard.");
    }

    const BaseType_t taskCreated = xTaskCreatePinnedToCore(
        CaptivePortalServiceTask,
        "captive-portal",
        CAPTIVE_PORTAL_TASK_STACK_SIZE,
        nullptr,
        CAPTIVE_PORTAL_TASK_PRIORITY,
        nullptr,
        CAPTIVE_PORTAL_TASK_CORE);
    if (taskCreated != pdPASS)
    {
        Serial.println(
            "ERROR: Captive portal task could not start; "
            "LoRa beacon processing remains on the main loop.");
    }
}


void loop() {
    // Keep device-control requests responsive without servicing HTTPS here.
    DeviceControl_HandleClient();
    GPS_UpdateFreshness();
    // Route-aware hazard filtering:
    // 1) RouteAware_Loop() drives the simulated vehicle (only when the simulation is switched on).
    // 2) The current GPS position (received from the phone) is given to the module, which
    //    matches it to the route and updates the approaching / receding result.
    RouteAware_Loop();
    double routeLat = 0.0, routeLon = 0.0;
    if (GPS_GetLocation(routeLat, routeLon))
    {
        RouteAware_Update(routeLat, routeLon);
    }

    // Expire entries even when no new beacons arrive.
    removeExpiredNeighbours();

    GPSMeasurementSnapshot localSnapshot = {};
    GPS_GetSnapshot(localSnapshot);
    uint16_t currentSpeed = GPS_SPEED_UNAVAILABLE;
    bool speedAvailable = localSnapshot.speedAvailable;
    if (speedAvailable)
    {
        const double encodedSpeed = localSnapshot.speedMetersPerSecond * 100.0;
        if (isfinite(encodedSpeed) &&
            encodedSpeed >= 0.0 &&
            encodedSpeed < static_cast<double>(GPS_SPEED_UNAVAILABLE))
        {
            currentSpeed = static_cast<uint16_t>(encodedSpeed + 0.5);
        }
        else
        {
            speedAvailable = false;
        }
    }

    if (LoRa_IsOperational())
    {
        // Manage adaptive beacon transmission only while the radio is ready.
        handleBeaconTransmission(
            currentSpeed,
            speedAvailable);

        BeaconPacket incomingBeacon = {};
        BeaconReceptionInfo receptionInfo = {};
        if (receiveBeacon(incomingBeacon, receptionInfo))
        {
            uint16_t sequenceDifference = 0;
            BeaconGPSUpdate gpsUpdate = BeaconGPSUpdate::Invalidate;
            BeaconGPSFreshnessInfo freshnessInfo = {
                static_cast<uint8_t>(GPS_UNAVAILABLE),
                static_cast<uint8_t>(GPS_UNAVAILABLE),
                static_cast<uint8_t>(GPS_UNAVAILABLE),
                false};
            if (validateReceivedBeacon(
                    incomingBeacon,
                    sequenceDifference,
                    gpsUpdate,
                    freshnessInfo))
            {
                extractBeaconInformation(incomingBeacon);

                double localLatitude = 0.0;
                double localLongitude = 0.0;
                const bool hasLocalLocation =
                    GPS_GetLocation(localLatitude, localLongitude);

                const int32_t localLatitudeScaled = hasLocalLocation
                    ? static_cast<int32_t>(localLatitude * 10000000.0)
                    : GPS_LATITUDE_UNAVAILABLE;
                const int32_t localLongitudeScaled = hasLocalLocation
                    ? static_cast<int32_t>(localLongitude * 10000000.0)
                    : GPS_LONGITUDE_UNAVAILABLE;

                if (addOrUpdateNeighbour(
                        incomingBeacon.nodeID,
                        incomingBeacon.sequenceNumber,
                        sequenceDifference,
                        gpsUpdate,
                        freshnessInfo,
                        incomingBeacon.timestamp,
                        incomingBeacon.latitude,
                        incomingBeacon.longitude,
                        incomingBeacon.heading,
                        incomingBeacon.speed,
                        receptionInfo.rssi,
                        receptionInfo.snr,
                        localLatitudeScaled,
                        localLongitudeScaled))
                {
                    printNeighbourTable();
                }
            }
        }
    }
}
