#ifndef LORA_MANAGER_H
#define LORA_MANAGER_H

#include <stdint.h>

//LoRa module pin configuration
#define LORA_NSS 5
#define LORA_RST 14
#define LORA_DI0 26
#define LORA_SCK 18
#define LORA_MISO 19
#define LORA_MOSI 23

//LoRa signal parameters
#define FREQ 433E6
#define SYNC_WORD 0x12
#define BANDWIDTH 125E3
#define SPREADING_FACTOR 7
#define CODING_RATE 5
#define TX_POWER 17
#define PREAMBLE_LENGTH 8
#define LORA_CRC_ENABLED true

//LoRa initialization functions
enum class LoRaStatus
{
    Initializing,
    Operational,
    Unavailable,
    Error,
    Unknown
};

struct LoRaConfiguration
{
    uint32_t frequencyHz;
    uint32_t bandwidthHz;
    uint8_t spreadingFactor;
    uint8_t codingRateDenominator;
    int8_t txPowerDbm;
    uint8_t syncWord;
    uint16_t preambleLength;
    bool crcEnabled;
};

bool LoRa_Initialization();
bool LoRa_IsOperational();
LoRaStatus LoRa_GetStatus();
LoRaConfiguration LoRa_GetConfiguration();
const char *LoRa_StatusName(LoRaStatus status);

#endif