/**
 * @file Neighbour_Link_Statistics.cpp
 * @brief Radio link packet and reception statistics for neighbour entries.
 * @details Uses Beacon Validation's sequence difference to estimate lost
 * packets. It does not independently validate sequence ordering or rollover.
 */

#include "Neighbour_Management.h"

namespace NeighbourManagementInternal
{
    void InitializeReceptionStatistics(NeighbourEntry &entry)
    {
        entry.packetsReceived = 1;
        entry.packetsLost = 0;
        entry.pdr = 0.0f;
        entry.pdrAvailable = false;
    }

    void UpdateReceptionStatistics(
        NeighbourEntry &entry,
        uint16_t sequenceDifference)
    {
        ++entry.packetsReceived;

        // Beacon Validation supplies a forward sequence difference. A difference
        // greater than one represents unseen packets and is cumulative here.
        if (sequenceDifference > 1)
        {
            entry.packetsLost += sequenceDifference - 1;
        }

        const uint32_t expected =
            entry.packetsReceived + entry.packetsLost;
        if (expected > 0)
        {
            entry.pdr =
                (100.0f * entry.packetsReceived) /
                static_cast<float>(expected);
            entry.pdrAvailable = true;
        }
    }
}
