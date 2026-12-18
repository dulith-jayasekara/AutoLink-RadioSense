#ifndef WIFI_MANAGER_H
#define WIFI_MANAGER_H

#include <Arduino.h>

#include "Config.h"

extern String NODE_ID;

#define WIFI_SSID "AUTOLINK-WIFI-" NODE_NO
#define WIFI_PASSWORD "AutoLink123"
#define WIFI_CHANNEL 1
#define WIFI_MAX_CLIENTS 1
#define WIFI_VISIBLE 0

void WiFi_Initialization();

#endif