#ifndef NEIGHBOUR_SNAPSHOT_H
#define NEIGHBOUR_SNAPSHOT_H

#include "Neighbour_Management.h"

struct NeighbourSnapshot
{
    NeighbourEntry entries[MAX_NEIGHBOURS];
    uint8_t count;
};

/** Copy a complete, read-only snapshot of the currently occupied table entries. */
bool NeighbourSnapshot_Get(NeighbourSnapshot &snapshot);

/** Start the independent read-only HTTP endpoint and its request task. */
bool NeighbourSnapshot_Initialization();

#endif
