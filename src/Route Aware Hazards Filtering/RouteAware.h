// =====================================================================================
//  RouteAware.h
//  Route-Aware Hazard Filtering (individual component: Dilshan R.P., IT23375864)
//
//  What this module does
//  ---------------------
//  A vehicle travels along a route that was recorded in advance. Every point of that
//  route has a distance "S" measured in metres from the start of the route.
//    * The position of this vehicle  -> its route distance Sv
//    * The position of a hazard      -> its route distance Sh
//  Every 5 seconds the module calculates  D = |Sv - Sh|  (distance along the route).
//    * D getting smaller -> the vehicle is APPROACHING the hazard -> forward the alert
//    * D getting larger  -> the vehicle is RECEDING from the hazard -> suppress the alert
//  The vehicle heading is never used, so it also works on sharp curves.
//
//  How to use it from main.cpp (only these calls are needed)
//  ---------------------------------------------------------
//    setup():  RouteAware_Init();
//    loop():   RouteAware_Loop();                          // runs the simulation (if enabled)
//              RouteAware_Update(latitude, longitude);     // give it the current GPS position
//    hazard:   RouteAware_SetHazard(latitude, longitude);  // when a hazard location is known
//              RouteAware_ClearHazard();                   // when the hazard is no longer valid
// =====================================================================================
#pragma once
#include <Arduino.h>

// Result of the distance trend filter.
enum RouteAwareTrend : int {
    RA_TREND_MEASURING = 0,    // not enough data yet (the first reading after a hazard is set)
    RA_TREND_APPROACHING = 1,  // distance along the route is decreasing -> forward the alert
    RA_TREND_RECEDING = 2      // distance along the route is increasing -> suppress the alert
};

// Call once in setup(). Prints the loaded route information.
void RouteAware_Init();

// Call on every pass of loop(). Only does something when the simulation mode is enabled.
void RouteAware_Loop();

// Call with the latest GPS position of this vehicle. It can be called as often as you like;
// the module only processes one position every 5 seconds.
void RouteAware_Update(double latitude, double longitude);

// Call when the location of a hazard is known (for example from the hazard button or from
// a message received over LoRa). The hazard is matched to the route once, and its route
// distance Sh stays fixed.
void RouteAware_SetHazard(double latitude, double longitude);

// Call to forget the current hazard.
void RouteAware_ClearHazard();

// Reads the latest values (for a display or for the alert decision).
//   routeDistance    : S of this vehicle, metres from the start of the route
//   offRouteDistance : how far the vehicle is from the route, metres
//   hazardActive     : true if a hazard is set
//   hazardDistance   : D = |Sv - Sh| in metres (only meaningful when hazardActive is true)
//   trend            : one of RouteAwareTrend
// Returns false until the first position has been processed.
bool RouteAware_GetStatus(float &routeDistance, float &offRouteDistance,
                          bool &hazardActive, float &hazardDistance, int &trend);
                          